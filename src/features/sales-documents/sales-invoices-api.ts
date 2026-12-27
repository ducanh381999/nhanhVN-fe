/**
 * Sales-invoice API calls: EP-057 (OpenAPI 1.7.0) and EP-063 (OpenAPI 1.9.0), sales-invoices contract v1.
 */
import type { ApiClient } from "@/lib/api/client";
import { buildQuery } from "@/lib/api/query";
import type { components } from "@/lib/api/schema";
import type { SalesInvoiceQuery } from "./filter-state";
import type { SalesInvoice, SalesInvoiceListPage } from "./types";

/** One choice of a reference filter: the value sent and the text shown. */
export interface ReferenceOption {
  id: string;
  name: string;
}

/** EP-009: active categories (read through one query parameter, a single category). */
export async function listCategoryOptions(client: ApiClient): Promise<ReferenceOption[]> {
  const res = await client.request<components["schemas"]["CategoryListResponse"]>("/api/v1/categories");
  return res.items.map((c) => ({ id: c.id, name: c.name }));
}

/** EP-061: staff for Nhân viên thu ngân and Nhân viên bán hàng. */
export async function listUserOptions(client: ApiClient): Promise<ReferenceOption[]> {
  const res = await client.request<components["schemas"]["UserDirectoryResponse"]>("/api/v1/users");
  return res.items.map((u) => ({ id: u.id, name: u.username }));
}

/** EP-062: customer labels, at most 100 (the largest page). The value is its own id. */
export async function listCustomerTagOptions(client: ApiClient): Promise<ReferenceOption[]> {
  const res = await client.request<components["schemas"]["CustomerTagsResponse"]>(
    `/api/v1/customer-tags${buildQuery({ limit: 100 })}`,
  );
  return res.items.map((t) => ({ id: t, name: t }));
}

/**
 * EP-063 (contract v4): cancel a saved invoice and return its stock. 200 returns the invoice with status
 * "cancelled". `channel` is always sent, for every setting; an invoice of another channel answers 404.
 */
export function cancelSalesInvoice(client: ApiClient, id: string, channel: string): Promise<SalesInvoice> {
  return client.request<SalesInvoice>(
    `/api/v1/sales-invoices/${encodeURIComponent(id)}/cancel${buildQuery({ channel })}`,
    { method: "POST" },
  );
}

export function listSalesInvoices(
  client: ApiClient,
  query: SalesInvoiceQuery,
): Promise<SalesInvoiceListPage> {
  // `characteristic` is left out by buildQuery when the tab has none (undefined or empty).
  const qs = buildQuery({ ...query });
  return client.request<SalesInvoiceListPage>(`/api/v1/sales-invoices${qs}`);
}
