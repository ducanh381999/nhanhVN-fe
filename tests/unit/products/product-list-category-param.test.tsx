/**
 * SCR-005 opened with ?categoryId= (AC-019-8, ADR-024 D-12). fetch is stubbed here only.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import React from "react";
import { renderWithProviders } from "../test-utils/render";
import { ProductListScreen } from "@/features/products/ProductListScreen";
import ProductsPage from "@/app/(protected)/products/page";

const ACTIVE = "0194b000-0000-7000-8000-0000000000a1";
const INACTIVE = "0194b000-0000-7000-8000-0000000000a2";

const json = (body: unknown) =>
  new Response(JSON.stringify(body), { status: 200, headers: { "Content-Type": "application/json" } });

let fetchMock: ReturnType<typeof vi.fn>;
const productUrls = () =>
  fetchMock.mock.calls.map((c) => String(c[0])).filter((u) => u.startsWith("/api/v1/products"));

beforeEach(() => {
  fetchMock = vi.fn(async (url: unknown) => {
    const u = String(url);
    if (u.startsWith("/api/v1/categories")) {
      return json({ items: [{ id: ACTIVE, code: "A", name: "Nước hoa", parentId: null }] });
    }
    if (u.startsWith("/api/v1/products")) {
      return json({ items: [], page: 1, pageSize: 20, totalCount: 0, depotId: null });
    }
    return json({ items: [] });
  });
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => {
  vi.unstubAllGlobals();
});

describe("ProductListScreen initialCategoryId", () => {
  it("applies the category filter to the select and the EP-007 call", async () => {
    renderWithProviders(<ProductListScreen initialCategoryId={ACTIVE} />);
    await waitFor(() => expect(productUrls().length).toBeGreaterThan(0));
    expect(new URL(productUrls()[0], "http://x").searchParams.get("categoryId")).toBe(ACTIVE);
    await waitFor(() => expect(screen.getByRole("combobox", { name: "Danh mục" })).toHaveValue(ACTIVE));
    expect(screen.queryByRole("option", { name: "Danh mục đã ngừng hoạt động" })).toBeNull();
  });

  it("shows a placeholder option when the id is not in the active category list", async () => {
    renderWithProviders(<ProductListScreen initialCategoryId={INACTIVE} />);
    const option = await screen.findByRole("option", { name: "Danh mục đã ngừng hoạt động" });
    expect(option).toHaveValue(INACTIVE);
    expect(screen.getByRole("combobox", { name: "Danh mục" })).toHaveValue(INACTIVE);
    expect(new URL(productUrls()[0], "http://x").searchParams.get("categoryId")).toBe(INACTIVE);
  });

  it("without the parameter nothing is filtered and no placeholder appears", async () => {
    renderWithProviders(<ProductListScreen />);
    await waitFor(() => expect(productUrls().length).toBeGreaterThan(0));
    expect(new URL(productUrls()[0], "http://x").searchParams.get("categoryId")).toBeNull();
    expect(screen.queryByRole("option", { name: "Danh mục đã ngừng hoạt động" })).toBeNull();
  });
});

describe("products page searchParams", () => {
  const initial = async (categoryId: string | string[] | undefined) => {
    const el = (await ProductsPage({ searchParams: Promise.resolve({ categoryId }) })) as React.ReactElement<{
      initialCategoryId?: string;
    }>;
    return el.props.initialCategoryId;
  };

  it("passes a valid uuid through", async () => {
    expect(await initial(ACTIVE)).toBe(ACTIVE);
  });

  it("ignores an invalid, repeated or missing value", async () => {
    expect(await initial("not-a-uuid")).toBeUndefined();
    expect(await initial(`${ACTIVE}' OR 1=1`)).toBeUndefined();
    expect(await initial([ACTIVE, INACTIVE])).toBeUndefined();
    expect(await initial(undefined)).toBeUndefined();
  });
});
