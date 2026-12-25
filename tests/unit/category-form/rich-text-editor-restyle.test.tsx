/**
 * T-271: the rich-text editor of the category form on the T-253 tokens and the shared components
 * (REQ-007 v3 AC-007-15..20, -22..24, -26..28). jsdom has no layout, so these tests check what the DOM
 * says: roles, names, state and the token classes. The drawn focus ring of the editing surface and the
 * toolbar at 360, 768 and 1280 px are measured in `tests/e2e/categories.spec.ts`. The behaviour of the
 * editor is pinned by `rich-text-editor.test.tsx`, which this file does not repeat.
 */
import { describe, it, expect, vi, beforeAll, afterEach } from "vitest";
import { act, cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import React from "react";
import type { Editor } from "@tiptap/react";
import { RichTextEditor } from "@/features/category-form/RichTextEditor";

// Vitest globals are off, so RTL does not auto-clean: unmount (and destroy the editor) after each test.
afterEach(cleanup);

beforeAll(() => {
  // ProseMirror measures ranges when selections change; jsdom has no layout.
  const rect = { x: 0, y: 0, top: 0, left: 0, right: 0, bottom: 0, width: 0, height: 0, toJSON: () => ({}) };
  Range.prototype.getBoundingClientRect = () => rect as DOMRect;
  Range.prototype.getClientRects = () => ({ length: 0, item: () => null, [Symbol.iterator]: [][Symbol.iterator] }) as unknown as DOMRectList;
  document.elementFromPoint = () => null;
});

async function setup(value = "") {
  const onChange = vi.fn();
  const view = render(<RichTextEditor value={value} onChange={onChange} />);
  const box = await screen.findByRole("textbox", { name: "Mô tả chi tiết" });
  const editor = (box as HTMLElement & { editor: Editor }).editor;
  const setContent = async (html: string) => {
    await act(async () => {
      editor.commands.setContent(html, { emitUpdate: true });
    });
  };
  const selectAll = async () => {
    await act(async () => {
      editor.commands.selectAll();
    });
  };
  return { onChange, view, box, editor, setContent, selectAll };
}

const TOGGLES = [
  "In đậm",
  "In nghiêng",
  "Gạch chân",
  "Gạch ngang",
  "Liên kết",
  "Danh sách số",
  "Danh sách chấm",
  "Căn trái",
  "Căn giữa",
  "Căn phải",
  "Căn đều",
] as const;

describe("RichTextEditor on the shared components (T-271)", () => {
  it("draws every toolbar button as the shared icon button: 32 px, a hidden icon, the name from its label (VM-26)", async () => {
    await setup();
    const toolbar = screen.getByRole("toolbar", { name: "Định dạng mô tả chi tiết" });
    for (const name of [...TOGGLES, "Hoàn tác", "Làm lại"]) {
      const button = within(toolbar).getByRole("button", { name });
      expect(button).toHaveAttribute("type", "button");
      expect(button).toHaveAttribute("title", name);
      expect(button.textContent).toBe("");
      expect(button.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
      expect(button).toHaveClass("size-8", "rounded-control", "focus-visible:ring-2", "focus-visible:ring-ring");
      expect(button.className).not.toMatch(/gray|primary-/);
    }
  });

  it("keeps aria-pressed on the toggles only, and marks a pressed toggle with the accent tint (VM-26)", async () => {
    const { setContent, selectAll } = await setup();
    for (const name of TOGGLES) {
      expect(screen.getByRole("button", { name })).toHaveAttribute("aria-pressed", "false");
    }
    expect(screen.getByRole("button", { name: "Hoàn tác" })).not.toHaveAttribute("aria-pressed");
    expect(screen.getByRole("button", { name: "Làm lại" })).not.toHaveAttribute("aria-pressed");

    await setContent("<p>Hello</p>");
    await selectAll();
    const bold = screen.getByRole("button", { name: "In đậm" });
    expect(bold).not.toHaveClass("bg-accent-subtle");
    await userEvent.click(bold);
    await waitFor(() => expect(bold).toHaveAttribute("aria-pressed", "true"));
    expect(bold).toHaveClass("bg-accent-subtle", "text-accent-ink");
  });

  it("disables undo and redo on a fresh document, with the disabled look of the shared button", async () => {
    await setup();
    for (const name of ["Hoàn tác", "Làm lại"]) {
      const button = screen.getByRole("button", { name });
      expect(button).toBeDisabled();
      expect(button).toHaveClass("disabled:cursor-not-allowed", "disabled:opacity-50");
    }
  });

  it("draws the table commands as the shared ghost button with the same words and a sign icon (VM-27)", async () => {
    await setup();
    const group = screen.getByRole("group", { name: "Bảng" });
    const insert = within(group).getByRole("button", { name: "Chèn bảng 3x3" });
    expect(insert).toHaveTextContent("Bảng 3×3");
    expect(insert).toBeEnabled();
    for (const [name, word] of [
      ["Thêm hàng", "Hàng"],
      ["Xóa hàng", "Hàng"],
      ["Thêm cột", "Cột"],
      ["Xóa cột", "Cột"],
    ] as const) {
      const button = within(group).getByRole("button", { name });
      expect(button).toHaveTextContent(word);
      expect(button.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
      // Row and column commands are off outside a table.
      expect(button).toBeDisabled();
    }
    const remove = within(group).getByRole("button", { name: "Xóa bảng" });
    expect(remove).toHaveTextContent("Xóa bảng");
    expect(remove).toBeDisabled();
    for (const button of within(group).getAllByRole("button")) {
      expect(button).toHaveAttribute("type", "button");
      expect(button).toHaveClass("bg-transparent", "h-row-compact", "rounded-control", "focus-visible:ring-2", "focus-visible:ring-ring");
    }
    // The plus and the minus are different shapes.
    const plus = within(group).getByRole("button", { name: "Thêm hàng" }).querySelector("svg");
    const minus = within(group).getByRole("button", { name: "Xóa hàng" }).querySelector("svg");
    expect(plus?.innerHTML).not.toBe(minus?.innerHTML);
  });

  it("makes 'Kiểu khối' the shared small Select with the same four options (VM-28)", async () => {
    await setup();
    const select = screen.getByLabelText("Kiểu khối");
    expect(select.tagName).toBe("SELECT");
    expect(select).toHaveClass("h-row-compact", "rounded-control", "border-line-strong", "focus:ring-1", "focus:ring-ring");
    expect(select).toHaveValue("p");
    expect(within(select).getAllByRole("option").map((o) => o.textContent)).toEqual([
      "Đoạn văn",
      "Tiêu đề 1",
      "Tiêu đề 2",
      "Tiêu đề 3",
    ]);
  });

  it("opens the link bar on the shared Input and Buttons, and shows a bad address as danger text (VM-29)", async () => {
    const { setContent, selectAll } = await setup();
    await setContent("<p>Site</p>");
    await selectAll();
    expect(screen.queryByLabelText("Địa chỉ liên kết")).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "Liên kết" }));

    const input = screen.getByLabelText("Địa chỉ liên kết");
    expect(input.tagName).toBe("INPUT");
    expect(input).toHaveAttribute("placeholder", "https://");
    expect(input).toHaveClass("h-row-compact", "rounded-control", "focus:border-ring", "focus:ring-1", "focus:ring-ring");
    const apply = screen.getByRole("button", { name: "Áp dụng" });
    const unlink = screen.getByRole("button", { name: "Gỡ liên kết" });
    expect(apply).toHaveAttribute("type", "button");
    expect(apply).toHaveClass("bg-accent", "text-accent-text", "h-row-compact");
    expect(unlink).toHaveAttribute("type", "button");
    expect(unlink).toHaveClass("border-line-strong", "bg-surface-card", "h-row-compact");

    await userEvent.type(input, "javascript:alert(1)");
    await userEvent.click(apply);
    const message = await screen.findByText("Chỉ chấp nhận liên kết http, https hoặc mailto.");
    expect(message).toHaveAttribute("role", "alert");
    expect(message).toHaveClass("text-danger");
  });

  it("closes the link bar with Escape from the address field", async () => {
    const { setContent, selectAll } = await setup();
    await setContent("<p>Site</p>");
    await selectAll();
    await userEvent.click(screen.getByRole("button", { name: "Liên kết" }));
    await userEvent.type(screen.getByLabelText("Địa chỉ liên kết"), "{Escape}");
    expect(screen.queryByLabelText("Địa chỉ liên kết")).toBeNull();
  });

  it("draws the frame from tokens with no ring on the wrapper, and the editing surface carries its own ring (VM-26)", async () => {
    const { box } = await setup();
    const frame = box.closest(".rounded-control") as HTMLElement;
    expect(frame).not.toBeNull();
    expect(frame).toHaveClass("border", "border-line-strong", "bg-surface-card");
    // The wrapper no longer lights up for a focus inside it: the focused element shows the ring.
    expect(frame.className).not.toMatch(/focus-within/);
    expect(box).toHaveAttribute("contenteditable", "true");
    expect(box).toHaveClass("min-h-48", "text-base", "text-text", "focus:ring-2", "focus:ring-inset", "focus:ring-ring");
    // The editor keeps its role, its name and the multi-line mark.
    expect(box).toHaveAttribute("role", "textbox");
    expect(box).toHaveAttribute("aria-multiline", "true");
  });

  it("sets the content typography from the type scale and the colour tokens", async () => {
    const { box } = await setup("<h1>A</h1><p><a href='https://example.vn'>link</a></p>");
    // The classes are on the editing surface as arbitrary-variant utilities.
    expect(box).toHaveClass(
      "[&_h1]:text-3xl",
      "[&_h2]:text-2xl",
      "[&_h3]:text-lg",
      "[&_h1]:font-medium",
      "[&_a]:text-accent-ink",
      "[&_td]:border-line",
      "[&_th]:border-line",
    );
    expect(box.className).not.toMatch(/gray|primary-|font-bold|font-semibold/);
  });
});
