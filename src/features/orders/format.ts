/**
 * Display formatting of the order list. Money and quantities use `sales-documents/format.ts` as they are.
 */
import { BUSINESS_TZ } from "@/lib/format/date";

const createdAtFormat = new Intl.DateTimeFormat("vi-VN", {
  timeZone: BUSINESS_TZ,
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

/**
 * UTC instant as dd/MM/yyyy HH:mm in Vietnam time (AC-023-59): 29/12/2026 17:36.
 * Built from parts: the locale pattern puts the time first in some ICU versions, and `hour12: false`
 * writes midnight as 24:00 in some of them.
 */
export function formatCreatedAt(iso: string): string {
  const p = Object.fromEntries(createdAtFormat.formatToParts(new Date(iso)).map((x) => [x.type, x.value]));
  return `${p.day}/${p.month}/${p.year} ${p.hour}:${p.minute}`;
}
