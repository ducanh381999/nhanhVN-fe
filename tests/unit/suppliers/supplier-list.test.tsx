/**
 * SCR-020 supplier list: filters, table, row menu, counter, export (AC-018-1..22).
 * fetch is stubbed here only; payloads follow suppliers-api.md v1.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import React from "react";
import { renderWithProviders } from "../test-utils/render";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }),
  useParams: () => ({ id: "s1" }),
}));

import { SupplierListScreen } from "@/features/suppliers/SupplierListScreen";
import { RangePagination } from "@/features/suppliers/RangePagination";
import type { SupplierListItem, SupplierListPage } from "@/features/suppliers/types";

const item = (o: Partial<SupplierListItem> = {}): SupplierListItem => ({
  id: "s1",
  code: "NCC01",
  name: "Công ty A",
  type: "business",
  phone: "0365664813",
  status: "active",
  createdByName: "admin",
  note: "Ghi chú rất dài",
  createdAt: "2026-12-18T02:00:00.000Z",
  ...o,
});

const page = (items: SupplierListItem[], totalCount = items.length): SupplierListPage => ({
  items,
  page: 1,
  pageSize: 50,
  totalCount,
});

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

let fetchMock: ReturnType<typeof vi.fn>;
const urls = () => fetchMock.mock.calls.map((c) => String(c[0]));
const searchUrls = () => urls().filter((u) => u.includes("/api/v1/suppliers/search"));

beforeEach(() => {
  fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => {
  vi.unstubAllGlobals();
});

describe("SupplierListScreen", () => {
  it("renders columns, link target, status text and truncated note with full title", async () => {
    fetchMock.mockImplementation(async () => json(page([item(), item({ id: "s2", name: "B", status: "inactive", code: null })])));
    renderWithProviders(<SupplierListScreen />);
    const link = await screen.findByRole("link", { name: "Công ty A" });
    expect(link).toHaveAttribute("href", "/products/suppliers/s1/edit");
    for (const h of ["Mã", "Tên", "Loại", "Điện thoại", "Người tạo", "Ghi chú"]) {
      expect(screen.getByRole("columnheader", { name: h })).toBeInTheDocument();
    }
    expect(screen.getByRole("img", { name: "Đang giao dịch" })).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Ngừng giao dịch" })).toBeInTheDocument();
    expect(screen.getAllByTitle("Ghi chú rất dài")[0]).toHaveClass("truncate");
    const row = screen.getByRole("link", { name: "Công ty A" }).closest("tr")!;
    expect(within(row).getByText("Doanh nghiệp")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Thêm mới" })).toHaveAttribute("href", "/products/suppliers/new");
    expect(screen.getByRole("link", { name: "Sản phẩm nhà cung cấp" })).toHaveAttribute("href", "/products/supplier-products");
    expect(screen.getByRole("link", { name: "Nhà cung cấp" })).toHaveAttribute("aria-current", "page");
  });

  it("shows loading, empty and error states", async () => {
    fetchMock.mockImplementationOnce(async () => json(page([])));
    renderWithProviders(<SupplierListScreen />);
    expect(document.querySelector("table[aria-busy='true']")).not.toBeNull();
    expect(await screen.findByText("Không tìm thấy nhà cung cấp")).toBeInTheDocument();
    expect(screen.getByText("0 / 0")).toBeInTheDocument();
  });

  it("shows an error with retry", async () => {
    fetchMock.mockImplementationOnce(async () => json({ title: "x", status: 500, traceId: "tr1" }, 500));
    fetchMock.mockImplementation(async () => json(page([item()])));
    renderWithProviders(<SupplierListScreen />);
    expect(await screen.findByText("Không tải được danh sách nhà cung cấp.")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Thử lại" }));
    expect(await screen.findByRole("link", { name: "Công ty A" })).toBeInTheDocument();
  });

  it("builds the query from every filter and resets to page 1", async () => {
    fetchMock.mockImplementation(async () => json(page([item()], 120)));
    renderWithProviders(<SupplierListScreen />);
    await screen.findByRole("link", { name: "Công ty A" });
    expect(searchUrls()[0]).toContain("page=1&pageSize=50");

    await userEvent.click(screen.getByRole("button", { name: "Trang sau" }));
    await waitFor(() => expect(searchUrls().some((u) => u.includes("page=2"))).toBe(true));

    await userEvent.type(screen.getByLabelText("ID"), "NCC");
    await userEvent.type(screen.getByLabelText("Nhà cung cấp", { selector: "input" }), "kavr");
    await userEvent.type(screen.getByLabelText("Số điện thoại"), "03a65");
    await userEvent.type(screen.getByLabelText("Người tạo"), "admin");
    await userEvent.type(screen.getByLabelText("Ngày từ"), "2026-12-01");
    await userEvent.type(screen.getByLabelText("Ngày đến"), "2026-12-18");
    await userEvent.selectOptions(screen.getByLabelText("Loại"), "business");
    await userEvent.selectOptions(screen.getByLabelText("Trạng thái"), "inactive");
    await userEvent.click(screen.getByRole("button", { name: "Lọc" }));

    await waitFor(() => {
      const last = new URL(searchUrls().at(-1)!, "http://x").searchParams;
      expect(Object.fromEntries(last)).toEqual({
        code: "NCC",
        name: "kavr",
        createdFrom: "2026-12-01",
        createdTo: "2026-12-18",
        phone: "0365",
        createdBy: "admin",
        type: "business",
        status: "inactive",
        page: "1",
        pageSize: "50",
      });
    });
  });

  it("deactivates only after confirmation (PATCH) and reloads", async () => {
    fetchMock.mockImplementation(async (url: string, init?: RequestInit) => {
      if (init?.method === "PATCH") return json({ ...item(), status: "inactive", email: null });
      return json(page([item()]));
    });
    renderWithProviders(<SupplierListScreen />);
    await screen.findByRole("link", { name: "Công ty A" });
    await userEvent.click(screen.getByRole("button", { name: "Thao tác Công ty A" }));
    await userEvent.click(screen.getByRole("menuitem", { name: "Ngừng giao dịch" }));
    const dialog = screen.getByRole("dialog");
    expect(fetchMock.mock.calls.some((c) => (c[1] as RequestInit | undefined)?.method === "PATCH")).toBe(false);
    await userEvent.click(within(dialog).getByRole("button", { name: "Ngừng giao dịch" }));
    await waitFor(() => {
      const patch = fetchMock.mock.calls.find((c) => (c[1] as RequestInit | undefined)?.method === "PATCH");
      expect(String(patch![0])).toContain("/api/v1/suppliers/s1/status");
      expect(JSON.parse((patch![1] as RequestInit).body as string)).toEqual({ status: "inactive" });
    });
    await waitFor(() => expect(searchUrls().length).toBeGreaterThanOrEqual(2));
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("reactivates an inactive supplier without confirmation", async () => {
    fetchMock.mockImplementation(async (_u: string, init?: RequestInit) =>
      init?.method === "PATCH" ? json({}) : json(page([item({ status: "inactive" })])),
    );
    renderWithProviders(<SupplierListScreen />);
    await screen.findByRole("link", { name: "Công ty A" });
    await userEvent.click(screen.getByRole("button", { name: "Thao tác Công ty A" }));
    await userEvent.click(screen.getByRole("menuitem", { name: "Kích hoạt lại" }));
    await waitFor(() => {
      const patch = fetchMock.mock.calls.find((c) => (c[1] as RequestInit | undefined)?.method === "PATCH");
      expect(JSON.parse((patch![1] as RequestInit).body as string)).toEqual({ status: "active" });
    });
  });

  it("F-131: shows Vietnamese text when deactivate fails with 404", async () => {
    fetchMock.mockImplementation(async (_u: string, init?: RequestInit) =>
      init?.method === "PATCH" ? json({ title: "Not Found", status: 404, traceId: "t" }, 404) : json(page([item()])),
    );
    renderWithProviders(<SupplierListScreen />);
    await screen.findByRole("link", { name: "Công ty A" });
    await userEvent.click(screen.getByRole("button", { name: "Thao tác Công ty A" }));
    await userEvent.click(screen.getByRole("menuitem", { name: "Ngừng giao dịch" }));
    await userEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Ngừng giao dịch" }));
    expect(await screen.findByText("Nhà cung cấp không còn tồn tại. Vui lòng tải lại danh sách.")).toBeInTheDocument();
    expect(screen.queryByText("Not Found")).toBeNull();
  });

  it("F-131: shows Vietnamese text when reactivate fails", async () => {
    fetchMock.mockImplementation(async (_u: string, init?: RequestInit) =>
      init?.method === "PATCH" ? json({ title: "Unauthorized", status: 500, traceId: "t" }, 500) : json(page([item({ status: "inactive" })])),
    );
    renderWithProviders(<SupplierListScreen />);
    await screen.findByRole("link", { name: "Công ty A" });
    await userEvent.click(screen.getByRole("button", { name: "Thao tác Công ty A" }));
    await userEvent.click(screen.getByRole("menuitem", { name: "Kích hoạt lại" }));
    expect(await screen.findByText("Không thể kích hoạt lại. Vui lòng thử lại.")).toBeInTheDocument();
    expect(screen.queryByText("Unauthorized")).toBeNull();
  });

  describe("export", () => {
    beforeEach(() => {
      URL.createObjectURL = vi.fn(() => "blob:x");
      URL.revokeObjectURL = vi.fn();
    });

    it("downloads a csv on 200 and revokes the url", async () => {
      fetchMock.mockImplementation(async (url: string) =>
        String(url).includes("/export") ? new Response("a", { status: 200 }) : json(page([item()])),
      );
      const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
      renderWithProviders(<SupplierListScreen />);
      await screen.findByRole("link", { name: "Công ty A" });
      await userEvent.click(screen.getByRole("button", { name: "Xuất dữ liệu" }));
      await waitFor(() => expect(click).toHaveBeenCalled());
      // F-132: the url is revoked later, not synchronously after click().
      expect(URL.revokeObjectURL).not.toHaveBeenCalled();
      await waitFor(() => expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:x"), { timeout: 3000 });
      const exp = urls().find((u) => u.includes("/export"))!;
      expect(exp).not.toContain("page=");
      click.mockRestore();
    });

    it("shows a message on 204", async () => {
      fetchMock.mockImplementation(async (url: string) =>
        String(url).includes("/export") ? new Response(null, { status: 204 }) : json(page([item()])),
      );
      renderWithProviders(<SupplierListScreen />);
      await screen.findByRole("link", { name: "Công ty A" });
      await userEvent.click(screen.getByRole("button", { name: "Xuất dữ liệu" }));
      expect(await screen.findByText("Không có dữ liệu để xuất")).toBeInTheDocument();
    });

    it("shows the problem detail on 422", async () => {
      fetchMock.mockImplementation(async (url: string) =>
        String(url).includes("/export")
          ? json({ title: "Export limit exceeded", status: 422, traceId: "t", detail: "Số dòng cần xuất (6120) vượt quá giới hạn 5.000. Vui lòng lọc bớt." }, 422)
          : json(page([item()])),
      );
      renderWithProviders(<SupplierListScreen />);
      await screen.findByRole("link", { name: "Công ty A" });
      await userEvent.click(screen.getByRole("button", { name: "Xuất dữ liệu" }));
      expect(await screen.findByText(/vượt quá giới hạn 5\.000/)).toBeInTheDocument();
    });
  });
});

describe("RangePagination", () => {
  it("formats the counter and disables buttons at the bounds", async () => {
    const onPageChange = vi.fn();
    const { rerender } = renderWithProviders(
      <RangePagination page={1} pageSize={50} totalCount={1604} onPageChange={onPageChange} />,
    );
    expect(screen.getByText("1 - 50 / 1.604")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Trang đầu" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Trang trước" })).toBeDisabled();
    await userEvent.click(screen.getByRole("button", { name: "Trang cuối" }));
    expect(onPageChange).toHaveBeenCalledWith(33);
    rerender(<RangePagination page={33} pageSize={50} totalCount={1604} onPageChange={onPageChange} />);
    expect(screen.getByText("1.601 - 1.604 / 1.604")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Trang sau" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Trang cuối" })).toBeDisabled();
  });
});
