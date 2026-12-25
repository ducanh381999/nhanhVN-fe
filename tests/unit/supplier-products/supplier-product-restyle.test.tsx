/**
 * T-268: the supplier-product module (SCR-022 list, SCR-023 add form) on the T-253 tokens and the
 * shared components (REQ-007 v3 AC-007-15..20, -22..24, -26..28). jsdom has no layout, so these tests
 * check what the DOM says: roles, names, focus, descriptions and the token classes. Widths, overflow,
 * axe and the drawn focus ring are measured in `tests/e2e/suppliers.spec.ts`. The behaviour and the
 * wording of the screens are pinned by `supplier-product-list.test.tsx` and
 * `supplier-product-form.test.tsx`, which this file does not repeat.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import React from "react";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { resolve } from "node:path";
import { renderWithProviders } from "../test-utils/render";

const push = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push, replace: vi.fn(), back: vi.fn() }),
}));

import { SupplierProductListScreen } from "@/features/supplier-products/SupplierProductListScreen";
import { SupplierProductForm } from "@/features/supplier-products/SupplierProductForm";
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

beforeEach(() => {
  push.mockClear();
  fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => vi.unstubAllGlobals());

const LIST_LABEL = "Danh sách sản phẩm nhà cung cấp";
const HEADERS = ["Nhà cung cấp", "Mã SP", "Mã vạch", "Tên SP", "Lô hàng", "Mã NCC", "Mã sản phẩm NCC"];

// ─── List (SCR-022) ───────────────────────────────────────────────────────────

describe("SupplierProductListScreen on the shared components (T-268)", () => {
  it("puts the table in the shared named, focusable, relative scroll region; nine header cells (BUG-017 mechanism, VS-22)", async () => {
    fetchMock.mockImplementation(async () =>
      json(page([link(), link({ id: "l2", productId: "p2", productCode: "X2", productBarcode: null, supplierCode: null })])),
    );
    renderWithProviders(<SupplierProductListScreen />);
    const region = await screen.findByRole("region", { name: LIST_LABEL });
    expect(region).toHaveAttribute("tabindex", "0");
    expect(region).toHaveClass("relative", "overflow-x-auto", "rounded-card", "border-line");
    const table = within(region).getByRole("table");
    expect(table).not.toHaveClass("sr-only");
    expect(table.querySelector("caption")).toHaveTextContent(LIST_LABEL);
    expect(table.querySelector("caption")).toHaveClass("sr-only");

    const headers = within(table).getAllByRole("columnheader");
    // checkbox column, seven named columns, then the row-menu column read as "Thao tác".
    expect(headers.map((h) => h.textContent)).toEqual(["", ...HEADERS, "Thao tác"]);
    expect(within(headers[0]).getByRole("checkbox", { name: "Chọn tất cả" })).toBeInTheDocument();
    const hidden = within(headers[8]).getByText("Thao tác");
    expect(hidden).toHaveClass("sr-only");
    expect(region).toContainElement(hidden);
    for (const h of headers) {
      expect(h).toHaveClass("font-medium", "text-text-3");
      expect(h.className).not.toMatch(/uppercase|tracking/);
    }

    // Codes are mono and tabular; the empty cells stay blank (nine cells per row, VS-23).
    expect(screen.getByText("E08S03EDP")).toHaveClass("font-mono", "tabular-nums");
    const row2 = screen.getByText("X2").closest("tr")!;
    expect(within(row2).getAllByRole("cell")).toHaveLength(9);
  });

  it("shows the loading table named, busy, with five skeleton rows of nine columns and the tick disabled", () => {
    fetchMock.mockImplementation(() => new Promise<Response>(() => {}));
    renderWithProviders(<SupplierProductListScreen />);
    const region = screen.getByRole("region", { name: `${LIST_LABEL} (đang tải)` });
    const table = within(region).getByRole("table");
    expect(table).toHaveAttribute("aria-busy", "true");
    expect(table.querySelector("caption")).toHaveTextContent(`${LIST_LABEL} (đang tải)`);
    const rows = table.querySelectorAll("tbody tr");
    expect(rows).toHaveLength(5);
    for (const row of Array.from(rows)) {
      expect(row).toHaveAttribute("aria-hidden", "true");
      expect(row.querySelectorAll("td")).toHaveLength(9);
    }
    expect(within(table).getByRole("checkbox", { name: "Chọn tất cả" })).toBeDisabled();
  });

  it("keeps the named native ticks on the shared checkbox look and tints a ticked row (VS-24)", async () => {
    fetchMock.mockImplementation(async () =>
      json(page([link(), link({ id: "l2", productId: "p2", productCode: "X2" })])),
    );
    renderWithProviders(<SupplierProductListScreen />);
    await screen.findByText("E08S03EDP");
    const all = screen.getByRole("checkbox", { name: "Chọn tất cả" });
    const one = screen.getByRole("checkbox", { name: "Chọn E08S03EDP" });
    for (const box of [all, one]) {
      expect(box).toHaveClass("size-4", "accent-accent", "focus-visible:ring-2", "focus-visible:ring-ring");
    }
    const row = screen.getByText("E08S03EDP").closest("tr")!;
    const other = screen.getByText("X2").closest("tr")!;
    expect(row).not.toHaveAttribute("data-selected");
    await userEvent.click(one);
    expect(row).toHaveAttribute("data-selected", "true");
    expect(row).toHaveClass("data-[selected=true]:bg-accent-subtle");
    expect(other).not.toHaveAttribute("data-selected");
    expect(all).not.toBeChecked();
    await userEvent.click(all);
    expect(all).toBeChecked();
    expect(other).toHaveAttribute("data-selected", "true");
  });

  it("names the row menu trigger 'Thao tác <mã>' on an icon button; 'Xóa' is a danger item with the ring and opens the shared dialog (VS-25)", async () => {
    fetchMock.mockImplementation(async (_u: string, init?: RequestInit) =>
      init?.method === "DELETE" ? json({ title: "Not Found", status: 404, traceId: "t" }, 404) : json(page([link()])),
    );
    renderWithProviders(<SupplierProductListScreen />);
    await screen.findByText("E08S03EDP");
    const trigger = screen.getByRole("button", { name: "Thao tác E08S03EDP" });
    expect(trigger.textContent).toBe("");
    expect(trigger.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
    expect(trigger).toHaveClass("size-8", "focus-visible:ring-2", "focus-visible:ring-ring");
    await userEvent.click(trigger);
    const del = screen.getByRole("menuitem", { name: "Xóa" });
    expect(del).toHaveClass("text-danger", "focus-visible:ring-2", "focus-visible:ring-inset", "focus-visible:ring-ring");
    await userEvent.click(del);

    const dialog = screen.getByRole("dialog", { name: "Xóa sản phẩm nhà cung cấp" });
    expect(
      within(dialog).getByText('Bạn có chắc muốn xóa sản phẩm "E08S03EDP" khỏi nhà cung cấp "Công ty A"?'),
    ).toBeInTheDocument();
    expect(within(dialog).getAllByRole("button").map((b) => b.textContent)).toEqual(["Huỷ", "Xóa"]);
    await userEvent.click(within(dialog).getByRole("button", { name: "Xóa" }));
    const alert = await within(dialog).findByRole("alert");
    expect(alert).toHaveTextContent("Dòng này không còn tồn tại. Vui lòng tải lại danh sách.");
    expect(alert).toHaveClass("bg-danger-tint", "text-danger");
    expect(screen.getByRole("dialog", { name: "Xóa sản phẩm nhà cung cấp" })).toBeInTheDocument();
  });

  it("draws the bulk 'Thao tác' as a secondary button with a chevron; its item is disabled with nothing ticked", async () => {
    fetchMock.mockImplementation(async () => json(page([link()])));
    renderWithProviders(<SupplierProductListScreen />);
    await screen.findByText("E08S03EDP");
    const bulk = screen.getByRole("button", { name: "Thao tác" });
    expect(bulk).toHaveTextContent(/^Thao tác$/);
    expect(bulk.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
    expect(bulk).toHaveClass("border-line-strong", "bg-surface-card", "h-row");
    await userEvent.click(bulk);
    const item = screen.getByRole("menuitem", { name: "Xóa các dòng đã chọn" });
    expect(item).toBeDisabled();
    expect(item).toHaveClass("data-[disabled]:text-text-3", "focus-visible:ring-inset");
  });

  it("gives 'Thêm mới' the primary Button look, keeps the tabs on tokens, and orders the filters (VS-01, VS-02, VS-21)", async () => {
    fetchMock.mockImplementation(async () => json(page([link()])));
    renderWithProviders(<SupplierProductListScreen />);
    await screen.findByText("E08S03EDP");
    const add = screen.getByRole("link", { name: "Thêm mới" });
    expect(add).toHaveClass("bg-accent", "text-accent-text", "h-row", "rounded-control");
    expect(add.className).not.toMatch(/green|primary-/);

    const nav = screen.getByRole("navigation", { name: "Nhà cung cấp" });
    const current = within(nav).getByRole("link", { name: "Sản phẩm nhà cung cấp" });
    expect(current).toHaveAttribute("aria-current", "page");
    expect(current).toHaveClass("border-accent", "font-medium", "text-text");
    expect(within(nav).getByRole("link", { name: "Nhà cung cấp" })).toHaveClass("border-transparent", "text-text-2");

    // The same order as before: ID, Nhà cung cấp, Lặp, SP Cha, Sản phẩm, then the filter button.
    const form = screen.getByRole("search", { name: "Bộ lọc sản phẩm nhà cung cấp" });
    const stops = [
      within(form).getByLabelText("ID"),
      within(form).getByRole("combobox", { name: "Nhà cung cấp" }),
      within(form).getByRole("checkbox", { name: "Lặp" }),
      within(form).getByRole("checkbox", { name: "SP Cha" }),
      within(form).getByLabelText("Sản phẩm", { selector: "#spf-product" }),
      within(form).getByRole("button", { name: "Lọc" }),
    ];
    for (let i = 1; i < stops.length; i++) {
      expect(stops[i - 1].compareDocumentPosition(stops[i]) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    }
    expect(stops[5]).toHaveClass("border-line-strong", "bg-surface-card");
  });

  it("draws the two filter ticks with the shared Checkbox: shared look, named by the visible label, on a 36 px row", async () => {
    fetchMock.mockImplementation(async () => json(page([link()])));
    renderWithProviders(<SupplierProductListScreen />);
    await screen.findByText("E08S03EDP");
    for (const name of ["Lặp", "SP Cha"]) {
      const box = screen.getByRole("checkbox", { name });
      expect(box).toHaveClass("size-4", "accent-accent", "focus-visible:ring-2", "focus-visible:ring-ring");
      const label = box.closest("label")!;
      expect(label).toHaveClass("h-row", "text-text-2");
      expect(label).toHaveTextContent(name);
      expect(box).not.toBeChecked();
      await userEvent.click(within(label).getByText(name));
      expect(box).toBeChecked();
    }
  });

  it("shows the empty state in a card, and the error as an Alert with 'Thử lại' and the trace (VS-11)", async () => {
    fetchMock.mockImplementationOnce(async () => json(page([])));
    const { unmount } = renderWithProviders(<SupplierProductListScreen />);
    const empty = await screen.findByText("Không tìm thấy sản phẩm nhà cung cấp");
    expect(empty.closest(".rounded-card")).not.toBeNull();
    expect(screen.queryByRole("table")).toBeNull();
    unmount();

    fetchMock.mockReset();
    fetchMock.mockImplementation(async () => json({ title: "x", status: 500, traceId: "tr1" }, 500));
    renderWithProviders(<SupplierProductListScreen />);
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveClass("bg-danger-tint", "text-danger");
    expect(alert).toHaveTextContent("Không tải được danh sách sản phẩm nhà cung cấp.");
    expect(within(alert).getByText("Trace: tr1")).toHaveClass("font-mono");
    expect(within(alert).getByRole("button", { name: "Thử lại" })).toBeInTheDocument();
  });

  it("shows the bulk delete failure as an Alert in the shared dialog", async () => {
    fetchMock.mockImplementation(async (u: string, init?: RequestInit) =>
      init?.method === "POST" && String(u).endsWith("/bulk-delete")
        ? json({ title: "boom", status: 500, traceId: "t" }, 500)
        : json(page([link()])),
    );
    renderWithProviders(<SupplierProductListScreen />);
    await screen.findByText("E08S03EDP");
    await userEvent.click(screen.getByRole("checkbox", { name: "Chọn tất cả" }));
    await userEvent.click(screen.getByRole("button", { name: "Thao tác" }));
    await userEvent.click(screen.getByRole("menuitem", { name: "Xóa các dòng đã chọn" }));
    const dialog = screen.getByRole("dialog", { name: "Xóa các dòng đã chọn" });
    expect(within(dialog).getByText("Bạn có chắc muốn xóa 1 dòng đã chọn?")).toBeInTheDocument();
    await userEvent.click(within(dialog).getByRole("button", { name: "Xóa" }));
    const alert = await within(dialog).findByRole("alert");
    expect(alert).toHaveTextContent("Không thể xóa. Vui lòng thử lại.");
    expect(alert).toHaveClass("bg-danger-tint");
  });
});

// ─── Add form (SCR-023) ───────────────────────────────────────────────────────

describe("SupplierProductForm on the shared components (T-268)", () => {
  let postResponse: () => Response;

  beforeEach(() => {
    postResponse = () => json({ items: [] }, 201);
    fetchMock.mockImplementation(async (u: string, init?: RequestInit) => {
      const url = String(u);
      if (init?.method === "POST") return postResponse();
      if (url.includes("/suppliers/search")) return json({ items: SUPPLIERS, page: 1, pageSize: 20, totalCount: 2 });
      if (url.includes("/selectable-products")) return json({ items: PRODUCTS });
      return json({});
    });
  });

  async function pickSupplier(name = "Công ty A (0365664813)") {
    await userEvent.click(screen.getByRole("combobox", { name: /^Nhà cung cấp/ }));
    await userEvent.click(await screen.findByRole("option", { name }));
  }
  async function pickProduct(optionName: RegExp) {
    await userEvent.click(screen.getByRole("combobox", { name: /^Sản phẩm/ }));
    await userEvent.click(await screen.findByRole("option", { name: optionName }));
  }

  it("puts 'Sản phẩm đã chọn' in the shared named, focusable, relative region, with the empty row spanning three columns (R-4)", () => {
    renderWithProviders(<SupplierProductForm />);
    const region = screen.getByRole("region", { name: "Sản phẩm đã chọn" });
    expect(region).toHaveAttribute("tabindex", "0");
    expect(region).toHaveClass("relative", "overflow-x-auto", "rounded-card", "border-line");
    const table = within(region).getByRole("table", { name: "Sản phẩm đã chọn" });
    expect(within(table).getAllByRole("columnheader").map((h) => h.textContent)).toEqual(["Mã", "Tên", "Xóa"]);
    expect(within(table).getByText("Xóa")).toHaveClass("sr-only");
    const empty = within(table).getByText("Chưa chọn sản phẩm nào");
    expect(empty).toHaveAttribute("colspan", "3");
    expect(empty).toHaveClass("text-text-2");
  });

  it("draws a chosen product as a row with a mono code and an icon button 'Bỏ chọn <mã>' (VS-31)", async () => {
    renderWithProviders(<SupplierProductForm />);
    await pickSupplier();
    await pickProduct(/E08S03EDP/);
    const table = screen.getByRole("table", { name: "Sản phẩm đã chọn" });
    const code = within(table).getByText("E08S03EDP");
    expect(code).toHaveClass("font-mono", "tabular-nums");
    const remove = within(table).getByRole("button", { name: "Bỏ chọn E08S03EDP" });
    expect(remove.textContent).toBe("");
    expect(remove.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
    expect(remove).toHaveClass("size-8", "hover:text-danger", "focus-visible:ring-2", "focus-visible:ring-ring");
    expect(within(table).getAllByRole("columnheader")).toHaveLength(3);
    expect(table.querySelectorAll("tbody tr")).toHaveLength(1);
  });

  it("marks the conflicting row with the danger tint and ties the product error to the table as its description (VS-33)", async () => {
    postResponse = () =>
      json(
        {
          title: "Conflict",
          status: 409,
          traceId: "t",
          errors: { productIds: ["Sản phẩm E08S03EDP đã được liên kết với nhà cung cấp này."] },
        },
        409,
      );
    renderWithProviders(<SupplierProductForm />);
    await pickSupplier();
    await pickProduct(/E08S03EDP/);
    await pickProduct(/E09/);
    await userEvent.click(screen.getByRole("button", { name: "Lưu" }));

    const message = await screen.findByText(/Sản phẩm E08S03EDP đã được liên kết/);
    const container = message.closest('[role="alert"]')!;
    expect(container).toHaveAttribute("id", "spf-selected-errors");
    expect(container).toHaveClass("text-danger");
    const table = screen.getByRole("table", { name: "Sản phẩm đã chọn" });
    expect(table).toHaveAccessibleDescription("Sản phẩm E08S03EDP đã được liên kết với nhà cung cấp này.");
    const rows = table.querySelectorAll("tbody tr");
    expect(rows[0]).toHaveAttribute("data-conflict", "true");
    expect(rows[0]).toHaveClass("bg-danger-tint");
    expect(rows[1]).not.toHaveClass("bg-danger-tint");
    // The conflict is also in words (the message names the code), not only in the tint.
    expect(within(rows[0] as HTMLElement).getByText("E08S03EDP")).toBeInTheDocument();
  });

  it("shows the empty-submit errors as danger text and sends nothing; no description while there is no error", async () => {
    renderWithProviders(<SupplierProductForm />);
    const table = screen.getByRole("table", { name: "Sản phẩm đã chọn" });
    expect(table).not.toHaveAttribute("aria-describedby");
    await userEvent.click(screen.getByRole("button", { name: "Lưu" }));
    const supplierError = await screen.findByText("Vui lòng chọn nhà cung cấp.");
    expect(supplierError).toHaveClass("text-danger");
    const productError = screen.getByText("Vui lòng chọn ít nhất một sản phẩm.");
    expect(productError.closest('[role="alert"]')).toHaveAttribute("id", "spf-selected-errors");
    expect(table).toHaveAccessibleDescription("Vui lòng chọn ít nhất một sản phẩm.");
    expect(fetchMock.mock.calls.filter((c) => (c[1] as RequestInit | undefined)?.method === "POST")).toHaveLength(0);
  });

  it("puts the product messages in the alert as paragraphs: no list item outside a list (axe rule listitem, T-268 retry)", async () => {
    renderWithProviders(<SupplierProductForm />);
    await userEvent.click(screen.getByRole("button", { name: "Lưu" }));
    const empty = (await screen.findByText("Vui lòng chọn ít nhất một sản phẩm.")).closest('[role="alert"]') as HTMLElement;
    expect(empty).toHaveAttribute("id", "spf-selected-errors");
    expect(empty.tagName).toBe("DIV");
    expect(empty.querySelector("li")).toBeNull();
    expect(within(empty).queryByRole("list")).toBeNull();
    expect(within(empty).queryAllByRole("listitem")).toHaveLength(0);
    expect(within(empty).getAllByText(/./).map((n) => n.tagName)).toEqual(["P"]);

    // Several server messages: one paragraph each, the same words, the same container and id.
    postResponse = () =>
      json(
        {
          title: "Conflict",
          status: 409,
          traceId: "t",
          errors: {
            productIds: [
              "Sản phẩm E08S03EDP đã được liên kết với nhà cung cấp này.",
              "Sản phẩm E09 đã được liên kết với nhà cung cấp này.",
            ],
          },
        },
        409,
      );
    await pickSupplier();
    await pickProduct(/E08S03EDP/);
    await pickProduct(/E09/);
    await userEvent.click(screen.getByRole("button", { name: "Lưu" }));
    const first = await screen.findByText("Sản phẩm E08S03EDP đã được liên kết với nhà cung cấp này.");
    const container = first.closest('[role="alert"]') as HTMLElement;
    expect(container).toHaveAttribute("id", "spf-selected-errors");
    const paragraphs = within(container).getAllByText(/liên kết/);
    expect(paragraphs.map((p) => p.tagName)).toEqual(["P", "P"]);
    expect(paragraphs.map((p) => p.textContent)).toEqual([
      "Sản phẩm E08S03EDP đã được liên kết với nhà cung cấp này.",
      "Sản phẩm E09 đã được liên kết với nhà cung cấp này.",
    ]);
    expect(container.querySelector("li")).toBeNull();
    expect(screen.getByRole("table", { name: "Sản phẩm đã chọn" })).toHaveAttribute("aria-describedby", "spf-selected-errors");

    // The guard behind the axe rule: every list item the page draws without a role of its own sits in a real list.
    const orphans = Array.from(document.querySelectorAll("li:not([role])")).filter((li) => {
      const parent = li.parentElement;
      return !parent || !/^(UL|OL)$/.test(parent.tagName) || (parent.hasAttribute("role") && parent.getAttribute("role") !== "list");
    });
    expect(orphans).toEqual([]);
  });

  it("shows a save failure as an error Alert and a save success as a success Alert, each with an icon and words", async () => {
    postResponse = () => json({ title: "boom", status: 500, traceId: "t" }, 500);
    renderWithProviders(<SupplierProductForm />);
    await pickSupplier();
    await pickProduct(/E08S03EDP/);
    await userEvent.click(screen.getByRole("button", { name: "Lưu" }));
    const failure = await screen.findByRole("alert");
    expect(failure).toHaveTextContent("Không thể lưu. Vui lòng thử lại.");
    expect(failure).toHaveClass("bg-danger-tint", "text-danger");
    expect(failure.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
    // The selection stays after a failure.
    expect(screen.getByText("Nước hoa E08 50ml")).toBeInTheDocument();

    postResponse = () => json({ items: [{ id: "l1" }] }, 201);
    await userEvent.click(screen.getByRole("button", { name: "Lưu" }));
    const text = await screen.findByText(/Đã lưu 1 sản phẩm/);
    const success = text.closest('[role="status"]')!;
    expect(success).toHaveClass("bg-success-tint", "text-success");
    expect(success.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
    expect(text).toHaveTextContent('Đã lưu 1 sản phẩm cho nhà cung cấp "Công ty A".');
    await waitFor(() => expect(screen.queryByRole("alert")).toBeNull());
  });

  it("restyles the two radios on the accent with a ring, on a 36 px row; 'Tiếp tục thêm' stays the default (VS-34)", () => {
    renderWithProviders(<SupplierProductForm />);
    const group = screen.getByRole("group", { name: "Sau khi lưu" });
    const radios = within(group).getAllByRole("radio");
    expect(radios.map((r) => r.closest("label")!.textContent)).toEqual(["Tiếp tục thêm", "Xem danh sách"]);
    for (const radio of radios) {
      expect(radio).toHaveClass("size-4", "accent-accent", "focus-visible:ring-2", "focus-visible:ring-ring");
      expect(radio.closest("label")).toHaveClass("min-h-row", "text-text");
    }
    expect(radios[0]).toBeChecked();
    expect(radios[1]).not.toBeChecked();
  });

  it("gives 'Lưu' the primary look (it was green) and 'Huỷ' the secondary one, in the same order (VS-35)", () => {
    renderWithProviders(<SupplierProductForm />);
    const save = screen.getByRole("button", { name: "Lưu" });
    const cancel = screen.getByRole("button", { name: "Huỷ" });
    expect(save).toHaveClass("bg-accent", "text-accent-text");
    expect(save.className).not.toMatch(/green|primary-/);
    expect(cancel).toHaveClass("border-line-strong", "bg-surface-card");
    expect(save.compareDocumentPosition(cancel) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    // One card named "Thông tin" holds the pickers, the table and the radios.
    const card = screen.getByRole("heading", { name: "Thông tin" }).closest("section")!;
    expect(card).toHaveClass("rounded-card", "border-line", "bg-surface-card");
    expect(card).toContainElement(screen.getByRole("table", { name: "Sản phẩm đã chọn" }));
  });
});

// ─── Token hygiene (AC-007-15, -16) ───────────────────────────────────────────

describe("Token hygiene of the supplier-product folder (AC-007-15, -16)", () => {
  function sourceFiles(dir: string): string[] {
    return readdirSync(dir).flatMap((name) => {
      const full = resolve(dir, name);
      return statSync(full).isDirectory() ? sourceFiles(full) : /\.tsx?$/.test(name) ? [full] : [];
    });
  }
  const files = sourceFiles(resolve(process.cwd(), "src/features/supplier-products"));
  const strip = (src: string) => src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
  const code = (file: string) => strip(readFileSync(file, "utf8"));

  it("covers the screens, the form, the table, the filters, the pickers and the T-253 components", () => {
    const names = files.map((f) => f.replace(/\\/g, "/").split("/").pop());
    for (const expected of [
      "SupplierProductListScreen.tsx",
      "SupplierProductTable.tsx",
      "SupplierProductFilters.tsx",
      "SupplierProductForm.tsx",
      "SupplierPicker.tsx",
      "ProductPicker.tsx",
      "Combobox.tsx",
      "ConfirmDialog.tsx",
    ]) {
      expect(names).toContain(expected);
    }
  });

  it.each([
    ["a raw palette utility", /\b(?:bg|text|border|ring|divide|outline|fill|stroke|from|to|via|decoration|placeholder|accent|caret)-(?:gray|grey|slate|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-\d{2,3}\b/],
    ["a legacy gray or green class", /\b(?:gray|green)-\d/],
    ["a legacy primary or numbered danger step (includes text-primary-300, -400, -500)", /\b(?:primary|danger)-\d{2,3}\b/],
    ["a hex colour", /#[0-9a-fA-F]{3,8}\b/],
    ["white as a utility", /\b(?:bg|text|border)-(?:white|black)\b/],
    ["an arbitrary value", /\b(?:w|h|min-w|min-h|max-w|max-h|size|p|px|py|m|mx|my|mt|mb|ml|mr|top|left|right|bottom|inset|gap|text|bg|border|rounded|shadow|ring|z|leading|tracking|grid-cols|basis)-\[/],
    ["an inline style", /style=\{\{/],
    ["transition-all", /transition-all/],
    ["a numbered shadow", /\bshadow-(?:sm|md|lg|xl|2xl)\b/],
    ["a bare rounded class", /\brounded(?:-md|-lg)?(?=[\s"'`])/],
    ["a text glyph used as an icon", /[⋯●○▾✓×]/],
  ])("has no %s", (_, pattern) => {
    expect(files.filter((f) => pattern.test(code(f)))).toEqual([]);
  });

  it("gives every outline-none a focus ring on the same line", () => {
    const bare = files.flatMap((f) =>
      code(f)
        .split("\n")
        .filter((line) => line.includes("outline-none") && !line.includes("ring-"))
        .map((line) => `${f}: ${line.trim()}`),
    );
    expect(bare).toEqual([]);
  });

  it("uses no hand-written table scroll wrapper", () => {
    expect(files.filter((f) => /overflow-x-auto/.test(code(f)))).toEqual([]);
  });
});
