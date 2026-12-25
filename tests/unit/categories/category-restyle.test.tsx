/**
 * T-271: the category list (SCR-024) on the T-253 tokens and the shared components (REQ-007 v3
 * AC-007-15..20, -22..24, -26..28). jsdom has no layout, so these tests check what the DOM says:
 * roles, names, focus order, descriptions and the token classes. Widths, overflow, axe and the drawn
 * focus ring are measured in `tests/e2e/categories.spec.ts`. The behaviour and the wording of the screen
 * are pinned by `category-list.test.tsx`, which this file does not repeat.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import React from "react";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { resolve } from "node:path";
import { renderWithProviders } from "../test-utils/render";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }),
}));

import { CategoryListScreen } from "@/features/categories/CategoryListScreen";
import { BULK_HINT } from "@/features/categories/CategoryBulkActions";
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

const LIST_LABEL = "Danh sách danh mục";
const HEADERS = ["", "#", "Tên", "Mã", "Ảnh", "Icon", "Trạng thái", "Thứ tự", "Số SP", "Thao tác"];

let fetchMock: ReturnType<typeof vi.fn>;
let listBody: () => CategoryListPage;
let writeResponse: (method: string, url: string) => Response;

beforeEach(() => {
  listBody = () =>
    page([item(), item({ id: B, name: "Combo", code: null, status: "inactive", displayOrder: null, productCount: 0 })]);
  writeResponse = () => new Response(null, { status: 204 });
  Object.defineProperty(globalThis.URL, "createObjectURL", {
    value: vi.fn(() => "blob:restyle"),
    configurable: true,
    writable: true,
  });
  fetchMock = vi.fn(async (url: unknown, init?: RequestInit) => {
    const u = String(url);
    if (u.includes("/api/v1/depots")) return json({ items: [] });
    if (u.includes("/api/v1/categories/search")) return json(listBody());
    // Minimal Response-like object, as in category-thumbnail.test.tsx.
    if (u.includes("/api/v1/category-files/")) {
      return { status: 200, ok: true, blob: async () => new Blob(["x"], { type: "image/png" }) };
    }
    if (init?.method && init.method !== "GET") return writeResponse(init.method, u);
    return json({}, 404);
  });
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => {
  vi.unstubAllGlobals();
});

async function renderList() {
  const view = renderWithProviders(<CategoryListScreen />);
  await screen.findByRole("link", { name: "Nước Hoa Test" });
  return view;
}

describe("CategoryListScreen on the shared components (T-271)", () => {
  it("puts the table in the shared named, focusable, relative scroll region with ten columns (VM-04, VM-05)", async () => {
    await renderList();
    const region = screen.getByRole("region", { name: LIST_LABEL });
    expect(region).toHaveAttribute("tabindex", "0");
    // `relative` makes the region the containing block of the sr-only header text (BUG-022 mechanism).
    expect(region).toHaveClass("relative", "overflow-x-auto", "rounded-card", "border-line");
    const table = within(region).getByRole("table");
    expect(table).not.toHaveClass("sr-only");
    expect(table.querySelector("caption")).toHaveTextContent(LIST_LABEL);
    expect(table.querySelector("caption")).toHaveClass("sr-only");
    const headers = within(table).getAllByRole("columnheader");
    expect(headers.map((h) => h.textContent)).toEqual(HEADERS);
    // The last header's text is hidden visually and read as "Thao tác", inside the region.
    const hidden = within(headers[9]).getByText("Thao tác");
    expect(hidden).toHaveClass("sr-only");
    expect(region).toContainElement(hidden);
    // Sentence-case headers on the shared Th (no upper-case tracking).
    for (const h of headers) {
      expect(h).toHaveClass("font-medium", "text-text-3");
      expect(h.className).not.toMatch(/uppercase|tracking/);
    }
    // The ten cells of a row, in the same order.
    const row = screen.getByRole("link", { name: "Nước Hoa Test" }).closest("tr")!;
    expect(within(row).getAllByRole("cell")).toHaveLength(10);
  });

  it("shows the loading table named, busy, with five skeleton rows of ten columns", () => {
    fetchMock.mockImplementation(() => new Promise<Response>(() => {}));
    renderWithProviders(<CategoryListScreen />);
    const region = screen.getByRole("region", { name: `${LIST_LABEL} (đang tải)` });
    const table = within(region).getByRole("table");
    expect(table).toHaveAttribute("aria-busy", "true");
    expect(table.querySelector("caption")).toHaveTextContent(`${LIST_LABEL} (đang tải)`);
    const rows = table.querySelectorAll("tbody tr");
    expect(rows).toHaveLength(5);
    for (const row of Array.from(rows)) {
      expect(row).toHaveAttribute("aria-hidden", "true");
      expect(row.querySelectorAll("td")).toHaveLength(10);
    }
    // The tick of the header is there, and off while the data loads.
    expect(within(table).getByRole("checkbox", { name: "Chọn tất cả danh mục trên trang" })).toBeDisabled();
  });

  it("draws the active status as a success Check and the inactive one as a muted, different shape (OQ-287-8, VM-07)", async () => {
    await renderList();
    const active = screen.getByRole("img", { name: "Hoạt động" });
    const inactive = screen.getByRole("img", { name: "Ngừng hoạt động" });
    expect(active).toHaveAttribute("title", "Hoạt động");
    expect(inactive).toHaveAttribute("title", "Ngừng hoạt động");
    expect(active).toHaveClass("text-success");
    expect(inactive).toHaveClass("text-text-3");
    const a = active.querySelector("svg");
    const i = inactive.querySelector("svg");
    expect(a).toHaveAttribute("aria-hidden", "true");
    expect(i).toHaveAttribute("aria-hidden", "true");
    // Colour is not the only cue: the two glyphs are different shapes.
    expect(a?.innerHTML).not.toBe(i?.innerHTML);
    expect(active.textContent).toBe("");
    expect(inactive.textContent).toBe("");
  });

  it("uses the shared Checkbox for the header and the rows, with the three states and the selected row mark (VM-06)", async () => {
    await renderList();
    const all = screen.getByRole("checkbox", { name: "Chọn tất cả danh mục trên trang" }) as HTMLInputElement;
    const first = screen.getByRole("checkbox", { name: "Chọn Nước Hoa Test" }) as HTMLInputElement;
    for (const box of [all, first]) {
      expect(box.tagName).toBe("INPUT");
      expect(box).toHaveClass("size-4", "accent-accent", "focus-visible:ring-2", "focus-visible:ring-ring");
    }
    expect(all.indeterminate).toBe(false);
    expect(first.closest("tr")).not.toHaveAttribute("data-selected");

    await userEvent.click(first);
    expect(all.indeterminate).toBe(true);
    expect(all.checked).toBe(false);
    expect(first.closest("tr")).toHaveAttribute("data-selected", "true");

    await userEvent.click(all);
    expect(all.checked).toBe(true);
    expect(all.indeterminate).toBe(false);
    expect(screen.getByRole("checkbox", { name: "Chọn Combo" })).toBeChecked();
  });

  it("names the row menu trigger 'Thao tác <name>' on an icon button, and the items carry the focus ring (VM-08, O-39)", async () => {
    await renderList();
    const trigger = screen.getByRole("button", { name: "Thao tác Nước Hoa Test" });
    expect(trigger.textContent).toBe("");
    expect(trigger.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
    expect(trigger).toHaveClass("size-8", "focus-visible:ring-2", "focus-visible:ring-ring");
    await userEvent.click(trigger);
    const edit = screen.getByRole("menuitem", { name: "Sửa" });
    expect(edit.tagName).toBe("A");
    expect(edit).toHaveAttribute("href", `/products/categories/${A}/edit`);
    const deactivate = screen.getByRole("menuitem", { name: "Ngừng hoạt động" });
    const remove = screen.getByRole("menuitem", { name: "Xóa" });
    for (const el of [edit, deactivate, remove]) {
      expect(el).toHaveClass("focus-visible:ring-2", "focus-visible:ring-inset", "focus-visible:ring-ring");
    }
    expect(remove).toHaveClass("text-danger");
    // The three items are in this order.
    expect(screen.getAllByRole("menuitem").map((m) => m.textContent)).toEqual(["Sửa", "Ngừng hoạt động", "Xóa"]);
  });

  it("offers 'Kích hoạt' instead of 'Ngừng hoạt động' for an inactive row", async () => {
    await renderList();
    await userEvent.click(screen.getByRole("button", { name: "Thao tác Combo" }));
    expect(screen.getAllByRole("menuitem").map((m) => m.textContent)).toEqual(["Sửa", "Kích hoạt", "Xóa"]);
  });

  it("makes the bulk 'Thao tác' the shared Menu: disabled with its hint, then a button with a chevron and ring items (VM-09)", async () => {
    await renderList();
    const bulk = screen.getByRole("button", { name: "Thao tác" });
    expect(bulk).toBeDisabled();
    expect(bulk).toHaveAttribute("aria-describedby", "bulk-hint");
    expect(bulk).toHaveClass("border-line-strong", "bg-surface-card");
    expect(bulk.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
    expect(document.getElementById("bulk-hint")).toHaveTextContent(BULK_HINT);
    expect(screen.getByText(BULK_HINT)).toHaveClass("text-text-2");

    await userEvent.click(screen.getByRole("checkbox", { name: "Chọn Combo" }));
    expect(bulk).toBeEnabled();
    expect(bulk).not.toHaveAttribute("aria-describedby");
    expect(screen.queryByText(BULK_HINT)).toBeNull();

    await userEvent.click(bulk);
    const items = screen.getAllByRole("menuitem");
    expect(items.map((m) => m.textContent)).toEqual(["Kích hoạt", "Ngừng hoạt động", "Xóa"]);
    for (const el of items) {
      expect(el).toHaveClass("focus-visible:ring-2", "focus-visible:ring-inset", "focus-visible:ring-ring");
    }
  });

  it("closes the bulk menu with Escape and returns focus to its trigger", async () => {
    await renderList();
    await userEvent.click(screen.getByRole("checkbox", { name: "Chọn Combo" }));
    const bulk = screen.getByRole("button", { name: "Thao tác" });
    await userEvent.click(bulk);
    expect(screen.getAllByRole("menuitem")).toHaveLength(3);
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("menuitem")).toBeNull());
    await waitFor(() => expect(bulk).toHaveFocus());
  });

  it("names the name link, the code cell and the product count from tokens (VM-05)", async () => {
    await renderList();
    const link = screen.getByRole("link", { name: "Nước Hoa Test" });
    expect(link).toHaveClass("text-accent-ink", "hover:underline", "focus-visible:ring-2", "focus-visible:ring-ring", "wrap-anywhere");
    const row = link.closest("tr")!;
    const cells = within(row).getAllByRole("cell");
    // The code is a mono cell; a missing code is blank, never a placeholder.
    expect(cells[3]).toHaveClass("font-mono", "wrap-anywhere");
    expect(cells[3]).toHaveTextContent("NHT");
    const count = within(row).getByRole("link", { name: "2.405" });
    expect(count).toHaveClass("text-accent-ink", "hover:underline", "focus-visible:ring-2");
    const row2 = screen.getByRole("link", { name: "Combo" }).closest("tr")!;
    expect(within(row2).getAllByRole("cell")[3]).toHaveTextContent(/^$/);
    // The count is not right-aligned (OQ-287-10): the cell keeps the default alignment.
    expect(cells[8]).not.toHaveClass("text-right");
  });

  it("gives 'Thêm mới' the primary Button look (it was green, OQ-287-6) and keeps the one tab on tokens (VM-01, VM-02)", async () => {
    await renderList();
    const add = screen.getByRole("link", { name: "Thêm mới" });
    expect(add).toHaveClass("bg-accent", "text-accent-text", "h-row", "rounded-control");
    expect(add.className).not.toMatch(/green|primary-/);
    const nav = screen.getByRole("navigation", { name: "Danh mục" });
    expect(nav).toHaveClass("border-line");
    const current = within(nav).getByRole("link", { name: "Danh mục sản phẩm" });
    expect(current).toHaveAttribute("aria-current", "page");
    expect(current).toHaveClass("border-accent", "font-medium", "text-text", "focus-visible:ring-2", "focus-visible:ring-ring");
    expect(within(nav).getAllByRole("link")).toHaveLength(1);
  });

  it("names both filters by a real label, in this order, and keeps 'Lọc' as the secondary submit button (VM-03)", async () => {
    await renderList();
    const form = screen.getByRole("search", { name: "Bộ lọc danh mục" });
    const labels = Array.from(form.querySelectorAll("label"));
    expect(labels.map((l) => l.textContent)).toEqual(["Tên", "Mã"]);
    for (const label of labels) {
      expect(label).not.toHaveClass("sr-only");
      expect(label).toHaveClass("text-sm", "font-medium", "text-text-2");
      expect(label.getAttribute("for")).toBeTruthy();
      expect(form.querySelector(`#${label.getAttribute("for")}`)).not.toBeNull();
    }
    for (const id of ["cf-name", "cf-code"]) {
      expect(form.querySelector(`#${id}`)).toHaveClass("focus:border-ring", "focus:ring-1", "focus:ring-ring", "rounded-control", "h-row");
    }
    const apply = within(form).getByRole("button", { name: "Lọc" });
    expect(apply).toHaveAttribute("type", "submit");
    expect(apply).toHaveClass("border-line-strong", "bg-surface-card");
  });

  it("styles the inline order input from the shared field classes and its message as danger text (VM-10)", async () => {
    await renderList();
    const input = screen.getByRole("textbox", { name: "Thứ tự Nước Hoa Test" });
    expect(input).toHaveClass(
      "h-row-compact",
      "w-20",
      "rounded-control",
      "text-right",
      "tabular-nums",
      "focus:border-ring",
      "focus:ring-1",
      "focus:ring-ring",
      "aria-invalid:border-danger",
    );
    expect(input.className).not.toMatch(/gray|primary-/);
    expect(input).not.toHaveAttribute("aria-invalid");

    await userEvent.clear(input);
    await userEvent.type(input, "abc{Enter}");
    const message = await screen.findByText("Thứ tự phải là số nguyên từ 0 đến 9999.");
    expect(message).toHaveAttribute("role", "alert");
    expect(message).toHaveClass("text-danger", "wrap-anywhere");
    expect(input).toHaveAttribute("aria-invalid", "true");
  });

  it("announces 'Đã lưu' as a success status with an icon and words (VM-11)", async () => {
    await renderList();
    const input = screen.getByRole("textbox", { name: "Thứ tự Nước Hoa Test" });
    await userEvent.clear(input);
    await userEvent.type(input, "12{Enter}");
    const note = await screen.findByText("Đã lưu");
    expect(note).toHaveAttribute("role", "status");
    expect(note).toHaveClass("text-success");
    expect(note.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
  });

  it("shows a failed direct action as the shared error Alert (VM-12)", async () => {
    writeResponse = () => json({ title: "boom", status: 500, traceId: "t" }, 500);
    await renderList();
    await userEvent.click(screen.getByRole("button", { name: "Thao tác Combo" }));
    await userEvent.click(screen.getByRole("menuitem", { name: "Kích hoạt" }));
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveClass("bg-danger-tint", "text-danger");
    expect(alert.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
    expect(alert.textContent?.trim().length).toBeGreaterThan(0);
  });

  it("shows the blocked-delete lines inside one Alert, each line breakable (VM-13)", async () => {
    writeResponse = () =>
      json(
        {
          type: "t",
          title: "Conflict",
          status: 409,
          instance: "i",
          traceId: "tr",
          detail: "x",
          blocked: [{ id: A, name: "Nước Hoa Test", code: "NHT", productCount: 3, childCount: 2 }],
        },
        409,
      );
    await renderList();
    await userEvent.click(screen.getByRole("button", { name: "Thao tác Nước Hoa Test" }));
    await userEvent.click(screen.getByRole("menuitem", { name: "Xóa" }));
    await userEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Xóa" }));
    const line = await screen.findByText("Nước Hoa Test: đang có 3 sản phẩm và 2 danh mục con");
    expect(line.tagName).toBe("LI");
    expect(line).toHaveClass("wrap-anywhere");
    const alert = line.closest('[role="alert"]')!;
    // The element with role=alert is the Alert box, not the list inside it.
    expect(alert.tagName).toBe("DIV");
    expect(alert).toHaveClass("bg-danger-tint", "text-danger");
    expect(within(alert as HTMLElement).getByText('Hãy dùng "Ngừng hoạt động" thay vì xóa.')).toBeInTheDocument();
  });

  it("shows the empty state in a card with no table, and the error as an Alert with 'Thử lại' and the trace (VM-14)", async () => {
    listBody = () => page([]);
    const { unmount } = renderWithProviders(<CategoryListScreen />);
    const empty = await screen.findByText("Không có dữ liệu");
    expect(empty.closest(".rounded-card")).not.toBeNull();
    expect(screen.queryByRole("table")).toBeNull();
    expect(screen.getByText("0 / 0")).toBeInTheDocument();
    unmount();

    fetchMock.mockImplementation(async (url: unknown) =>
      String(url).includes("/api/v1/depots") ? json({ items: [] }) : json({ title: "x", status: 500, traceId: "tr1" }, 500),
    );
    renderWithProviders(<CategoryListScreen />);
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveClass("bg-danger-tint", "text-danger");
    expect(alert).toHaveTextContent("Không tải được danh sách danh mục.");
    expect(within(alert).getByText("Trace: tr1")).toHaveClass("font-mono");
    expect(within(alert).getByRole("button", { name: "Thử lại" })).toBeInTheDocument();
  });

  it("draws the thumbnails with a hairline border and a small radius (VM-15)", async () => {
    listBody = () => page([item({ imageFileId: "restyle-file-1" })]);
    renderWithProviders(<CategoryListScreen />);
    const img = await screen.findByAltText("Ảnh Nước Hoa Test");
    expect(img).toHaveClass("h-10", "w-10", "rounded-sm", "border", "border-line", "object-cover");
  });
});

// ─── Token hygiene (AC-007-15, -16) ───────────────────────────────────────────

describe("Token hygiene of the categories folder (AC-007-15, -16)", () => {
  function sourceFiles(dir: string): string[] {
    return readdirSync(dir).flatMap((name) => {
      const full = resolve(dir, name);
      return statSync(full).isDirectory() ? sourceFiles(full) : /\.tsx?$/.test(name) ? [full] : [];
    });
  }
  const files = sourceFiles(resolve(process.cwd(), "src/features/categories"));
  const strip = (src: string) => src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
  const code = (file: string) => strip(readFileSync(file, "utf8"));

  it("covers the screen, the table, the filters, the bulk menu, the tabs and the inline order input", () => {
    const names = files.map((f) => f.replace(/\\/g, "/").split("/").pop());
    for (const expected of [
      "CategoryListScreen.tsx",
      "CategoryTable.tsx",
      "CategoryFilters.tsx",
      "CategoryBulkActions.tsx",
      "CategorySectionTabs.tsx",
      "DisplayOrderInput.tsx",
      "CategoryThumbnail.tsx",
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
    ["a text glyph used as an icon", /[⋯●○▾✓✕⇤⇥≡☰↶↷•]/],
    ["a hand-written popup menu", /role="menu"/],
    ["a hand-written checkbox", /type="checkbox"/],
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
