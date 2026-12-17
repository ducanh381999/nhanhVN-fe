/**
 * Date and instant formatters — ADR-019.
 * Business time zone: Asia/Ho_Chi_Minh (UTC+07:00, no DST).
 */

export const BUSINESS_TZ = "Asia/Ho_Chi_Minh";

/**
 * businessToday — return the current business date as "YYYY-MM-DD".
 * Uses Intl.DateTimeFormat with en-CA locale which outputs ISO date format.
 */
export function businessToday(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: BUSINESS_TZ }).format(
    now,
  );
}

/**
 * addDays — pure calendar arithmetic on a "YYYY-MM-DD" date string.
 * Returns a new "YYYY-MM-DD" string n days from date.
 * Uses midnight UTC of the base date to avoid DST ambiguity.
 */
export function addDays(date: string, n: number): string {
  const [year, month, day] = date.split("-").map(Number);
  const d = new Date(Date.UTC(year, month - 1, day));
  d.setUTCDate(d.getUTCDate() + n);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(d.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${dd}`;
}

/** formatDayMonth — "YYYY-MM-DD" → "DD/MM", e.g. "14/12" */
export function formatDayMonth(date: string): string {
  const [, month, day] = date.split("-");
  return `${day}/${month}`;
}

/**
 * formatInstant — UTC ISO-8601 → "dd/MM/yyyy HH:mm" in the business time zone.
 */
export function formatInstant(iso: string): string {
  const date = new Date(iso);
  const dtf = new Intl.DateTimeFormat("vi-VN", {
    timeZone: BUSINESS_TZ,
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
  // vi-VN formats as "dd/MM/yyyy, HH:mm" — strip the comma
  return dtf.format(date).replace(",", "");
}
