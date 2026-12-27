/**
 * Display formatting of the sales-document screens. Built on lib/format (ADR-030 D-6).
 */
import { BUSINESS_TZ } from "@/lib/format/date";
import { formatPercent, formatQty } from "@/lib/format/number";
import type { Amount } from "./types";

/** An integer VND amount with dot grouping and no currency sign: 7.333.000. */
export function formatAmount(v: Amount): string {
  return formatQty(v);
}

/** The invoice discount share: 1,57% (comma, at most 2 decimals). */
export function formatDiscountPercent(v: number | string): string {
  return formatPercent(Number(v));
}

const dayMonthTime = new Intl.DateTimeFormat("vi-VN", {
  timeZone: BUSINESS_TZ,
  day: "2-digit",
  month: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

/** UTC instant as dd/MM HH:mm in Vietnam time: 25/12 17:27. */
export function formatDayMonthTime(iso: string): string {
  // Parts, not the locale pattern: the order of date and time differs between ICU versions.
  const p = Object.fromEntries(dayMonthTime.formatToParts(new Date(iso)).map((x) => [x.type, x.value]));
  return `${p.day}/${p.month} ${p.hour}:${p.minute}`;
}

/** Business date "YYYY-MM-DD" as dd/MM/yyyy. */
export function formatBusinessDate(date: string): string {
  const [y, m, d] = date.split("-");
  return `${d}/${m}/${y}`;
}
