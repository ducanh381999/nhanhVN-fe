"use client";

/**
 * RichTextEditor — Tiptap editor for "Mô tả chi tiết" (ADR-024 D-10, BR-036).
 * Only the BR-036 subset is enabled: paragraph, headings 1..3, bold, italic, underline,
 * strike, link (http/https/mailto), ordered/bullet list, text align, table, undo/redo.
 * `value` is only the initial content (loaded into the editor, never via innerHTML); later
 * changes are reported through `onChange`, which receives "" when the editor is empty.
 * Client-only: `immediatelyRender: false` keeps the editor out of server rendering.
 */
import React, { useRef, useState } from "react";
import { EditorContent, useEditor, useEditorState, type Editor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { Table, TableCell, TableHeader, TableRow } from "@tiptap/extension-table";
import TextAlign from "@tiptap/extension-text-align";

const LINK_RE = /^(https?:\/\/|mailto:)/i;

export function createEditorExtensions() {
  return [
    StarterKit.configure({
      codeBlock: false,
      code: false,
      blockquote: false,
      horizontalRule: false,
      heading: { levels: [1, 2, 3] },
      link: {
        openOnClick: false,
        autolink: false,
        protocols: [],
        isAllowedUri: (url: string) => LINK_RE.test(url.trim()),
        HTMLAttributes: { target: "_blank", rel: "noopener noreferrer nofollow" },
      },
    }),
    TextAlign.configure({ types: ["paragraph", "heading"] }),
    Table.configure({ resizable: false }),
    TableRow,
    TableHeader,
    TableCell,
  ];
}

/**
 * Empty = the document is a single empty paragraph (contentHtml: null, AC-019-48 contract).
 * `editor.isEmpty` is not used: it also treats a table with empty cells as empty, which would
 * silently drop a table the user has just inserted.
 */
function isBlankDocument(e: Editor): boolean {
  const doc = e.state.doc;
  return doc.childCount === 1 && doc.firstChild?.type.name === "paragraph" && doc.firstChild.content.size === 0;
}

const TRAILING_EMPTY_P_RE = /<p(?:\s[^>]*)?>(?:<br[^>]*>)?<\/p>$/;

/**
 * StarterKit keeps an empty paragraph after a final table or heading so the user can keep typing.
 * That paragraph stays in the editor but is not saved: only a single, final, empty paragraph is
 * removed, and only when the document has other content. Empty paragraphs elsewhere are kept.
 */
function serialize(e: Editor): string {
  if (isBlankDocument(e)) return "";
  const doc = e.state.doc;
  const html = e.getHTML();
  const lastNode = doc.lastChild;
  if (doc.childCount > 1 && lastNode?.type.name === "paragraph" && lastNode.content.size === 0) {
    return html.replace(TRAILING_EMPTY_P_RE, "");
  }
  return html;
}

type Chain =ReturnType<Editor["chain"]>;

function run(editor: Editor, build: (chain: Chain) => Chain) {
  build(editor.chain().focus(undefined, { scrollIntoView: false })).run();
}

interface ToolButtonProps {
  label: string;
  onClick: () => void;
  pressed?: boolean;
  disabled?: boolean;
  children: React.ReactNode;
}

function ToolButton({ label, onClick, pressed, disabled, children }: ToolButtonProps) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      aria-pressed={pressed === undefined ? undefined : pressed}
      disabled={disabled}
      // mousedown default would blur the editor and lose the selection.
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
      className={`h-8 min-w-8 rounded px-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 disabled:cursor-not-allowed disabled:text-gray-300 ${
        pressed ? "bg-primary-100 text-primary-800" : "text-gray-700 hover:bg-gray-100"
      }`}
    >
      {children}
    </button>
  );
}

function Toolbar({ editor }: { editor: Editor }) {
  const [linkOpen, setLinkOpen] = useState(false);
  const [linkUrl, setLinkUrl] = useState("");
  const [linkError, setLinkError] = useState<string | null>(null);

  const s = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      block: e.isActive("heading", { level: 1 })
        ? "h1"
        : e.isActive("heading", { level: 2 })
          ? "h2"
          : e.isActive("heading", { level: 3 })
            ? "h3"
            : "p",
      bold: e.isActive("bold"),
      italic: e.isActive("italic"),
      underline: e.isActive("underline"),
      strike: e.isActive("strike"),
      link: e.isActive("link"),
      ordered: e.isActive("orderedList"),
      bullet: e.isActive("bulletList"),
      left: e.isActive({ textAlign: "left" }),
      center: e.isActive({ textAlign: "center" }),
      right: e.isActive({ textAlign: "right" }),
      justify: e.isActive({ textAlign: "justify" }),
      inTable: e.isActive("table"),
      canUndo: e.can().undo(),
      canRedo: e.can().redo(),
    }),
  });

  function setBlock(v: string) {
    if (v === "p") run(editor, (c) => c.setParagraph());
    else run(editor, (c) => c.toggleHeading({ level: Number(v.slice(1)) as 1 | 2 | 3 }));
  }

  function openLink() {
    const current = editor.getAttributes("link").href as string | undefined;
    setLinkUrl(current ?? "");
    setLinkError(null);
    setLinkOpen(true);
  }

  function applyLink() {
    const url = linkUrl.trim();
    if (!url) {
      run(editor, (c) => c.extendMarkRange("link").unsetLink());
    } else if (!LINK_RE.test(url)) {
      setLinkError("Chỉ chấp nhận liên kết http, https hoặc mailto.");
      return;
    } else {
      run(editor, (c) => c.extendMarkRange("link").setLink({ href: url }));
    }
    setLinkOpen(false);
  }

  return (
    <div className="border-b border-gray-200 bg-gray-50 p-1">
      <div role="toolbar" aria-label="Định dạng mô tả chi tiết" className="flex flex-wrap items-center gap-1">
        <select
          aria-label="Kiểu khối"
          value={s.block}
          onChange={(e) => setBlock(e.target.value)}
          className="h-8 rounded border border-gray-300 bg-white px-2 text-sm"
        >
          <option value="p">Đoạn văn</option>
          <option value="h1">Tiêu đề 1</option>
          <option value="h2">Tiêu đề 2</option>
          <option value="h3">Tiêu đề 3</option>
        </select>
        <ToolButton label="In đậm" pressed={s.bold} onClick={() => run(editor, (c) => c.toggleBold())}>
          <strong>B</strong>
        </ToolButton>
        <ToolButton label="In nghiêng" pressed={s.italic} onClick={() => run(editor, (c) => c.toggleItalic())}>
          <em>I</em>
        </ToolButton>
        <ToolButton label="Gạch chân" pressed={s.underline} onClick={() => run(editor, (c) => c.toggleUnderline())}>
          <u>U</u>
        </ToolButton>
        <ToolButton label="Gạch ngang" pressed={s.strike} onClick={() => run(editor, (c) => c.toggleStrike())}>
          <s>S</s>
        </ToolButton>
        <ToolButton label="Liên kết" pressed={s.link} onClick={openLink}>
          Link
        </ToolButton>
        <ToolButton label="Danh sách số" pressed={s.ordered} onClick={() => run(editor, (c) => c.toggleOrderedList())}>
          1.
        </ToolButton>
        <ToolButton label="Danh sách chấm" pressed={s.bullet} onClick={() => run(editor, (c) => c.toggleBulletList())}>
          •
        </ToolButton>
        <ToolButton label="Căn trái" pressed={s.left} onClick={() => run(editor, (c) => c.setTextAlign("left"))}>
          ⇤
        </ToolButton>
        <ToolButton label="Căn giữa" pressed={s.center} onClick={() => run(editor, (c) => c.setTextAlign("center"))}>
          ≡
        </ToolButton>
        <ToolButton label="Căn phải" pressed={s.right} onClick={() => run(editor, (c) => c.setTextAlign("right"))}>
          ⇥
        </ToolButton>
        <ToolButton label="Căn đều" pressed={s.justify} onClick={() => run(editor, (c) => c.setTextAlign("justify"))}>
          ☰
        </ToolButton>
        <ToolButton label="Hoàn tác" disabled={!s.canUndo} onClick={() => run(editor, (c) => c.undo())}>
          ↶
        </ToolButton>
        <ToolButton label="Làm lại" disabled={!s.canRedo} onClick={() => run(editor, (c) => c.redo())}>
          ↷
        </ToolButton>
      </div>
      <div role="group" aria-label="Bảng" className="mt-1 flex flex-wrap items-center gap-1">
        <ToolButton
          label="Chèn bảng 3x3"
          onClick={() => run(editor, (c) => c.insertTable({ rows: 3, cols: 3, withHeaderRow: false }))}
        >
          Bảng 3×3
        </ToolButton>
        <ToolButton label="Thêm hàng" disabled={!s.inTable} onClick={() => run(editor, (c) => c.addRowAfter())}>
          + Hàng
        </ToolButton>
        <ToolButton label="Xóa hàng" disabled={!s.inTable} onClick={() => run(editor, (c) => c.deleteRow())}>
          − Hàng
        </ToolButton>
        <ToolButton label="Thêm cột" disabled={!s.inTable} onClick={() => run(editor, (c) => c.addColumnAfter())}>
          + Cột
        </ToolButton>
        <ToolButton label="Xóa cột" disabled={!s.inTable} onClick={() => run(editor, (c) => c.deleteColumn())}>
          − Cột
        </ToolButton>
        <ToolButton label="Xóa bảng" disabled={!s.inTable} onClick={() => run(editor, (c) => c.deleteTable())}>
          Xóa bảng
        </ToolButton>
      </div>
      {linkOpen && (
        <div className="mt-1 flex flex-wrap items-center gap-2">
          <input
            type="text"
            aria-label="Địa chỉ liên kết"
            value={linkUrl}
            onChange={(e) => {
              setLinkUrl(e.target.value);
              setLinkError(null);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                applyLink();
              } else if (e.key === "Escape") {
                setLinkOpen(false);
              }
            }}
            placeholder="https://"
            className="h-8 w-64 rounded border border-gray-300 px-2 text-sm"
          />
          <button type="button" onClick={applyLink} className="h-8 rounded bg-primary-600 px-3 text-sm text-white">
            Áp dụng
          </button>
          <button
            type="button"
            onClick={() => {
              run(editor, (c) => c.extendMarkRange("link").unsetLink());
              setLinkOpen(false);
            }}
            className="h-8 rounded border border-gray-300 px-3 text-sm"
          >
            Gỡ liên kết
          </button>
          {linkError && (
            <p role="alert" className="text-xs text-danger-600">
              {linkError}
            </p>
          )}
        </div>
      )}
    </div>
  );
}

export interface RichTextEditorProps {
  /** Initial HTML (EP-041 `contentHtml`); read once when the editor is created. */
  value: string;
  /** Receives the HTML, or "" when the editor is empty. */
  onChange: (html: string) => void;
  invalid?: boolean;
  describedBy?: string;
}

export function RichTextEditor({ value, onChange, invalid, describedBy }: RichTextEditorProps) {
  const onChangeRef = useRef(onChange);
  // Initial content only: captured once, later `value` changes (our own onChange echo) are ignored.
  const [initialContent] = useState(value);
  React.useEffect(() => {
    onChangeRef.current = onChange;
  });

  const editor = useEditor({
    extensions: createEditorExtensions(),
    content: initialContent,
    immediatelyRender: false,
    editorProps: {
      attributes: {
        role: "textbox",
        "aria-multiline": "true",
        "aria-label": "Mô tả chi tiết",
        ...(invalid ? { "aria-invalid": "true" } : {}),
        ...(describedBy ? { "aria-describedby": describedBy } : {}),
        class:
          "min-h-48 px-3 py-2 text-sm outline-none [&_h1]:text-2xl [&_h1]:font-bold [&_h2]:text-xl [&_h2]:font-bold [&_h3]:text-lg [&_h3]:font-semibold [&_ul]:list-disc [&_ul]:pl-6 [&_ol]:list-decimal [&_ol]:pl-6 [&_a]:text-primary-700 [&_a]:underline [&_table]:w-full [&_table]:border-collapse [&_td]:border [&_td]:border-gray-300 [&_td]:p-1 [&_th]:border [&_th]:border-gray-300 [&_th]:p-1",
      },
    },
    onUpdate: ({ editor: e }) => {
      onChangeRef.current(serialize(e));
    },
  });

  return (
    <div className="rounded border border-gray-300 bg-white focus-within:border-primary-500 focus-within:ring-1 focus-within:ring-primary-500">
      {editor ? (
        <>
          <Toolbar editor={editor} />
          <EditorContent editor={editor} />
        </>
      ) : (
        <div role="status" className="px-3 py-2 text-sm text-gray-500">
          Đang tải trình soạn thảo...
        </div>
      )}
    </div>
  );
}
