/**
 * Quick-filter state of the invoice list and its validation (BR-062, BR-063).
 * The server stays the authority; these checks only save a round trip.
 */
import { addDays, businessToday } from "@/lib/format/date";
import type { SalesChannelConfig } from "./channel";
import type { SalesInvoiceListQuery } from "./types";

export interface SalesInvoiceFilterState {
  number: string;
  customer: string;
  product: string;
  /** Business dates, "YYYY-MM-DD". */
  from: string;
  to: string;
  /**
   * Drawer filters (SCR-030, BR-064). Optional on purpose: absent means "not applied", so the
   * default state and the quick-filter tests keep their five keys. Blank is never sent.
   */
  categoryId?: string;
  customerTag?: string;
  companyName?: string;
  taxCode?: string;
  createdByUserId?: string;
  salespersonUserId?: string;
  note?: string;
}

/** The EP-057 query: the quick-filter query plus the drawer parameters. */
export type SalesInvoiceQuery = SalesInvoiceListQuery &
  Pick<
    SalesInvoiceFilterState,
    "categoryId" | "customerTag" | "companyName" | "taxCode" | "createdByUserId" | "salespersonUserId" | "note"
  >;

/** Server limits of the trimmed drawer text filters (EP-057). */
const DRAWER_TEXT_LIMITS = { customerTag: 50, companyName: 200, taxCode: 20, note: 100 } as const;

export interface FilterErrors {
  number?: string;
  range?: string;
}

export const PAGE_SIZE = 50;
/** Longest accepted range in days, both ends counted (EP-057 of the sales-invoices contract). */
export const MAX_RANGE_DAYS = 366;
const MAX_NUMBER = "9223372036854775807";
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

/** Default: today minus 10 days to today, both days included (BR-062). */
export function defaultFilterState(today: string = businessToday()): SalesInvoiceFilterState {
  return { number: "", customer: "", product: "", from: addDays(today, -10), to: today };
}

function dayNumber(date: string): number {
  const [y, m, d] = date.split("-").map(Number);
  return Date.UTC(y, m - 1, d) / 86_400_000;
}

function numberIsValid(value: string): boolean {
  if (!/^\d+$/.test(value)) return false;
  const digits = value.replace(/^0+(?=\d)/, "");
  if (digits === "0") return false;
  if (digits.length !== MAX_NUMBER.length) return digits.length < MAX_NUMBER.length;
  return digits <= MAX_NUMBER;
}

export function validateFilters(f: SalesInvoiceFilterState): FilterErrors {
  const errors: FilterErrors = {};
  if (!ISO_DATE.test(f.from) || !ISO_DATE.test(f.to)) {
    errors.range = "Chọn ngày bắt đầu và ngày kết thúc.";
  } else if (dayNumber(f.from) > dayNumber(f.to)) {
    errors.range = "Ngày bắt đầu không được sau ngày kết thúc.";
  } else if (dayNumber(f.to) - dayNumber(f.from) + 1 > MAX_RANGE_DAYS) {
    errors.range = `Khoảng thời gian không quá ${MAX_RANGE_DAYS} ngày.`;
  }
  const number = f.number.trim();
  if (number !== "" && !numberIsValid(number)) {
    errors.number = "ID chỉ gồm chữ số, từ 1 trở lên.";
  }
  return errors;
}

/** Trim the text filters and cut them to the server limit (1..100). */
export function normalizeFilters(f: SalesInvoiceFilterState): SalesInvoiceFilterState {
  const out: SalesInvoiceFilterState = {
    ...f,
    number: f.number.trim(),
    customer: f.customer.trim().slice(0, 100),
    product: f.product.trim().slice(0, 100),
  };
  for (const [key, limit] of Object.entries(DRAWER_TEXT_LIMITS) as [keyof typeof DRAWER_TEXT_LIMITS, number][]) {
    if (f[key] !== undefined) out[key] = f[key].trim().slice(0, limit);
  }
  return out;
}

export function toListQuery(
  config: Pick<SalesChannelConfig, "channel">,
  f: SalesInvoiceFilterState,
  depotId: string | null,
  page: number,
  /** From the active tab, not from the filter state; only a tab that has one passes it. */
  characteristic?: string,
): SalesInvoiceQuery {
  return {
    characteristic,
    channel: config.channel,
    page,
    pageSize: PAGE_SIZE,
    depotId,
    from: f.from,
    to: f.to,
    number: f.number,
    customer: f.customer,
    product: f.product,
    categoryId: f.categoryId,
    customerTag: f.customerTag,
    companyName: f.companyName,
    taxCode: f.taxCode,
    createdByUserId: f.createdByUserId,
    salespersonUserId: f.salespersonUserId,
    note: f.note,
  };
}
