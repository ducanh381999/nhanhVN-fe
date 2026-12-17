/**
 * Number and money formatters.
 * ADR-016: money is an integer number of VND. Display only — no arithmetic.
 * All formatters use vi-VN locale.
 */

const vndFormatter = new Intl.NumberFormat("vi-VN", {
  style: "currency",
  currency: "VND",
  maximumFractionDigits: 0,
});

const qtyFormatter = new Intl.NumberFormat("vi-VN");

/**
 * toNumber — convert a value that may be a numeric string to a JS number.
 * Throws a RangeError when the result is not finite.
 * ADR-016: schema.d.ts emits integer | string for int64 fields; use this
 * before any display or arithmetic.
 */
export function toNumber(v: number | string): number {
  const n = typeof v === "string" ? Number(v) : v;
  if (!Number.isFinite(n)) {
    throw new RangeError(`toNumber: not a finite number: ${String(v)}`);
  }
  return n;
}

/** Format an integer VND amount for display, e.g. 189.000 ₫ */
export function formatVnd(v: number | string): string {
  return vndFormatter.format(toNumber(v));
}

/** Format a quantity with vi-VN digit grouping, e.g. 1.234 */
export function formatQty(v: number | string): string {
  return qtyFormatter.format(toNumber(v));
}

/** Format a percentage to at most 2 decimals, e.g. 12,5% */
export function formatPercent(v: number): string {
  return (
    new Intl.NumberFormat("vi-VN", {
      maximumFractionDigits: 2,
    }).format(v) + "%"
  );
}

/** Format a percentage with an explicit sign: +12,5% / -3% / 0% / "—" for null */
export function formatSignedPercent(v: number | null): string {
  if (v === null) return "—";
  if (v === 0) return "0%";
  const abs = new Intl.NumberFormat("vi-VN", {
    maximumFractionDigits: 2,
  }).format(Math.abs(v));
  return (v > 0 ? "+" : "-") + abs + "%";
}

/**
 * formatCompactVnd — compact Y-axis tick labels for revenue charts.
 * Rules (rounded to 1 decimal):
 *   >= 1_000_000_000  → "X,X tỷ"
 *   >= 1_000_000      → "X,X tr"
 *   otherwise         → "X N" (nghìn, thousands)
 */
export function formatCompactVnd(v: number | string): string {
  const n = toNumber(v);
  const compact = new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 1 });
  if (n >= 1_000_000_000) return compact.format(n / 1_000_000_000) + " tỷ";
  if (n >= 1_000_000) return compact.format(n / 1_000_000) + " tr";
  return compact.format(n / 1_000) + " N";
}
