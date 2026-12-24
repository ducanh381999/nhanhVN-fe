/**
 * T-262: SCR-026 (product create/edit form) on the T-253 tokens and shared components
 * (AC-007-15..19, -22..24, -27, -28). jsdom has no layout, so these tests check what the DOM says:
 * roles, names, focus and the token classes. Widths, overflow and axe are measured in
 * `tests/e2e/products-detail-form.spec.ts`. Behaviour of the form is covered by
 * `product-form.test.tsx` and `product-form-coverage.test.tsx`; nothing here changes it.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import React from "react";
import { readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { renderWithProviders } from "../test-utils/render";
import { problem, stubProductApi } from "../test-utils/product-api";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }),
}));

import { ProductForm } from "@/features/product-form/ProductForm";

let api: ReturnType<typeof stubProductApi>;
beforeEach(() => {
  api = stubProductApi();
});
afterEach(() => vi.unstubAllGlobals());

const box = (name: string) => screen.getByRole("textbox", { name });
const save = () => userEvent.click(screen.getByRole("button", { name: "Lưu" }));

describe("Save button and after-save choice (AC-007-15, -23)", () => {
  it("saves with the shared primary button, not a green override", () => {
    renderWithProviders(<ProductForm />);
    const button = screen.getByRole("button", { name: "Lưu" });
    expect(button).toHaveAttribute("type", "submit");
    expect(button).toHaveClass("bg-accent", "text-accent-text", "h-row", "focus-visible:ring-ring");
    expect(button.className).not.toMatch(/green|primary-/);
  });

  it("styles the radios with the accent colour and a row-height target", () => {
    renderWithProviders(<ProductForm />);
    for (const name of ["Thêm mới", "Danh sách sản phẩm"]) {
      const radio = screen.getByRole("radio", { name });
      expect(radio).toHaveClass("size-4", "accent-accent", "focus-visible:ring-ring");
      expect(radio.closest("label")).toHaveClass("min-h-row", "cursor-pointer");
    }
    expect(screen.getByRole("radio", { name: "Danh sách sản phẩm" })).toBeChecked();
  });
});

describe("Square add buttons (AC-007-16, -22)", () => {
  it.each([
    ["link", "Thêm danh mục (mở tab mới)"],
    ["link", "Thêm nhà cung cấp (mở tab mới)"],
    ["button", "Thêm thương hiệu"],
    ["button", "Thêm nhãn"],
  ] as const)("shows the %s '%s' as a 36 px secondary icon button with a line icon", (role, name) => {
    renderWithProviders(<ProductForm />);
    const control = screen.getByRole(role, { name });
    expect(control).toHaveClass("w-row", "h-row", "border-line-strong", "bg-surface-card", "focus-visible:ring-ring");
    expect(control.textContent).toBe(""); // no "+" text glyph
    expect(control.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
  });

  it("keeps the category and supplier links opening in a new tab and the brand button opening a dialog", () => {
    renderWithProviders(<ProductForm />);
    for (const name of ["Thêm danh mục (mở tab mới)", "Thêm nhà cung cấp (mở tab mới)"]) {
      expect(screen.getByRole("link", { name })).toHaveAttribute("target", "_blank");
    }
    expect(screen.getByRole("button", { name: "Thêm thương hiệu" })).toHaveAttribute("aria-haspopup", "dialog");
  });
});

describe("Tabs, cards and groups (AC-007-17, -18)", () => {
  it("marks the open tab with an accent underline and leaves the unsupported tabs disabled", () => {
    renderWithProviders(<ProductForm />);
    const open = screen.getByRole("tab", { name: "Thông tin cơ bản" });
    expect(open).toHaveClass("border-accent", "text-text", "font-medium", "focus-visible:ring-ring");
    for (const name of [/^Website/, /^Bảo hành/, /^Thuộc tính/, /^Tạo sản phẩm con/]) {
      const tab = screen.getByRole("tab", { name });
      expect(tab).toBeDisabled();
      expect(tab).toHaveAttribute("title", "Chưa hỗ trợ");
      expect(tab).toHaveClass("border-transparent", "text-text-3", "cursor-not-allowed");
    }
  });

  it("sets the cards on the shared surface tokens and the group titles at 16 / 500", () => {
    renderWithProviders(<ProductForm />);
    for (const name of ["Thông tin sản phẩm", "Giá sản phẩm", "Tồn kho và nhà cung cấp"]) {
      expect(screen.getByRole("region", { name })).toHaveClass("rounded-card", "border-line", "bg-surface-card");
    }
    for (const name of ["Giá nhập", "Giá bán", "Ảnh sản phẩm"]) {
      expect(screen.getByRole("heading", { name })).toHaveClass("text-lg", "font-medium", "text-text");
    }
  });

  it("labels the fields in the shared 13 / 500 secondary text", () => {
    renderWithProviders(<ProductForm />);
    const label = screen.getByText("Tên sản phẩm", { selector: "label" });
    expect(label).toHaveClass("text-sm", "font-medium", "text-text-2");
    expect(label.querySelector("span")).toHaveClass("text-danger");
  });
});

describe("Errors, summary and banners (AC-007-17, -24)", () => {
  it("shows a field error and the summary as alerts, and flags the field with the danger border", async () => {
    renderWithProviders(<ProductForm />);
    await save();
    const field = await screen.findByText("Vui lòng nhập tên sản phẩm.");
    expect(field).toHaveAttribute("role", "alert");
    expect(field).toHaveClass("text-xs", "text-danger");
    expect(box("Tên sản phẩm")).toHaveAttribute("aria-invalid", "true");
    expect(box("Tên sản phẩm")).toHaveClass("aria-invalid:border-danger");

    const summary = screen.getByText("Vui lòng kiểm tra các trường được đánh dấu.").closest('[role="alert"]');
    expect(summary).not.toBeNull();
    expect(summary).toHaveClass("bg-danger-tint", "text-danger", "rounded-card");
    expect(summary!.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
    expect(api.calls("POST", "/api/v1/products")).toHaveLength(0);
  });

  it("clears the summary when no field has an error", () => {
    renderWithProviders(<ProductForm />);
    expect(screen.queryByText("Vui lòng kiểm tra các trường được đánh dấu.")).not.toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("shows a failed save as an alert with a working retry button", async () => {
    api.routes["POST /api/v1/products"] = () => problem(500);
    renderWithProviders(<ProductForm />);
    await userEvent.type(box("Tên sản phẩm"), "Flora");
    await save();
    const alert = (await screen.findByText("Không thể lưu sản phẩm. Vui lòng thử lại.")).closest('[role="alert"]');
    expect(alert).not.toBeNull();
    expect(alert).toHaveClass("bg-danger-tint");
    await userEvent.click(within(alert as HTMLElement).getByRole("button", { name: "Thử lại" }));
    await waitFor(() => expect(api.calls("POST", "/api/v1/products")).toHaveLength(2));
  });

  it("shows the 'Thêm mới' confirmation as a status banner and resets the form", async () => {
    renderWithProviders(<ProductForm />);
    await userEvent.type(box("Tên sản phẩm"), "Flora");
    await userEvent.click(screen.getByRole("radio", { name: "Thêm mới" }));
    await save();
    const banner = (await screen.findByText(/Đã thêm sản phẩm "Flora"/)).closest('[role="status"]');
    expect(banner).not.toBeNull();
    expect(banner).toHaveClass("bg-success-tint", "text-success");
    expect(box("Tên sản phẩm")).toHaveValue("");
  });
});

describe("Labels (AC-007-18)", () => {
  it("lists the labels as chips whose 24 px remove button keeps the name 'Xóa nhãn <nhãn>'", async () => {
    renderWithProviders(<ProductForm />);
    await userEvent.type(box("Nhãn"), `Sale{Enter}${"y".repeat(80)}{Enter}`);
    const list = screen.getByRole("list", { name: "Nhãn đã nhập" });
    const chips = within(list).getAllByRole("listitem");
    expect(chips).toHaveLength(2);
    for (const chip of chips) expect(chip).toHaveClass("bg-surface-raised", "text-text-2", "max-w-full");
    expect(within(chips[1]).getByText("y".repeat(80))).toHaveClass("wrap-anywhere");

    const remove = within(list).getByRole("button", { name: "Xóa nhãn Sale" });
    expect(remove).toHaveClass("size-6", "focus-visible:ring-ring");
    expect(remove.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
    expect(remove.textContent).toBe("");
    await userEvent.click(remove);
    expect(within(list).queryByRole("button", { name: "Xóa nhãn Sale" })).not.toBeInTheDocument();
  });
});

describe("Image field (AC-007-18, -27)", () => {
  it("draws the drop area on tokens, keeps the sr-only file input inside it, and leaves the upload action in the accent colour", () => {
    renderWithProviders(<ProductForm />);
    const file = document.querySelector<HTMLInputElement>('input[type="file"]')!;
    expect(file).toHaveClass("sr-only");
    expect(file).toHaveAttribute("tabindex", "-1");
    const area = file.parentElement!;
    expect(area).toHaveClass("relative", "border-dashed", "border-line-strong", "bg-surface-page", "rounded-control");
    expect(screen.getByRole("button", { name: "Upload ảnh sản phẩm" })).toHaveClass("text-accent-ink");
    expect(screen.getByText("JPEG, PNG hoặc WebP, tối đa 2 MB.")).toHaveClass("text-sm", "text-text-2");
  });
});

describe("Brand quick-add dialog (AC-007-19)", () => {
  it("opens on the shared dialog, closes with Escape and returns focus to the '+' button", async () => {
    renderWithProviders(<ProductForm />);
    const opener = screen.getByRole("button", { name: "Thêm thương hiệu" });
    await userEvent.click(opener);
    const dialog = screen.getByRole("dialog", { name: "Thêm thương hiệu" });
    expect(dialog).toHaveClass("rounded-panel", "bg-surface-card", "shadow-modal");
    expect(within(dialog).getByRole("textbox", { name: "Tên thương hiệu" })).toBeInTheDocument();

    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    await waitFor(() => expect(opener).toHaveFocus());
  });
});

describe("Token hygiene of the product-form folder (AC-007-15)", () => {
  const dir = resolve(process.cwd(), "src/features/product-form");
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
