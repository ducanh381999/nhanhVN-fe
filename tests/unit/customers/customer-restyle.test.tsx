/**
 * T-265: the customer module (SCR-017 list, SCR-018 form, SCR-019 detail panel) on the T-253 tokens
 * and the shared components (REQ-007 v3 AC-007-15..20, -22..24, -26..28). jsdom has no layout, so
 * these tests check what the DOM says: roles, names, focus, descriptions and the token classes.
 * Widths, overflow and axe are measured in `tests/e2e/customers.spec.ts`. The behaviour and the
 * wording of the screens are pinned by `customer-list.test.tsx`, which this file does not repeat.
 */
import { describe, it, expect, vi } from "vitest";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import React from "react";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { resolve } from "node:path";
import { server, setupMswLifecycle } from "../test-utils/msw";
import { renderWithProviders } from "../test-utils/render";

setupMswLifecycle();

const mockPush = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: mockPush, replace: vi.fn(), back: vi.fn() }),
  useParams: () => ({ id: "cust-001" }),
}));

import { CustomerListScreen } from "@/features/customers/CustomerListScreen";
import { CustomerForm } from "@/features/customers/CustomerForm";
import { CustomerDetailPanel } from "@/features/customers/CustomerDetailPanel";
import EditCustomerPage from "@/app/(protected)/customers/[id]/edit/page";
import type { CustomerDetail, CustomerListItem } from "@/features/customers/types";

// ── Typed fixtures (the shapes of customers-api v1) ───────────────────────────

const NULL_STATS = {
  invoiceCount: null,
  points: null,
  purchaseDays: null,
  totalAmount: null,
  totalProducts: null,
  firstPurchaseDate: null,
  lastPurchaseDate: null,
};

const detail = (overrides: Partial<CustomerDetail> = {}): CustomerDetail => ({
  id: "cust-001",
  code: "KH00001",
  name: "Nguyễn Thị Lan",
  phone: "0982791186",
  type: "retail",
  level: null,
  groupId: "grp-001",
  groupName: "KHÁCH LẺ",
  cardCode: null,
  email: "lan@example.com",
  dateOfBirth: "1995-04-12",
  gender: "female",
  province3: "Hà Nội",
  district3: "Cầu Giấy",
  ward3: "Dịch Vọng",
  province2: null,
  ward2: null,
  address: "12 Trần Thái Tông",
  facebook: null,
  referrerId: null,
  referrerCode: null,
  referrerName: null,
  salespersonId: null,
  salespersonName: null,
  companyName: null,
  taxCode: null,
  companyAddress: null,
  idCard: "038095123456",
  note: null,
  tags: ["VIP"],
  stats: { ...NULL_STATS },
  createdAt: "2026-11-01T03:00:00.000Z",
  updatedAt: "2026-11-01T03:00:00.000Z",
  ...overrides,
});

/** Every field set, so every group of the "Thông tin" tab is shown. */
const FULL = detail({
  type: "wholesale",
  level: "Bạc",
  cardCode: "THE-0001",
  facebook: "https://facebook.com/lan.nguyen",
  province2: "Hà Nội",
  ward2: "Dịch Vọng",
  referrerId: "cust-002",
  referrerCode: "KH00002",
  referrerName: "Trần Văn Hùng",
  salespersonName: "Phạm Minh Tuấn",
  companyName: "Công ty Hoa Hồng",
  taxCode: "0312345678",
  companyAddress: "1 Lê Lợi, Quận 1",
  note: "Gọi trước 9 giờ sáng",
  tags: ["VIP", "Khách quen"],
  stats: {
    invoiceCount: 12,
    points: 340,
    purchaseDays: 9,
    totalAmount: "4500000",
    totalProducts: 31,
    firstPurchaseDate: "2025-01-05",
    lastPurchaseDate: "2026-11-30",
  },
});

const listItem = (i: number, overrides: Partial<CustomerListItem> = {}): CustomerListItem => ({
  id: `c-${i}`,
  code: `KH${String(i).padStart(5, "0")}`,
  name: `Khách số ${i}`,
  phone: i % 2 ? "0912345678" : null,
  type: i % 2 ? "retail" : "wholesale",
  level: null,
  groupId: null,
  groupName: i % 2 ? "KHÁCH LẺ" : null,
  cardCode: null,
  totalAmount: i % 2 ? 1500000 : null,
  points: i % 2 ? 12 : null,
  purchaseCount: i % 2 ? 3 : null,
  totalQuantity: null,
  purchaseCycleDays: null,
  createdAt: "2026-01-01T00:00:00Z",
  ...overrides,
});

function stubList(items: CustomerListItem[], totalCount = items.length) {
  server.use(
    http.get("*/api/v1/customers", () =>
      HttpResponse.json({ items, page: 1, pageSize: 20, totalCount }),
    ),
  );
}

function stubDetail(d: CustomerDetail) {
  server.use(http.get("*/api/v1/customers/:id", () => HttpResponse.json(d)));
}

function renderPanel(d: CustomerDetail = detail()) {
  stubDetail(d);
  const props = { onClose: vi.fn(), onDeleted: vi.fn(), onEdit: vi.fn() };
  renderWithProviders(<CustomerDetailPanel customerId="cust-001" {...props} />);
  return props;
}

// ─── List (SCR-017) ───────────────────────────────────────────────────────────

describe("Customer list: table (AC-007-17, -26, -27, -28)", () => {
  it("shows the loading table in a named, focusable region with the header and five skeleton rows", () => {
    renderWithProviders(<CustomerListScreen />);
    const region = screen.getByRole("region", { name: "Danh sách khách hàng (đang tải)" });
    expect(region).toHaveAttribute("tabindex", "0");
    const table = within(region).getByRole("table");
    expect(table).toHaveAttribute("aria-busy", "true");
    expect(within(table).getAllByRole("columnheader")).toHaveLength(9);
    const rows = region.querySelectorAll("tbody tr");
    expect(rows).toHaveLength(5);
    for (const row of Array.from(rows)) {
      expect(row).toHaveAttribute("aria-hidden", "true");
      expect(row.querySelectorAll("td")).toHaveLength(9);
    }
  });

  it("names the loaded table's scroll region with the shared ring, and never hides the table", async () => {
    stubList([listItem(1), listItem(2)]);
    renderWithProviders(<CustomerListScreen />);
    const region = await screen.findByRole("region", { name: "Danh sách khách hàng" });
    expect(region).toHaveAttribute("tabindex", "0");
    // `relative` keeps sr-only text inside the overflow container (PR-19).
    expect(region).toHaveClass("relative", "overflow-x-auto", "rounded-card", "border-line", "bg-surface-card");
    expect(region).toHaveClass("focus-visible:outline-none", "focus-visible:ring-2", "focus-visible:ring-ring");
    const table = within(region).getByRole("table");
    expect(table).not.toHaveClass("sr-only");
    expect(within(table).getByText("Danh sách khách hàng", { selector: "caption" })).toHaveClass("sr-only");
    region.focus();
    expect(region).toHaveFocus();
  });

  it("keeps the nine columns in order, the last three right-aligned, in sentence case", async () => {
    stubList([listItem(1)]);
    renderWithProviders(<CustomerListScreen />);
    const headers = await screen.findAllByRole("columnheader");
    expect(headers.map((h) => h.textContent)).toEqual([
      "Mã KH",
      "Khách hàng",
      "Loại",
      "Số điện thoại",
      "Cấp độ",
      "Nhóm",
      "Tổng tiền",
      "Điểm",
      "Lần mua",
    ]);
    for (const h of headers.slice(0, 6)) expect(h).toHaveClass("text-left", "text-text-3");
    for (const h of headers.slice(6)) expect(h).toHaveClass("text-right");
    for (const h of headers) expect(h).not.toHaveClass("uppercase");
  });

  it("shows each row with codes and figures in the mono face and a dash for an empty value", async () => {
    stubList([listItem(1), listItem(2)]);
    renderWithProviders(<CustomerListScreen />);
    const region = await screen.findByRole("region", { name: "Danh sách khách hàng" });
    const [, first, second] = within(region).getAllByRole("row");
    const firstCells = within(first).getAllByRole("cell");
    expect(firstCells.map((c) => c.textContent)).toEqual([
      "KH00001",
      "Khách số 1",
      "Khách lẻ",
      "0912345678",
      "—",
      "KHÁCH LẺ",
      "1500000",
      "12",
      "3",
    ]);
    expect(firstCells[0]).toHaveClass("font-mono", "tabular-nums");
    for (const cell of firstCells.slice(6)) expect(cell).toHaveClass("text-right", "font-mono", "tabular-nums");
    const secondCells = within(second).getAllByRole("cell");
    expect(secondCells.map((c) => c.textContent)).toEqual([
      "KH00002",
      "Khách số 2",
      "Khách buôn",
      "—",
      "—",
      "—",
      "—",
      "—",
      "—",
    ]);
  });

  it("styles the customer name as an accent link-button with the shared ring", async () => {
    stubList([listItem(1)]);
    renderWithProviders(<CustomerListScreen />);
    const name = await screen.findByRole("button", { name: "Khách số 1" });
    expect(name).toHaveClass("text-accent-ink", "font-medium", "wrap-anywhere");
    expect(name).toHaveClass("focus-visible:ring-2", "focus-visible:ring-ring");
  });

  it("shows the empty state in a card, without a table", async () => {
    stubList([]);
    renderWithProviders(<CustomerListScreen />);
    const title = await screen.findByText("Không tìm thấy khách hàng");
    expect(title).toHaveClass("text-text", "font-medium");
    expect(title.closest(".rounded-card")).toHaveClass("border-line", "bg-surface-card");
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Danh sách khách hàng" })).not.toBeInTheDocument();
  });

  it("shows a load failure as a shared alert with the trace line and a working 'Thử lại'", async () => {
    let calls = 0;
    server.use(
      http.get("*/api/v1/customers", () => {
        calls += 1;
        return calls === 1
          ? HttpResponse.json({ type: "", title: "Server Error", status: 500, traceId: "trace-123" }, { status: 500 })
          : HttpResponse.json({ items: [listItem(1)], page: 1, pageSize: 20, totalCount: 1 });
      }),
    );
    renderWithProviders(<CustomerListScreen />);
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveClass("bg-danger-tint", "text-danger");
    expect(alert).toHaveTextContent("Không tải được danh sách khách hàng.");
    expect(within(alert).getByText("Trace: trace-123")).toHaveClass("font-mono");
    await userEvent.click(within(alert).getByRole("button", { name: "Thử lại" }));
    expect(await screen.findByRole("button", { name: "Khách số 1" })).toBeInTheDocument();
  });

  it("keeps the pager and its words (20 rows per page)", async () => {
    stubList([listItem(1)], 45);
    renderWithProviders(<CustomerListScreen />);
    expect(await screen.findByText("Trang 1 / 3")).toBeInTheDocument();
    expect(screen.getByText("45 kết quả")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Trang sau" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "Trang trước" })).toBeDisabled();
  });
});

describe("Customer list: tabs, filters and the header action (AC-007-15, -17, -18)", () => {
  it("shows the five segment tabs in order: the open one with the accent underline, two disabled", async () => {
    stubList([listItem(1)]);
    renderWithProviders(<CustomerListScreen />);
    const tabs = await screen.findAllByRole("tab");
    expect(tabs.map((t) => t.textContent)).toEqual(["Tất cả", "Khách lẻ", "Khách buôn", "Khách VIP", "Khác"]);
    expect(screen.getByRole("tablist", { name: "Phân đoạn khách hàng" })).toBeInTheDocument();
    expect(tabs[0]).toHaveAttribute("aria-selected", "true");
    expect(tabs[0]).toHaveClass("border-accent", "font-medium", "text-text");
    expect(tabs[1]).toHaveClass("border-transparent", "text-text-2");
    for (const t of tabs.slice(0, 3)) {
      expect(t).toBeEnabled();
      expect(t).toHaveClass("focus-visible:ring-2", "focus-visible:ring-inset", "focus-visible:ring-ring");
    }
    for (const t of tabs.slice(3)) {
      expect(t).toBeDisabled();
      expect(t).toHaveClass("cursor-not-allowed", "text-text-3");
    }
  });

  it("moves the underline to the clicked tab and hides the type filter, as before", async () => {
    stubList([listItem(1)]);
    renderWithProviders(<CustomerListScreen />);
    expect(await screen.findByRole("combobox", { name: "Loại khách" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("tab", { name: "Khách buôn" }));
    expect(screen.getByRole("tab", { name: "Khách buôn" })).toHaveClass("border-accent");
    expect(screen.getByRole("tab", { name: "Tất cả" })).toHaveClass("border-transparent");
    expect(screen.queryByRole("combobox", { name: "Loại khách" })).not.toBeInTheDocument();
  });

  it("names the search box and both selects with a real label: a click on the label focuses the control", async () => {
    const user = userEvent.setup();
    stubList([listItem(1)]);
    renderWithProviders(<CustomerListScreen />);
    await screen.findByRole("button", { name: "Khách số 1" });

    await user.click(screen.getByText("Tìm theo tên, mã khách hàng", { selector: "label" }));
    expect(screen.getByRole("searchbox")).toHaveFocus();
    await user.click(screen.getByText("Loại khách", { selector: "label" }));
    expect(screen.getByRole("combobox", { name: "Loại khách" })).toHaveFocus();
    await user.click(screen.getByText("Nhóm khách hàng", { selector: "label" }));
    expect(screen.getByRole("combobox", { name: "Nhóm khách hàng" })).toHaveFocus();

    // The visible words are the ones the screen had: first options and the hidden-label placeholder.
    const type = screen.getByRole("combobox", { name: "Loại khách" }) as HTMLSelectElement;
    expect(Array.from(type.options).map((o) => o.textContent)).toEqual(["Tất cả loại", "Khách lẻ", "Khách buôn"]);
    expect(screen.getByRole("searchbox")).toHaveAttribute("placeholder", "Tìm tên, mã KH...");
    expect(screen.getByRole("combobox", { name: "Nhóm khách hàng" })).toHaveClass("border-line-strong", "rounded-control");
  });

  it("shows 'Thêm mới' as the shared accent button with a line icon, not a text plus", async () => {
    renderWithProviders(<CustomerListScreen />);
    const add = screen.getByRole("button", { name: "Thêm mới" });
    expect(add).toHaveClass("bg-accent", "text-accent-text");
    expect(add.className).not.toMatch(/green|primary-/);
    const icon = add.querySelector("svg");
    expect(icon).toHaveAttribute("aria-hidden", "true");
    expect(add.textContent).toBe("Thêm mới");
    expect(screen.getByRole("button", { name: "Lọc" })).toHaveClass("border-line-strong", "bg-surface-card");
  });

  it("opens the detail panel as a dialog from the name and returns focus to that name on Escape", async () => {
    const user = userEvent.setup();
    stubList([listItem(1)]);
    stubDetail(detail({ id: "c-1", name: "Khách số 1" }));
    renderWithProviders(<CustomerListScreen />);
    const opener = await screen.findByRole("button", { name: "Khách số 1" });
    await user.click(opener);
    const dialog = await screen.findByRole("dialog", { name: "Chi tiết khách hàng" });
    // The page behind is hidden from assistive technology while the panel is open.
    expect(screen.queryByRole("button", { name: "Thêm mới" })).not.toBeInTheDocument();
    await within(dialog).findByRole("heading", { level: 2, name: "Khách số 1" });
    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    await waitFor(() => expect(screen.getByRole("button", { name: "Khách số 1" })).toHaveFocus());
    expect(screen.getByRole("button", { name: "Thêm mới" })).toBeInTheDocument();
  });
});

// ─── Detail panel (SCR-019) ───────────────────────────────────────────────────

describe("Customer detail panel: the shared modal drawer (AC-007-19, -20, -24)", () => {
  it("is a dialog on the shared surface, at the old width, with the title read but not shown", async () => {
    renderPanel();
    const dialog = screen.getByRole("dialog", { name: "Chi tiết khách hàng" });
    expect(screen.queryByRole("complementary")).not.toBeInTheDocument();
    expect(dialog).toHaveAttribute("data-slot", "dialog-content");
    expect(dialog).toHaveClass("rounded-l-panel", "border-line", "bg-surface-card", "shadow-modal", "max-w-lg", "overflow-y-auto");
    expect(dialog.className).toContain("*:data-[slot=dialog-title]:sr-only");
    expect(document.querySelector('[data-slot="dialog-overlay"]')).toHaveClass("bg-scrim");

    // The shared surface's title (an h3) is the dialog's name; the visible heading is the customer.
    const title = dialog.querySelector('[data-slot="dialog-title"]');
    expect(title?.tagName).toBe("H3");
    expect(title).toHaveTextContent("Chi tiết khách hàng");
    const name = await within(dialog).findByRole("heading", { level: 2, name: "Nguyễn Thị Lan" });
    expect(name).toHaveClass("wrap-anywhere", "text-lg", "font-medium", "text-text");
    expect(within(dialog).getByText("KH00001", { selector: "p" })).toHaveClass("font-mono", "text-text-2");
  });

  it("shows eight skeleton rows in a named status region while loading", async () => {
    renderPanel();
    const status = screen.getByRole("status", { name: "Đang tải..." });
    expect(status).toHaveAttribute("aria-busy", "true");
    expect(status.children).toHaveLength(8);
    // The header shows a skeleton too, then the customer once the load is done.
    await within(screen.getByRole("dialog")).findByRole("heading", { level: 2, name: "Nguyễn Thị Lan" });
    expect(screen.queryByRole("status", { name: "Đang tải..." })).not.toBeInTheDocument();
  });

  it("shows a load failure as an alert with the trace, the old fallback heading and no retry", async () => {
    server.use(
      http.get("*/api/v1/customers/:id", () =>
        HttpResponse.json({ type: "", title: "Server Error", status: 500, traceId: "trace-9" }, { status: 500 }),
      ),
    );
    renderWithProviders(
      <CustomerDetailPanel customerId="cust-001" onClose={vi.fn()} onDeleted={vi.fn()} onEdit={vi.fn()} />,
    );
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveClass("bg-danger-tint", "text-danger");
    expect(alert).toHaveTextContent("Không tải được thông tin khách hàng.");
    expect(within(alert).getByText("Trace: trace-9")).toHaveClass("font-mono");
    expect(within(alert).queryByRole("button")).not.toBeInTheDocument();
    const dialog = screen.getByRole("dialog");
    expect(within(dialog).getByRole("heading", { level: 2, name: "Chi tiết khách hàng" })).toBeInTheDocument();
  });

  it("opens the 'Thao tác' menu inside the dialog with Sửa then Xóa, Xóa in the danger colour", async () => {
    const user = userEvent.setup();
    renderPanel();
    const dialog = screen.getByRole("dialog");
    const trigger = within(dialog).getByRole("button", { name: "Thao tác" });
    expect(trigger).toHaveClass("border-line-strong", "bg-surface-card", "h-row-compact");
    expect(trigger.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
    expect(trigger.textContent).toBe("Thao tác");
    await user.click(trigger);
    const menu = await screen.findByRole("menu");
    expect(dialog.contains(menu)).toBe(true);
    const items = within(menu).getAllByRole("menuitem");
    expect(items.map((i) => i.textContent)).toEqual(["Sửa", "Xóa"]);
    expect(items[1]).toHaveClass("text-danger");
    expect(items[0]).not.toHaveClass("text-danger");
  });

  it("opens the menu from the keyboard, moves with the arrow keys and closes with Escape before the panel", async () => {
    const user = userEvent.setup();
    const { onClose } = renderPanel();
    const dialog = screen.getByRole("dialog");
    const trigger = within(dialog).getByRole("button", { name: "Thao tác" });
    trigger.focus();
    await user.keyboard("{ArrowDown}");
    expect(await screen.findByRole("menuitem", { name: "Sửa" })).toHaveFocus();
    await user.keyboard("{ArrowDown}");
    expect(screen.getByRole("menuitem", { name: "Xóa" })).toHaveFocus();
    await user.keyboard("{ArrowDown}");
    expect(screen.getByRole("menuitem", { name: "Sửa" })).toHaveFocus();
    await user.keyboard("{ArrowUp}");
    expect(screen.getByRole("menuitem", { name: "Xóa" })).toHaveFocus();

    await user.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("menu")).not.toBeInTheDocument());
    await waitFor(() => expect(trigger).toHaveFocus());
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByRole("dialog")).toBeInTheDocument();

    await user.keyboard("{Escape}");
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("'Sửa' opens the edit form of this customer", async () => {
    const user = userEvent.setup();
    const { onEdit } = renderPanel();
    await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Thao tác" }));
    await user.click(await screen.findByRole("menuitem", { name: "Sửa" }));
    expect(onEdit).toHaveBeenCalledWith("cust-001");
  });

  it("closes on a click on the backdrop and on the close button, as before", async () => {
    const user = userEvent.setup();
    const { onClose } = renderPanel();
    fireEvent.click(document.querySelector('[data-slot="dialog-overlay"]')!);
    expect(onClose).toHaveBeenCalledTimes(1);
    const close = within(screen.getByRole("dialog")).getByRole("button", { name: "Đóng" });
    expect(close.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
    expect(close).toHaveClass("size-8", "focus-visible:ring-2", "focus-visible:ring-ring");
    await user.click(close);
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it("returns focus to the control that opened it when it closes", async () => {
    const user = userEvent.setup();
    function Host() {
      const [open, setOpen] = React.useState(false);
      return (
        <>
          <button type="button" onClick={() => setOpen(true)}>
            Mở khách
          </button>
          {open && (
            <CustomerDetailPanel
              customerId="cust-001"
              onClose={() => setOpen(false)}
              onDeleted={() => setOpen(false)}
              onEdit={vi.fn()}
            />
          )}
        </>
      );
    }
    renderWithProviders(<Host />);
    const opener = screen.getByRole("button", { name: "Mở khách" });
    await user.click(opener);
    const dialog = await screen.findByRole("dialog", { name: "Chi tiết khách hàng" });
    await within(dialog).findByRole("heading", { level: 2 });
    await user.click(within(dialog).getByRole("button", { name: "Đóng" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    await waitFor(() => expect(opener).toHaveFocus());
  });
});

describe("Customer detail panel: tabs, groups and delete confirmation (AC-007-17, -18)", () => {
  it("marks the open tab with the accent underline and shows the placeholder in muted text", async () => {
    const user = userEvent.setup();
    renderPanel();
    const dialog = screen.getByRole("dialog");
    const tabs = within(dialog).getAllByRole("tab");
    expect(tabs.map((t) => t.textContent)).toEqual([
      "Thông tin",
      "Lịch sử mua hàng",
      "Lịch sử chăm sóc",
      "Bảo hành",
      "Lịch sử sửa",
    ]);
    expect(tabs[0]).toHaveAttribute("aria-selected", "true");
    expect(tabs[0]).toHaveClass("border-accent", "font-medium", "text-text");
    expect(tabs[1]).toHaveClass("border-transparent", "text-text-2");
    for (const t of tabs) expect(t).toHaveClass("focus-visible:ring-2", "focus-visible:ring-inset", "focus-visible:ring-ring");

    await user.click(tabs[3]);
    expect(tabs[3]).toHaveAttribute("aria-selected", "true");
    expect(tabs[3]).toHaveClass("border-accent");
    expect(tabs[0]).toHaveClass("border-transparent");
    expect(within(dialog).getByText("Chức năng đang phát triển")).toHaveClass("text-text-2");
  });

  it("shows the groups with sentence-case titles, a label column and wrapping values", async () => {
    renderPanel(FULL);
    const dialog = screen.getByRole("dialog");
    await within(dialog).findByRole("heading", { level: 2, name: FULL.name });
    const panel = within(dialog).getByRole("tabpanel");
    const titles = within(panel).getAllByRole("heading", { level: 3 });
    expect(titles.map((h) => h.textContent)).toEqual([
      "Thông tin chính",
      "Liên hệ",
      "Địa chỉ",
      "Giới thiệu và bán hàng",
      "Công ty",
      "Ghi chú",
      "Nhãn",
      "Lịch sử giao dịch",
    ]);
    for (const h of titles) expect(h).toHaveClass("text-base", "font-medium", "text-text");
    for (const h of titles) expect(h).not.toHaveClass("uppercase");

    const valueOf = (label: string) =>
      within(panel).getByText(label, { selector: "span.shrink-0" }).nextElementSibling as HTMLElement;
    expect(within(panel).getByText("Mã khách hàng", { selector: "span.shrink-0" })).toHaveClass("w-40", "text-text-2");
    expect(valueOf("Mã khách hàng")).toHaveClass("min-w-0", "wrap-anywhere", "text-text");
    expect(valueOf("Mã khách hàng")).toHaveTextContent("KH00001");
    expect(valueOf("Loại khách")).toHaveTextContent("Khách buôn");
    expect(valueOf("Khách giới thiệu")).toHaveTextContent("KH00002 — Trần Văn Hùng");
    expect(valueOf("Giới tính")).toHaveTextContent("Nữ");
    expect(valueOf("Địa chỉ 2 cấp")).toHaveTextContent("Dịch Vọng, Hà Nội");
    expect(valueOf("Tổng số hoá đơn")).toHaveTextContent("12");
    expect(valueOf("Điểm tích luỹ")).toHaveTextContent("340");
    expect(valueOf("Tổng tiền tích luỹ")).toHaveTextContent("4500000");
    expect(valueOf("Tổng sản phẩm đã mua")).toHaveTextContent("31");
    expect(panel.querySelector(".divide-y")).toHaveClass("divide-line");
  });

  it("shows the status and the tags as shared badges, and the Facebook link with a ring", async () => {
    renderPanel(FULL);
    const dialog = screen.getByRole("dialog");
    await within(dialog).findByRole("heading", { level: 2, name: FULL.name });
    expect(within(dialog).getByText("Hoạt động")).toHaveClass("bg-success-tint", "text-success");
    for (const tag of ["VIP", "Khách quen"]) {
      expect(within(dialog).getByText(tag)).toHaveClass("bg-accent-subtle", "text-accent-ink", "max-w-full", "wrap-anywhere");
    }
    const link = within(dialog).getByRole("link", { name: "https://facebook.com/lan.nguyen" });
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", "noreferrer noopener");
    expect(link).toHaveClass("text-accent-ink", "focus-visible:ring-2", "focus-visible:ring-ring");
    expect(within(dialog).getByText("Gọi trước 9 giờ sáng")).toHaveClass("whitespace-pre-wrap", "wrap-anywhere");
  });

  it("shows the delete confirmation in the danger tint, with Xóa (destructive) then Huỷ", async () => {
    const user = userEvent.setup();
    renderPanel();
    const dialog = screen.getByRole("dialog");
    await user.click(within(dialog).getByRole("button", { name: "Thao tác" }));
    await user.click(await screen.findByRole("menuitem", { name: "Xóa" }));
    const confirm = await screen.findByRole("alertdialog", { name: "Xác nhận xóa" });
    expect(confirm).toHaveClass("bg-danger-tint", "rounded-card");
    expect(within(confirm).getByText("Bạn có chắc muốn xóa khách hàng này?")).toHaveClass("text-danger");
    const [remove, cancel] = within(confirm).getAllByRole("button");
    expect(remove).toHaveTextContent("Xóa");
    expect(remove).toHaveClass("bg-danger");
    expect(cancel).toHaveTextContent("Huỷ");
    expect(cancel).toHaveClass("border-line-strong");
    await user.click(cancel);
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
  });
});

// ─── Form (SCR-018) ───────────────────────────────────────────────────────────

describe("Customer form: look and field links (AC-007-15, -17, -18, -27, -28)", () => {
  it("shows 'Lưu' as the shared accent button (not green) and 'Huỷ' as the secondary one", () => {
    renderWithProviders(<CustomerForm />);
    const save = screen.getByRole("button", { name: "Lưu" });
    expect(save).toHaveClass("bg-accent", "text-accent-text", "h-row");
    expect(save.className).not.toMatch(/green|primary-/);
    expect(save).toHaveAttribute("type", "submit");
    const cancel = screen.getByRole("button", { name: "Huỷ" });
    expect(cancel).toHaveClass("border-line-strong", "bg-surface-card");
    expect(save.compareDocumentPosition(cancel) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("puts the left and the right panel on one raised surface each", () => {
    renderWithProviders(<CustomerForm />);
    const left = screen.getByRole("textbox", { name: /^Họ và tên/ }).closest(".rounded-card");
    const right = screen.getByRole("textbox", { name: "Tên công ty" }).closest(".rounded-card");
    expect(left).not.toBe(right);
    for (const card of [left, right]) expect(card).toHaveClass("border-line", "bg-surface-card");
    expect(right).toHaveClass("lg:w-80", "lg:shrink-0");
  });

  it("shows the customer type as a group of two radios in the accent colour, 'Khách lẻ' by default", async () => {
    const user = userEvent.setup();
    renderWithProviders(<CustomerForm />);
    const group = screen.getByRole("group", { name: /^Loại khách/ });
    const retail = within(group).getByRole("radio", { name: "Khách lẻ" });
    const wholesale = within(group).getByRole("radio", { name: "Khách buôn" });
    expect(retail).toBeChecked();
    expect(retail).toHaveClass("accent-accent", "focus-visible:ring-2", "focus-visible:ring-ring");
    expect(retail.closest("label")).toHaveClass("min-h-row");
    await user.click(wholesale);
    expect(wholesale).toBeChecked();
    expect(retail).not.toBeChecked();
  });

  it("names the two selects with a real label and keeps their options", async () => {
    const user = userEvent.setup();
    renderWithProviders(<CustomerForm />);
    const group = screen.getByLabelText("Nhóm khách hàng") as HTMLSelectElement;
    expect(group.tagName).toBe("SELECT");
    expect(group).not.toHaveAttribute("aria-label");
    await waitFor(() => expect(group.options.length).toBeGreaterThan(1));
    expect(group.options[0].textContent).toBe("— Không chọn nhóm —");
    expect(group).toHaveClass("rounded-control", "aria-invalid:border-danger");

    const gender = screen.getByLabelText("Giới tính") as HTMLSelectElement;
    expect(Array.from(gender.options).map((o) => o.textContent)).toEqual(["— Không chọn —", "Nam", "Nữ", "Khác"]);
    await user.click(screen.getByText("Giới tính", { selector: "label" }));
    expect(gender).toHaveFocus();
  });

  it("links the hints to their fields", () => {
    renderWithProviders(<CustomerForm />);
    expect(screen.getByRole("textbox", { name: "Mã khách hàng" })).toHaveAccessibleDescription("Để trống để tự động tạo.");
    expect(screen.getByRole("textbox", { name: "Nhân viên bán hàng" })).toHaveAccessibleDescription(
      "Tên nhân viên (thông tin ghi chú, chưa liên kết tài khoản).",
    );
    expect(screen.getByRole("textbox", { name: "Thêm nhãn" })).toHaveAccessibleDescription(
      "Nhấn Enter hoặc dấu phẩy để thêm nhãn.",
    );
  });

  it("marks a field with an error: message as an alert, linked, with the danger border", async () => {
    const user = userEvent.setup();
    renderWithProviders(<CustomerForm />);
    const name = screen.getByRole("textbox", { name: /^Họ và tên/ });
    expect(name).not.toHaveAttribute("aria-invalid");
    await user.type(screen.getByRole("textbox", { name: "Số điện thoại" }), "1234");
    await user.click(screen.getByRole("button", { name: "Lưu" }));

    const nameError = await screen.findByText("Họ và tên là bắt buộc (1-200 ký tự).");
    expect(nameError).toHaveAttribute("role", "alert");
    expect(nameError).toHaveClass("text-danger", "text-xs");
    expect(name).toHaveAttribute("aria-invalid", "true");
    expect(name).toHaveAccessibleDescription("Họ và tên là bắt buộc (1-200 ký tự).");
    expect(name).toHaveClass("aria-invalid:border-danger", "border-line-strong");
    const phone = screen.getByRole("textbox", { name: "Số điện thoại" });
    expect(phone).toHaveAttribute("aria-invalid", "true");
    expect(phone).toHaveAccessibleDescription("Số điện thoại phải là 10 chữ số bắt đầu bằng 0.");

    // Typing in a field clears its own error and its link.
    await user.type(name, "Nguyễn Văn A");
    expect(name).not.toHaveAttribute("aria-invalid");
    expect(name).not.toHaveAttribute("aria-describedby");
    expect(screen.queryByText("Họ và tên là bắt buộc (1-200 ký tự).")).not.toBeInTheDocument();
  });

  it("uses the shared input look for the date of birth, with the ring on every Tab stop (no DATE_FOCUS copy)", async () => {
    const user = userEvent.setup();
    renderWithProviders(<CustomerForm />);
    const dob = screen.getByLabelText("Ngày sinh");
    expect(dob).toHaveAttribute("type", "date");
    expect(dob).toHaveAttribute("min", "1900-01-01");
    expect(dob).toHaveClass("h-row", "rounded-control", "border-line-strong", "bg-surface-card");
    expect(dob).toHaveClass("focus:ring-1", "focus:ring-ring", "focus-within:ring-1", "focus-within:ring-ring", "focus-within:border-ring");

    fireEvent.change(dob, { target: { value: "2999-01-01" } });
    await user.click(screen.getByRole("button", { name: "Lưu" }));
    expect(await screen.findByText("Ngày sinh không được ở tương lai.")).toHaveAttribute("role", "alert");
    expect(dob).toHaveAttribute("aria-invalid", "true");
    expect(dob).toHaveClass("aria-invalid:border-danger");
    expect(dob).toHaveAccessibleDescription("Ngày sinh không được ở tương lai.");
  });

  it("shows the note as a taller field in the shared input look", () => {
    renderWithProviders(<CustomerForm />);
    const note = screen.getByRole("textbox", { name: "Ghi chú" });
    expect(note.tagName).toBe("TEXTAREA");
    expect(note).toHaveAttribute("rows", "4");
    expect(note).toHaveClass("h-auto", "py-2", "rounded-control", "border-line-strong");
    expect(note).not.toHaveClass("h-row");
  });

  it("makes the read-only code field read as read-only in edit mode", () => {
    renderWithProviders(<CustomerForm initialData={detail()} customerId="cust-001" />);
    const code = screen.getByRole("textbox", { name: "Mã khách hàng" });
    expect(code).toHaveAttribute("readonly");
    expect(code).toHaveClass("bg-surface-raised", "text-text-2");
    expect(code).toHaveAccessibleDescription("Không thể thay đổi mã sau khi tạo.");
    expect(code.className).not.toMatch(/gray-/);
  });

  it("adds a label as a chip whose remove button is 24 x 24, keeps its name, and has a visible ring (F-175)", async () => {
    const user = userEvent.setup();
    renderWithProviders(<CustomerForm />);
    await user.type(screen.getByRole("textbox", { name: "Thêm nhãn" }), "VIP{Enter}");
    const remove = screen.getByRole("button", { name: "Xóa nhãn VIP" });
    expect(remove).toHaveClass("size-6", "text-accent-ink");
    expect(remove).toHaveClass("focus-visible:outline-none", "focus-visible:ring-2", "focus-visible:ring-ring");
    expect(remove.className).not.toMatch(/primary-/);
    expect(remove.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
    expect(remove.textContent).toBe("");
    const chip = remove.parentElement!;
    expect(chip).toHaveClass("bg-accent-subtle", "text-accent-ink", "rounded-sm", "max-w-full");
    expect(within(chip).getByText("VIP")).toHaveClass("wrap-anywhere");
    await user.click(remove);
    expect(screen.queryByRole("button", { name: "Xóa nhãn VIP" })).not.toBeInTheDocument();
  });

  it("lists the referrer results as buttons named '<code> — <name>' (no listbox with buttons inside options)", async () => {
    const user = userEvent.setup();
    renderWithProviders(<CustomerForm />);
    const input = screen.getByRole("textbox", { name: "Khách giới thiệu" });
    expect(input).not.toHaveAttribute("aria-expanded");
    expect(input).not.toHaveAttribute("aria-controls");
    await user.type(input, "Lan");
    const list = await screen.findByRole("list", { name: "Kết quả tìm kiếm khách giới thiệu" }, { timeout: 3000 });
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
    // Scoped to the results list: the form's native group select renders <option> elements too.
    expect(within(list).queryByRole("option")).not.toBeInTheDocument();
    expect(input).toHaveAttribute("aria-controls", list.id);
    expect(list).toHaveClass("rounded-control", "border-line", "bg-surface-card", "shadow-float");
    const first = within(list).getByRole("button", { name: /KH00001/ });
    expect(first).toHaveTextContent("KH00001 — Nguyễn Thị Lan");
    expect(first).toHaveClass("focus-visible:ring-2", "focus-visible:ring-inset", "focus-visible:ring-ring");
    await user.click(first);
    expect(input).toHaveValue("KH00001 — Nguyễn Thị Lan");
    expect(screen.queryByRole("list", { name: "Kết quả tìm kiếm khách giới thiệu" })).not.toBeInTheDocument();
    expect(input).not.toHaveAttribute("aria-controls");
  });

  it("shows a failed save as a shared alert above the form", async () => {
    const user = userEvent.setup();
    server.use(
      http.post("*/api/v1/customers", () =>
        HttpResponse.json({ type: "", title: "Server Error", status: 500, traceId: "t" }, { status: 500 }),
      ),
    );
    renderWithProviders(<CustomerForm />);
    await user.type(screen.getByRole("textbox", { name: /^Họ và tên/ }), "Khách mới");
    await user.click(screen.getByRole("button", { name: "Lưu" }));
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveClass("bg-danger-tint", "text-danger");
    expect(alert).toHaveTextContent("Server Error");
    expect(screen.getByRole("button", { name: "Lưu" })).toBeEnabled();
  });
});

// ─── Edit page ────────────────────────────────────────────────────────────────

describe("Edit page: loading, error and success (AC-007-27)", () => {
  it("shows the loading status with the shared spinner look, then the form", async () => {
    renderWithProviders(<EditCustomerPage />);
    const status = screen.getByRole("status", { name: "Đang tải..." });
    expect(status).toHaveAttribute("aria-busy", "true");
    expect(status).toHaveTextContent("Đang tải thông tin khách hàng...");
    expect(status).toHaveClass("text-text-2");
    expect(status.querySelector("span")).toHaveClass("border-t-accent", "animate-spin");
    expect(await screen.findByRole("textbox", { name: /^Họ và tên/ })).toHaveValue("Nguyễn Thị Lan");
  });

  it("shows a load failure as a shared alert with 'Thử lại', and loads the form after the retry", async () => {
    let calls = 0;
    server.use(
      http.get("*/api/v1/customers/:id", () => {
        calls += 1;
        return calls === 1
          ? HttpResponse.json({ type: "", title: "Server Error", status: 500, traceId: "trace-7" }, { status: 500 })
          : HttpResponse.json(detail());
      }),
    );
    renderWithProviders(<EditCustomerPage />);
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveClass("bg-danger-tint", "text-danger");
    expect(alert).toHaveTextContent("Không tải được thông tin khách hàng.");
    expect(within(alert).getByText("Trace: trace-7")).toHaveClass("font-mono");
    await userEvent.click(within(alert).getByRole("button", { name: "Thử lại" }));
    expect(await screen.findByRole("textbox", { name: /^Họ và tên/ })).toHaveValue("Nguyễn Thị Lan");
  });
});

// ─── Token hygiene (AC-007-15, -16) ───────────────────────────────────────────

describe("Token hygiene of the customer folders (AC-007-15, -16)", () => {
  function sourceFiles(dir: string): string[] {
    return readdirSync(dir).flatMap((name) => {
      const full = resolve(dir, name);
      return statSync(full).isDirectory() ? sourceFiles(full) : /\.tsx?$/.test(name) ? [full] : [];
    });
  }
  const files = ["src/features/customers", "src/app/(protected)/customers"].flatMap((p) =>
    sourceFiles(resolve(process.cwd(), p)),
  );
  const strip = (src: string) => src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
  const code = (file: string) => strip(readFileSync(file, "utf8"));

  it("covers the three screens and the three routes", () => {
    const names = files.map((f) => f.replace(/\\/g, "/").split("/").slice(-2).join("/"));
    for (const expected of [
      "customers/CustomerListScreen.tsx",
      "customers/CustomerForm.tsx",
      "customers/CustomerDetailPanel.tsx",
      "customers/page.tsx",
      "new/page.tsx",
      "edit/page.tsx",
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
    ["a text glyph used as an icon", /[⛶✕↗▾]/],
    ["an aside used as the panel", /<aside\b/],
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
