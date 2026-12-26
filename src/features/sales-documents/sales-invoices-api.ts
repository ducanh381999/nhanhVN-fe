/**
 * Sales-invoice API calls: EP-057 (sales-invoices contract v1, OpenAPI 1.7.0).
 */
import type { ApiClient } from "@/lib/api/client";
import { buildQuery } from "@/lib/api/query";
import type { SalesInvoiceListPage, SalesInvoiceListQuery } from "./types";

export function listSalesInvoices(
  client: ApiClient,
  query: SalesInvoiceListQuery,
): Promise<SalesInvoiceListPage> {
  const qs = buildQuery({ ...query });
  return client.request<SalesInvoiceListPage>(`/api/v1/sales-invoices${qs}`);
}
