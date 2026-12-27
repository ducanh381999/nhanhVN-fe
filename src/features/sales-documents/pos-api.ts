/**
 * Point-of-sale API calls: EP-058 save, EP-059 product search and EP-060 stock availability
 * (invoice-creation contract v1, OpenAPI 1.8.0 and later).
 */
import { ApiError, type ApiClient } from "@/lib/api/client";
import { buildQuery } from "@/lib/api/query";
import type { components } from "@/lib/api/schema";
import { toNumber } from "@/lib/format/number";
import { effectivePaid, type CalcResult } from "./calc";
import {
  readNullableNumber,
  type PaymentPolicy,
  type PosInvoice,
  type PosProductInput,
  type StockUpdate,
} from "./pos-state";

export type SalesProduct = components["schemas"]["SalesProductDto"];
type SearchResponse = components["schemas"]["SalesProductSearchResponse"];
type StockResponse = components["schemas"]["StockAvailabilityResponse"];

/** EP-059: `q` is 1..100 characters after trimming; the page size stays at the default of 20. */
export function searchSalesProducts(
  client: ApiClient,
  depotId: string,
  q: string,
): Promise<SearchResponse> {
  return client.request<SearchResponse>(`/api/v1/sales/products${buildQuery({ depotId, q })}`);
}

/** EP-060: `productId` repeats once per product (the contract allows 1..200). */
export async function getStockAvailability(
  client: ApiClient,
  depotId: string,
  productIds: string[],
): Promise<StockUpdate[]> {
  const params = new URLSearchParams({ depotId });
  for (const id of productIds) params.append("productId", id);
  const res = await client.request<StockResponse>(`/api/v1/sales/stock-availability?${params.toString()}`);
  return res.items.map((i) => ({
    productId: i.productId,
    tracked: i.stockTracked,
    available: readNullableNumber(i.qtyAvailable),
  }));
}

type CreateRequest = components["schemas"]["SalesInvoiceCreateRequest"];
export type SavedInvoice = components["schemas"]["SalesInvoiceDto"];

/** The body of EP-058 without `requestId` (the screen adds it per attempt), amounts from `calc.ts`. */
export function buildCreateRequest(
  invoice: PosInvoice,
  calc: CalcResult,
  depotId: string,
  channel: string | undefined,
  options: { paymentPolicy?: PaymentPolicy; contractFields?: boolean } = {},
): Omit<CreateRequest, "requestId"> {
  const note = invoice.note.trim();
  const contractNumber = invoice.contractNumber.trim();
  return {
    // No channel in the setting: the field is left out and the server answers 400 `errors.channel`.
    channel,
    depotId,
    customerId: invoice.customer.loaded?.id ?? null,
    salespersonUserId: invoice.salespersonUserId,
    paymentMethod: invoice.paymentMethod,
    customerPaid: effectivePaid(invoice, calc.totalAmount, options.paymentPolicy),
    invoiceDiscount: invoice.invoiceDiscount,
    note: note === "" ? null : note,
    // Without the setting both keys are left out; a blank number or date is sent as null (stored as empty).
    ...(options.contractFields
      ? { contractNumber: contractNumber === "" ? null : contractNumber, contractDate: invoice.contractDate || null }
      : {}),
    expectedTotalAmount: calc.totalAmount,
    lines: invoice.lines.map((l) => ({
      productId: l.productId,
      quantity: l.quantity,
      // The screen refuses a null price before it builds a request; null here is never sent in practice.
      unitPrice: l.unitPrice,
      vatRate: l.vatRate,
      discount: l.discount ?? null,
    })),
  };
}

/** A UUID for `requestId`; `crypto.randomUUID` exists only in secure contexts, so fall back to the random bytes. */
export function newRequestId(): string {
  const c = globalThis.crypto;
  if (typeof c.randomUUID === "function") return c.randomUUID();
  const b = c.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

/** EP-058: 201 (new) and 200 (replay of the same `requestId`) both return the saved invoice. */
export function createSalesInvoice(client: ApiClient, body: CreateRequest): Promise<SavedInvoice> {
  return client.request<SavedInvoice>("/api/v1/sales-invoices", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export interface StockRefusal {
  productId: string;
  productName: string;
  requested: number;
  available: number;
}

export type SaveFailure =
  | { kind: "validation"; fields: Record<string, string> }
  | { kind: "stock"; detail: string; items: StockRefusal[] }
  | { kind: "mismatch"; detail: string }
  | { kind: "network" }
  | { kind: "server" };

type ProblemExtras = { code?: string; stockErrors?: StockRefusal[] };

/** Sorts an EP-058 failure into what the screen shows (400, 422 stockInsufficient / totalMismatch, network, other). */
export function classifySaveError(err: unknown): SaveFailure {
  if (!(err instanceof ApiError)) return { kind: "server" };
  if (err.status === 0) return { kind: "network" };
  const problem = err.problem as ApiError["problem"] & ProblemExtras;
  if (err.status === 400 && problem.errors) {
    const fields: Record<string, string> = {};
    for (const [path, messages] of Object.entries(problem.errors)) fields[path] = messages[0] ?? "";
    return { kind: "validation", fields };
  }
  if (err.status === 422 && problem.code === "stockInsufficient") {
    const items = (problem.stockErrors ?? []).map((s) => ({
      productId: s.productId,
      productName: s.productName,
      requested: toNumber(s.requested),
      available: toNumber(s.available),
    }));
    return { kind: "stock", detail: problem.detail ?? "", items };
  }
  if (err.status === 422 && problem.code === "totalMismatch") {
    return { kind: "mismatch", detail: problem.detail ?? "" };
  }
  return { kind: "server" };
}

/** Converts a search result to the shape the invoice reducer takes, at the channel's price field. */
export function toPosProduct(p: SalesProduct, priceField: "sellPrice" | "wholesalePrice"): PosProductInput {
  return {
    id: p.id,
    code: p.code,
    name: p.name,
    imageFileId: p.imageFileId,
    imageUrl: p.imageUrl,
    // A blank price stays blank: never fall back to another price field (BR-102, AC-022-38).
    unitPrice: readNullableNumber(p[priceField]),
    vatRate: readNullableNumber(p.saleVatRate),
    stock: { status: "known", tracked: p.stockTracked, available: readNullableNumber(p.qtyAvailable) },
  };
}
