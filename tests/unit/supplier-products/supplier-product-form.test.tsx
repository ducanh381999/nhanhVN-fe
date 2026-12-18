/**
 * SCR-023 add supplier products (AC-018-30..41, AC-018-48). fetch is stubbed
 * here only; payloads follow suppliers-api.md v1.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import React from "react";
import { renderWithProviders } from "../test-utils/render";

const push = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push, replace: vi.fn(), back: vi.fn() }),
}));

import { SupplierProductForm } from "@/features/supplier-products/SupplierProductForm";

const SUPPLIERS = [
  { id: "s1", code: "NCC01", name: "Công ty A", type: "business", phone: "0365664813", status: "active", createdByName: null, note: null, createdAt: "2026-12-18T02:00:00.000Z" },
  { id: "s2", code: null, name: "Công ty B", type: "individual", phone: null, status: "active", createdByName: null, note: null, createdAt: "2026-12-18T02:00:00.000Z" },
];
const PRODUCTS = [
  { id: "p1", code: "E08S03EDP", barcode: "8936000000017", name: "Nước hoa E08 50ml" },
  { id: "p2", code: "E09", barcode: null, name: "Nước hoa E09" },
];

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

let fetchMock: ReturnType<typeof vi.fn>;
let postResponse: () => Response;
const urls = () => fetchMock.mock.calls.map((c) => String(c[0]));
const posts = () =>
  fetchMock.mock.calls.filter((c) => (c[1] as RequestInit | undefined)?.method === "POST");

beforeEach(() => {
  push.mockClear();
  postResponse = () => json({ items: [] }, 201);
  fetchMock = vi.fn(async (u: string, init?: RequestInit) => {
    const url = String(u);
    if (init?.method === "POST") return postResponse();
    if (url.includes("/suppliers/search")) return json({ items: SUPPLIERS, page: 1, pageSize: 20, totalCount: 2 });
    if (url.includes("/selectable-products")) return json({ items: PRODUCTS });
    return json({});
  });
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => vi.unstubAllGlobals());

async function pickSupplier(name = "Công ty A (0365664813)") {
  await userEvent.click(screen.getByRole("combobox", { name: /^Nhà cung cấp/ }));
  await userEvent.click(await screen.findByRole("option", { name }));
}
async function pickProduct(optionName: RegExp) {
  await userEvent.click(screen.getByRole("combobox", { name: /^Sản phẩm/ }));
  await userEvent.click(await screen.findByRole("option", { name: optionName }));
}

describe("SupplierProductForm", () => {
  it("starts empty with the product picker disabled and 'Tiếp tục thêm' selected (AC-018-30)", () => {
    renderWithProviders(<SupplierProductForm />);
    expect(screen.getByRole("heading", { name: "Thông tin" })).toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: /^Sản phẩm/ })).toBeDisabled();
    expect(screen.getByText("Chưa chọn sản phẩm nào")).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "Tiếp tục thêm" })).toBeChecked();
    expect(screen.getByRole("radio", { name: "Xem danh sách" })).not.toBeChecked();
    expect(screen.getByRole("button", { name: "Lưu" })).toBeInTheDocument();
  });

  it("calls EP-029 with the picker parameters and labels options (AC-018-31)", async () => {
    renderWithProviders(<SupplierProductForm />);
    const box = screen.getByRole("combobox", { name: /^Nhà cung cấp/ });
    await userEvent.click(box);
    expect(await screen.findByRole("option", { name: "Công ty A (0365664813)" })).toBeInTheDocument();
    expect(screen.getByRole("option", { name: "Công ty B" })).toBeInTheDocument();
    const first = urls().find((u) => u.includes("/suppliers/search"))!;
    expect(first).toContain("status=active");
    expect(first).toContain("pageSize=20");
    expect(first).toContain("sort=name");
    expect(box).toHaveAttribute("aria-expanded", "true");

    await userEvent.type(box, "kav");
    await waitFor(() => expect(urls().some((u) => u.includes("name=kav"))).toBe(true));
  });

  it("is keyboard operable: arrows, Enter selects, Esc closes", async () => {
    renderWithProviders(<SupplierProductForm />);
    const box = screen.getByRole("combobox", { name: /^Nhà cung cấp/ });
    await userEvent.click(box);
    await screen.findByRole("option", { name: "Công ty B" });
    await userEvent.keyboard("{ArrowDown}{ArrowDown}");
    expect(box.getAttribute("aria-activedescendant")).toBe(
      screen.getByRole("option", { name: "Công ty B" }).id,
    );
    await userEvent.keyboard("{Enter}");
    expect(box).toHaveValue("Công ty B");
    expect(box).toHaveAttribute("aria-expanded", "false");

    await userEvent.click(box);
    await screen.findByRole("listbox");
    await userEvent.keyboard("{Escape}");
    expect(box).toHaveAttribute("aria-expanded", "false");
  });

  it("loads products for the chosen supplier (limit 50), adds and removes (AC-018-33/-34)", async () => {
    renderWithProviders(<SupplierProductForm />);
    await pickSupplier();
    await pickProduct(/E08S03EDP/);

    const sel = urls().find((u) => u.includes("/api/v1/suppliers/s1/selectable-products"))!;
    expect(sel).toContain("limit=50");
    const table = screen.getByRole("table", { name: "Sản phẩm đã chọn" });
    expect(within(table).getByText("Nước hoa E08 50ml")).toBeInTheDocument();

    // Already selected -> hidden from the options.
    await userEvent.click(screen.getByRole("combobox", { name: /^Sản phẩm/ }));
    await screen.findByRole("option", { name: /E09/ });
    expect(screen.queryByRole("option", { name: /E08S03EDP/ })).toBeNull();
    await userEvent.keyboard("{Escape}");

    await userEvent.click(screen.getByRole("button", { name: "Bỏ chọn E08S03EDP" }));
    expect(within(table).queryByText("Nước hoa E08 50ml")).toBeNull();
    expect(within(table).getByText("Chưa chọn sản phẩm nào")).toBeInTheDocument();
  });

  it("shows the empty text when no product matches", async () => {
    fetchMock.mockImplementation(async (u: string) =>
      String(u).includes("/suppliers/search")
        ? json({ items: SUPPLIERS, page: 1, pageSize: 20, totalCount: 2 })
        : json({ items: [] }),
    );
    renderWithProviders(<SupplierProductForm />);
    await pickSupplier();
    await userEvent.click(screen.getByRole("combobox", { name: /^Sản phẩm/ }));
    expect(await screen.findByText("Không có sản phẩm phù hợp")).toBeInTheDocument();
  });

  it("asks before changing the supplier and clears the selection on confirm (AC-018-41)", async () => {
    renderWithProviders(<SupplierProductForm />);
    await pickSupplier();
    await pickProduct(/E08S03EDP/);

    await pickSupplier("Công ty B");
    let dialog = screen.getByRole("dialog");
    await userEvent.click(within(dialog).getByRole("button", { name: "Huỷ" }));
    expect(screen.getByText("Nước hoa E08 50ml")).toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: /^Nhà cung cấp/ })).toHaveValue("Công ty A (0365664813)");

    await pickSupplier("Công ty B");
    dialog = screen.getByRole("dialog");
    await userEvent.click(within(dialog).getByRole("button", { name: "Tiếp tục" }));
    expect(screen.queryByText("Nước hoa E08 50ml")).toBeNull();
    expect(screen.getByRole("combobox", { name: /^Sản phẩm/ })).toBeEnabled();
  });

  it("blocks save without a supplier or a product and sends nothing", async () => {
    renderWithProviders(<SupplierProductForm />);
    await userEvent.click(screen.getByRole("button", { name: "Lưu" }));
    expect(await screen.findByText("Vui lòng chọn nhà cung cấp.")).toBeInTheDocument();
    expect(screen.getByText("Vui lòng chọn ít nhất một sản phẩm.")).toBeInTheDocument();
    expect(posts()).toHaveLength(0);
  });

  it("'Tiếp tục thêm': posts supplierId + productIds, keeps the supplier, empties the selection", async () => {
    postResponse = () => json({ items: [{ id: "l1" }, { id: "l2" }] }, 201);
    renderWithProviders(<SupplierProductForm />);
    await pickSupplier();
    await pickProduct(/E08S03EDP/);
    await pickProduct(/E09/);
    await userEvent.click(screen.getByRole("button", { name: "Lưu" }));

    await waitFor(() => expect(posts()).toHaveLength(1));
    expect(String(posts()[0][0])).toContain("/api/v1/supplier-products");
    expect(JSON.parse(String((posts()[0][1] as RequestInit).body))).toEqual({
      supplierId: "s1",
      productIds: ["p1", "p2"],
    });
    expect(await screen.findByText(/Đã lưu 2 sản phẩm/)).toBeInTheDocument();
    expect(screen.getByText("Chưa chọn sản phẩm nào")).toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: /^Nhà cung cấp/ })).toHaveValue("Công ty A (0365664813)");
    expect(push).not.toHaveBeenCalled();
  });

  it("'Xem danh sách': navigates to the list after a successful save", async () => {
    renderWithProviders(<SupplierProductForm />);
    await pickSupplier();
    await pickProduct(/E08S03EDP/);
    await userEvent.click(screen.getByRole("radio", { name: "Xem danh sách" }));
    await userEvent.click(screen.getByRole("button", { name: "Lưu" }));
    await waitFor(() => expect(push).toHaveBeenCalledWith("/products/supplier-products"));
  });

  it("409: shows the message above the table and highlights the conflicting product code", async () => {
    postResponse = () =>
      json(
        { title: "Conflict", status: 409, traceId: "t", errors: { productIds: ["Sản phẩm E08S03EDP đã được liên kết với nhà cung cấp này."] } },
        409,
      );
    renderWithProviders(<SupplierProductForm />);
    await pickSupplier();
    await pickProduct(/E08S03EDP/);
    await pickProduct(/E09/);
    await userEvent.click(screen.getByRole("button", { name: "Lưu" }));

    expect(await screen.findByText(/Sản phẩm E08S03EDP đã được liên kết/)).toBeInTheDocument();
    const rows = screen.getByRole("table", { name: "Sản phẩm đã chọn" }).querySelectorAll("tbody tr");
    expect(rows[0]).toHaveAttribute("data-conflict", "true");
    expect(rows[1]).not.toHaveAttribute("data-conflict");
    expect(within(screen.getByRole("table", { name: "Sản phẩm đã chọn" })).getAllByRole("row")).toHaveLength(3);
  });

  it("400 errors.supplierId is shown next to the supplier field", async () => {
    postResponse = () =>
      json({ title: "Bad", status: 400, traceId: "t", errors: { supplierId: ["Nhà cung cấp đã ngừng giao dịch."] } }, 400);
    renderWithProviders(<SupplierProductForm />);
    await pickSupplier();
    await pickProduct(/E08S03EDP/);
    await userEvent.click(screen.getByRole("button", { name: "Lưu" }));
    expect(await screen.findByText("Nhà cung cấp đã ngừng giao dịch.")).toBeInTheDocument();
    expect(screen.getByText("Nước hoa E08 50ml")).toBeInTheDocument();
  });

  it("generic error keeps the selection", async () => {
    postResponse = () => json({ title: "boom", status: 500, traceId: "t" }, 500);
    renderWithProviders(<SupplierProductForm />);
    await pickSupplier();
    await pickProduct(/E08S03EDP/);
    await userEvent.click(screen.getByRole("button", { name: "Lưu" }));
    expect(await screen.findByText("Không thể lưu. Vui lòng thử lại.")).toBeInTheDocument();
    expect(screen.getByText("Nước hoa E08 50ml")).toBeInTheDocument();
    expect(push).not.toHaveBeenCalled();
  });
});
