/**
 * SCR-005 / SCR-028 after the UI refresh (T-261, REQ-007 v3 AC-007-15, -16, -17, -18, -22..24, -26..28).
 * Checks what the restyle added: the accent header action, the named focusable table region, the
 * state components, the badge colour families and the modal behaviour of the filter drawer.
 * The old behaviour stays covered by product-list, product-filter-drawer and product-table-detail.
 * fetch is stubbed here only.
 */
import { describe, it, expect, vi, afterEach } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import React from "react";
import { renderWithProviders } from "../test-utils/render";
import { json, listItem, page, problem, stubProductApi } from "../test-utils/product-api";
import { ProductListScreen } from "@/features/products/ProductListScreen";
import { ProductTable } from "@/features/products/ProductTable";
import type { ProductListItem } from "@/features/products/types";

afterEach(() => {
  vi.unstubAllGlobals();
});

const makeProduct = (over: Partial<ProductListItem>): ProductListItem => ({
  id: "prod-001",
  code: "SKU-001",
  name: "Áo thun basic",
  barcode: null,
  imageUrl: null,
  imageFileId: null,
  unit: "cái",
  costPrice: 150000,
  sellPrice: 299000,
  isActive: true,
  productType: "standard",
  categoryId: null,
  brandId: null,
  brandName: "Gucci",
  supplierId: null,
  parentId: null,
  qtyOnHand: 10,
  qtyDefective: 0,
  qtyInTransit: 0,
  qtyReserved: 0,
  qtyAvailable: 10,
  qtySoldUnconfirmed: 0,
  qtyConfirmed: 0,
  createdAt: "2026-12-18T10:05:00Z",
  updatedAt: "2026-12-18T10:05:00Z",
  ...over,
});

/** 45 products served 20 at a time, like the real endpoint. */
const ALL = Array.from({ length: 45 }, (_, i) =>
  listItem({
    id: `0194c000-0000-7000-8000-${String(i + 1).padStart(12, "0")}`,
    code: `SKU-${String(i + 1).padStart(3, "0")}`,
    name: `Sản phẩm ${i + 1}`,
    barcode: null,
    brandName: "Gucci",
    qtyAvailable: i + 1,
  }),
);

function pagedProducts(url: URL) {
  const p = Number(url.searchParams.get("page") ?? 1);
  const size = Number(url.searchParams.get("pageSize") ?? 20);
  return json({ items: ALL.slice((p - 1) * size, p * size), page: p, pageSize: size, totalCount: ALL.length, depotId: null });
}

const rowOf = (code: string) =>
  screen.getAllByRole("row").find((r) => within(r).queryByText(code) !== null)!;

describe("product list restyle (T-261)", () => {
  it("'Thêm mới' keeps its label and link and takes the accent (AC-007-15, OQ-285-3)", async () => {
    stubProductApi();
    renderWithProviders(<ProductListScreen />);
    const add = screen.getByRole("link", { name: "Thêm mới" });
    expect(add).toHaveAttribute("href", "/products/new");
    expect(add.className).toContain("bg-accent");
    expect(add.className).not.toMatch(/\b(?:green|blue|gray|primary)-/);
    await screen.findByText(/Không tìm thấy sản phẩm/);
  });

  it("the loading table is a named, focusable region (F-193, AC-007-22)", () => {
    renderWithProviders(<ProductTable status="loading" items={[]} error={null} onRetry={vi.fn()} />);
    const region = screen.getByRole("region", { name: "Danh sách sản phẩm (đang tải)" });
    expect(region).toHaveAttribute("tabindex", "0");
    // The region is positioned, so absolutely positioned sr-only text inside it scrolls with it
    // instead of widening the page (77 px at 360 in the T-261 host run).
    expect(region).toHaveClass("relative", "overflow-x-auto");
    expect(within(region).getByRole("table")).toHaveAttribute("aria-busy", "true");
  });

  it("serves the table in a named, focusable region, 20 rows a page (AC-007-22, VL-01)", async () => {
    const api = stubProductApi({ "GET /api/v1/products": (url) => pagedProducts(url) });
    const user = userEvent.setup();
    renderWithProviders(<ProductListScreen />);

    // A string name is an exact match, so this is not the "(đang tải)" region of the loading state.
    const region = await screen.findByRole("region", { name: "Danh sách sản phẩm" });
    expect(region).toHaveAttribute("tabindex", "0");
    expect(region).toHaveClass("relative", "overflow-x-auto");
    // Header row plus 20 data rows, and the table itself is visible text (never sr-only, D-16).
    const table = within(region).getByRole("table");
    expect(within(table).getAllByRole("row")).toHaveLength(21);
    expect(table).not.toHaveClass("sr-only");
    expect(table.closest(".sr-only")).toBeNull();
    expect(screen.getByText("1 - 20 / 45")).toBeInTheDocument();
    expect(api.listParams()).toMatchObject({ page: "1", pageSize: "20" });

    await user.click(screen.getByRole("button", { name: "Trang sau" }));
    expect(await screen.findByText("21 - 40 / 45")).toBeInTheDocument();
    await waitFor(() => expect(api.listParams()).toMatchObject({ page: "2", pageSize: "20" }));
    expect(screen.getByText("SKU-021")).toBeInTheDocument();
  });

  it("uses the badge colour families for stock and sale status (AC-007-17)", () => {
    renderWithProviders(
      <ProductTable
        status="success"
        items={[
          makeProduct({ id: "a", code: "SKU-A", name: "Có hàng", isActive: true, qtyAvailable: 5 }),
          makeProduct({ id: "b", code: "SKU-B", name: "Hết hàng", isActive: false, qtyAvailable: 0 }),
        ]}
        error={null}
        onRetry={vi.fn()}
      />,
    );
    const inStock = rowOf("SKU-A");
    expect(within(inStock).getByText("Đang bán").className).toContain("bg-success-tint");
    // A positive stock figure is plain text, not a badge.
    expect(within(inStock).getByText("5").tagName).toBe("TD");

    const outOfStock = rowOf("SKU-B");
    expect(within(outOfStock).getByText("Ngừng bán").className).toContain("bg-surface-raised");
    expect(within(outOfStock).getByText("0").className).toContain("bg-danger-tint");
  });

  it("shows the error in the shared alert with a retry and the trace id (AC-007-18)", async () => {
    stubProductApi({ "GET /api/v1/products": () => problem(500) });
    renderWithProviders(<ProductListScreen />);
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("Không tải được danh sách sản phẩm.");
    expect(alert).toHaveTextContent("Trace: t");
    expect(within(alert).getByRole("button", { name: "Thử lại" })).toBeInTheDocument();
  });

  it("shows the empty state with its icon and message (AC-007-18)", async () => {
    stubProductApi({ "GET /api/v1/products": () => page([]) });
    renderWithProviders(<ProductListScreen />);
    const title = await screen.findByText("Không tìm thấy sản phẩm");
    // The icon sits in the empty state, next to the message, and is hidden from assistive tech.
    const icon = title.parentElement!.querySelector("svg");
    expect(icon).not.toBeNull();
    expect(icon!.closest('[aria-hidden="true"]')).not.toBeNull();
    expect(screen.queryByRole("region", { name: "Danh sách sản phẩm" })).toBeNull();
  });

  it("the filter drawer is a modal on the shared surface (ADR-027 D-4, AC-007-19)", async () => {
    stubProductApi();
    const user = userEvent.setup();
    const { container } = renderWithProviders(<ProductListScreen />);
    await screen.findByText(/Không tìm thấy sản phẩm/);
    const opener = screen.getByRole("button", { name: "Lọc" });
    await user.click(opener);

    const dialog = screen.getByRole("dialog", { name: "Bộ lọc sản phẩm" });
    // Portalled out of the page, titled by a heading, first field focused, page behind inert.
    expect(container.contains(dialog)).toBe(false);
    expect(within(dialog).getByRole("heading", { name: "Bộ lọc sản phẩm" })).toBeInTheDocument();
    expect(within(dialog).getByLabelText("Tên, mã sản phẩm")).toHaveFocus();
    expect(screen.queryByRole("searchbox")).toBeNull();

    // The three columns keep their order: Cửa hàng, ID, Tên mã sản phẩm, then Danh mục (VL-15).
    const fields = ["Cửa hàng", "ID", "Tên, mã sản phẩm", "Danh mục"].map((name) =>
      within(dialog).getByLabelText(name, { selector: "input, select" }),
    );
    for (let i = 0; i < fields.length - 1; i += 1) {
      expect(fields[i].compareDocumentPosition(fields[i + 1]) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    }
    // Three columns from lg, two only below it. jsdom has no media queries, so this checks the classes.
    // A plain sm:grid-cols-2 next to lg:grid-cols-3 shows two columns at 1280: globals.css mixes px and
    // rem breakpoints, and Tailwind then emits the lg rules before the sm rules (T-261 host run).
    const grid = fields[0].closest(".grid");
    expect(grid, "the field grid").not.toBeNull();
    expect(grid).toHaveClass("lg:grid-cols-3");
    expect(grid!.className).not.toMatch(/(^|\s)sm:grid-cols-2/);

    // "Xóa bộ lọc" stays the last control, so Shift+Tab from the first lands on it.
    const controls = Array.from(dialog.querySelectorAll<HTMLElement>("button:not([disabled]), input:not([disabled]), select:not([disabled])"));
    expect(controls.at(-1)).toBe(within(dialog).getByRole("button", { name: "Xóa bộ lọc" }));

    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).toBeNull();
    await waitFor(() => expect(opener).toHaveFocus());
    expect(screen.getByRole("searchbox")).toBeInTheDocument();
  });

  it("the drawer's selects, text and date fields use the shared control look (AC-007-16)", async () => {
    stubProductApi();
    const user = userEvent.setup();
    renderWithProviders(<ProductListScreen />);
    await screen.findByText(/Không tìm thấy sản phẩm/);
    await user.click(screen.getByRole("button", { name: "Lọc" }));
    const dialog = screen.getByRole("dialog", { name: "Bộ lọc sản phẩm" });

    for (const control of [
      within(dialog).getByLabelText("Cha con", { selector: "select" }),
      within(dialog).getByLabelText("ID", { selector: "input" }),
      within(dialog).getByLabelText("Ngày tạo từ", { selector: "input" }),
    ]) {
      expect(control.className).toContain("border-line-strong");
      expect(control.className).toContain("rounded-control");
      expect(control.className).not.toMatch(/(?:gray|primary)-\d|danger-\d{3}/);
    }
    expect(within(dialog).getByLabelText("Ngày tạo từ", { selector: "input" })).toHaveAttribute("type", "date");
  });
});
