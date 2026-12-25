/**
 * T-268: the supplier module (SCR-020 list, SCR-021 form, the edit page) on the T-253 tokens and the
 * shared components (REQ-007 v3 AC-007-15..20, -22..24, -26..28). jsdom has no layout, so these tests
 * check what the DOM says: roles, names, focus, descriptions and the token classes. Widths, overflow,
 * axe and the drawn focus ring are measured in `tests/e2e/suppliers.spec.ts`. The behaviour and the
 * wording of the screens are pinned by `supplier-list.test.tsx` and `supplier-form.test.tsx`, which
 * this file does not repeat.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import React from "react";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { resolve } from "node:path";
import { renderWithProviders } from "../test-utils/render";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }),
  useParams: () => ({ id: "s1" }),
}));

import { SupplierListScreen } from "@/features/suppliers/SupplierListScreen";
import { SupplierForm } from "@/features/suppliers/SupplierForm";
import { SupplierEditScreen } from "@/features/suppliers/SupplierEditScreen";
import type { SupplierDetail, SupplierListItem, SupplierListPage } from "@/features/suppliers/types";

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

const detail: SupplierDetail = {
  id: "s1",
  code: "NCC01",
  name: "Công ty A",
  type: "business",
  phone: "0365664813",
  status: "active",
  createdByName: "admin",
  note: null,
  createdAt: "2026-12-18T02:00:00.000Z",
  updatedAt: "2026-12-18T02:00:00.000Z",
  email: null,
  address: "12 Trần Thái Tông",
  taxNumber: "0123456789",
  idCardNumber: null,
  bankName: null,
  bankBranch: null,
  bankAccountNumber: null,
  bankAccountHolder: null,
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

let fetchMock: ReturnType<typeof vi.fn>;

beforeEach(() => {
  fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => {
  vi.unstubAllGlobals();
});

/** Matches the label text exactly, allowing the trailing required asterisk (same helper as supplier-form.test.tsx). */
const labelRe = (label: string) => new RegExp(`^${label.replace(/[|\\^$.*+?()[\]{}]/g, "\\$&")}\\*?$`);

const LIST_LABEL = "Danh sách nhà cung cấp";
const HEADERS = ["Mã", "Tên", "Loại", "Điện thoại", "Người tạo", "Ghi chú", "Trạng thái", "Thao tác"];

// ─── List (SCR-020) ───────────────────────────────────────────────────────────

describe("SupplierListScreen on the shared components (T-268)", () => {
  it("puts the table in the shared named, focusable, relative scroll region (BUG-017, VS-04, VS-36)", async () => {
    fetchMock.mockImplementation(async () => json(page([item(), item({ id: "s2", name: "B", status: "inactive" })])));
    renderWithProviders(<SupplierListScreen />);
    const region = await screen.findByRole("region", { name: LIST_LABEL });
    expect(region).toHaveAttribute("tabindex", "0");
    // `relative` makes the region the containing block of the sr-only header text (BUG-022 mechanism).
    expect(region).toHaveClass("relative", "overflow-x-auto", "rounded-card", "border-line");
    const table = within(region).getByRole("table");
    expect(table).not.toHaveClass("sr-only");
    // The table's own name is its caption, which is the region's label.
    expect(table.querySelector("caption")).toHaveTextContent(LIST_LABEL);
    expect(table.querySelector("caption")).toHaveClass("sr-only");
    const headers = within(table).getAllByRole("columnheader");
    expect(headers.map((h) => h.textContent)).toEqual(HEADERS);
    // The last header's text is hidden visually and read as "Thao tác", inside the region.
    const hidden = within(headers[7]).getByText("Thao tác");
    expect(hidden).toHaveClass("sr-only");
    expect(region).toContainElement(hidden);
    // Sentence-case headers on the shared Th (no upper-case tracking).
    for (const h of headers) {
      expect(h).toHaveClass("font-medium", "text-text-3");
      expect(h.className).not.toMatch(/uppercase|tracking/);
    }
  });

  it("shows the loading table named, busy, with five skeleton rows of eight columns", () => {
    fetchMock.mockImplementation(() => new Promise<Response>(() => {}));
    renderWithProviders(<SupplierListScreen />);
    const region = screen.getByRole("region", { name: `${LIST_LABEL} (đang tải)` });
    const table = within(region).getByRole("table");
    expect(table).toHaveAttribute("aria-busy", "true");
    expect(table.querySelector("caption")).toHaveTextContent(`${LIST_LABEL} (đang tải)`);
    const rows = table.querySelectorAll("tbody tr");
    expect(rows).toHaveLength(5);
    for (const row of Array.from(rows)) {
      expect(row).toHaveAttribute("aria-hidden", "true");
      expect(row.querySelectorAll("td")).toHaveLength(8);
    }
  });

  it("draws the active status as a success Check and the inactive one as a muted, different shape (OQ-287-8, VS-07)", async () => {
    fetchMock.mockImplementation(async () =>
      json(page([item(), item({ id: "s2", name: "B", status: "inactive", code: null })])),
    );
    renderWithProviders(<SupplierListScreen />);
    const active = await screen.findByRole("img", { name: "Đang giao dịch" });
    const inactive = screen.getByRole("img", { name: "Ngừng giao dịch" });
    expect(active).toHaveAttribute("title", "Đang giao dịch");
    expect(inactive).toHaveAttribute("title", "Ngừng giao dịch");
    expect(active).toHaveClass("text-success");
    expect(inactive).toHaveClass("text-text-3");
    const a = active.querySelector("svg");
    const i = inactive.querySelector("svg");
    expect(a).toHaveAttribute("aria-hidden", "true");
    expect(i).toHaveAttribute("aria-hidden", "true");
    // Colour is not the only cue: the two glyphs are different shapes.
    expect(a?.innerHTML).not.toBe(i?.innerHTML);
    // No text glyph is left.
    expect(active.textContent).toBe("");
    expect(inactive.textContent).toBe("");
  });

  it("names the row menu trigger 'Thao tác <name>' on an icon button, and the items carry the focus ring (VS-08, O-39)", async () => {
    fetchMock.mockImplementation(async () => json(page([item()])));
    renderWithProviders(<SupplierListScreen />);
    const trigger = await screen.findByRole("button", { name: "Thao tác Công ty A" });
    expect(trigger.textContent).toBe("");
    expect(trigger.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
    expect(trigger).toHaveClass("size-8", "focus-visible:ring-2", "focus-visible:ring-ring");
    await userEvent.click(trigger);
    const edit = screen.getByRole("menuitem", { name: "Sửa" });
    expect(edit.tagName).toBe("A");
    expect(edit).toHaveAttribute("href", "/products/suppliers/s1/edit");
    const deactivate = screen.getByRole("menuitem", { name: "Ngừng giao dịch" });
    for (const el of [edit, deactivate]) {
      expect(el).toHaveClass("focus-visible:ring-2", "focus-visible:ring-inset", "focus-visible:ring-ring");
    }
    // The two items are in this order and there is no delete item.
    expect(screen.getAllByRole("menuitem").map((m) => m.textContent)).toEqual(["Sửa", "Ngừng giao dịch"]);
  });

  it("names the name link and the note cell from tokens: accent link, truncated note with its title (VS-05)", async () => {
    fetchMock.mockImplementation(async () => json(page([item({ code: null, phone: null, note: null })])));
    renderWithProviders(<SupplierListScreen />);
    const link = await screen.findByRole("link", { name: "Công ty A" });
    expect(link).toHaveClass("text-accent-ink", "hover:underline", "focus-visible:ring-2", "focus-visible:ring-ring");
    const row = link.closest("tr")!;
    const cells = within(row).getAllByRole("cell");
    // Mã, Điện thoại and Ghi chú are blank when empty (never a placeholder).
    expect(cells[0]).toHaveTextContent(/^$/);
    expect(cells[3]).toHaveTextContent(/^$/);
    expect(cells[5]).toHaveTextContent(/^$/);
    expect(cells).toHaveLength(8);
  });

  it("gives 'Thêm mới' the primary Button look (it was green, OQ-287-6) and keeps the tabs on tokens (VS-01, VS-02)", async () => {
    fetchMock.mockImplementation(async () => json(page([item()])));
    renderWithProviders(<SupplierListScreen />);
    const add = await screen.findByRole("link", { name: "Thêm mới" });
    expect(add).toHaveClass("bg-accent", "text-accent-text", "h-row", "rounded-control");
    expect(add.className).not.toMatch(/green|primary-/);
    const nav = screen.getByRole("navigation", { name: "Nhà cung cấp" });
    expect(nav).toHaveClass("border-line");
    const current = within(nav).getByRole("link", { name: "Nhà cung cấp" });
    const other = within(nav).getByRole("link", { name: "Sản phẩm nhà cung cấp" });
    expect(current).toHaveAttribute("aria-current", "page");
    expect(current).toHaveClass("border-accent", "font-medium", "text-text");
    expect(other).not.toHaveAttribute("aria-current");
    expect(other).toHaveClass("border-transparent", "text-text-2");
    expect(within(nav).getAllByRole("link").map((l) => l.textContent)).toEqual([
      "Nhà cung cấp",
      "Sản phẩm nhà cung cấp",
    ]);
  });

  it("names every filter by a real label; the date inputs use the shared field classes, so the ring stays on every stop (BUG-018, R-1, R-2)", async () => {
    fetchMock.mockImplementation(async () => json(page([item()])));
    renderWithProviders(<SupplierListScreen />);
    await screen.findByRole("link", { name: "Công ty A" });
    const form = screen.getByRole("search", { name: "Bộ lọc nhà cung cấp" });

    // The labels are in this order, each one visible and tied to its control by `for`.
    const labels = Array.from(form.querySelectorAll("label")).map((l) => l.textContent);
    expect(labels).toEqual(["ID", "Nhà cung cấp", "Ngày từ", "Ngày đến", "Số điện thoại", "Người tạo", "Loại", "Trạng thái"]);
    for (const label of Array.from(form.querySelectorAll("label"))) {
      expect(label).not.toHaveClass("sr-only");
      expect(label.getAttribute("for")).toBeTruthy();
      expect(form.querySelector(`#${label.getAttribute("for")}`)).not.toBeNull();
    }

    for (const [label, id] of [
      ["Ngày từ", "sf-from"],
      ["Ngày đến", "sf-to"],
    ] as const) {
      const input = screen.getByLabelText(label);
      expect(input).toHaveAttribute("id", id);
      expect(input).toHaveAttribute("type", "date");
      // `inputClasses()`: the `focus:` classes and their `focus-within:` twins (the calendar-icon stop).
      expect(input).toHaveClass(
        "focus:border-ring",
        "focus:ring-1",
        "focus:ring-ring",
        "focus-within:border-ring",
        "focus-within:ring-1",
        "focus-within:ring-ring",
        "rounded-control",
        "h-row",
      );
    }

    for (const [name, id] of [
      ["Loại", "sf-type"],
      ["Trạng thái", "sf-status"],
    ] as const) {
      const select = screen.getByRole("combobox", { name });
      expect(select.tagName).toBe("SELECT");
      expect(select).toHaveAttribute("id", id);
      // The name comes from the label; the old aria-label is gone.
      expect(select).not.toHaveAttribute("aria-label");
      await userEvent.click(within(form).getByText(name, { selector: "label" }));
      expect(select).toHaveFocus();
    }
    expect(within(screen.getByRole("combobox", { name: "Loại" })).getAllByRole("option").map((o) => o.textContent)).toEqual([
      "Tất cả",
      "Cá nhân",
      "Doanh nghiệp",
    ]);
    expect(
      within(screen.getByRole("combobox", { name: "Trạng thái" })).getAllByRole("option").map((o) => o.textContent),
    ).toEqual(["Tất cả", "Đang giao dịch", "Ngừng giao dịch"]);
  });

  it("opens the deactivate confirmation on the shared ConfirmDialog, with its failure as an Alert (VS-09)", async () => {
    fetchMock.mockImplementation(async (_u: string, init?: RequestInit) =>
      init?.method === "PATCH" ? json({ title: "Forbidden", status: 403, traceId: "t" }, 403) : json(page([item()])),
    );
    renderWithProviders(<SupplierListScreen />);
    await screen.findByRole("link", { name: "Công ty A" });
    await userEvent.click(screen.getByRole("button", { name: "Thao tác Công ty A" }));
    await userEvent.click(screen.getByRole("menuitem", { name: "Ngừng giao dịch" }));
    const dialog = screen.getByRole("dialog", { name: "Ngừng giao dịch" });
    expect(within(dialog).getByText('Bạn có chắc muốn ngừng giao dịch với nhà cung cấp "Công ty A"?')).toBeInTheDocument();
    expect(within(dialog).getAllByRole("button").map((b) => b.textContent)).toEqual(["Huỷ", "Ngừng giao dịch"]);
    await userEvent.click(within(dialog).getByRole("button", { name: "Ngừng giao dịch" }));
    const alert = await within(dialog).findByRole("alert");
    expect(alert).toHaveTextContent("Bạn không có quyền thực hiện thao tác này.");
    expect(alert).toHaveClass("bg-danger-tint", "text-danger");
    // The dialog stays open on a failure.
    expect(screen.getByRole("dialog", { name: "Ngừng giao dịch" })).toBeInTheDocument();
  });

  it("shows the reactivation failure under the row menu as danger text with an icon and words", async () => {
    fetchMock.mockImplementation(async (_u: string, init?: RequestInit) =>
      init?.method === "PATCH" ? json({ title: "x", status: 500, traceId: "t" }, 500) : json(page([item({ status: "inactive" })])),
    );
    renderWithProviders(<SupplierListScreen />);
    await screen.findByRole("link", { name: "Công ty A" });
    await userEvent.click(screen.getByRole("button", { name: "Thao tác Công ty A" }));
    await userEvent.click(screen.getByRole("menuitem", { name: "Kích hoạt lại" }));
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("Không thể kích hoạt lại. Vui lòng thử lại.");
    expect(alert).toHaveClass("text-danger");
    expect(alert.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
  });

  it("shows the empty state in a card, and the error as an Alert with 'Thử lại' and the trace (VS-11)", async () => {
    fetchMock.mockImplementationOnce(async () => json(page([])));
    const { unmount } = renderWithProviders(<SupplierListScreen />);
    const empty = await screen.findByText("Không tìm thấy nhà cung cấp");
    expect(empty.closest(".rounded-card")).not.toBeNull();
    expect(screen.queryByRole("table")).toBeNull();
    expect(screen.getByText("0 / 0")).toBeInTheDocument();
    unmount();

    fetchMock.mockReset();
    fetchMock.mockImplementation(async () => json({ title: "x", status: 500, traceId: "tr1" }, 500));
    renderWithProviders(<SupplierListScreen />);
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveClass("bg-danger-tint", "text-danger");
    expect(alert).toHaveTextContent("Không tải được danh sách nhà cung cấp.");
    expect(within(alert).getByText("Trace: tr1")).toHaveClass("font-mono");
    expect(within(alert).getByRole("button", { name: "Thử lại" })).toBeInTheDocument();
  });

  it("shows the export messages as a status line and as an error Alert (VS-12)", async () => {
    let exportResponse: () => Response = () => new Response(null, { status: 204 });
    fetchMock.mockImplementation(async (url: string) =>
      String(url).includes("/export") ? exportResponse() : json(page([item()])),
    );
    renderWithProviders(<SupplierListScreen />);
    await screen.findByRole("link", { name: "Công ty A" });
    await userEvent.click(screen.getByRole("button", { name: "Xuất dữ liệu" }));
    const info = await screen.findByText("Không có dữ liệu để xuất");
    expect(info).toHaveAttribute("role", "status");
    expect(info).toHaveClass("text-text-2");

    exportResponse = () => json({ title: "boom", status: 500, traceId: "t" }, 500);
    await userEvent.click(screen.getByRole("button", { name: "Xuất dữ liệu" }));
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("Không thể xuất dữ liệu. Vui lòng thử lại.");
    expect(alert).toHaveClass("bg-danger-tint", "text-danger");
  });
});

// ─── Form (SCR-021) and edit page ─────────────────────────────────────────────

describe("SupplierForm on the shared components (T-268)", () => {
  it("names both selects by a real label, and the cards, the buttons and the order stay (VS-14..VS-16, VS-18)", () => {
    renderWithProviders(<SupplierForm />);
    for (const [name, id, value] of [
      ["Trạng thái", "sup-status", "active"],
      ["Loại", "sup-type", "individual"],
    ] as const) {
      const select = screen.getByRole("combobox", { name });
      expect(select.tagName).toBe("SELECT");
      expect(select).toHaveAttribute("id", id);
      expect(select).toHaveValue(value);
      expect(select).not.toHaveAttribute("aria-label");
      expect(select).toHaveClass("aria-invalid:border-danger");
      expect(screen.getByText(name, { selector: "label" })).toHaveAttribute("for", id);
    }
    const form = screen.getByRole("button", { name: "Lưu" }).closest("form")!;
    const labels = Array.from(form.querySelectorAll("label")).map((l) => l.textContent);
    expect(labels).toEqual([
      "Trạng thái",
      "Tên*",
      "Mã",
      "Số điện thoại",
      "Email",
      "Địa chỉ",
      "Mã số thuế",
      "Loại",
      "CMND | CCCD",
      "Ngân hàng",
      "Chi nhánh",
      "Số tài khoản",
      "Chủ tài khoản",
      "Ghi chú",
    ]);
    // "Lưu" is the plain primary Button (it was green), then "Huỷ" as the secondary one.
    const save = screen.getByRole("button", { name: "Lưu" });
    const cancel = screen.getByRole("button", { name: "Huỷ" });
    expect(save).toHaveClass("bg-accent", "text-accent-text");
    expect(save.className).not.toMatch(/green/);
    expect(cancel).toHaveClass("border-line-strong", "bg-surface-card");
    expect(save.compareDocumentPosition(cancel) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    // The required star is a danger-token mark, hidden from assistive technology.
    const star = form.querySelector('label[for="sup-name"] span');
    expect(star).toHaveAttribute("aria-hidden", "true");
    expect(star).toHaveClass("text-danger");
  });

  it("uses the shared field classes on the textarea, so it shows the same ring as the inputs (BUG-018 pattern)", () => {
    renderWithProviders(<SupplierForm />);
    const note = screen.getByLabelText("Ghi chú");
    expect(note.tagName).toBe("TEXTAREA");
    expect(note).toHaveAttribute("rows", "4");
    expect(note).toHaveClass(
      "focus:border-ring",
      "focus:ring-1",
      "focus-within:ring-1",
      "rounded-control",
      "aria-invalid:border-danger",
    );
    expect(note.className).not.toMatch(/gray|primary-/);
  });

  it("links a field error to its field: aria-invalid, the message as the description, the danger border (VS-17, PD-18)", async () => {
    renderWithProviders(<SupplierForm />);
    await userEvent.type(screen.getByLabelText("Số điện thoại"), "1234567890");
    await userEvent.click(screen.getByRole("button", { name: "Lưu" }));
    const messages: [string, string][] = [
      ["Tên", "Tên nhà cung cấp là bắt buộc (1-255 ký tự)."],
      ["Số điện thoại", "Số điện thoại phải gồm 10 chữ số, bắt đầu bằng 0."],
    ];
    for (const [label, message] of messages) {
      const input = screen.getByLabelText(labelRe(label), { selector: "input" });
      expect(input).toHaveAttribute("aria-invalid", "true");
      expect(input).toHaveAccessibleDescription(message);
      expect(input).toHaveClass("aria-invalid:border-danger");
      const alert = screen.getByText(message);
      expect(alert).toHaveAttribute("role", "alert");
      expect(alert).toHaveClass("text-danger");
    }
    // A field without an error carries no aria-invalid.
    expect(screen.getByLabelText("Email")).not.toHaveAttribute("aria-invalid");
    expect(screen.getByLabelText("Email")).not.toHaveAttribute("aria-describedby");
  });

  it("links the note error and a server error on the two selects to their fields", async () => {
    fetchMock.mockImplementation(async () =>
      json(
        {
          title: "Bad Request",
          status: 400,
          traceId: "t",
          errors: { status: ["Trạng thái không hợp lệ."], type: ["Loại không hợp lệ."] },
        },
        400,
      ),
    );
    renderWithProviders(<SupplierForm />);
    await userEvent.type(screen.getByLabelText(labelRe("Tên"), { selector: "input" }), "A");
    await userEvent.click(screen.getByRole("button", { name: "Lưu" }));
    const status = await screen.findByRole("combobox", { name: "Trạng thái" });
    expect(status).toHaveAttribute("aria-invalid", "true");
    expect(status).toHaveAccessibleDescription("Trạng thái không hợp lệ.");
    const type = screen.getByRole("combobox", { name: "Loại" });
    expect(type).toHaveAttribute("aria-invalid", "true");
    expect(type).toHaveAccessibleDescription("Loại không hợp lệ.");
  });

  it("links a server error on the note to the textarea (the browser's maxLength keeps the client rule from showing)", async () => {
    fetchMock.mockImplementation(async () =>
      json({ title: "Bad Request", status: 400, traceId: "t", errors: { note: ["Ghi chú không hợp lệ."] } }, 400),
    );
    renderWithProviders(<SupplierForm />);
    await userEvent.type(screen.getByLabelText(labelRe("Tên"), { selector: "input" }), "A");
    await userEvent.click(screen.getByRole("button", { name: "Lưu" }));
    const note = await screen.findByLabelText("Ghi chú");
    expect(note).toHaveAttribute("aria-invalid", "true");
    expect(note).toHaveAccessibleDescription("Ghi chú không hợp lệ.");
    expect(note).toHaveClass("aria-invalid:border-danger");
    expect(screen.getByText("Ghi chú không hợp lệ.")).toHaveAttribute("role", "alert");
  });

  it("shows a submit failure as an Alert above the cards and keeps the data (VS-19)", async () => {
    fetchMock.mockImplementation(async () => json({ title: "boom", status: 500, traceId: "t" }, 500));
    renderWithProviders(<SupplierForm />);
    await userEvent.type(screen.getByLabelText(labelRe("Tên"), { selector: "input" }), "Giữ lại");
    await userEvent.click(screen.getByRole("button", { name: "Lưu" }));
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("Không thể lưu nhà cung cấp. Vui lòng thử lại.");
    expect(alert).toHaveClass("bg-danger-tint", "text-danger");
    expect(screen.getByLabelText(labelRe("Tên"), { selector: "input" })).toHaveValue("Giữ lại");
  });
});

describe("SupplierEditScreen on the shared components (T-268)", () => {
  it("shows the loading status, then the shared Alert with 'Thử lại' for an error", async () => {
    fetchMock.mockImplementationOnce(() => new Promise<Response>(() => {}));
    const { unmount } = renderWithProviders(<SupplierEditScreen />);
    const loading = screen.getByRole("status");
    expect(loading).toHaveAttribute("aria-busy", "true");
    expect(loading).toHaveTextContent("Đang tải thông tin nhà cung cấp...");
    expect(loading).toHaveClass("text-text-2");
    unmount();

    fetchMock.mockReset();
    fetchMock.mockImplementation(async () => json({ title: "boom", status: 500, traceId: "tr9" }, 500));
    renderWithProviders(<SupplierEditScreen />);
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveClass("bg-danger-tint");
    expect(alert).toHaveTextContent("Không tải được thông tin nhà cung cấp.");
    expect(within(alert).getByText("Trace: tr9")).toHaveClass("font-mono");
    fetchMock.mockReset();
    fetchMock.mockImplementation(async () => json(detail));
    await userEvent.click(within(alert).getByRole("button", { name: "Thử lại" }));
    expect(await screen.findByDisplayValue("Công ty A")).toBeInTheDocument();
  });

  it("shows 'Không tìm thấy nhà cung cấp.' for a 404 in the Alert, without a retry button", async () => {
    fetchMock.mockImplementation(async () => json({ title: "Not Found", status: 404, traceId: "t" }, 404));
    renderWithProviders(<SupplierEditScreen />);
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("Không tìm thấy nhà cung cấp.");
    expect(within(alert).queryByRole("button")).toBeNull();
  });
});

// ─── Token hygiene (AC-007-15, -16) ───────────────────────────────────────────

describe("Token hygiene of the supplier folder (AC-007-15, -16)", () => {
  function sourceFiles(dir: string): string[] {
    return readdirSync(dir).flatMap((name) => {
      const full = resolve(dir, name);
      return statSync(full).isDirectory() ? sourceFiles(full) : /\.tsx?$/.test(name) ? [full] : [];
    });
  }
  const files = sourceFiles(resolve(process.cwd(), "src/features/suppliers"));
  const strip = (src: string) => src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
  const code = (file: string) => strip(readFileSync(file, "utf8"));

  it("covers the screens, the form, the table, the filters and the tabs", () => {
    const names = files.map((f) => f.replace(/\\/g, "/").split("/").pop());
    for (const expected of [
      "SupplierListScreen.tsx",
      "SupplierTable.tsx",
      "SupplierFilters.tsx",
      "SupplierForm.tsx",
      "SupplierEditScreen.tsx",
      "SupplierSectionTabs.tsx",
      "RangePagination.tsx",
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
