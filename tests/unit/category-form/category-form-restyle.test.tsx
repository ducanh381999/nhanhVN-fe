/**
 * T-271: the category form (SCR-025) and the edit page on the T-253 tokens and the shared components
 * (REQ-007 v3 AC-007-15..20, -22..24, -26..28). jsdom has no layout, so these tests check what the DOM
 * says: roles, names, descriptions and the token classes. Widths, overflow, axe and the drawn focus ring
 * are measured in `tests/e2e/categories.spec.ts`. The behaviour and the wording of the form are pinned by
 * `category-form.test.tsx`, which this file does not repeat. The editor has its own file:
 * `rich-text-editor-restyle.test.tsx`.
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
  useParams: () => ({ id: "c1" }),
}));

import { CategoryForm } from "@/features/category-form/CategoryForm";
import { CategoryEditScreen } from "@/features/category-form/CategoryEditScreen";
import type { CategoryDetail } from "@/features/categories/types";

const detail: CategoryDetail = {
  id: "c1",
  code: "NH",
  name: "Nước hoa",
  parentId: null,
  status: "active",
  displayOrder: 5,
  imageFileId: "f-img",
  iconFileId: null,
  parentName: null,
  parentStatus: null,
  showOnHome: true,
  description: "Mô tả ngắn",
  tags: ["Sale", "New"],
  metaTitle: "Tiêu đề",
  metaDescription: "Mô tả trang",
  metaKeywords: "a, b",
  contentHtml: "<p>Xin chào</p>",
  createdAt: "2026-12-18T02:00:00.000Z",
  updatedAt: "2026-12-18T02:00:00.000Z",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

type Handler = (url: string, init?: RequestInit) => Response | Promise<Response>;
let routes: Array<{ method: string; test: (url: string) => boolean; handler: Handler }> = [];
let fetchMock: ReturnType<typeof vi.fn>;

function on(method: string, suffix: string, handler: Handler) {
  routes.push({ method, test: (u) => u.split("?")[0].endsWith(suffix), handler });
}

beforeEach(() => {
  routes = [];
  fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
    const method = init?.method ?? "GET";
    const hit = routes.find((r) => r.method === method && r.test(String(url)));
    return hit ? hit.handler(String(url), init) : json({});
  });
  vi.stubGlobal("fetch", fetchMock);
  URL.createObjectURL = vi.fn(() => "blob:local");
  URL.revokeObjectURL = vi.fn();
});
afterEach(() => vi.unstubAllGlobals());

const nameInput = () => screen.getByLabelText(/^Tên\*?$/, { selector: "input" });
const codeInput = () => screen.getByLabelText(/^Mã\*?$/, { selector: "input" });
const save = () => userEvent.click(screen.getByRole("button", { name: "Lưu" }));

// ─── Form (SCR-025) ───────────────────────────────────────────────────────────

describe("CategoryForm on the shared components (T-271)", () => {
  it("builds the four cards from tokens, each named by its heading, in a column that wraps (VM-16, VM-17)", () => {
    renderWithProviders(<CategoryForm />);
    for (const [name, id] of [
      ["Thông tin", "cat-card-info"],
      ["Meta tag", "cat-card-meta"],
      ["Ảnh", "cat-card-image"],
      ["Mô tả chi tiết", "cat-card-content"],
    ] as const) {
      const heading = screen.getByRole("heading", { name });
      expect(heading).toHaveAttribute("id", id);
      expect(heading).toHaveClass("text-lg", "font-medium", "text-text");
      const card = heading.closest("section")!;
      expect(card).toHaveAttribute("aria-labelledby", id);
      expect(card).toHaveClass("min-w-0", "rounded-card", "border-line", "bg-surface-card", "p-4");
    }
    const form = screen.getByRole("button", { name: "Lưu" }).closest("form")!;
    expect(form).toHaveClass("flex", "flex-col", "gap-4");
  });

  it("names 'Hiển thị trang chủ' by a real label and keeps the status select named in the card header (VM-18)", () => {
    renderWithProviders(<CategoryForm />);
    const show = screen.getByRole("combobox", { name: "Hiển thị trang chủ" });
    expect(show.tagName).toBe("SELECT");
    expect(show).toHaveAttribute("id", "cat-showOnHome");
    expect(show).toHaveValue("no");
    // The name comes from the label; the hidden span and the aria-label are gone.
    expect(show).not.toHaveAttribute("aria-label");
    const label = screen.getByText("Hiển thị trang chủ", { selector: "label" });
    expect(label).toHaveAttribute("for", "cat-showOnHome");
    expect(label).not.toHaveClass("sr-only");
    expect(label).toHaveClass("text-sm", "font-medium", "text-text-2");
    expect(within(show).getAllByRole("option").map((o) => o.textContent)).toEqual(["Không", "Có"]);

    const status = screen.getByRole("combobox", { name: "Trạng thái" });
    expect(status).toHaveAttribute("aria-label", "Trạng thái");
    expect(status).toHaveValue("active");
    expect(within(status).getAllByRole("option").map((o) => o.textContent)).toEqual(["Hoạt động", "Ngừng hoạt động"]);
  });

  it("makes 'Lưu' the plain primary Button (it was green) and 'Hủy' the secondary one, in this order (OQ-287-6, VM-19)", () => {
    renderWithProviders(<CategoryForm />);
    const form = screen.getByRole("button", { name: "Lưu" }).closest("form")!;
    const saveButton = screen.getByRole("button", { name: "Lưu" });
    const cancel = screen.getByRole("button", { name: "Hủy" });
    expect(saveButton).toHaveAttribute("type", "submit");
    expect(saveButton).toHaveClass("bg-accent", "text-accent-text");
    expect(saveButton.className).not.toMatch(/green/);
    expect(cancel).toHaveAttribute("type", "button");
    expect(cancel).toHaveClass("border-line-strong", "bg-surface-card");
    expect(saveButton.compareDocumentPosition(cancel) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    // The required star is a danger-token mark, hidden from assistive technology.
    for (const id of ["cat-name", "cat-code"]) {
      const star = form.querySelector(`label[for="${id}"] span`);
      expect(star).toHaveAttribute("aria-hidden", "true");
      expect(star).toHaveClass("text-danger");
    }
  });

  it("uses the shared field classes on both textareas, so they show the same ring as the inputs (BUG-018 pattern)", () => {
    renderWithProviders(<CategoryForm />);
    for (const label of ["Mô tả", "Mô tả trang"]) {
      const area = screen.getByLabelText(label, { selector: "textarea" });
      expect(area).toHaveAttribute("rows", "3");
      expect(area).toHaveClass(
        "focus:border-ring",
        "focus:ring-1",
        "focus-within:ring-1",
        "rounded-control",
        "aria-invalid:border-danger",
      );
      expect(area.className).not.toMatch(/gray|primary-/);
    }
  });

  it("links a field error to its field: aria-invalid, the message as the description, the danger text (VM-20)", async () => {
    renderWithProviders(<CategoryForm />);
    await save();
    for (const [input, id] of [
      [nameInput(), "cat-name-error"],
      [codeInput(), "cat-code-error"],
    ] as const) {
      await screen.findByText(/(Tên|Mã) danh mục là bắt buộc/, { selector: `#${id}` });
      expect(input).toHaveAttribute("aria-invalid", "true");
      expect(input).toHaveAttribute("aria-describedby", id);
      expect(input).toHaveClass("aria-invalid:border-danger");
      const message = document.getElementById(id)!;
      expect(message).toHaveAttribute("role", "alert");
      expect(message).toHaveClass("text-danger");
    }
    // A field without an error carries no aria-invalid.
    expect(screen.getByLabelText("Tiêu đề trang")).not.toHaveAttribute("aria-invalid");
    expect(screen.getByLabelText("Tiêu đề trang")).not.toHaveAttribute("aria-describedby");
  });

  it("shows a submit failure as an Alert above the cards and keeps the data (VM-21)", async () => {
    on("POST", "/api/v1/categories", () => json({ title: "boom", status: 500, traceId: "t" }, 500));
    renderWithProviders(<CategoryForm />);
    await userEvent.type(nameInput(), "Giữ lại");
    await userEvent.type(codeInput(), "K1");
    await save();
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("Không thể lưu danh mục. Vui lòng thử lại.");
    expect(alert).toHaveClass("bg-danger-tint", "text-danger");
    expect(nameInput()).toHaveValue("Giữ lại");
    const form = screen.getByRole("button", { name: "Lưu" }).closest("form")!;
    expect(form.firstElementChild).toBe(alert);
  });

  it("links a server error on the editor content to its message as danger text (VM-22)", async () => {
    on("POST", "/api/v1/categories", () =>
      json({ title: "x", status: 400, traceId: "t", errors: { contentHtml: ["Mô tả chi tiết vượt quá 100.000 ký tự."] } }, 400),
    );
    renderWithProviders(<CategoryForm />);
    await userEvent.type(nameInput(), "A");
    await userEvent.type(codeInput(), "A");
    await save();
    const message = await screen.findByText("Mô tả chi tiết vượt quá 100.000 ký tự.");
    expect(message).toHaveAttribute("id", "cat-contentHtml-error");
    expect(message).toHaveAttribute("role", "alert");
    expect(message).toHaveClass("text-danger", "wrap-anywhere");
  });
});

// ─── Tag input ────────────────────────────────────────────────────────────────

describe("TagInput on the shared Input (T-271)", () => {
  it("is the shared Input with the chips below it, and no list while there are no tags (VM-23)", async () => {
    renderWithProviders(<CategoryForm />);
    const box = screen.getByLabelText("Tag website");
    expect(box.tagName).toBe("INPUT");
    expect(box).toHaveClass("h-row", "rounded-control", "focus:border-ring", "focus:ring-1", "focus:ring-ring", "aria-invalid:border-danger");
    expect(screen.queryByRole("list", { name: /Tag website đã nhập/ })).toBeNull();

    await userEvent.type(box, "Sale{Enter}");
    const list = screen.getByRole("list", { name: "Tag website đã nhập" });
    // The chips come after the field in the document.
    expect(box.compareDocumentPosition(list) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    const chip = within(list).getByRole("listitem");
    expect(chip.textContent).toBe("Sale");
    expect(chip).toHaveClass("min-h-6", "bg-surface-raised", "rounded-sm", "text-text-2");
    expect(within(chip).getByText("Sale")).toHaveClass("wrap-anywhere");
  });

  it("gives the remove button a 24 px target, an icon and the ring, still named 'Xóa tag <tag>' (VM-23)", async () => {
    renderWithProviders(<CategoryForm />);
    await userEvent.type(screen.getByLabelText("Tag website"), "Sale{Enter}");
    const remove = screen.getByRole("button", { name: "Xóa tag Sale" });
    expect(remove).toHaveAttribute("type", "button");
    expect(remove).toHaveClass("size-6", "focus-visible:ring-2", "focus-visible:ring-ring");
    expect(remove.textContent).toBe("");
    expect(remove.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
    await userEvent.click(remove);
    expect(screen.queryByRole("list", { name: /Tag website đã nhập/ })).toBeNull();
  });

  it("links a server error on the tags to the field, with the message after the chips (VM-23)", async () => {
    on("POST", "/api/v1/categories", () =>
      json({ title: "x", status: 400, traceId: "t", errors: { tags: ["Tối đa 20 tag."] } }, 400),
    );
    renderWithProviders(<CategoryForm />);
    const box = screen.getByLabelText("Tag website");
    await userEvent.type(box, "Sale{Enter}");
    await userEvent.type(nameInput(), "A");
    await userEvent.type(codeInput(), "A");
    await save();
    const message = await screen.findByText("Tối đa 20 tag.");
    expect(message).toHaveAttribute("role", "alert");
    expect(message).toHaveClass("text-danger", "wrap-anywhere");
    expect(box).toHaveAttribute("aria-invalid", "true");
    expect(box).toHaveAttribute("aria-describedby", message.id);
    const list = screen.getByRole("list", { name: "Tag website đã nhập" });
    expect(list.compareDocumentPosition(message) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });
});

// ─── Parent picker and file fields ────────────────────────────────────────────

describe("ParentPicker and CategoryFileField on tokens (T-271)", () => {
  it("makes 'Xóa danh mục cha' a 24 px accent-ink link-button with the ring (VM-24)", async () => {
    on("GET", "/api/v1/categories/parent-options", () =>
      json({ items: [{ id: "p1", code: "A", name: "Alpha", parentId: null }] }),
    );
    renderWithProviders(<CategoryForm />);
    expect(screen.queryByRole("button", { name: "Xóa danh mục cha" })).toBeNull();
    await userEvent.click(screen.getByRole("combobox", { name: /Chọn danh mục cha/ }));
    await userEvent.click(await screen.findByRole("option", { name: "Alpha" }));
    const clear = screen.getByRole("button", { name: "Xóa danh mục cha" });
    expect(clear).toHaveAttribute("type", "button");
    expect(clear).toHaveClass("min-h-6", "text-accent-ink", "hover:underline", "focus-visible:ring-2", "focus-visible:ring-ring");
    expect(clear.className).not.toMatch(/primary-/);
  });

  it("styles the file field from tokens: the shared buttons, the label and a danger message that wraps (VM-25)", async () => {
    on("GET", "/api/v1/category-files/f-img", () => new Response(new Blob(["x"]), { status: 200 }));
    on("POST", "/api/v1/category-files", () => new Response("", { status: 413 }));
    renderWithProviders(<CategoryForm initialData={detail} />);

    const choose = screen.getByRole("button", { name: "Chọn file Ảnh" });
    expect(choose).toHaveAttribute("type", "button");
    expect(choose).toHaveClass("border-line-strong", "bg-surface-card", "h-row-compact");
    const remove = screen.getByRole("button", { name: "Xóa Ảnh" });
    expect(remove).toHaveAttribute("type", "button");
    expect(remove).toHaveClass("bg-transparent", "h-row-compact");

    const file = screen.getByLabelText("Tệp Ảnh");
    await userEvent.upload(file, new File([new Uint8Array(10)], "a.png", { type: "image/png" }));
    const message = await screen.findByText("Tệp quá lớn.");
    expect(message).toHaveAttribute("role", "alert");
    expect(message).toHaveClass("text-danger", "wrap-anywhere");
    expect(file).toHaveAttribute("aria-describedby", message.id);
  });
});

// ─── Edit page ────────────────────────────────────────────────────────────────

describe("CategoryEditScreen on the shared components (T-271)", () => {
  it("shows the loading status with the spinner that keeps moving under reduced motion", () => {
    on("GET", "/api/v1/categories/c1", () => new Promise<Response>(() => {}));
    renderWithProviders(<CategoryEditScreen />);
    const loading = screen.getByRole("status");
    expect(loading).toHaveAttribute("aria-busy", "true");
    expect(loading).toHaveTextContent("Đang tải thông tin danh mục...");
    expect(loading).toHaveClass("text-text-2");
    const spinner = loading.querySelector("[data-essential-motion]");
    expect(spinner).toHaveAttribute("aria-hidden", "true");
    expect(spinner).toHaveClass("animate-spin", "border-t-accent");
  });

  it("shows the shared Alert with 'Thử lại' and the trace for a server error", async () => {
    on("GET", "/api/v1/categories/c1", () => json({ title: "boom", status: 500, traceId: "tr9" }, 500));
    renderWithProviders(<CategoryEditScreen />);
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveClass("bg-danger-tint", "text-danger");
    expect(alert).toHaveTextContent("Không tải được thông tin danh mục.");
    expect(within(alert).getByText("Trace: tr9")).toHaveClass("font-mono");
    expect(within(alert).getByRole("button", { name: "Thử lại" })).toBeInTheDocument();
  });

  it("shows 'Không tìm thấy danh mục' for a 404 in the Alert, without a retry button or a trace", async () => {
    on("GET", "/api/v1/categories/c1", () => json({ title: "Not Found", status: 404, traceId: "t" }, 404));
    renderWithProviders(<CategoryEditScreen />);
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveClass("bg-danger-tint");
    expect(alert).toHaveTextContent("Không tìm thấy danh mục");
    expect(within(alert).queryByRole("button")).toBeNull();
    expect(within(alert).queryByText(/Trace:/)).toBeNull();
  });

  it("loads the form with the shared field classes once the data arrives", async () => {
    on("GET", "/api/v1/categories/c1", () => json(detail));
    on("GET", "/api/v1/category-files/f-img", () => new Response(new Blob(["x"]), { status: 200 }));
    renderWithProviders(<CategoryEditScreen />);
    await waitFor(() => expect(nameInput()).toHaveValue("Nước hoa"));
    expect(nameInput()).toHaveClass("rounded-control", "h-row", "aria-invalid:border-danger");
    expect(screen.getByRole("button", { name: "Lưu" })).toHaveClass("bg-accent");
  });
});

// ─── Token hygiene (AC-007-15, -16) ───────────────────────────────────────────

describe("Token hygiene of the category-form folder (AC-007-15, -16)", () => {
  function sourceFiles(dir: string): string[] {
    return readdirSync(dir).flatMap((name) => {
      const full = resolve(dir, name);
      return statSync(full).isDirectory() ? sourceFiles(full) : /\.tsx?$/.test(name) ? [full] : [];
    });
  }
  const files = sourceFiles(resolve(process.cwd(), "src/features/category-form"));
  const strip = (src: string) => src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
  const code = (file: string) => strip(readFileSync(file, "utf8"));

  it("covers the form, the edit page, the tag input, the parent picker, the file field and the editor", () => {
    const names = files.map((f) => f.replace(/\\/g, "/").split("/").pop());
    for (const expected of [
      "CategoryForm.tsx",
      "CategoryEditScreen.tsx",
      "TagInput.tsx",
      "ParentPicker.tsx",
      "CategoryFileField.tsx",
      "RichTextEditor.tsx",
    ]) {
      expect(names).toContain(expected);
    }
  });

  // "Bảng 3×3" is a label of the editor, so the multiplication sign is not in the glyph list.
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
    ["a text glyph used as an icon", /[⋯●○▾✓✕⇤⇥≡☰↶↷•−]/],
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

  it("uses no hand-written button or select in the editor toolbar", () => {
    const editor = code(resolve(process.cwd(), "src/features/category-form/RichTextEditor.tsx"));
    expect(editor).not.toMatch(/<button\b/);
    expect(editor).not.toMatch(/<select\b/);
    expect(editor).not.toMatch(/<input\b/);
  });
});
