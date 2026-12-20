/** Display formats of SCR-027 (NFR-020-6). Display only, no money arithmetic. */
import { formatMoney } from "@/features/product-form/validation";
import { BUSINESS_TZ } from "@/lib/format/date";
import { formatQty } from "@/lib/format/number";

/** 2200000 → "2.200.000"; unset → "". A digit string is grouped as text, so no digit is lost. */
export function formatAmount(value: number | string | null): string {
  if (value === null) return "";
  return typeof value === "string" ? formatMoney(value) : formatQty(value);
}

const marginFormatter = new Intl.NumberFormat("vi-VN", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** Server margin (BR-045) → "37,14%"; null → null, so nothing is shown (AC-020-56). */
export function formatMargin(value: number | string | null): string | null {
  return value === null ? null : `${marginFormatter.format(Number(value))}%`;
}

const createdFormatter = new Intl.DateTimeFormat("en-GB", {
  timeZone: BUSINESS_TZ,
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

/**
 * "dd/MM/yyyy HH:mm" in Vietnam time (AC-020-52). Built from parts because the order of date
 * and time in a locale's combined format depends on the ICU version.
 */
export function formatCreatedAt(iso: string): string {
  const parts = Object.fromEntries(createdFormatter.formatToParts(new Date(iso)).map((p) => [p.type, p.value]));
  return `${parts.day}/${parts.month}/${parts.year} ${parts.hour}:${parts.minute}`;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const isProductId = (id: string): boolean => UUID.test(id);
