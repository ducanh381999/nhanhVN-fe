/**
 * T-262: SCR-027 (detail modal, detail page) on the T-253 tokens and shared components
 * (AC-007-15..19, -22..24, -26..28). jsdom has no layout, so these tests check what the DOM
 * says: roles, names, focus, and the token classes. Widths, overflow and axe are measured in
 * `tests/e2e/products-detail-form.spec.ts`. `fetch` is stubbed with the shapes of products-api v3.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import React from "react";
import { readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { renderWithProviders } from "../test-utils/render";
import {
  depotStock,
  json,
  listItem,
  page,
  problem,
  productDetail,
  PRODUCT_ID,
  stubProductApi,
  TAY_SON,
} from "../test-utils/product-api";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }),
  useParams: () => ({ id: PRODUCT_ID }),
}));

import { ProductDetailScreen } from "@/features/product-detail/ProductDetailScreen";
import { ProductListScreen } from "@/features/products/ProductListScreen";

const DETAIL_PATH = `/api/v1/products/${PRODUCT_ID}`;
const STOCK_LABEL = "Tồn kho theo cửa hàng";

let api: ReturnType<typeof stubProductApi>;
beforeEach(() => {
  api = stubProductApi();
});
afterEach(() => vi.unstubAllGlobals());

const valueOf = (label: string) => screen.getByText(`${label}:`, { selector: "dt" }).nextElementSibling as HTMLElement;

async function openStockTab() {
  renderWithProviders(<ProductDetailScreen />);
  await userEvent.click(await screen.findByRole("tab", { name: "Tồn kho" }));
}

async function openImageTab() {
  renderWithProviders(<ProductDetailScreen />);
  await userEvent.click(await screen.findByRole("tab", { name: "Ảnh" }));
}

async function openModal() {
  api.routes["GET /api/v1/products"] = () => page([listItem()]);
  api.routes[`GET ${DETAIL_PATH}`] = () => json(productDetail());
  renderWithProviders(<ProductListScreen />);
  const opener = await screen.findByRole("link", { name: "Flora" });
  await userEvent.click(opener);
  const dialog = screen.getByRole("dialog");
  await within(dialog).findByRole("tab", { name: "Thông tin" });
  return { dialog, opener };
}

describe("Tồn kho table region (AC-007-17, -26)", () => {
  beforeEach(() => {
    api.routes[`GET ${DETAIL_PATH}`] = () =>
      json(productDetail({ stockByDepot: [depotStock(TAY_SON, "Tây Sơn", 10), depotStock("orphan", "Kho cũ", 4)] }));
  });

  it("is a named, focusable scroll region with the shared focus ring", async () => {
    await openStockTab();
    const region = await screen.findByRole("region", { name: STOCK_LABEL });
    expect(region).toHaveAttribute("tabindex", "0");
    // `relative` keeps sr-only text inside the overflow container (PR-19).
    expect(region).toHaveClass("relative", "overflow-x-auto", "rounded-card", "border-line", "bg-surface-card");
    expect(region).toHaveClass("focus-visible:outline-none", "focus-visible:ring-2", "focus-visible:ring-ring");
    expect(within(region).getByRole("table")).toBeInTheDocument();
    region.focus();
    expect(region).toHaveFocus();
  });

  it("never hides the table itself from assistive technology", async () => {
    await openStockTab();
    const region = await screen.findByRole("region", { name: STOCK_LABEL });
    const table = within(region).getByRole("table");
    expect(table).not.toHaveClass("sr-only");
    expect(within(table).getByText(STOCK_LABEL, { selector: "caption" })).toHaveClass("sr-only");
  });

  it("lists each store, including a store the list no longer offers, with figures in the numeric face", async () => {
    await openStockTab();
    const region = await screen.findByRole("region", { name: STOCK_LABEL });
    const stores = Array.from(region.querySelectorAll('tbody th[scope="row"]')).map((th) => th.textContent);
    expect(stores).toEqual(["Tây Sơn", "Cầu Giấy", "Kho cũ"]);
    const headers = Array.from(region.querySelectorAll("thead th"));
    expect(headers.map((th) => th.textContent)).toEqual(["Cửa hàng", "Tồn", "Lỗi", "Đang giao hàng", "Tạm giữ", "Có thể bán"]);
    for (const th of headers.slice(1)) expect(th).toHaveClass("text-right");
    const figures = Array.from(region.querySelectorAll("tbody td"));
    expect(figures).toHaveLength(15);
    for (const td of figures) expect(td).toHaveClass("text-right", "font-mono", "tabular-nums");
  });

  it("says a service has no stock, with no table", async () => {
    api.routes[`GET ${DETAIL_PATH}`] = () => json(productDetail({ productType: "service" }));
    await openStockTab();
    expect(await screen.findByText("Không quản lý tồn kho")).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: STOCK_LABEL })).not.toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
  });

  it("says there is no stock when there are no stores and no stock rows", async () => {
    api.routes["GET /api/v1/depots"] = () => json({ items: [] });
    api.routes[`GET ${DETAIL_PATH}`] = () => json(productDetail());
    await openStockTab();
    expect(await screen.findByText("Chưa có tồn kho")).toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });

  it("shows an error banner and still lists the stores that have figures when the store list fails", async () => {
    api.routes["GET /api/v1/depots"] = () => problem(500);
    await openStockTab();
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("Không tải được danh sách cửa hàng; chỉ hiển thị cửa hàng đã có số liệu tồn kho.");
    const region = screen.getByRole("region", { name: STOCK_LABEL });
    expect(Array.from(region.querySelectorAll('tbody th[scope="row"]')).map((th) => th.textContent)).toEqual([
      "Tây Sơn",
      "Kho cũ",
    ]);
  });

  it("shows a loading placeholder while the stores load", async () => {
    api.routes["GET /api/v1/depots"] = () => new Promise<Response>(() => {}) as unknown as Response;
    await openStockTab();
    expect(await screen.findByRole("status", { name: "Đang tải" })).toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });
});

describe("Detail modal on the shared modal surface (AC-007-19)", () => {
  it("is a portalled dialog with a backdrop, named for assistive technology, with the product name as its heading", async () => {
    const { dialog } = await openModal();
    expect(screen.getByRole("dialog", { name: "Chi tiết sản phẩm" })).toBe(dialog);
    expect(dialog.parentElement).toBe(document.body);
    expect(document.querySelector('[data-slot="dialog-overlay"]')).not.toBeNull();
    // The shared title is read, not shown: the header row keeps the name link (PO image).
    expect(dialog.querySelector('[data-slot="dialog-title"]')).toHaveTextContent("Chi tiết sản phẩm");
    expect(dialog.className).toContain("*:data-[slot=dialog-title]:sr-only");
    expect(within(dialog).getByRole("heading", { level: 2, name: /Flora/ })).toBeInTheDocument();
  });

  it("uses line icons, not text glyphs, for the link, fullscreen and close controls (AC-007-16)", async () => {
    const { dialog } = await openModal();
    const link = within(dialog).getByRole("link", { name: /Flora/ });
    expect(link).toHaveTextContent("Flora (mở trang mới)");
    expect(link.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
    for (const name of ["Phóng to", "Đóng"]) {
      const button = within(dialog).getByRole("button", { name });
      expect(button).toHaveAttribute("title", name);
      expect(button.textContent).toBe("");
      expect(button.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
    }
    expect(dialog.textContent).not.toMatch(/[↗⛶✕▾]/);
    expect(within(dialog).getByRole("button", { name: /Thao tác/ }).querySelector("svg")).toHaveAttribute(
      "aria-hidden",
      "true",
    );
  });

  it("switches between the window and the fullscreen size, and back", async () => {
    const { dialog } = await openModal();
    expect(dialog).toHaveClass("rounded-panel", "shadow-modal", "border-line", "bg-surface-card");
    expect(dialog).not.toHaveClass("inset-0");

    await userEvent.click(within(dialog).getByRole("button", { name: "Phóng to" }));
    expect(dialog).toHaveClass("inset-0", "h-full", "w-full", "rounded-none");
    expect(dialog).not.toHaveClass("rounded-panel");

    await userEvent.click(within(dialog).getByRole("button", { name: "Thu nhỏ" }));
    expect(dialog).toHaveClass("rounded-panel");
    expect(dialog).not.toHaveClass("inset-0");
  });

  it("returns focus to the name link after the close button (AC-020-89)", async () => {
    const { dialog, opener } = await openModal();
    await userEvent.click(within(dialog).getByRole("button", { name: "Đóng" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    await waitFor(() => expect(opener).toHaveFocus());
  });

  it("shows a load error as an alert with the trace and a retry inside the modal", async () => {
    api.routes["GET /api/v1/products"] = () => page([listItem()]);
    api.routes[`GET ${DETAIL_PATH}`] = () => problem(500);
    renderWithProviders(<ProductListScreen />);
    await userEvent.click(await screen.findByRole("link", { name: "Flora" }));
    const dialog = screen.getByRole("dialog");
    const alert = await within(dialog).findByRole("alert");
    expect(alert).toHaveTextContent("Không tải được thông tin sản phẩm.");
    expect(alert).toHaveTextContent("Trace: t");
    expect(within(alert).getByRole("button", { name: "Thử lại" })).toBeInTheDocument();
    expect(alert.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
  });

  it("shows not found as an alert with a link back to the list", async () => {
    api.routes["GET /api/v1/products"] = () => page([listItem()]);
    api.routes[`GET ${DETAIL_PATH}`] = () => problem(404);
    renderWithProviders(<ProductListScreen />);
    await userEvent.click(await screen.findByRole("link", { name: "Flora" }));
    const alert = await within(screen.getByRole("dialog")).findByRole("alert");
    expect(alert).toHaveTextContent("Không tìm thấy sản phẩm");
    expect(within(alert).getByRole("link", { name: "Quay lại danh sách sản phẩm" })).toHaveAttribute("href", "/products");
  });
});

describe("Thông tin tab (AC-007-17, -18)", () => {
  beforeEach(() => {
    api.routes[`GET ${DETAIL_PATH}`] = () =>
      json(
        productDetail({
          name: "Dòng ".repeat(10) + "x".repeat(120),
          supplierId: "s1",
          supplierName: "Thùy Ngân",
          parentCode: "G05F03EDP",
          tags: ["Sale", "y".repeat(90)],
          sellPrice: 3500000,
          sellMarginPercent: 37.14,
        }),
      );
  });

  it("shows the status as a badge in the accent family", async () => {
    renderWithProviders(<ProductDetailScreen />);
    const badge = await screen.findByText("Mới");
    expect(badge).toHaveClass("bg-accent-subtle", "text-accent-ink");
    expect(screen.getByText("Trạng thái:", { selector: "p" })).toHaveClass("text-text-2");
  });

  it("reads each pair as a muted label and a medium value, codes and figures in the mono face", async () => {
    renderWithProviders(<ProductDetailScreen />);
    await screen.findByRole("tab", { name: "Thông tin" });
    expect(screen.getByText("Mã:", { selector: "dt" })).toHaveClass("text-text-2", "shrink-0");
    expect(valueOf("Mã")).toHaveClass("font-medium", "text-text", "font-mono", "tabular-nums");
    expect(valueOf("Mã sản phẩm cha")).toHaveClass("font-mono");
    expect(valueOf("Giá bán")).toHaveClass("font-mono", "tabular-nums");
    expect(valueOf("Giá bán")).toHaveTextContent("3.500.000 (Lãi: 37,14%)");
    expect(valueOf("Thương hiệu")).not.toHaveClass("font-mono");
  });

  it("lets a long name wrap in place instead of widening the card", async () => {
    renderWithProviders(<ProductDetailScreen />);
    await screen.findByRole("tab", { name: "Thông tin" });
    expect(valueOf("Tên")).toHaveClass("min-w-0", "wrap-anywhere");
  });

  it("styles the supplier as an accent link with the shared focus ring", async () => {
    renderWithProviders(<ProductDetailScreen />);
    const link = await screen.findByRole("link", { name: "Thùy Ngân" });
    expect(link).toHaveClass("text-accent-ink", "focus-visible:ring-ring");
    expect(link).toHaveAttribute("href", "/products/suppliers/s1/edit");
  });

  it("shows the labels as shared Tag chips that wrap a long label", async () => {
    renderWithProviders(<ProductDetailScreen />);
    await screen.findByRole("tab", { name: "Thông tin" });
    const region = screen.getByRole("region", { name: "Nhãn" });
    expect(region).toHaveClass("rounded-card", "border-line", "bg-surface-card");
    const chips = within(region).getAllByRole("listitem");
    expect(chips).toHaveLength(2);
    for (const chip of chips) {
      const tag = chip.firstElementChild as HTMLElement;
      expect(tag).toHaveClass("bg-surface-raised", "text-text-2", "rounded-sm", "max-w-full", "wrap-anywhere");
      expect(chip.textContent).toBe(tag.textContent);
    }
    expect(within(region).queryByRole("button")).not.toBeInTheDocument();
  });
});

describe("Ảnh tab (AC-007-17)", () => {
  it("shows an empty state with a line icon when there is no image", async () => {
    api.routes[`GET ${DETAIL_PATH}`] = () => json(productDetail());
    await openImageTab();
    const title = await screen.findByText("Chưa có ảnh");
    expect(title).toHaveClass("text-text", "font-medium");
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
  });

  it("shows a failed image as an alert with a working retry", async () => {
    api.routes[`GET ${DETAIL_PATH}`] = () => json(productDetail({ imageUrl: "https://example.test/a.png" }));
    await openImageTab();
    fireEvent.error(await screen.findByRole("img", { name: "Ảnh của Flora" }));
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
    const alert = screen.getByRole("alert");
    expect(alert).toHaveTextContent("Không tải được ảnh");
    await userEvent.click(within(alert).getByRole("button", { name: "Thử lại" }));
    expect(await screen.findByRole("img", { name: "Ảnh của Flora" })).toHaveClass("rounded-control", "object-contain");
  });
});

describe("Tabs and actions (AC-007-18)", () => {
  it("marks the open tab with an accent underline and keeps the unsupported ones disabled", async () => {
    api.routes[`GET ${DETAIL_PATH}`] = () => json(productDetail());
    renderWithProviders(<ProductDetailScreen />);
    const info = await screen.findByRole("tab", { name: "Thông tin" });
    expect(info).toHaveClass("border-accent", "text-text", "font-medium");
    const stock = screen.getByRole("tab", { name: "Tồn kho" });
    expect(stock).toHaveClass("border-transparent", "text-text-2");
    for (const tab of [info, stock]) expect(tab).toHaveClass("focus-visible:ring-2", "focus-visible:ring-ring");

    const website = screen.getByRole("tab", { name: /^Website/ });
    expect(website).toHaveAttribute("aria-disabled", "true");
    expect(website).toHaveAttribute("title", "Chưa hỗ trợ");
    expect(website).toHaveAttribute("tabindex", "-1");
    expect(website).toHaveClass("cursor-not-allowed", "text-text-3");
  });

  it("opens the 'Thao tác' menu from the shared secondary button", async () => {
    api.routes[`GET ${DETAIL_PATH}`] = () => json(productDetail());
    renderWithProviders(<ProductDetailScreen />);
    await screen.findByRole("tab", { name: "Thông tin" });
    const trigger = screen.getByRole("button", { name: /Thao tác/ });
    expect(trigger).toHaveClass("border-line-strong", "bg-surface-card", "h-row-compact");
    await userEvent.click(trigger);
    expect(await screen.findByRole("menuitem", { name: "Sửa" })).toHaveAttribute("href", `/products/${PRODUCT_ID}/edit`);
  });
});

describe("Token hygiene of the product-detail folder (AC-007-15)", () => {
  const dir = resolve(process.cwd(), "src/features/product-detail");
  const files = readdirSync(dir).filter((f) => /\.tsx?$/.test(f));
  const strip = (src: string) => src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");

  it.each([
    ["a raw palette utility", /\b(?:bg|text|border|ring|divide|outline|fill|stroke|from|to|via|decoration|placeholder|accent|caret)-(?:gray|grey|slate|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-\d{2,3}\b/],
    ["a legacy primary or numbered danger step", /\b(?:primary|danger)-\d{2,3}\b/],
    ["a hex colour", /#[0-9a-fA-F]{3,8}\b/],
    ["an arbitrary value", /\b(?:w|h|min-w|min-h|max-w|max-h|size|p|px|py|m|mx|my|mt|mb|ml|mr|top|left|right|bottom|inset|gap|text|bg|border|rounded|shadow|ring|z|leading|tracking|grid-cols|basis)-\[/],
    ["an inline style", /style=\{\{/],
    ["transition-all", /transition-all/],
    ["a numbered shadow", /\bshadow-(?:sm|md|lg|xl|2xl)\b/],
    ["a text glyph used as an icon", /[⛶✕↗▾]/],
  ])("has no %s", (_, pattern) => {
    const hits = files.filter((f) => pattern.test(strip(readFileSync(resolve(dir, f), "utf8"))));
    expect(hits).toEqual([]);
  });

  it("gives every outline-none a focus ring on the same line", () => {
    const bare = files.flatMap((f) =>
      strip(readFileSync(resolve(dir, f), "utf8"))
        .split("\n")
        .filter((line) => line.includes("outline-none") && !line.includes("ring-"))
        .map((line) => `${f}: ${line.trim()}`),
    );
    expect(bare).toEqual([]);
  });
});
