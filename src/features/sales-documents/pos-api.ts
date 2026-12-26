/**
 * Point-of-sale API calls: EP-059 product search and EP-060 stock availability
 * (invoice-creation contract v1, OpenAPI 1.8.0 and later).
 */
import type { ApiClient } from "@/lib/api/client";
import { buildQuery } from "@/lib/api/query";
import type { components } from "@/lib/api/schema";
import { toNumber } from "@/lib/format/number";
import {
  readNullableNumber,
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

/** Converts a search result to the shape the invoice reducer takes, at the channel's price field. */
export function toPosProduct(p: SalesProduct, priceField: "sellPrice"): PosProductInput {
  return {
    id: p.id,
    code: p.code,
    name: p.name,
    imageFileId: p.imageFileId,
    imageUrl: p.imageUrl,
    unitPrice: toNumber(p[priceField]),
    vatRate: readNullableNumber(p.saleVatRate),
    stock: { status: "known", tracked: p.stockTracked, available: readNullableNumber(p.qtyAvailable) },
  };
}
