/**
 * Filter state: EP-007 mapping (products-api v3) and BR-054 checks.
 */
import { describe, it, expect } from "vitest";
import {
  EMPTY_FILTERS,
  toProductQuery,
  validateFilters,
  type ProductFilterState,
} from "@/features/products/filter-state";

const ID = "0193b8a4-7c1e-7a2b-9f00-1c2d3e4f5a6b";
const make = (change: Partial<ProductFilterState>): ProductFilterState => ({ ...EMPTY_FILTERS, ...change });
const defined = (f: Partial<ProductFilterState>) =>
  JSON.parse(JSON.stringify(toProductQuery(make(f)))) as Record<string, unknown>;

describe("toProductQuery", () => {
  it("sends nothing for the empty state", () => {
    expect(defined({})).toEqual({});
  });

  it("maps every supported field (AC-020-66..76)", () => {
    expect(
      defined({
        q: " flora ",
        id: ID,
        apiId: "A1",
        parentId: ID,
        categoryId: "c",
        brandId: "b",
        supplierId: "s",
        parentChildMode: "child",
        productType: "service",
        saleStatus: "false",
        inventoryStatus: "inStock",
        qtyFrom: "5",
        qtyTo: "20",
        priceFrom: "1000000",
        priceTo: "3000000",
        createdFrom: "2026-01-01",
        createdTo: "2026-01-31",
        tag: "Sale",
        weightGrams: "250",
      }),
    ).toEqual({
      q: "flora",
      id: ID,
      apiId: "A1",
      parentId: ID,
      categoryId: "c",
      brandId: "b",
      supplierId: "s",
      parentChildMode: "child",
      productType: "service",
      isActive: false,
      inventoryStatus: "inStock",
      qtyFrom: 5,
      qtyTo: 20,
      priceField: "sellPrice",
      priceFrom: 1000000,
      priceTo: 3000000,
      createdFrom: "2026-01-01",
      createdTo: "2026-01-31",
      tag: "Sale",
      weightFrom: 0.25,
    });
  });

  it("converts grams to kg per operator (AC-020-74)", () => {
    expect(defined({ weightOperator: ">=", weightGrams: "1500" })).toEqual({ weightFrom: 1.5 });
    expect(defined({ weightOperator: "<=", weightGrams: "1500" })).toEqual({ weightTo: 1.5 });
    expect(defined({ weightOperator: "=", weightGrams: "1500" })).toEqual({ weightFrom: 1.5, weightTo: 1.5 });
  });

  it("returns null for an id that is not a uuid (AC-020-67)", () => {
    expect(toProductQuery(make({ id: "123" }))).toBeNull();
    expect(toProductQuery(make({ parentId: "abc" }))).toBeNull();
  });
});

describe("validateFilters (BR-054, AC-020-75)", () => {
  it("accepts open and equal ranges", () => {
    expect(validateFilters(make({ qtyFrom: "5", priceTo: "0", createdFrom: "2026-01-01" }))).toEqual({});
    expect(validateFilters(make({ qtyFrom: "-3", qtyTo: "-3", weightGrams: "0" }))).toEqual({});
  });

  it.each([
    ["qty", { qtyFrom: "20", qtyTo: "5" }],
    ["qty", { qtyFrom: "1.5" }],
    ["qty", { qtyTo: "2147483648" }],
    ["price", { priceFrom: "10", priceTo: "9" }],
    ["price", { priceFrom: "-1" }],
    ["created", { createdFrom: "2026-02-01", createdTo: "2026-01-01" }],
    ["weight", { weightGrams: "-1" }],
    ["weight", { weightGrams: "1.5" }],
  ] as const)("rejects an invalid %s range: %o", (range, change) => {
    expect(Object.keys(validateFilters(make(change)))).toEqual([range]);
  });

  it("limits Ngày tạo to 366 days, both ends counted", () => {
    expect(validateFilters(make({ createdFrom: "2024-01-01", createdTo: "2024-12-31" }))).toEqual({});
    expect(validateFilters(make({ createdFrom: "2024-01-01", createdTo: "2025-01-01" })).created).toBeDefined();
  });
});
