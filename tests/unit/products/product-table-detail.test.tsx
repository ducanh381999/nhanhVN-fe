/** ProductTable name link and row image (T-228; AC-020-3, -32, -34). */
import { describe, it, expect, vi, afterEach } from "vitest";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import React from "react";
import { renderWithProviders } from "../test-utils/render";
import { ProductTable } from "@/features/products/ProductTable";
import type { ProductListItem } from "@/features/products/types";

const item = (overrides: Partial<ProductListItem>): ProductListItem =>
  ({
    id: "p1",
    code: "SKU-001",
    name: "Flora",
    barcode: null,
    imageUrl: null,
    imageFileId: null,
    costPrice: 1,
    sellPrice: 2,
    isActive: true,
    brandName: null,
    qtyAvailable: 1,
    ...overrides,
  }) as ProductListItem;

const renderTable = (row: ProductListItem, onOpenDetail = vi.fn()) => {
  const view = renderWithProviders(
    <ProductTable status="success" items={[row]} error={null} onRetry={vi.fn()} onOpenDetail={onOpenDetail} />,
  );
  return { ...view, onOpenDetail };
};

afterEach(() => vi.unstubAllGlobals());

describe("ProductTable name link and row image", () => {
  it("links the name to the detail address and opens it in place", async () => {
    const { onOpenDetail } = renderTable(item({}));
    const link = screen.getByRole("link", { name: "Flora" });
    expect(link).toHaveAttribute("href", "/products/p1");
    await userEvent.click(link);
    expect(onOpenDetail).toHaveBeenCalledWith("p1");
  });

  it("shows no image element when the product has none", () => {
    const { container } = renderTable(item({}));
    expect(container.querySelector("img")).toBeNull();
  });

  it("shows a legacy image address", () => {
    const { container } = renderTable(item({ imageUrl: "https://example.test/a.png" }));
    expect(container.querySelector("img")).toHaveAttribute("src", "https://example.test/a.png");
  });

  it("shows a stored image fetched with the token (EP-056)", async () => {
    const fetchMock = vi.fn(async () => new Response("x", { headers: { "Content-Type": "image/png" } }));
    vi.stubGlobal("fetch", fetchMock);
    URL.createObjectURL = vi.fn(() => "blob:row");
    const { container } = renderTable(item({ imageFileId: "row-file" }));
    await vi.waitFor(() => expect(container.querySelector("img")).toHaveAttribute("src", "blob:row"));
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining("/api/v1/product-files/row-file"),
      expect.anything(),
    );
  });
});
