/**
 * RichTextEditor (ADR-024 D-10, BR-036). Runs the real Tiptap editor in jsdom.
 * Not covered here (jsdom has no layout or real typing): visual rendering, caret/selection by
 * mouse, table cell navigation by keyboard, paste behaviour. Content is set through the editor
 * API (`element.editor`) and the toolbar is exercised by clicking its buttons.
 */
import { describe, it, expect, vi, beforeAll, afterEach } from "vitest";
import { act, cleanup, render, screen, waitFor, fireEvent } from "@testing-library/react";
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
  expect(editor).toBeTruthy();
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
  const last = () => onChange.mock.calls.at(-1)?.[0] as string;
  return { onChange, view, box, editor, setContent, selectAll, last };
}

describe("RichTextEditor", () => {
  it("loads the initial HTML into the editor and does not call onChange for it", async () => {
    const { box, onChange } = await setup("<p>Xin <strong>chào</strong></p>");
    expect(box).toHaveTextContent("Xin chào");
    expect(box.querySelector("strong")).not.toBeNull();
    expect(onChange).not.toHaveBeenCalled();
  });

  it("drops markup outside the allowed subset when loading (no script element is created)", async () => {
    const { box, view } = await setup("<p>a</p><script>window.__x=1</script><blockquote>q</blockquote>");
    expect(view.container.querySelector("script")).toBeNull();
    expect(box.querySelector("blockquote")).toBeNull();
    expect((window as unknown as { __x?: number }).__x).toBeUndefined();
  });

  it("exposes the toolbar with an aria-label on every control and aria-pressed on toggles", async () => {
    await setup();
    const toolbar = screen.getByRole("toolbar", { name: /Định dạng/ });
    for (const name of [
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
      "Hoàn tác",
      "Làm lại",
    ]) {
      expect(screen.getByRole("button", { name })).toBeInTheDocument();
    }
    expect(screen.getByLabelText("Kiểu khối")).toBeInTheDocument();
    expect(toolbar).toBeInTheDocument();
    for (const name of ["In đậm", "In nghiêng", "Gạch chân", "Gạch ngang", "Danh sách số", "Danh sách chấm", "Căn trái"]) {
      expect(screen.getByRole("button", { name })).toHaveAttribute("aria-pressed", "false");
    }
    expect(screen.getByRole("button", { name: "Hoàn tác" })).not.toHaveAttribute("aria-pressed");
  });

  it("emits HTML after a change and '' when the editor is emptied", async () => {
    const { setContent, last } = await setup();
    await setContent("<p>Hello</p>");
    expect(last()).toBe("<p>Hello</p>");
    await setContent("");
    expect(last()).toBe("");
  });

  it("bold toggles the mark and aria-pressed", async () => {
    const { setContent, selectAll, last } = await setup();
    await setContent("<p>Hello</p>");
    await selectAll();
    await userEvent.click(screen.getByRole("button", { name: "In đậm" }));
    await waitFor(() => expect(last()).toContain("<strong>Hello</strong>"));
    expect(screen.getByRole("button", { name: "In đậm" })).toHaveAttribute("aria-pressed", "true");
    await userEvent.click(screen.getByRole("button", { name: "In đậm" }));
    await waitFor(() => expect(last()).not.toContain("<strong>"));
  });

  it.each([
    ["In nghiêng", "<em>"],
    ["Gạch chân", "<u>"],
    ["Gạch ngang", "<s>"],
    ["Danh sách số", "<ol>"],
    ["Danh sách chấm", "<ul>"],
  ])("%s produces %s", async (name, tag) => {
    const { setContent, selectAll, last } = await setup();
    await setContent("<p>Hello</p>");
    await selectAll();
    await userEvent.click(screen.getByRole("button", { name }));
    await waitFor(() => expect(last()).toContain(tag));
  });

  it("block type select switches between paragraph and headings 1..3", async () => {
    const { setContent, last } = await setup();
    await setContent("<p>Title</p>");
    const select = screen.getByLabelText("Kiểu khối");
    for (const [value, tag] of [
      ["h1", "<h1"],
      ["h2", "<h2"],
      ["h3", "<h3"],
    ]) {
      fireEvent.change(select, { target: { value } });
      await waitFor(() => expect(last()).toContain(tag));
    }
    fireEvent.change(select, { target: { value: "p" } });
    // StarterKit's trailing-node rule may leave an empty paragraph after a heading; it is not emitted.
    await waitFor(() => expect(last()).toBe("<p>Title</p>"));
  });

  describe("trailing empty paragraph (F-146)", () => {
    it("does not emit a trailing <p></p> after a final heading", async () => {
      const { setContent, last } = await setup();
      await setContent("<h2>Title</h2>");
      expect(last()).toBe("<h2>Title</h2>");
    });

    it("does not emit a trailing <p></p> after a final table", async () => {
      const { last } = await setup();
      await userEvent.click(screen.getByRole("button", { name: "Chèn bảng 3x3" }));
      await waitFor(() => expect(last()).toContain("<table"));
      expect(last()).toMatch(/<\/table>$/);
      expect(last()).not.toMatch(/<p><\/p>$/);
    });

    it("removes only the final empty paragraph of a document with other content", async () => {
      const { setContent, last } = await setup();
      await setContent("<p>A</p><p></p>");
      expect(last()).toBe("<p>A</p>");
    });

    it("leaves an empty paragraph in the middle of the document untouched", async () => {
      const { setContent, last } = await setup();
      await setContent("<p>A</p><p></p><p>B</p>");
      expect(last()).toBe("<p>A</p><p></p><p>B</p>");
    });

    it("leaves a paragraph-only document unchanged and still emits '' for an empty one", async () => {
      const { setContent, last } = await setup();
      await setContent("<p>Only</p>");
      expect(last()).toBe("<p>Only</p>");
      await setContent("<p></p>");
      expect(last()).toBe("");
    });
  });

  it("aligns text on paragraphs", async () => {
    const { setContent, selectAll, last } = await setup();
    await setContent("<p>Hello</p>");
    await selectAll();
    await userEvent.click(screen.getByRole("button", { name: "Căn giữa" }));
    await waitFor(() => expect(last()).toContain("text-align: center"));
    await userEvent.click(screen.getByRole("button", { name: "Căn đều" }));
    await waitFor(() => expect(last()).toContain("text-align: justify"));
  });

  it("undo and redo become available after a change", async () => {
    const { setContent, selectAll } = await setup();
    expect(screen.getByRole("button", { name: "Hoàn tác" })).toBeDisabled();
    await setContent("<p>Hello</p>");
    await selectAll();
    await userEvent.click(screen.getByRole("button", { name: "In đậm" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Hoàn tác" })).toBeEnabled());
    await userEvent.click(screen.getByRole("button", { name: "Hoàn tác" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Làm lại" })).toBeEnabled());
  });

  it("inserts a 3x3 table and offers row/column/table deletion only inside a table", async () => {
    const { last, box } = await setup();
    expect(screen.getByRole("button", { name: "Thêm hàng" })).toBeDisabled();
    await userEvent.click(screen.getByRole("button", { name: "Chèn bảng 3x3" }));
    await waitFor(() => expect(last()).toContain("<table"));
    expect(box.querySelectorAll("tr")).toHaveLength(3);
    expect(box.querySelectorAll("td")).toHaveLength(9);

    await waitFor(() => expect(screen.getByRole("button", { name: "Thêm hàng" })).toBeEnabled());
    await userEvent.click(screen.getByRole("button", { name: "Thêm hàng" }));
    await waitFor(() => expect(box.querySelectorAll("tr")).toHaveLength(4));
    await userEvent.click(screen.getByRole("button", { name: "Xóa hàng" }));
    await waitFor(() => expect(box.querySelectorAll("tr")).toHaveLength(3));
    await userEvent.click(screen.getByRole("button", { name: "Thêm cột" }));
    await waitFor(() => expect(box.querySelectorAll("tr")[0].children).toHaveLength(4));
    await userEvent.click(screen.getByRole("button", { name: "Xóa cột" }));
    await waitFor(() => expect(box.querySelectorAll("tr")[0].children).toHaveLength(3));
    await userEvent.click(screen.getByRole("button", { name: "Xóa bảng" }));
    await waitFor(() => expect(box.querySelector("table")).toBeNull());
  });

  it("sets a link only for http, https or mailto, with target and rel", async () => {
    const { setContent, selectAll, last } = await setup();
    await setContent("<p>Site</p>");
    await selectAll();
    await userEvent.click(screen.getByRole("button", { name: "Liên kết" }));
    const input = screen.getByLabelText("Địa chỉ liên kết");

    await userEvent.type(input, "javascript:alert(1)");
    await userEvent.click(screen.getByRole("button", { name: "Áp dụng" }));
    expect(await screen.findByText(/Chỉ chấp nhận liên kết http, https hoặc mailto/)).toBeInTheDocument();
    expect(last()).not.toContain("<a ");

    await userEvent.clear(input);
    await userEvent.type(input, "https://example.vn/a");
    await userEvent.click(screen.getByRole("button", { name: "Áp dụng" }));
    await waitFor(() => expect(last()).toContain('href="https://example.vn/a"'));
    expect(last()).toContain('target="_blank"');
    expect(last()).toContain('rel="noopener noreferrer nofollow"');
  });

  it("accepts a mailto link", async () => {
    const { setContent, selectAll, last } = await setup();
    await setContent("<p>Mail</p>");
    await selectAll();
    await userEvent.click(screen.getByRole("button", { name: "Liên kết" }));
    await userEvent.type(screen.getByLabelText("Địa chỉ liên kết"), "mailto:a@b.vn");
    await userEvent.click(screen.getByRole("button", { name: "Áp dụng" }));
    await waitFor(() => expect(last()).toContain('href="mailto:a@b.vn"'));
  });

  it("does not offer code blocks, quotes or rules: such markup is dropped on load", async () => {
    const { box } = await setup("<pre><code>x</code></pre><hr><p>ok</p>");
    expect(box.querySelector("pre")).toBeNull();
    expect(box.querySelector("hr")).toBeNull();
    expect(box).toHaveTextContent("ok");
  });
});
