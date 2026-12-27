/**
 * calc.ts (T-309): the mirror of the EP-058 server computation, with the AC examples of the server
 * tests (AC-021-6..-10, -51..-57, -62) and the client checks of Lưu (AC-021-63, -64, -75, -80).
 */
import { describe, it, expect } from "vitest";
import {
  changeAmount,
  checkDiscount,
  computeInvoice,
  effectivePaid,
  parseDigits,
  parsePercent,
  validateInvoice,
  type CalcLineInput,
  type Discount,
} from "@/features/sales-documents/calc";
import { initialInvoice, type PosInvoice, type PosLine } from "@/features/sales-documents/pos-state";

const line = (unitPrice: number, quantity = 1, discount: Discount | null = null): CalcLineInput => ({
  unitPrice,
  quantity,
  discount,
});
const pct = (value: number): Discount => ({ type: "percent", value });
const amt = (value: number): Discount => ({ type: "amount", value });

describe("line amounts (BR-072)", () => {
  it("Tiền hàng is price x quantity (AC-021-51)", () => {
    expect(computeInvoice([line(1_270_000, 3)], null).lines[0].goodsAmount).toBe(3_810_000);
  });

  it("a 10% line discount gives 100.000 and Thành tiền 900.000; 250.000 in đ gives 750.000 (AC-021-52)", () => {
    const a = computeInvoice([line(1_000_000, 1, pct(10))], null).lines[0];
    expect([a.lineDiscountAmount, a.lineAmount]).toEqual([100_000, 900_000]);
    const b = computeInvoice([line(1_000_000, 1, amt(250_000))], null).lines[0];
    expect([b.lineDiscountAmount, b.lineAmount]).toEqual([250_000, 750_000]);
  });

  it("accepts 100% and an amount equal to Tiền hàng, both giving Thành tiền 0 (AC-021-53)", () => {
    expect(computeInvoice([line(1_000_000, 1, pct(100))], null).lines[0].lineAmount).toBe(0);
    expect(computeInvoice([line(1_000_000, 1, amt(1_000_000))], null).lines[0].lineAmount).toBe(0);
  });

  it("refuses 1.000.001 đ, 101% and negative values (AC-021-53)", () => {
    expect(checkDiscount(amt(1_000_001), 1_000_000n)).toBe("amountRange");
    expect(checkDiscount(pct(101), 1_000_000n)).toBe("percentRange");
    expect(checkDiscount(amt(-1), 1_000_000n)).toBe("amountRange");
    expect(checkDiscount(pct(-1), 1_000_000n)).toBe("percentRange");
    expect(checkDiscount(pct(10.555), 1_000_000n)).toBe("percentDecimals");
    expect(checkDiscount(amt(10.5), 1_000_000n)).toBe("amountWhole");
    expect(checkDiscount(pct(10.55), 1_000_000n)).toBeNull();
  });

  it("rounds half away from zero: 10% of 999 is 100 and Thành tiền 899 (AC-021-54)", () => {
    const a = computeInvoice([line(999, 1, pct(10))], null).lines[0];
    expect([a.lineDiscountAmount, a.lineAmount]).toEqual([100, 899]);
  });

  it("a price of 0 is accepted", () => {
    expect(computeInvoice([line(0, 2)], null).totalAmount).toBe(0);
  });

  it("flags a line discount that no longer fits and shows it clamped", () => {
    const r = computeInvoice([line(100_000, 1, amt(250_000))], null);
    expect(r.lines[0].discountInvalid).toBe(true);
    expect(r.lines[0].lineAmount).toBe(0);
  });
});

describe("invoice discount and allocation (BR-073)", () => {
  it("10% and 100.000 đ both give Tổng thanh toán 900.000 as an amount (AC-021-55)", () => {
    const a = computeInvoice([line(1_000_000)], pct(10));
    const b = computeInvoice([line(1_000_000)], amt(100_000));
    expect([a.invoiceDiscountAmount, a.totalAmount]).toEqual([100_000, 900_000]);
    expect([b.invoiceDiscountAmount, b.totalAmount]).toEqual([100_000, 900_000]);
  });

  it("flags a discount above Tổng tiền or above 100% (AC-021-56)", () => {
    expect(computeInvoice([line(1_000_000)], amt(1_000_001)).invoiceDiscountInvalid).toBe(true);
    expect(computeInvoice([line(1_000_000)], pct(100.01)).invoiceDiscountInvalid).toBe(true);
    expect(computeInvoice([line(1_000_000)], amt(1_000_000)).invoiceDiscountInvalid).toBe(false);
  });

  it("splits 117.000 over 3.700.000 and 3.750.000 as 58.107 and 58.893 (AC-021-57, AC-021-8)", () => {
    const r = computeInvoice([line(3_700_000), line(3_750_000)], amt(117_000));
    expect(r.lines.map((l) => l.allocatedDiscountAmount)).toEqual([58_107, 58_893]);
    expect(r.lines.map((l) => l.payAmount)).toEqual([3_641_893, 3_691_107]);
    expect(r.totalAmount).toBe(7_333_000);
  });

  it("the allocation basis is Thành tiền, not Tiền hàng (OQ-302-1)", () => {
    // Thành tiền 1.000 and 3.000 (the first has a 1.000 discount on 2.000), discount 400.
    const r = computeInvoice([line(2_000, 1, amt(1_000)), line(3_000)], amt(400));
    expect(r.lines.map((l) => l.allocatedDiscountAmount)).toEqual([100, 300]);
  });

  it("gives a line with Thành tiền 0 no share and breaks the tie of the remainders by line number", () => {
    const r = computeInvoice([line(1_000), line(500, 1, pct(100)), line(1_000)], amt(101));
    expect(r.lines.map((l) => l.allocatedDiscountAmount)).toEqual([51, 0, 50]);
    expect(r.lines.reduce((s, l) => s + l.allocatedDiscountAmount, 0)).toBe(101);
  });

  it("gives zero lines no share when the others are split 10 and 30 (BR-073 v2)", () => {
    const r = computeInvoice([line(100), line(100, 1, pct(100)), line(300), line(50, 1, pct(100))], amt(40));
    expect(r.lines.map((l) => l.allocatedDiscountAmount)).toEqual([10, 0, 30, 0]);
  });

  const shares = (amounts: number[], d: number) =>
    computeInvoice(amounts.map((a) => line(a)), d === 0 ? null : amt(d)).lines.map((l) => l.allocatedDiscountAmount);

  it("a single line takes the whole discount and D = 0 gives 0 (AC-021-9)", () => {
    expect(shares([1_000_000], 150_000)).toEqual([150_000]);
    expect(shares([1_000_000], 0)).toEqual([0]);
  });

  it("splits 12.000 over 420.000 and 1.270.000 as 2.982 and 9.018 (AC-021-10)", () => {
    const r = computeInvoice([line(140_000, 3), line(1_270_000)], amt(12_000));
    expect(r.lines.map((l) => l.allocatedDiscountAmount)).toEqual([2_982, 9_018]);
    expect(r.totalAmount).toBe(1_678_000);
  });

  it("equal remainders go to the lower line numbers: 1,1,1,1 with 2 gives 1,1,0,0 (AC-021-116)", () => {
    expect(shares([1, 1, 1, 1], 2)).toEqual([1, 1, 0, 0]);
  });

  it("no remainder to hand out gives 1,1,1,1 with 4 (AC-021-117 a)", () => {
    expect(shares([1, 1, 1, 1], 4)).toEqual([1, 1, 1, 1]);
  });

  it("the largest remainder wins over the line number: 1,1,1000 with 3 gives 0,0,3 (AC-021-117 b)", () => {
    expect(shares([1, 1, 1_000], 3)).toEqual([0, 0, 3]);
  });

  it("a tie goes to the lower line number: 1,1,1 with 2 gives 1,1,0 (AC-021-118)", () => {
    expect(shares([1, 1, 1], 2)).toEqual([1, 1, 0]);
  });

  it("5 and 7 with 3 give 1 and 2 (AC-021-119)", () => {
    expect(shares([5, 7], 3)).toEqual([1, 2]);
  });

  it("exhaustive: shares in 0..line, sum = D, largest remainder first, ties by line number", () => {
    let cases = 0;
    const walk = (prefix: number[], n: number) => {
      if (prefix.length === n) {
        const S = prefix.reduce((a, b) => a + b, 0);
        for (let D = 0; D <= S; D++) {
          const got = shares(prefix, D);
          expect(got.reduce((a, b) => a + b, 0)).toBe(D);
          const r = prefix.map((a) => (D * a) % S);
          got.forEach((g, i) => {
            expect(g).toBeGreaterThanOrEqual(0);
            expect(g).toBeLessThanOrEqual(prefix[i]);
          });
          for (let i = 0; i < n; i++) {
            for (let j = 0; j < n; j++) {
              const floorI = Math.floor((D * prefix[i]) / S);
              const floorJ = Math.floor((D * prefix[j]) / S);
              if (got[i] === floorI + 1 && got[j] === floorJ) {
                expect(r[i] > r[j] || (r[i] === r[j] && i < j)).toBe(true);
              }
            }
          }
          cases++;
        }
        return;
      }
      for (let a = 0; a <= 5; a++) walk([...prefix, a], n);
    };
    for (let n = 1; n <= 4; n++) {
      const before = cases;
      walk([], n);
      expect(cases).toBeGreaterThan(before);
    }
  });

  it("the shares always sum to the invoice discount and the pay amounts to the total", () => {
    const r = computeInvoice([line(333), line(333), line(334, 3), line(1)], pct(33.33));
    expect(r.lines.reduce((s, l) => s + l.allocatedDiscountAmount, 0)).toBe(r.invoiceDiscountAmount);
    expect(r.lines.reduce((s, l) => s + l.payAmount, 0)).toBe(r.totalAmount);
  });

  it("never gives a negative share when many small lines are split (BR-073 v2, CHG-004)", () => {
    // 5 lines of 1 đ and an invoice discount of 3: v1 gave -1 on the last line, v2 gives 1,1,1,0,0.
    const r = computeInvoice([line(1), line(1), line(1), line(1), line(1)], amt(3));
    expect(r.lines.map((l) => l.allocatedDiscountAmount)).toEqual([1, 1, 1, 0, 0]);
    expect(r.lines.reduce((s, l) => s + l.allocatedDiscountAmount, 0)).toBe(3);
    expect(r.totalAmount).toBe(2);
  });

  it("an invoice without lines is all zeros (AC-021-60)", () => {
    const r = computeInvoice([], null);
    expect([r.subtotal, r.totalAmount]).toEqual([0, 0]);
  });

  it("Tổng thanh toán = Σ Thành tiền - invoice discount after a change of a line (AC-021-59)", () => {
    const r = computeInvoice([line(500_000, 2, pct(10)), line(200_000)], pct(5));
    expect(r.subtotal).toBe(900_000 + 200_000);
    expect(r.invoiceDiscountAmount).toBe(55_000);
    expect(r.totalAmount).toBe(r.subtotal - 55_000);
  });
});

describe("exactness", () => {
  it("marks amounts beyond the safe integers instead of showing wrong ones", () => {
    const r = computeInvoice([line(Number.MAX_SAFE_INTEGER, 999_999)], null);
    expect(r.exact).toBe(false);
    expect(computeInvoice([line(1_000_000_000, 999_999)], null).exact).toBe(true);
  });
});

describe("typed values", () => {
  it("parses digits only (AC-021-48, -50)", () => {
    expect(parseDigits("700000")).toBe(700_000);
    expect(parseDigits("0")).toBe(0);
    for (const bad of ["-1", "10.5", "abc", "", " ", "1e3"]) expect(parseDigits(bad)).toBeNull();
  });

  it("parses a percent with a comma or a dot and at most 2 decimals", () => {
    expect(parsePercent("10")).toBe(10);
    expect(parsePercent("10,5")).toBe(10.5);
    expect(parsePercent("10.55")).toBe(10.55);
    for (const bad of ["10.555", "-1", "abc", "1000", ""]) expect(parsePercent(bad)).toBeNull();
  });
});

describe("payment (BR-075)", () => {
  const inv = (over: Partial<PosInvoice>): Pick<PosInvoice, "paymentMethod" | "customerPaid"> => ({
    ...initialInvoice,
    ...over,
  });

  it("Tiền thừa is Khách thanh toán - Tổng thanh toán for cash, 0 when exact (AC-021-62)", () => {
    expect(changeAmount(inv({ customerPaid: 1_000_000 }), 900_000)).toBe(100_000);
    expect(changeAmount(inv({ customerPaid: 900_000 }), 900_000)).toBe(0);
    expect(changeAmount(inv({ customerPaid: 100 }), 900_000)).toBe(0);
  });

  it("another method gives no change", () => {
    expect(changeAmount(inv({ paymentMethod: "card", customerPaid: 1_000_000 }), 900_000)).toBe(0);
  });

  it("an empty field is nothing for cash and the total for the other methods", () => {
    expect(effectivePaid(inv({ customerPaid: null }), 900_000)).toBe(0);
    expect(effectivePaid(inv({ paymentMethod: "bankTransfer", customerPaid: null }), 900_000)).toBe(900_000);
  });
});

describe("validateInvoice (AC-021-63, -64, -75, -80)", () => {
  const productLine: PosLine = {
    productId: "p1",
    code: "SP1",
    name: "A",
    imageFileId: null,
    imageUrl: null,
    unitPrice: 900_000,
    vatRate: null,
    quantity: 1,
    stock: { status: "known", tracked: true, available: 5 },
    selected: false,
  };
  const base = (over: Partial<PosInvoice> = {}): PosInvoice => ({
    ...initialInvoice,
    lines: [productLine],
    salespersonUserId: "u1",
    customerPaid: 900_000,
    ...over,
  });
  const check = (i: PosInvoice) =>
    validateInvoice(
      i,
      computeInvoice(
        i.lines.map((l) => ({ unitPrice: l.unitPrice, quantity: l.quantity, discount: l.discount ?? null })),
        i.invoiceDiscount,
      ),
    );

  it("passes a valid cash sale and one with change", () => {
    expect(check(base())).toEqual({});
    expect(check(base({ customerPaid: 1_000_000 }))).toEqual({});
  });

  it("refuses cash of 899.999", () => {
    expect(check(base({ customerPaid: 899_999 })).customerPaid).toBe("paidShort");
  });

  it("refuses cash left empty", () => {
    expect(check(base({ customerPaid: null })).customerPaid).toBe("paidShort");
  });

  it("refuses a non-cash payment above the total and accepts the exact amount", () => {
    for (const paymentMethod of ["bankTransfer", "card", "other"] as const) {
      expect(check(base({ paymentMethod, customerPaid: 900_001 })).customerPaid).toBe("paidExact");
      expect(check(base({ paymentMethod, customerPaid: 900_000 }))).toEqual({});
    }
  });

  it("says that an invoice without lines is empty", () => {
    expect(check(base({ lines: [] })).lines).toBe("noLines");
  });

  it("asks for a salesperson", () => {
    expect(check(base({ salespersonUserId: null })).salespersonUserId).toBe("noSalesperson");
  });

  it("accepts a note of 500 characters and refuses 501", () => {
    expect(check(base({ note: "a".repeat(500) })).note).toBeUndefined();
    expect(check(base({ note: "a".repeat(501) })).note).toBe("noteTooLong");
  });

  it("refuses an invoice discount that no longer fits the total", () => {
    const i = base({ invoiceDiscount: amt(1_000_000) });
    expect(check(i).invoiceDiscount).toBe("discountOver");
  });
});
