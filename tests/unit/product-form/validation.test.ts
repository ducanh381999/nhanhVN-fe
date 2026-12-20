/** SCR-026 client validation and request mapping (BR-040..BR-049, BR-056). */
import { describe, it, expect } from "vitest";
import {
  formatMoney,
  parseMoney,
  toFormValues,
  toWriteBody,
  validateProduct,
  type ProductFormValues,
} from "@/features/product-form/validation";
import { serializeProduct } from "@/features/product-form/product-write-api";

const values = (over: Partial<ProductFormValues> = {}): ProductFormValues => ({
  ...toFormValues(),
  name: "Gucci",
  ...over,
});

describe("validateProduct", () => {
  it("accepts the name alone", () => {
    expect(validateProduct(values(), "create")).toEqual({});
  });

  it.each([
    ["name", { name: "   " }],
    ["name", { name: "a".repeat(501) }],
    ["code", { code: "a".repeat(101) }],
    ["barcode", { barcode: "1".repeat(101) }],
    ["sellPrice", { sellPrice: "-1" }],
    ["sellPrice", { sellPrice: "1.5" }],
    ["purchasePrice", { purchasePrice: "abc" }],
    ["wholesalePrice", { wholesalePrice: "1000000000000000000" }],
    ["lengthCm", { lengthCm: "1.234" }],
    ["widthCm", { widthCm: "-2" }],
    ["weightGrams", { weightGrams: "2.5" }],
    ["weightGrams", { weightGrams: "10000000" }],
    ["openingStockQuantity", { openingStockQuantity: "-1", openingStockDepotId: "d1" }],
    ["openingStockDepotId", { openingStockQuantity: "12" }],
    ["tags", { tags: Array.from({ length: 21 }, (_, i) => `t${i}`) }],
    ["tags", { tagDraft: "a".repeat(101) }],
  ] as Array<[string, Partial<ProductFormValues>]>)("rejects invalid %s", (key, over) => {
    expect(validateProduct(values(over), "create")[key]).toBeTruthy();
  });

  it("accepts boundary values", () => {
    const ok = values({
      name: "a".repeat(500),
      code: "a".repeat(100),
      sellPrice: "999999999999999999",
      purchasePrice: "0",
      lengthCm: "10.5",
      weightGrams: "0",
      openingStockQuantity: "0",
      openingStockDepotId: "d1",
    });
    expect(validateProduct(ok, "create")).toEqual({});
  });

  it("requires Mã only when editing", () => {
    expect(validateProduct(values(), "edit").code).toBe("Vui lòng nhập mã sản phẩm.");
  });
});

describe("request mapping", () => {
  it("reads and formats grouped money", () => {
    expect(parseMoney("2.200.000")).toBe("2200000");
    expect(formatMoney("2200000")).toBe("2.200.000");
    expect(formatMoney("1.5")).toBe("1.5");
  });

  it("writes large prices as exact JSON integers", () => {
    const json = serializeProduct(toWriteBody(values({ sellPrice: "999999999999999999" }), "create"));
    expect(json).toContain('"sellPrice":999999999999999999,');
  });

  it("does not rewrite text that looks like a price field", () => {
    const name = '"sellPrice":"5"';
    const json = serializeProduct(toWriteBody(values({ name }), "create"));
    expect((JSON.parse(json) as { name: string }).name).toBe(name);
  });

  it("drops stock for a service and omits it when editing", () => {
    const service = values({ productType: "service", openingStockQuantity: "3", openingStockDepotId: "d1" });
    expect(toWriteBody(service, "create")).toMatchObject({ openingStockQuantity: null, openingStockDepotId: null });
    expect(toWriteBody(values({ code: "A" }), "edit")).not.toHaveProperty("openingStockQuantity");
  });
});
