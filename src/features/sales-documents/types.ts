/**
 * Sales-invoice types for EP-057 (sales-invoices contract v1, OpenAPI 1.8.0 snapshot, which holds
 * everything of 1.7.0). Aliases of the generated schema; amounts are integer VND and the contract
 * allows a digit string for int64, so they are read with `toNumber` before display.
 */
import type { components } from "@/lib/api/schema";

export type Amount = number | string;

export type UserRef = components["schemas"]["UserRefDto"];
export type SalesInvoiceCustomer = components["schemas"]["SalesInvoiceCustomerDto"];
export type SalesInvoiceLine = components["schemas"]["SalesInvoiceLineDto"];
export type SalesInvoice = components["schemas"]["SalesInvoiceDto"];
export type SalesInvoiceListPage = components["schemas"]["SalesInvoiceListResponse"];

/** `InvoiceStatus` of the contract: completed (order status 60) or cancelled (63). */
export const INVOICE_CANCELLED = "cancelled";

/** Query of EP-057 used by the list screen (the drawer filters are added with SCR-030). */
export interface SalesInvoiceListQuery {
  channel: string;
  page: number;
  pageSize: number;
  depotId?: string | null;
  from: string;
  to: string;
  number?: string;
  customer?: string;
  product?: string;
  /** Characteristic of the active tab (EP-057, OpenAPI 1.11.0); absent on a tab without one. */
  characteristic?: string;
}
