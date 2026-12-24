/**
 * SCR-028 filter drawer (AC-020-4, AC-020-65..84). fetch is stubbed here only.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import React from "react";
import { renderWithProviders } from "../test-utils/render";
import { ProductListScreen } from "@/features/products/ProductListScreen";

const DEPOT = "0193b8a4-0000-7000-8000-000000000002";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

let fetchMock: ReturnType<typeof vi.fn>;
let failSuppliers = false;

const productUrls = () =>
  fetchMock.mock.calls
    .map((c) => new URL(String(c[0]), "http://x"))
    .filter((u) => u.pathname === "/api/v1/products");
const lastParams = () => Object.fromEntries(productUrls().at(-1)!.searchParams);

beforeEach(() => {
  failSuppliers = false;
  fetchMock = vi.fn(async (url: unknown) => {
    const path = new URL(String(url), "http://x").pathname;
    if (path === "/api/v1/products") {
      return json({ items: [], page: 1, pageSize: 20, totalCount: 0, depotId: null });
    }
    if (path === "/api/v1/depots") {
      return json({ items: [{ id: DEPOT, code: "CG", name: "Cầu Giấy", type: "store" }] });
    }
    if (path === "/api/v1/categories") {
      return json({ items: [{ id: "cat-1", code: "A", name: "Nước hoa", parentId: null }] });
    }
    if (path === "/api/v1/brands") {
      return json({ items: [{ id: "brand-1", code: "G", name: "Gucci" }] });
    }
    if (path === "/api/v1/suppliers") {
      return failSuppliers
        ? json({ status: 500 }, 500)
        : json({ items: [{ id: "sup-1", code: "S", name: "Công ty A" }] });
    }
    return json({ items: [] });
  });
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => {
  vi.unstubAllGlobals();
});

async function open() {
  const user = userEvent.setup();
  renderWithProviders(<ProductListScreen />);
  await waitFor(() => expect(productUrls()).toHaveLength(1));
  const opener = screen.getByRole("button", { name: "Lọc" });
  await user.click(opener);
  return { user, opener, drawer: screen.getByRole("dialog", { name: "Bộ lọc sản phẩm" }) };
}

const submit = (drawer: HTMLElement) => within(drawer).getByRole("button", { name: "Lọc" });

describe("ProductFilterDrawer", () => {
  it("opens with all fields and tabs, without reloading the list (AC-020-4, -65)", async () => {
    const { drawer } = await open();
    const d = within(drawer);
    expect(d.getByRole("tab", { name: "Tất cả bộ lọc" })).toHaveAttribute("aria-selected", "true");
    expect(d.getByRole("tab", { name: /Bộ lọc hay dùng/ })).toBeDisabled();
    for (const label of [
      "Cửa hàng", "ID", "Tên, mã sản phẩm", "Danh mục", "Tồn", "Danh mục nội bộ", "ID từ API",
      "Tồn theo SP cha", "IMEI", "ID cha", "Tồn từ", "Tồn đến", "Ngày tạo từ", "Ngày tạo đến",
      "Cha con", "Trạng thái tồn", "Thương hiệu", "Loại", "Nhà cung cấp", "Nhãn", "Giá",
      "Đặc điểm", "Tag website", "Giá từ", "Giá đến", "Trạng thái bán", "Cân nặng (gam)",
    ]) {
      expect(d.getByLabelText(label, { selector: "input, select" })).toBeInTheDocument();
    }
    expect(d.getByLabelText("Giá", { selector: "select" })).toHaveValue("sellPrice");
    expect(d.getByLabelText("Tên, mã sản phẩm")).toHaveFocus();
    expect(productUrls()).toHaveLength(1);
  });

  it.each([
    ["inside the panel", (drawer: HTMLElement) => drawer],
    // The drawer sits in a portal now (T-261), so its parent is <body>, which is inert. The backdrop is the overlay.
    ["on the backdrop", () => document.querySelector<HTMLElement>('[data-slot="dialog-overlay"]')!],
  ])("keeps the Tab trap and Esc after a blank click %s (BUG-011, AC-020-89)", async (_, blank) => {
    const { user, opener, drawer } = await open();
    const first = within(drawer).getByRole("tab", { name: "Tất cả bộ lọc" });
    const last = within(drawer).getByRole("button", { name: "Xóa bộ lọc" });

    await user.click(blank(drawer));
    await user.tab();
    expect(first).toHaveFocus();

    await user.click(blank(drawer));
    await user.tab({ shift: true });
    expect(last).toHaveFocus();

    await user.click(blank(drawer));
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(opener).toHaveFocus();
  });

  it("lets an open option list consume the first Esc (AC-020-89)", async () => {
    const { user, drawer } = await open();
    const brand = within(drawer).getByRole("combobox", { name: "Thương hiệu" });
    await waitFor(() => expect(brand).toBeEnabled());
    await user.click(brand);
    expect(brand).toHaveAttribute("aria-expanded", "true");

    await user.keyboard("{Escape}");
    expect(brand).toHaveAttribute("aria-expanded", "false");
    expect(drawer).toBeInTheDocument();

    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("disables unsupported fields with a hint (AC-020-82)", async () => {
    const { drawer } = await open();
    for (const label of ["Danh mục nội bộ", "IMEI", "Tồn theo SP cha", "Đặc điểm", "Tag website"]) {
      const field = within(drawer).getByLabelText(label);
      expect(field).toBeDisabled();
      expect(field).toHaveAccessibleDescription("Chưa hỗ trợ");
    }
  });

  it("applies the draft, closes and keeps inline controls in step (AC-020-77, -79, -80)", async () => {
    const { user, opener, drawer } = await open();
    await user.type(within(drawer).getByLabelText("Tên, mã sản phẩm"), "flora");
    await user.click(within(drawer).getByRole("combobox", { name: "Thương hiệu" }));
    await user.click(within(drawer).getByRole("option", { name: "Gucci" }));
    await user.selectOptions(within(drawer).getByLabelText("Cha con"), "parent");
    expect(productUrls()).toHaveLength(1);
    await user.click(submit(drawer));

    expect(screen.queryByRole("dialog")).toBeNull();
    expect(opener).toHaveFocus();
    await waitFor(() => expect(productUrls()).toHaveLength(2));
    expect(lastParams()).toEqual({
      q: "flora", brandId: "brand-1", parentChildMode: "parent", page: "1", pageSize: "20",
    });
    expect(screen.getByRole("searchbox")).toHaveValue("flora");
    expect(screen.getByRole("combobox", { name: "Thương hiệu" })).toHaveValue("brand-1");
    expect(await screen.findByText("0 / 0")).toBeInTheDocument();
  });

  it("starts from inline values and discards unapplied input on close (AC-020-79, -80)", async () => {
    const user = userEvent.setup();
    renderWithProviders(<ProductListScreen />);
    await screen.findByRole("option", { name: "Nước hoa" });
    await user.selectOptions(screen.getByRole("combobox", { name: "Danh mục" }), "cat-1");
    await user.click(screen.getByRole("button", { name: "Lọc" }));
    let drawer = screen.getByRole("dialog");
    expect(within(drawer).getByRole("combobox", { name: "Danh mục" })).toHaveValue("Nước hoa");

    await user.type(within(drawer).getByLabelText("ID từ API"), "X1");
    await user.click(within(drawer).getByRole("button", { name: "Đóng bộ lọc" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    await user.click(screen.getByRole("button", { name: "Lọc" }));
    drawer = screen.getByRole("dialog");
    expect(within(drawer).getByLabelText("ID từ API")).toHaveValue("");
    expect(productUrls().some((u) => u.searchParams.has("apiId"))).toBe(false);

    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("'Xóa bộ lọc' clears the fields and reloads unfiltered (AC-020-78)", async () => {
    const { user, drawer } = await open();
    await user.type(within(drawer).getByLabelText("Nhãn"), "Sale");
    await user.click(submit(drawer));
    await waitFor(() => expect(lastParams().tag).toBe("Sale"));

    await user.click(screen.getByRole("button", { name: "Lọc" }));
    const again = screen.getByRole("dialog");
    expect(within(again).getByLabelText("Nhãn")).toHaveValue("Sale");
    await user.click(within(again).getByRole("button", { name: "Xóa bộ lọc" }));
    expect(within(again).getByLabelText("Nhãn")).toHaveValue("");
    await waitFor(() => expect(lastParams()).toEqual({ page: "1", pageSize: "20" }));
  });

  it("keeps the drawer open and the list unchanged on an invalid range (AC-020-75)", async () => {
    const { user, drawer } = await open();
    await user.type(within(drawer).getByLabelText("Tồn từ"), "20");
    await user.type(within(drawer).getByLabelText("Tồn đến"), "5");
    await user.click(submit(drawer));
    expect(within(drawer).getByRole("alert")).toHaveTextContent("Tồn từ không được lớn hơn Tồn đến.");
    expect(productUrls()).toHaveLength(1);
  });

  it("shows the empty state without a request for a non-uuid ID (AC-020-67)", async () => {
    const { user, drawer } = await open();
    await user.type(within(drawer).getByLabelText("ID"), "abc");
    await user.click(submit(drawer));
    expect(await screen.findByText(/Không tìm thấy sản phẩm/)).toBeInTheDocument();
    expect(screen.getByText("0 / 0")).toBeInTheDocument();
    expect(productUrls()).toHaveLength(1);
  });

  it("'Cửa hàng' sets the shared store scope (AC-020-81)", async () => {
    const { user, drawer } = await open();
    await user.selectOptions(within(drawer).getByLabelText("Cửa hàng"), DEPOT);
    await user.click(submit(drawer));
    await waitFor(() => expect(lastParams().depotId).toBe(DEPOT));
  });

  it("disables only the selector whose list failed (AC-020-84)", async () => {
    failSuppliers = true;
    const { drawer } = await open();
    const d = within(drawer);
    expect(await d.findByRole("alert")).toHaveTextContent("Không tải được danh sách.");
    expect(d.getByRole("combobox", { name: "Nhà cung cấp" })).toBeDisabled();
    expect(d.getByRole("combobox", { name: "Thương hiệu" })).not.toBeDisabled();
    expect(submit(drawer)).not.toBeDisabled();
  });
});
