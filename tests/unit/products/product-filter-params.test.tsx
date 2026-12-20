/**
 * SCR-028: what each drawer control sends to EP-007 (AC-020-67..77). Matching the rows is
 * the server's job and is not asserted here.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import React from "react";
import { renderWithProviders } from "../test-utils/render";
import { listItem, page, PARENT_ID, PRODUCT_ID, stubProductApi } from "../test-utils/product-api";
import { ProductListScreen } from "@/features/products/ProductListScreen";

let api: ReturnType<typeof stubProductApi>;
beforeEach(() => {
  api = stubProductApi();
});
afterEach(() => vi.unstubAllGlobals());

const PAGING = { page: "1", pageSize: "20" };
type User = ReturnType<typeof userEvent.setup>;

async function open() {
  const user = userEvent.setup();
  renderWithProviders(<ProductListScreen />);
  await waitFor(() => expect(api.calls("GET", "/api/v1/products")).toHaveLength(1));
  await user.click(screen.getByRole("button", { name: "Lọc" }));
  return { user, drawer: screen.getByRole("dialog") };
}

const field = (drawer: HTMLElement, label: string) =>
  within(drawer).getByLabelText(label, { selector: "input, select" });

async function pick(user: User, drawer: HTMLElement, label: string, option: string) {
  const picker = within(drawer).getByRole("combobox", { name: label });
  await waitFor(() => expect(picker).toBeEnabled());
  await user.click(picker);
  await user.click(within(drawer).getByRole("option", { name: option }));
}

async function apply(user: User, drawer: HTMLElement) {
  await user.click(within(drawer).getByRole("button", { name: "Lọc" }));
  await waitFor(() => expect(api.calls("GET", "/api/v1/products")).toHaveLength(2));
}

describe("Drawer filter parameters", () => {
  it.each([
    ["ID", "id", PRODUCT_ID],
    ["ID từ API", "apiId", "API-77"],
    ["ID cha", "parentId", PARENT_ID],
  ])("sends %s and shows the empty state when nothing matches (AC-020-67)", async (label, param, value) => {
    const { user, drawer } = await open();
    await user.type(field(drawer, label), value);
    await apply(user, drawer);
    expect(api.listParams()).toEqual({ ...PAGING, [param]: value });
    expect(await screen.findByText(/Không tìm thấy sản phẩm/)).toBeInTheDocument();
    expect(screen.getByText("0 / 0")).toBeInTheDocument();
  });

  it.each([
    ["Cha con", "Cha", { parentChildMode: "parent" }],
    ["Cha con", "Con", { parentChildMode: "child" }],
    ["Cha con", "Tất cả", {}],
    ["Trạng thái tồn", "Còn hàng", { inventoryStatus: "inStock" }],
    ["Trạng thái tồn", "Hết hàng", { inventoryStatus: "outOfStock" }],
    ["Trạng thái bán", "Đang bán", { isActive: "true" }],
    ["Trạng thái bán", "Ngừng bán", { isActive: "false" }],
  ])("maps %s = %s (AC-020-41, -69, -70)", async (label, option, params) => {
    const { user, drawer } = await open();
    await user.selectOptions(field(drawer, label), option);
    await apply(user, drawer);
    expect(api.listParams()).toEqual({ ...PAGING, ...params });
  });

  it.each([
    ["both bounds", "5", "20", { qtyFrom: "5", qtyTo: "20" }],
    ["only Tồn từ", "5", "", { qtyFrom: "5" }],
    ["only Tồn đến", "", "20", { qtyTo: "20" }],
  ])("sends the stock range with %s (AC-020-71)", async (_, from, to, params) => {
    const { user, drawer } = await open();
    if (from) await user.type(field(drawer, "Tồn từ"), from);
    if (to) await user.type(field(drawer, "Tồn đến"), to);
    await apply(user, drawer);
    expect(api.listParams()).toEqual({ ...PAGING, ...params });
  });

  it.each(["Giá bán", "Giá vốn"])("sends both price bounds for %s (AC-020-72)", async (selector) => {
    const { user, drawer } = await open();
    await user.selectOptions(field(drawer, "Giá"), selector);
    await user.type(field(drawer, "Giá từ"), "1000000");
    await user.type(field(drawer, "Giá đến"), "3000000");
    await apply(user, drawer);
    expect(api.listParams()).toEqual({
      ...PAGING,
      priceField: selector === "Giá bán" ? "sellPrice" : "costPrice",
      priceFrom: "1000000",
      priceTo: "3000000",
    });
  });

  it.each([
    [">=", { weightFrom: "0.25" }],
    ["<=", { weightTo: "0.25" }],
    ["=", { weightFrom: "0.25", weightTo: "0.25" }],
  ])("sends the weight operator %s in kg, bound included (AC-020-74)", async (operator, params) => {
    const { user, drawer } = await open();
    await user.selectOptions(within(drawer).getByLabelText("Điều kiện cân nặng"), operator);
    await user.type(field(drawer, "Cân nặng (gam)"), "250");
    await apply(user, drawer);
    expect(api.listParams()).toEqual({ ...PAGING, ...params });
  });

  it(
    "sends all chosen filters together, from page 1, with the matching counter (AC-020-68, -76, -77)",
    async () => {
      api.routes["GET /api/v1/products"] = (url) =>
        url.searchParams.has("tag")
          ? page([listItem({ id: "1" }), listItem({ id: "2" }), listItem({ id: "3" })])
          : page([listItem()], 40);
      const user = userEvent.setup();
      renderWithProviders(<ProductListScreen />);
      await screen.findByText("1 - 20 / 40");
      await user.click(screen.getByRole("button", { name: "Trang sau" }));
      await screen.findByText("21 - 40 / 40");
      await user.click(screen.getByRole("button", { name: "Lọc" }));
      const drawer = screen.getByRole("dialog");

      await pick(user, drawer, "Danh mục", "Nước hoa");
      await pick(user, drawer, "Thương hiệu", "Gucci");
      await pick(user, drawer, "Nhà cung cấp", "Thùy Ngân");
      await user.selectOptions(field(drawer, "Loại"), "Combo");
      await user.selectOptions(field(drawer, "Trạng thái bán"), "Đang bán");
      await user.type(field(drawer, "Nhãn"), "Sale");
      await user.click(within(drawer).getByRole("button", { name: "Lọc" }));

      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      expect(await screen.findByText("1 - 3 / 3")).toBeInTheDocument();
      expect(api.listParams()).toEqual({
        ...PAGING,
        categoryId: "c1",
        brandId: "b1",
        supplierId: "s1",
        productType: "combo",
        isActive: "true",
        tag: "Sale",
      });
    },
    15_000,
  );
});
