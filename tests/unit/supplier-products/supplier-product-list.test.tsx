/**
 * SCR-022 supplier-product list: filters, table, row delete, bulk delete
 * (AC-018-23..29, AC-018-42, AC-018-43). fetch is stubbed here only;
 * payloads follow suppliers-api.md v1.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import React from "react";
import { renderWithProviders } from "../test-utils/render";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }),
}));

import { SupplierProductListScreen } from "@/features/supplier-products/SupplierProductListScreen";
import type {
  SupplierProductListItem,
  SupplierProductListPage,
} from "@/features/supplier-products/types";

const link = (o: Partial<SupplierProductListItem> = {}): SupplierProductListItem => ({
  id: "l1",
  supplierId: "s1",
  supplierName: "Công ty A",
  supplierCode: "NCC01",
  productId: "p1",
  productCode: "E08S03EDP",
  productBarcode: "8936000000017",
  productName: "Nước hoa E08 50ml",
  createdAt: "2026-12-18T03:00:00.000Z",
  ...o,
});

const page = (items: SupplierProductListItem[], totalCount = items.length): SupplierProductListPage => ({
  items,
  page: 1,
  pageSize: 50,
  totalCount,
});

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

let fetchMock: ReturnType<typeof vi.fn>;
const listUrls = () =>
  fetchMock.mock.calls.map((c) => String(c[0])).filter((u) => u.includes("/api/v1/supplier-products?"));
const writes = () =>
  fetchMock.mock.calls.filter((c) => (c[1] as RequestInit | undefined)?.method);

beforeEach(() => {
  fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => vi.unstubAllGlobals());

describe("SupplierProductListScreen", () => {
  it("renders tabs, columns, blank cells and the add link", async () => {
    fetchMock.mockImplementation(async () =>
      json(page([link(), link({ id: "l2", productId: "p2", productCode: "X2", productBarcode: null, supplierCode: null })])),
    );
    renderWithProviders(<SupplierProductListScreen />);
    expect(await screen.findByText("E08S03EDP")).toBeInTheDocument();
    for (const h of ["Nhà cung cấp", "Mã SP", "Mã vạch", "Tên SP", "Lô hàng", "Mã NCC", "Mã sản phẩm NCC"]) {
      expect(screen.getByRole("columnheader", { name: h })).toBeInTheDocument();
    }
    expect(screen.getByRole("link", { name: "Sản phẩm nhà cung cấp" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: "Thêm mới" })).toHaveAttribute("href", "/products/supplier-products/new");
    const row2 = screen.getByText("X2").closest("tr")!;
    const cells = within(row2).getAllByRole("cell");
    // checkbox, supplier, code, barcode, name, lô hàng, mã NCC, mã SP NCC, actions
    expect(cells[3]).toHaveTextContent("");
    expect(cells[5]).toHaveTextContent("");
    expect(cells[6]).toHaveTextContent("");
    expect(cells[7]).toHaveTextContent("");
    expect(screen.getByText("1 - 2 / 2")).toBeInTheDocument();
  });

  it("shows loading, empty and error states", async () => {
    fetchMock.mockImplementationOnce(async () => json(page([])));
    renderWithProviders(<SupplierProductListScreen />);
    expect(document.querySelector("table[aria-busy='true']")).not.toBeNull();
    expect(await screen.findByText("Không tìm thấy sản phẩm nhà cung cấp")).toBeInTheDocument();
  });

  it("shows an error with retry", async () => {
    fetchMock.mockImplementationOnce(async () => json({ title: "x", status: 500, traceId: "tr1" }, 500));
    fetchMock.mockImplementation(async () => json(page([link()])));
    renderWithProviders(<SupplierProductListScreen />);
    expect(await screen.findByText("Không tải được danh sách sản phẩm nhà cung cấp.")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Thử lại" }));
    expect(await screen.findByText("E08S03EDP")).toBeInTheDocument();
  });

  it("sends only default paging with no filters, booleans only when ticked, page reset on Lọc", async () => {
    fetchMock.mockImplementation(async (u: string) =>
      String(u).includes("/suppliers/search")
        ? json({ items: [], page: 1, pageSize: 20, totalCount: 0 })
        : json(page([link()], 120)),
    );
    renderWithProviders(<SupplierProductListScreen />);
    await screen.findByText("E08S03EDP");
    expect(listUrls()[0]).toMatch(/\?page=1&pageSize=50$/);

    await userEvent.click(screen.getByRole("button", { name: "Trang sau" }));
    await waitFor(() => expect(listUrls().some((u) => u.includes("page=2"))).toBe(true));

    await userEvent.type(screen.getByLabelText("ID"), "NCC");
    await userEvent.type(screen.getByLabelText("Sản phẩm", { selector: "#spf-product" }), "e08");
    await userEvent.click(screen.getByRole("checkbox", { name: "Lặp" }));
    await userEvent.click(screen.getByRole("checkbox", { name: "SP Cha" }));
    await userEvent.click(screen.getByRole("button", { name: "Lọc" }));

    await waitFor(() => {
      const last = listUrls().at(-1)!;
      expect(last).toContain("supplierCode=NCC");
      expect(last).toContain("product=e08");
      expect(last).toContain("repeated=true");
      expect(last).toContain("parentOnly=true");
      expect(last).toContain("page=1");
      expect(last).not.toContain("supplierId");
    });

    // Untick: the parameters disappear again.
    await userEvent.click(screen.getByRole("checkbox", { name: "Lặp" }));
    await userEvent.click(screen.getByRole("checkbox", { name: "SP Cha" }));
    await userEvent.click(screen.getByRole("button", { name: "Lọc" }));
    await waitFor(() => {
      const last = listUrls().at(-1)!;
      expect(last).not.toContain("repeated");
      expect(last).not.toContain("parentOnly");
    });
  });

  it("filters by supplier chosen from the picker (no status filter)", async () => {
    fetchMock.mockImplementation(async (u: string) =>
      String(u).includes("/suppliers/search")
        ? json({
            items: [{ id: "s9", code: null, name: "Kavr", type: "business", phone: null, status: "inactive", createdByName: null, note: null, createdAt: "2026-12-18T02:00:00.000Z" }],
            page: 1, pageSize: 20, totalCount: 1,
          })
        : json(page([link()])),
    );
    renderWithProviders(<SupplierProductListScreen />);
    await screen.findByText("E08S03EDP");
    await userEvent.click(screen.getByRole("combobox", { name: "Nhà cung cấp" }));
    await userEvent.click(await screen.findByRole("option", { name: "Kavr" }));
    const searchUrl = fetchMock.mock.calls.map((c) => String(c[0])).find((u) => u.includes("/suppliers/search"))!;
    expect(searchUrl).not.toContain("status=");
    await userEvent.click(screen.getByRole("button", { name: "Lọc" }));
    await waitFor(() => expect(listUrls().at(-1)).toContain("supplierId=s9"));
  });

  it("deletes one row after confirmation and reloads; cancel keeps it", async () => {
    fetchMock.mockImplementation(async (_u: string, init?: RequestInit) =>
      init?.method === "DELETE" ? new Response(null, { status: 204 }) : json(page([link()])),
    );
    renderWithProviders(<SupplierProductListScreen />);
    await screen.findByText("E08S03EDP");

    await userEvent.click(screen.getByRole("button", { name: "Thao tác E08S03EDP" }));
    await userEvent.click(screen.getByRole("menuitem", { name: "Xóa" }));
    await userEvent.click(screen.getByRole("button", { name: "Huỷ" }));
    expect(writes()).toHaveLength(0);

    const before = listUrls().length;
    await userEvent.click(screen.getByRole("button", { name: "Thao tác E08S03EDP" }));
    await userEvent.click(screen.getByRole("menuitem", { name: "Xóa" }));
    const dialog = screen.getByRole("dialog");
    await userEvent.click(within(dialog).getByRole("button", { name: "Xóa" }));
    await waitFor(() => expect(writes()).toHaveLength(1));
    expect(String(writes()[0][0])).toContain("/api/v1/supplier-products/l1");
    await waitFor(() => expect(listUrls().length).toBeGreaterThan(before));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  it("keeps the dialog and shows an error when delete fails", async () => {
    fetchMock.mockImplementation(async (_u: string, init?: RequestInit) =>
      init?.method === "DELETE" ? json({ title: "boom", status: 500, traceId: "t" }, 500) : json(page([link()])),
    );
    renderWithProviders(<SupplierProductListScreen />);
    await screen.findByText("E08S03EDP");
    await userEvent.click(screen.getByRole("button", { name: "Thao tác E08S03EDP" }));
    await userEvent.click(screen.getByRole("menuitem", { name: "Xóa" }));
    await userEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Xóa" }));
    expect(await screen.findByText("Không thể xóa. Vui lòng thử lại.")).toBeInTheDocument();
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });

  it("bulk delete: disabled with no ticks, confirms with the count, posts ids, clears selection", async () => {
    fetchMock.mockImplementation(async (u: string, init?: RequestInit) =>
      init?.method === "POST" && String(u).endsWith("/bulk-delete")
        ? json({ deletedCount: 2 })
        : json(page([link(), link({ id: "l2", productId: "p2", productCode: "X2" })])),
    );
    renderWithProviders(<SupplierProductListScreen />);
    await screen.findByText("E08S03EDP");

    await userEvent.click(screen.getByRole("button", { name: "Thao tác" }));
    expect(screen.getByRole("menuitem", { name: "Xóa các dòng đã chọn" })).toBeDisabled();
    await userEvent.keyboard("{Escape}");

    await userEvent.click(screen.getByRole("checkbox", { name: "Chọn tất cả" }));
    expect(screen.getByRole("checkbox", { name: "Chọn X2" })).toBeChecked();
    await userEvent.click(screen.getByRole("button", { name: "Thao tác" }));
    await userEvent.click(screen.getByRole("menuitem", { name: "Xóa các dòng đã chọn" }));
    const dialog = screen.getByRole("dialog");
    expect(within(dialog).getByText(/xóa 2 dòng/)).toBeInTheDocument();
    await userEvent.click(within(dialog).getByRole("button", { name: "Xóa" }));

    await waitFor(() => expect(writes()).toHaveLength(1));
    expect(JSON.parse(String((writes()[0][1] as RequestInit).body))).toEqual({ ids: ["l1", "l2"] });
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    await waitFor(() => expect(screen.getByRole("checkbox", { name: "Chọn X2" })).not.toBeChecked());
  });
});
