/**
 * SCR-024 category list: filters, columns, inline order, status, delete, bulk (AC-019-1..11, -29..41).
 * fetch is stubbed here only; payloads follow categories-api.md v1.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import React from "react";
import { renderWithProviders } from "../test-utils/render";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }),
}));

import { CategoryListScreen } from "@/features/categories/CategoryListScreen";
import type { CategoryListItem, CategoryListPage } from "@/features/categories/types";

const A = "0194b000-0000-7000-8000-00000000000a";
const B = "0194b000-0000-7000-8000-00000000000b";

const item = (o: Partial<CategoryListItem> = {}): CategoryListItem => ({
  id: A,
  code: "NHT",
  name: "Nước Hoa Test",
  parentId: null,
  status: "active",
  displayOrder: 3,
  imageFileId: null,
  iconFileId: null,
  productCount: 2405,
  ...o,
});

const page = (items: CategoryListItem[], totalCount = items.length): CategoryListPage => ({
  items,
  page: 1,
  pageSize: 50,
  totalCount,
});

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
const noContent = () => new Response(null, { status: 204 });

let fetchMock: ReturnType<typeof vi.fn>;
let listBody: () => CategoryListPage;
const calls = () => fetchMock.mock.calls.map((c) => ({ url: String(c[0]), init: (c[1] ?? {}) as RequestInit }));
const searchUrls = () => calls().filter((c) => c.url.includes("/api/v1/categories/search")).map((c) => c.url);
const writes = () => calls().filter((c) => c.init.method && c.init.method !== "GET");

beforeEach(() => {
  listBody = () => page([item(), item({ id: B, name: "Combo", code: "C1", status: "inactive", displayOrder: null, productCount: 0 })]);
  fetchMock = vi.fn(async (url: unknown, init?: RequestInit) => {
    const u = String(url);
    if (u.includes("/api/v1/depots")) return json({ items: [] });
    if (u.includes("/api/v1/categories/search")) return json(listBody());
    if (init?.method === "PATCH" || init?.method === "DELETE") return noContent();
    if (u.endsWith("/bulk-status")) return json({ updatedCount: 2 });
    if (u.endsWith("/bulk-delete")) return json({ deletedCount: 2 });
    return json({}, 404);
  });
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => {
  vi.unstubAllGlobals();
});

describe("CategoryListScreen list", () => {
  it("renders columns, links, formatted product count, blank for 0, status text and one tab", async () => {
    renderWithProviders(<CategoryListScreen />);
    const link = await screen.findByRole("link", { name: "Nước Hoa Test" });
    expect(link).toHaveAttribute("href", `/products/categories/${A}/edit`);
    for (const h of ["#", "Tên", "Mã", "Ảnh", "Icon", "Trạng thái", "Thứ tự", "Số SP"]) {
      expect(screen.getByRole("columnheader", { name: h })).toBeInTheDocument();
    }
    const row = link.closest("tr")!;
    expect(within(row).getByRole("link", { name: "2.405" })).toHaveAttribute("href", `/products?categoryId=${A}`);
    expect(within(row).getByText("1")).toBeInTheDocument();
    expect(within(row).getByRole("img", { name: "Hoạt động" })).toBeInTheDocument();
    const row2 = screen.getByRole("link", { name: "Combo" }).closest("tr")!;
    expect(within(row2).getByRole("img", { name: "Ngừng hoạt động" })).toBeInTheDocument();
    expect(within(row2).queryByRole("link", { name: /^\d/ })).toBeNull();
    expect(screen.getByRole("link", { name: "Thêm mới" })).toHaveAttribute("href", "/products/categories/new");
    expect(screen.getByRole("link", { name: "Danh mục sản phẩm" })).toHaveAttribute("aria-current", "page");
    expect(screen.queryByText("Danh mục nội bộ")).toBeNull();
    expect(screen.getByText("1 - 2 / 2")).toBeInTheDocument();
    expect(searchUrls()[0]).toContain("page=1&pageSize=50");
  });

  it("shows loading then the empty state with 0 / 0", async () => {
    listBody = () => page([]);
    renderWithProviders(<CategoryListScreen />);
    expect(document.querySelector("table[aria-busy='true']")).not.toBeNull();
    expect(await screen.findByText("Không có dữ liệu")).toBeInTheDocument();
    expect(screen.getByText("0 / 0")).toBeInTheDocument();
  });

  it("shows an error with retry", async () => {
    let first = true;
    fetchMock.mockImplementation(async (url: unknown) => {
      const u = String(url);
      if (u.includes("/api/v1/depots")) return json({ items: [] });
      if (first) {
        first = false;
        return json({ title: "x", status: 500, traceId: "tr1" }, 500);
      }
      return json(listBody());
    });
    renderWithProviders(<CategoryListScreen />);
    expect(await screen.findByText("Không tải được danh sách danh mục.")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Thử lại" }));
    expect(await screen.findByRole("link", { name: "Nước Hoa Test" })).toBeInTheDocument();
  });

  it("sends name and code filters and resets to page 1", async () => {
    listBody = () => page([item()], 120);
    renderWithProviders(<CategoryListScreen />);
    await screen.findByRole("link", { name: "Nước Hoa Test" });
    await userEvent.click(screen.getByRole("button", { name: "Trang sau" }));
    await waitFor(() => expect(searchUrls().some((u) => u.includes("page=2"))).toBe(true));
    await userEvent.type(screen.getByLabelText("Tên"), " nước ");
    await userEvent.type(screen.getByLabelText("Mã"), "NH");
    await userEvent.click(screen.getByRole("button", { name: "Lọc" }));
    await waitFor(() => {
      const last = new URL(searchUrls().at(-1)!, "http://x").searchParams;
      expect(Object.fromEntries(last)).toEqual({ name: "nước", code: "NH", page: "1", pageSize: "50" });
    });
  });
});

describe("DisplayOrderInput in the list", () => {
  const orderInput = () => screen.getByRole("textbox", { name: "Thứ tự Nước Hoa Test" });

  it("saves a changed valid value on Enter, announces Đã lưu and reloads", async () => {
    renderWithProviders(<CategoryListScreen />);
    await screen.findByRole("link", { name: "Nước Hoa Test" });
    await userEvent.clear(orderInput());
    await userEvent.type(orderInput(), "12{Enter}");
    await waitFor(() => expect(writes()).toHaveLength(1));
    expect(writes()[0].url).toBe(`/api/v1/categories/${A}/display-order`);
    expect(writes()[0].init.method).toBe("PATCH");
    expect(JSON.parse(String(writes()[0].init.body))).toEqual({ displayOrder: 12 });
    expect(await screen.findByText("Đã lưu")).toBeInTheDocument();
    await waitFor(() => expect(searchUrls().length).toBeGreaterThanOrEqual(2));
  });

  it("clearing the value sends null on blur", async () => {
    renderWithProviders(<CategoryListScreen />);
    await screen.findByRole("link", { name: "Nước Hoa Test" });
    await userEvent.clear(orderInput());
    await userEvent.tab();
    await waitFor(() => expect(writes()).toHaveLength(1));
    expect(JSON.parse(String(writes()[0].init.body))).toEqual({ displayOrder: null });
  });

  it.each(["abc", "-1", "1.5", "10000"])("rejects %s without a request and restores the value", async (bad) => {
    renderWithProviders(<CategoryListScreen />);
    await screen.findByRole("link", { name: "Nước Hoa Test" });
    await userEvent.clear(orderInput());
    await userEvent.type(orderInput(), `${bad}{Enter}`);
    expect(await screen.findByText("Thứ tự phải là số nguyên từ 0 đến 9999.")).toBeInTheDocument();
    expect(orderInput()).toHaveValue("3");
    expect(writes()).toHaveLength(0);
  });

  it.each(["abc", "-1", "1.5", "10000"])("rejects %s on blur without a request and restores the value", async (bad) => {
    renderWithProviders(<CategoryListScreen />);
    await screen.findByRole("link", { name: "Nước Hoa Test" });
    await userEvent.clear(orderInput());
    await userEvent.type(orderInput(), bad);
    await userEvent.tab();
    expect(await screen.findByText("Thứ tự phải là số nguyên từ 0 đến 9999.")).toBeInTheDocument();
    expect(orderInput()).toHaveValue("3");
    expect(writes()).toHaveLength(0);
  });

  it.each([
    ["0", 0],
    ["9999", 9999],
  ])("accepts the boundary value %s on Enter and sends it", async (text, expected) => {
    renderWithProviders(<CategoryListScreen />);
    await screen.findByRole("link", { name: "Nước Hoa Test" });
    await userEvent.clear(orderInput());
    await userEvent.type(orderInput(), `${text}{Enter}`);
    await waitFor(() => expect(writes()).toHaveLength(1));
    expect(JSON.parse(String(writes()[0].init.body))).toEqual({ displayOrder: expected });
    expect(screen.queryByText("Thứ tự phải là số nguyên từ 0 đến 9999.")).toBeNull();
  });

  it.each([
    ["0", 0],
    ["9999", 9999],
  ])("accepts the boundary value %s on blur and sends it", async (text, expected) => {
    renderWithProviders(<CategoryListScreen />);
    await screen.findByRole("link", { name: "Nước Hoa Test" });
    await userEvent.clear(orderInput());
    await userEvent.type(orderInput(), text);
    await userEvent.tab();
    await waitFor(() => expect(writes()).toHaveLength(1));
    expect(JSON.parse(String(writes()[0].init.body))).toEqual({ displayOrder: expected });
    expect(screen.queryByText("Thứ tự phải là số nguyên từ 0 đến 9999.")).toBeNull();
  });

  it("does not send a request when the value is unchanged", async () => {
    renderWithProviders(<CategoryListScreen />);
    await screen.findByRole("link", { name: "Nước Hoa Test" });
    await userEvent.click(orderInput());
    await userEvent.tab();
    expect(writes()).toHaveLength(0);
  });

  it("shows the server message and restores the previous value on error", async () => {
    fetchMock.mockImplementation(async (url: unknown, init?: RequestInit) => {
      const u = String(url);
      if (u.includes("/api/v1/depots")) return json({ items: [] });
      if (init?.method === "PATCH") {
        return json({ title: "Bad", status: 400, traceId: "t", errors: { displayOrder: ["Thứ tự phải là số nguyên từ 0 đến 9999."] } }, 400);
      }
      return json(listBody());
    });
    renderWithProviders(<CategoryListScreen />);
    await screen.findByRole("link", { name: "Nước Hoa Test" });
    await userEvent.clear(orderInput());
    await userEvent.type(orderInput(), "7{Enter}");
    expect(await screen.findByText("Thứ tự phải là số nguyên từ 0 đến 9999.")).toBeInTheDocument();
    expect(orderInput()).toHaveValue("3");
  });
});

describe("selection, bulk actions and row menu", () => {
  it("disables Thao tác with a hint until a row is ticked; header ticks the page", async () => {
    renderWithProviders(<CategoryListScreen />);
    await screen.findByRole("link", { name: "Nước Hoa Test" });
    const bulk = screen.getByRole("button", { name: "Thao tác" });
    expect(bulk).toBeDisabled();
    expect(screen.getByText("Chọn ít nhất một danh mục để thao tác.")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("checkbox", { name: "Chọn tất cả danh mục trên trang" }));
    expect(screen.getByRole("checkbox", { name: "Chọn Nước Hoa Test" })).toBeChecked();
    expect(screen.getByRole("checkbox", { name: "Chọn Combo" })).toBeChecked();
    expect(bulk).toBeEnabled();

    await userEvent.click(screen.getByRole("checkbox", { name: "Chọn tất cả danh mục trên trang" }));
    expect(screen.getByRole("checkbox", { name: "Chọn Combo" })).not.toBeChecked();
    expect(bulk).toBeDisabled();
  });

  it("bulk deactivate confirms with the count then calls EP-046 and clears the selection", async () => {
    renderWithProviders(<CategoryListScreen />);
    await screen.findByRole("link", { name: "Nước Hoa Test" });
    await userEvent.click(screen.getByRole("checkbox", { name: "Chọn tất cả danh mục trên trang" }));
    await userEvent.click(screen.getByRole("button", { name: "Thao tác" }));
    await userEvent.click(screen.getByRole("menuitem", { name: "Ngừng hoạt động" }));
    const dialog = screen.getByRole("dialog");
    expect(within(dialog).getByText(/2 danh mục đã chọn/)).toBeInTheDocument();
    await userEvent.click(within(dialog).getByRole("button", { name: "Ngừng hoạt động" }));
    await waitFor(() => expect(writes()).toHaveLength(1));
    expect(writes()[0].url).toBe("/api/v1/categories/bulk-status");
    expect(JSON.parse(String(writes()[0].init.body))).toEqual({ ids: [A, B], status: "inactive" });
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    await waitFor(() => expect(screen.getByRole("button", { name: "Thao tác" })).toBeDisabled());
  });

  it("bulk activate calls EP-046 without a dialog", async () => {
    renderWithProviders(<CategoryListScreen />);
    await screen.findByRole("link", { name: "Nước Hoa Test" });
    await userEvent.click(screen.getByRole("checkbox", { name: "Chọn Combo" }));
    await userEvent.click(screen.getByRole("button", { name: "Thao tác" }));
    await userEvent.click(screen.getByRole("menuitem", { name: "Kích hoạt" }));
    await waitFor(() => expect(writes()).toHaveLength(1));
    expect(JSON.parse(String(writes()[0].init.body))).toEqual({ ids: [B], status: "active" });
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("bulk delete confirms then calls EP-048", async () => {
    renderWithProviders(<CategoryListScreen />);
    await screen.findByRole("link", { name: "Nước Hoa Test" });
    await userEvent.click(screen.getByRole("checkbox", { name: "Chọn Combo" }));
    await userEvent.click(screen.getByRole("button", { name: "Thao tác" }));
    await userEvent.click(screen.getByRole("menuitem", { name: "Xóa" }));
    const dialog = screen.getByRole("dialog");
    expect(within(dialog).getByText(/1 danh mục đã chọn/)).toBeInTheDocument();
    await userEvent.click(within(dialog).getByRole("button", { name: "Xóa" }));
    await waitFor(() => expect(writes()).toHaveLength(1));
    expect(writes()[0].url).toBe("/api/v1/categories/bulk-delete");
    expect(JSON.parse(String(writes()[0].init.body))).toEqual({ ids: [B] });
  });

  it("row menu offers Sửa, Ngừng hoạt động and Xóa for an active row, Kích hoạt for an inactive one", async () => {
    renderWithProviders(<CategoryListScreen />);
    await screen.findByRole("link", { name: "Nước Hoa Test" });
    await userEvent.click(screen.getByRole("button", { name: "Thao tác Nước Hoa Test" }));
    expect(screen.getByRole("menuitem", { name: "Sửa" })).toHaveAttribute("href", `/products/categories/${A}/edit`);
    expect(screen.getByRole("menuitem", { name: "Ngừng hoạt động" })).toBeInTheDocument();
    expect(screen.getByRole("menuitem", { name: "Xóa" })).toBeInTheDocument();
    await userEvent.keyboard("{Escape}");

    await userEvent.click(screen.getByRole("button", { name: "Thao tác Combo" }));
    expect(screen.getByRole("menuitem", { name: "Kích hoạt" })).toBeInTheDocument();
    expect(screen.queryByRole("menuitem", { name: "Ngừng hoạt động" })).toBeNull();
  });

  it("row Ngừng hoạt động asks for confirmation then calls EP-045", async () => {
    renderWithProviders(<CategoryListScreen />);
    await screen.findByRole("link", { name: "Nước Hoa Test" });
    await userEvent.click(screen.getByRole("button", { name: "Thao tác Nước Hoa Test" }));
    await userEvent.click(screen.getByRole("menuitem", { name: "Ngừng hoạt động" }));
    expect(writes()).toHaveLength(0);
    await userEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Ngừng hoạt động" }));
    await waitFor(() => expect(writes()).toHaveLength(1));
    expect(writes()[0].url).toBe(`/api/v1/categories/${A}/status`);
    expect(JSON.parse(String(writes()[0].init.body))).toEqual({ status: "inactive" });
  });

  it("row Kích hoạt calls EP-045 directly", async () => {
    renderWithProviders(<CategoryListScreen />);
    await screen.findByRole("link", { name: "Combo" });
    await userEvent.click(screen.getByRole("button", { name: "Thao tác Combo" }));
    await userEvent.click(screen.getByRole("menuitem", { name: "Kích hoạt" }));
    await waitFor(() => expect(writes()).toHaveLength(1));
    expect(writes()[0].url).toBe(`/api/v1/categories/${B}/status`);
    expect(JSON.parse(String(writes()[0].init.body))).toEqual({ status: "active" });
  });

  it("shows one line per blocked category and the hint when delete is refused (409)", async () => {
    fetchMock.mockImplementation(async (url: unknown, init?: RequestInit) => {
      const u = String(url);
      if (u.includes("/api/v1/depots")) return json({ items: [] });
      if (init?.method === "DELETE") {
        return json(
          {
            type: "t", title: "Conflict", status: 409, instance: "i", traceId: "tr",
            detail: "x",
            blocked: [
              { id: A, name: "Nước Hoa Test", code: "NHT", productCount: 3, childCount: 2 },
              { id: B, name: "Combo", code: "C1", productCount: 0, childCount: 1 },
            ],
          },
          409,
        );
      }
      return json(listBody());
    });
    renderWithProviders(<CategoryListScreen />);
    await screen.findByRole("link", { name: "Nước Hoa Test" });
    await userEvent.click(screen.getByRole("button", { name: "Thao tác Nước Hoa Test" }));
    await userEvent.click(screen.getByRole("menuitem", { name: "Xóa" }));
    await userEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Xóa" }));
    expect(await screen.findByText("Nước Hoa Test: đang có 3 sản phẩm và 2 danh mục con")).toBeInTheDocument();
    expect(screen.getByText("Combo: đang có 1 danh mục con")).toBeInTheDocument();
    expect(screen.getByText('Hãy dùng "Ngừng hoạt động" thay vì xóa.')).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});
