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
}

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
  return {
    ...f,
    number: f.number.trim(),
    customer: f.customer.trim().slice(0, 100),
    product: f.product.trim().slice(0, 100),
  };
}

export function toListQuery(
  config: Pick<SalesChannelConfig, "channel">,
  f: SalesInvoiceFilterState,
  depotId: string | null,
  page: number,
): SalesInvoiceListQuery {
  return {
    channel: config.channel,
    page,
    pageSize: PAGE_SIZE,
    depotId,
    from: f.from,
    to: f.to,
    number: f.number,
    customer: f.customer,
    product: f.product,
  };
}
