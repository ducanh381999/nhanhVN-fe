/**
 * Amounts of one invoice on SCR-031: a pure mirror of the server computation of EP-058
 * (sales-invoices contract "Server computation" steps 1..4; BR-067, BR-072, BR-073 v2; ADR-016, ADR-030).
 * The server stays the authority: the screen sends `expectedTotalAmount` and a mismatch gives
 * `422 totalMismatch` (AC-021-84). Every rounding is half away from zero to whole VND.
 *
 * The arithmetic runs in BigInt so that a price times a quantity cannot lose precision before it
 * is compared; the result is read back as numbers and `exact` says whether every figure is a safe
 * integer (otherwise Lưu is refused with "Số tiền quá lớn").
 */
import { businessToday } from "@/lib/format/date";
import type { PaymentPolicy, PosInvoice } from "./pos-state";

export type DiscountType = "amount" | "percent";

/** A discount as typed: a whole-VND amount or a percent with at most 2 decimals. */
export interface Discount {
  type: DiscountType;
  value: number;
}

export const MAX_QUANTITY = 999_999;
export const MAX_NOTE_LENGTH = 500;

export interface CalcLineInput {
  /** `null` (no price) counts as 0; the save is blocked separately (`validateInvoice`). */
  unitPrice: number | null;
  quantity: number;
  discount: Discount | null;
}

export interface CalcLine {
  /** Tiền hàng = unitPrice x quantity (BR-072). */
  goodsAmount: number;
  lineDiscountAmount: number;
  /** Thành tiền = goodsAmount - lineDiscountAmount. */
  lineAmount: number;
  /** This line's share of the invoice discount (BR-067, BR-073); 0 without one. */
  allocatedDiscountAmount: number;
  /** Thanh toán of the line = lineAmount - allocatedDiscountAmount. */
  payAmount: number;
  /** The stored line discount no longer fits (for example the price was lowered below an amount). */
  discountInvalid: boolean;
}

export interface CalcResult {
  lines: CalcLine[];
  /** Σ goodsAmount. */
  goodsTotal: number;
  lineDiscountTotal: number;
  /** Tổng tiền = Σ lineAmount. */
  subtotal: number;
  invoiceDiscountAmount: number;
  invoiceDiscountInvalid: boolean;
  /** Tổng thanh toán = subtotal - invoiceDiscountAmount. */
  totalAmount: number;
  /** Every figure is a safe integer. */
  exact: boolean;
}

export type DiscountProblem = "percentRange" | "percentDecimals" | "amountWhole" | "amountRange";

/** The same checks as the server `CheckDiscount`; null when the discount is valid for `base`. */
export function checkDiscount(d: Discount, base: bigint): DiscountProblem | null {
  const v = d.value;
  if (!Number.isFinite(v)) return d.type === "percent" ? "percentRange" : "amountWhole";
  if (d.type === "percent") {
    if (v < 0 || v > 100) return "percentRange";
    if (Math.abs(v * 100 - Math.round(v * 100)) > 1e-9) return "percentDecimals";
    return null;
  }
  if (!Number.isInteger(v)) return "amountWhole";
  if (v < 0 || BigInt(v) > base) return "amountRange";
  return null;
}

/** numerator / denominator rounded half away from zero (both non-negative here). */
function roundDiv(numerator: bigint, denominator: bigint): bigint {
  return (2n * numerator + denominator) / (2n * denominator);
}

function discountAmount(base: bigint, d: Discount | null): { amount: bigint; invalid: boolean } {
  if (d === null) return { amount: 0n, invalid: false };
  const problem = checkDiscount(d, base);
  if (problem === null) {
    if (d.type === "amount") return { amount: BigInt(d.value), invalid: false };
    return { amount: roundDiv(base * BigInt(Math.round(d.value * 100)), 10_000n), invalid: false };
  }
  // Shown clamped so the screen stays readable; `invalid` blocks the save.
  if (d.type === "amount" && Number.isInteger(d.value) && d.value > 0) return { amount: base, invalid: true };
  return { amount: 0n, invalid: true };
}

const SAFE = BigInt(Number.MAX_SAFE_INTEGER);

export function computeInvoice(lines: CalcLineInput[], invoiceDiscount: Discount | null): CalcResult {
  const n = lines.length;
  const goods: bigint[] = [];
  const lineDiscount: bigint[] = [];
  const lineAmount: bigint[] = [];
  const lineInvalid: boolean[] = [];
  let goodsTotal = 0n;
  let lineDiscountTotal = 0n;
  let subtotal = 0n;

  // Step 1: per line.
  for (const l of lines) {
    const g = BigInt(l.unitPrice ?? 0) * BigInt(l.quantity);
    const d = discountAmount(g, l.discount);
    goods.push(g);
    lineDiscount.push(d.amount);
    lineAmount.push(g - d.amount);
    lineInvalid.push(d.invalid);
    goodsTotal += g;
    lineDiscountTotal += d.amount;
    subtotal += g - d.amount;
  }

  // Step 2: invoice discount on the subtotal.
  const inv = discountAmount(subtotal, invoiceDiscount);

  // Step 3 (BR-073 v2): largest remainder. q = (D x A) / S, r = (D x A) % S, R = D - sum(q);
  // lines ordered by r descending then index ascending; the first R lines get +1.
  const allocated: bigint[] = new Array<bigint>(n).fill(0n);
  if (inv.amount > 0n && subtotal > 0n) {
    const rem: bigint[] = new Array<bigint>(n).fill(0n);
    let given = 0n;
    for (let i = 0; i < n; i++) {
      const product = inv.amount * lineAmount[i];
      allocated[i] = product / subtotal;
      rem[i] = product % subtotal;
      given += allocated[i];
    }
    const order = Array.from({ length: n }, (_, i) => i).sort((a, b) =>
      rem[a] === rem[b] ? a - b : rem[a] > rem[b] ? -1 : 1,
    );
    const extra = inv.amount - given;
    for (let k = 0n; k < extra; k++) allocated[order[Number(k)]] += 1n;
  }

  // Step 4: total.
  const total = subtotal - inv.amount;

  let exact = true;
  const num = (b: bigint): number => {
    if (b > SAFE || b < -SAFE) exact = false;
    return Number(b);
  };

  const result: CalcLine[] = lines.map((_, i) => ({
    goodsAmount: num(goods[i]),
    lineDiscountAmount: num(lineDiscount[i]),
    lineAmount: num(lineAmount[i]),
    allocatedDiscountAmount: num(allocated[i]),
    payAmount: num(lineAmount[i] - allocated[i]),
    discountInvalid: lineInvalid[i],
  }));

  return {
    lines: result,
    goodsTotal: num(goodsTotal),
    lineDiscountTotal: num(lineDiscountTotal),
    subtotal: num(subtotal),
    invoiceDiscountAmount: num(inv.amount),
    invoiceDiscountInvalid: inv.invalid,
    totalAmount: num(total),
    exact,
  };
}

/** Whole non-negative number typed as digits only ("10.5", "-1", "abc" and "" give null). */
export function parseDigits(text: string): number | null {
  const t = text.trim();
  if (!/^\d+$/.test(t)) return null;
  const n = Number(t);
  return Number.isSafeInteger(n) ? n : null;
}

/** A percent typed with up to 2 decimals and a comma or a dot (ASSUMPTION of the handoff); else null. */
export function parsePercent(text: string): number | null {
  const t = text.trim();
  if (!/^\d{1,3}([.,]\d{1,2})?$/.test(t)) return null;
  return Number(t.replace(",", "."));
}

/**
 * What the customer hands over. "full" (default): cash defaults to nothing and a non-cash method
 * to the total. "partial" (wholesale, AC-022-53): an empty field is 0 for every method.
 */
export function effectivePaid(
  invoice: Pick<PosInvoice, "paymentMethod" | "customerPaid">,
  total: number,
  policy: PaymentPolicy = "full",
): number {
  if (invoice.customerPaid !== null) return invoice.customerPaid;
  if (policy === "partial") return 0;
  return invoice.paymentMethod === "cash" ? 0 : total;
}

/** Tiền thừa (BR-075, BR-106): only a cash sale gives change, never negative. */
export function changeAmount(
  invoice: Pick<PosInvoice, "paymentMethod" | "customerPaid">,
  total: number,
  policy: PaymentPolicy = "full",
): number {
  if (invoice.paymentMethod !== "cash") return 0;
  return Math.max(0, effectivePaid(invoice, total, policy) - total);
}

/** Còn nợ of a "partial" policy: what is still owed, never negative (AC-022-58). */
export function balanceAmount(
  invoice: Pick<PosInvoice, "paymentMethod" | "customerPaid">,
  total: number,
): number {
  return Math.max(0, total - effectivePaid(invoice, total, "partial"));
}

export type SaveErrorCode =
  | "noLines"
  | "noSalesperson"
  | "noteTooLong"
  | "paidShort"
  | "paidExact"
  | "tooLarge"
  | "discountOver"
  | "priceMissing"
  | "needCustomer"
  | "paidOver"
  | "contractNumberTooLong"
  | "contractDateFuture"
  | "contractDateInvalid";

export interface SaveErrors {
  lines?: SaveErrorCode;
  salespersonUserId?: SaveErrorCode;
  note?: SaveErrorCode;
  customerPaid?: SaveErrorCode;
  invoiceDiscount?: SaveErrorCode;
  /** A line discount no longer fits its Tiền hàng. */
  lineDiscount?: SaveErrorCode;
  amount?: SaveErrorCode;
  /** Product ids of the lines without a price (AC-022-38). */
  missingPrice?: string[];
  /** A balance with no customer (AC-022-48). */
  customerId?: SaveErrorCode;
  contractNumber?: SaveErrorCode;
  contractDate?: SaveErrorCode;
}

export const MAX_CONTRACT_NUMBER_LENGTH = 100;

export interface ValidateOptions {
  /** Default "full". */
  paymentPolicy?: PaymentPolicy;
  /** Check Số PO - Hợp đồng and Ngày ký hợp đồng. */
  contractFields?: boolean;
  /** Business date `yyyy-MM-dd` (Vietnam); default today. */
  today?: string;
}

/** Client-side checks run when Lưu is pressed; the server repeats all of them (AC-021-63, -64, -75, -80, AC-022-38..50). */
export function validateInvoice(invoice: PosInvoice, calc: CalcResult, options: ValidateOptions = {}): SaveErrors {
  const policy = options.paymentPolicy ?? "full";
  const errors: SaveErrors = {};
  if (invoice.lines.length === 0) errors.lines = "noLines";
  if (!invoice.salespersonUserId) errors.salespersonUserId = "noSalesperson";
  if (invoice.note.trim().length > MAX_NOTE_LENGTH) errors.note = "noteTooLong";
  if (!calc.exact) errors.amount = "tooLarge";
  if (calc.invoiceDiscountInvalid) errors.invoiceDiscount = "discountOver";
  if (calc.lines.some((l) => l.discountInvalid)) errors.lineDiscount = "discountOver";

  // A blank price is never replaced by another price field; `0` is a price (AC-022-38).
  const missing = invoice.lines.filter((l) => l.unitPrice === null).map((l) => l.productId);
  if (missing.length > 0) errors.missingPrice = missing;

  if (invoice.lines.length > 0) {
    const paid = effectivePaid(invoice, calc.totalAmount, policy);
    if (policy === "partial") {
      if (invoice.paymentMethod !== "cash" && paid > calc.totalAmount) errors.customerPaid = "paidOver";
      else if (paid < calc.totalAmount && invoice.customer.loaded === null) errors.customerId = "needCustomer";
    } else if (invoice.paymentMethod === "cash") {
      if (paid < calc.totalAmount) errors.customerPaid = "paidShort";
    } else if (paid !== calc.totalAmount) {
      errors.customerPaid = "paidExact";
    }
  }

  if (options.contractFields) {
    if (invoice.contractNumber.trim().length > MAX_CONTRACT_NUMBER_LENGTH) errors.contractNumber = "contractNumberTooLong";
    if (invoice.contractDateBad) errors.contractDate = "contractDateInvalid";
    else if (invoice.contractDate !== "" && invoice.contractDate > (options.today ?? businessToday())) {
      errors.contractDate = "contractDateFuture";
    }
  }
  return errors;
}
