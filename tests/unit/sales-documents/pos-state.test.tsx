/**
 * The invoice reducer of SCR-031 (T-308): add, merge of a repeated product, delete, and the
 * per-line stock status loading / known / error (AC-021-43, -44, -86, -95).
 */
import { describe, it, expect } from "vitest";
import {
  goodsAmount,
  initialInvoice,
  isOverStock,
  posReducer,
  type PosLine,
  type PosProductInput,
} from "@/features/sales-documents/pos-state";

const product = (id: string, over: Partial<PosProductInput> = {}): PosProductInput => ({
  id,
  code: `SP-${id}`,
  name: `Sản phẩm ${id}`,
  imageFileId: null,
  imageUrl: null,
  unitPrice: 750_000,
  vatRate: 8,
  stock: { status: "known", tracked: true, available: 10 },
  ...over,
});

describe("posReducer", () => {
  it("adds a line with quantity 1 at the product price and VAT (AC-021-43)", () => {
    const s = posReducer(initialInvoice, { type: "addProduct", product: product("a") });
    expect(s.lines).toHaveLength(1);
    const line = s.lines[0];
    expect(line.quantity).toBe(1);
    expect(line.unitPrice).toBe(750_000);
    expect(line.vatRate).toBe(8);
    expect(goodsAmount(line)).toBe(750_000);
    expect(line.selected).toBe(false);
  });

  it("raises the quantity of the existing line for the same product (AC-021-44)", () => {
    let s = posReducer(initialInvoice, { type: "addProduct", product: product("a") });
    s = posReducer(s, { type: "addProduct", product: product("b") });
    s = posReducer(s, { type: "addProduct", product: product("a") });
    expect(s.lines.map((l) => [l.productId, l.quantity])).toEqual([
      ["a", 2],
      ["b", 1],
    ]);
  });

  it("deletes only the ticked lines", () => {
    let s = posReducer(initialInvoice, { type: "addProduct", product: product("a") });
    s = posReducer(s, { type: "addProduct", product: product("b") });
    s = posReducer(s, { type: "toggleSelected", productId: "a", selected: true });
    s = posReducer(s, { type: "removeSelected" });
    expect(s.lines.map((l) => l.productId)).toEqual(["b"]);
  });

  it("walks the stock status loading, known and error (AC-021-86)", () => {
    let s = posReducer(initialInvoice, { type: "addProduct", product: product("a") });
    s = posReducer(s, { type: "addProduct", product: product("b") });
    s = posReducer(s, { type: "stockLoading" });
    expect(s.lines.every((l) => l.stock.status === "loading")).toBe(true);

    s = posReducer(s, { type: "stockLoaded", items: [{ productId: "a", tracked: true, available: 4 }] });
    expect(s.lines[0].stock).toEqual({ status: "known", tracked: true, available: 4 });
    // A product the stock call did not return is unavailable, not "0".
    expect(s.lines[1].stock).toEqual({ status: "error" });

    s = posReducer(s, { type: "stockFailed" });
    expect(s.lines.every((l) => l.stock.status === "error")).toBe(true);
  });
});

describe("isOverStock (AC-021-86, -95)", () => {
  const line = (over: Partial<PosLine>): PosLine => ({
    ...posReducer(initialInvoice, { type: "addProduct", product: product("a") }).lines[0],
    ...over,
  });

  it("marks a tracked line above the stock, and one with no stock row (0)", () => {
    expect(isOverStock(line({ quantity: 11 }))).toBe(true);
    expect(isOverStock(line({ stock: { status: "known", tracked: true, available: 0 } }))).toBe(true);
  });

  it("does not mark a line at or below the stock", () => {
    expect(isOverStock(line({ quantity: 10 }))).toBe(false);
  });

  it("does not mark a service or a line whose stock is not known", () => {
    expect(isOverStock(line({ stock: { status: "known", tracked: false, available: null } }))).toBe(false);
    expect(isOverStock(line({ stock: { status: "loading" } }))).toBe(false);
    expect(isOverStock(line({ stock: { status: "error" } }))).toBe(false);
  });
});
