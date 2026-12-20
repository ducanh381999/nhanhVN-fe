/** BUG-012, F-155 and F-157 (AC-020-18, AC-020-45). `fetch` is stubbed here only. */
import { describe, it, expect, vi, afterEach } from "vitest";
import { fireEvent, screen } from "@testing-library/react";
import React from "react";
import { renderWithProviders } from "../test-utils/render";
import { productDetail, listItem, PRODUCT_ID } from "../test-utils/product-api";
import { createApiClient } from "@/lib/api/client";
import { getProduct } from "@/features/product-detail/product-detail-api";
import { formatAmount } from "@/features/product-detail/format";
import { ProductImageField } from "@/features/product-form/ProductImageField";
import { serializeProduct } from "@/features/product-form/product-write-api";
import { toFormValues, toWriteBody, validateProduct } from "@/features/product-form/validation";
import { parseExactMoney } from "@/features/products/exact-money";
import { EMPTY_FILTERS, toProductQuery, validateFilters } from "@/features/products/filter-state";
import { listProducts } from "@/features/products/products-api";
import { ProductTable } from "@/features/products/ProductTable";

const MAX = "999999999999999999";
const GROUPED = "999.999.999.999.999.999";
const client = createApiClient({ baseUrl: "" });

/** Writes the amounts as JSON integers, as the server does. */
function stubBody(value: unknown) {
  const body = JSON.stringify(value).replace(/"(\d{16,})"/g, "$1");
  vi.stubGlobal("fetch", vi.fn(async () => new Response(body, { status: 200 })));
}

afterEach(() => vi.unstubAllGlobals());

describe("amounts above 2^53 (BUG-012)", () => {
  it("keeps every digit from EP-008 through display and save", async () => {
    stubBody(productDetail({ sellPrice: MAX, purchasePrice: MAX, wholesalePrice: "9007199254740993" }));
    const detail = await getProduct(client, PRODUCT_ID);

    expect(detail.sellPrice).toBe(MAX);
    expect(formatAmount(detail.sellPrice)).toBe(GROUPED);

    const values = toFormValues(detail);
    expect(validateProduct(values, "edit")).toEqual({});
    const sent = serializeProduct(toWriteBody(values, "edit"));
    expect(sent).toContain(`"sellPrice":${MAX}`);
    expect(sent).toContain(`"purchasePrice":${MAX}`);
    expect(sent).toContain('"wholesalePrice":9007199254740993');
  });

  it("leaves safe amounts and text that looks like a price field unchanged", () => {
    const source = { name: '"sellPrice":9999999999999999', sellPrice: 9007199254740991, costPrice: 0 };
    expect(parseExactMoney(JSON.stringify(source))).toEqual(source);
  });

  it("shows the exact list prices", async () => {
    stubBody({ items: [listItem({ sellPrice: MAX })], page: 1, pageSize: 20, totalCount: 1, depotId: null });
    const list = await listProducts(client, {});
    renderWithProviders(<ProductTable status="success" items={list.items} error={null} onRetry={vi.fn()} />);
    expect(screen.getByText((text) => text.startsWith(GROUPED))).toBeInTheDocument();
  });

  it("reports the server error of a failed read", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(JSON.stringify({ title: "Not found" }), { status: 404 })),
    );
    await expect(getProduct(client, PRODUCT_ID)).rejects.toMatchObject({ status: 404 });
  });

  it("accepts the price filter up to the contract maximum and sends it exactly", () => {
    const filters = { ...EMPTY_FILTERS, priceFrom: "9007199254740992", priceTo: "9007199254740993" };
    expect(validateFilters(filters)).toEqual({});
    expect(toProductQuery(filters)).toMatchObject({ priceFrom: "9007199254740992", priceTo: "9007199254740993" });
    expect(validateFilters({ ...filters, priceFrom: filters.priceTo, priceTo: filters.priceFrom }).price).toBeDefined();
    expect(validateFilters({ ...EMPTY_FILTERS, priceTo: MAX })).toEqual({});
    expect(validateFilters({ ...EMPTY_FILTERS, priceTo: `1${"0".repeat(18)}` }).price).toBeDefined();
  });
});

describe("form nits", () => {
  it("uses the server text for an over-long unit (F-155)", () => {
    const values = { ...toFormValues(), name: "Flora", unit: "a".repeat(51) };
    expect(validateProduct(values, "create").unit).toBe("Đơn vị tối đa 50 ký tự.");
  });

  it("replaces a preview that fails to load with the placeholder (F-157)", () => {
    renderWithProviders(
      <ProductImageField fileId={null} imageUrl="https://example.invalid/a.jpg" onChange={vi.fn()} onUploadingChange={vi.fn()} />,
    );
    fireEvent.error(screen.getByRole("img", { name: "Ảnh sản phẩm đã chọn" }));
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
    expect(screen.getByText("Chưa xem được ảnh")).toBeInTheDocument();
  });
});
