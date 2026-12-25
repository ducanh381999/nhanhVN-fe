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
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  Bold,
  Italic,
  Link as LinkIcon,
  List,
  ListOrdered,
  Minus,
  Plus,
  Redo2,
  Strikethrough,
  Underline,
  Undo2,
  type LucideIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { IconButton } from "@/components/ui/icon-button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";

const LINK_RE = /^(https?:\/\/|mailto:)/i;

const BLOCK_OPTIONS = [
  { value: "p", label: "Đoạn văn" },
  { value: "h1", label: "Tiêu đề 1" },
  { value: "h2", label: "Tiêu đề 2" },
  { value: "h3", label: "Tiêu đề 3" },
];

/**
 * Class of the editing surface (the contenteditable element). It draws its own 2 px inset ring on
 * focus, because it is the element that holds focus. Heading sizes come from the type scale; the
 * link and table borders from the colour tokens.
 */
const EDITOR_SURFACE_CLASS = [
  "min-h-48 px-3 py-2 text-base wrap-anywhere text-text",
  "focus:outline-none focus:ring-2 focus:ring-inset focus:ring-ring",
  "[&_h1]:text-3xl [&_h1]:font-medium [&_h2]:text-2xl [&_h2]:font-medium [&_h3]:text-lg [&_h3]:font-medium",
  "[&_ul]:list-disc [&_ul]:pl-6 [&_ol]:list-decimal [&_ol]:pl-6",
  "[&_a]:text-accent-ink [&_a]:underline",
  "[&_table]:w-full [&_table]:border-collapse",
  "[&_td]:border [&_td]:border-line [&_td]:p-2 [&_th]:border [&_th]:border-line [&_th]:p-2",
].join(" ");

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
  /** A lucide icon component; drawn at 16 px with the 1.5 stroke of the icon set. */
  icon: LucideIcon;
}

/**
 * One toolbar toggle: the shared IconButton (32 px square, ring on focus). The name stays the
 * Vietnamese label (it was a letter or a symbol such as "B", "⇤", "↶"). The mark of a pressed toggle
 * is the accent tint, with `aria-pressed` carrying the state for assistive technology.
 */
function ToolButton({ label, onClick, pressed, disabled, icon: Icon }: ToolButtonProps) {
  return (
    <IconButton
      aria-label={label}
      title={label}
      aria-pressed={pressed === undefined ? undefined : pressed}
      disabled={disabled}
      // mousedown default would blur the editor and lose the selection.
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
      className={pressed ? "bg-accent-subtle text-accent-ink hover:bg-accent-subtle hover:text-accent-ink" : undefined}
      icon={<Icon aria-hidden="true" strokeWidth={1.5} className="size-4" />}
    />
  );
}

/** A table command: the shared ghost Button (32 px), a sign icon where the label had "+" or "−", and the same words. */
function TableButton({
  label,
  onClick,
  disabled,
  icon: Icon,
  children,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  icon?: LucideIcon;
  children: React.ReactNode;
}) {
  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      aria-label={label}
      disabled={disabled}
      // mousedown default would blur the editor and lose the selection.
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
      leftIcon={Icon ? <Icon aria-hidden="true" strokeWidth={1.5} className="size-4" /> : undefined}
    >
      {children}
    </Button>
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
    <div className="border-b border-line bg-surface-page p-2">
      <div role="toolbar" aria-label="Định dạng mô tả chi tiết" className="flex flex-wrap items-center gap-1">
        <div className="w-40">
          <Select
            size="sm"
            aria-label="Kiểu khối"
            value={s.block}
            options={BLOCK_OPTIONS}
            onChange={(v) => setBlock(v as string)}
          />
        </div>
        <ToolButton label="In đậm" icon={Bold} pressed={s.bold} onClick={() => run(editor, (c) => c.toggleBold())} />
        <ToolButton label="In nghiêng" icon={Italic} pressed={s.italic} onClick={() => run(editor, (c) => c.toggleItalic())} />
        <ToolButton
          label="Gạch chân"
          icon={Underline}
          pressed={s.underline}
          onClick={() => run(editor, (c) => c.toggleUnderline())}
        />
        <ToolButton label="Gạch ngang" icon={Strikethrough} pressed={s.strike} onClick={() => run(editor, (c) => c.toggleStrike())} />
        <ToolButton label="Liên kết" icon={LinkIcon} pressed={s.link} onClick={openLink} />
        <ToolButton
          label="Danh sách số"
          icon={ListOrdered}
          pressed={s.ordered}
          onClick={() => run(editor, (c) => c.toggleOrderedList())}
        />
        <ToolButton
          label="Danh sách chấm"
          icon={List}
          pressed={s.bullet}
          onClick={() => run(editor, (c) => c.toggleBulletList())}
        />
        <ToolButton label="Căn trái" icon={AlignLeft} pressed={s.left} onClick={() => run(editor, (c) => c.setTextAlign("left"))} />
        <ToolButton
          label="Căn giữa"
          icon={AlignCenter}
          pressed={s.center}
          onClick={() => run(editor, (c) => c.setTextAlign("center"))}
        />
        <ToolButton label="Căn phải" icon={AlignRight} pressed={s.right} onClick={() => run(editor, (c) => c.setTextAlign("right"))} />
        <ToolButton
          label="Căn đều"
          icon={AlignJustify}
          pressed={s.justify}
          onClick={() => run(editor, (c) => c.setTextAlign("justify"))}
        />
        <ToolButton label="Hoàn tác" icon={Undo2} disabled={!s.canUndo} onClick={() => run(editor, (c) => c.undo())} />
        <ToolButton label="Làm lại" icon={Redo2} disabled={!s.canRedo} onClick={() => run(editor, (c) => c.redo())} />
      </div>
      <div role="group" aria-label="Bảng" className="mt-1 flex flex-wrap items-center gap-1">
        <TableButton
          label="Chèn bảng 3x3"
          onClick={() => run(editor, (c) => c.insertTable({ rows: 3, cols: 3, withHeaderRow: false }))}
        >
          Bảng 3×3
        </TableButton>
        <TableButton label="Thêm hàng" icon={Plus} disabled={!s.inTable} onClick={() => run(editor, (c) => c.addRowAfter())}>
          Hàng
        </TableButton>
        <TableButton label="Xóa hàng" icon={Minus} disabled={!s.inTable} onClick={() => run(editor, (c) => c.deleteRow())}>
          Hàng
        </TableButton>
        <TableButton label="Thêm cột" icon={Plus} disabled={!s.inTable} onClick={() => run(editor, (c) => c.addColumnAfter())}>
          Cột
        </TableButton>
        <TableButton label="Xóa cột" icon={Minus} disabled={!s.inTable} onClick={() => run(editor, (c) => c.deleteColumn())}>
          Cột
        </TableButton>
        <TableButton label="Xóa bảng" disabled={!s.inTable} onClick={() => run(editor, (c) => c.deleteTable())}>
          Xóa bảng
        </TableButton>
      </div>
      {linkOpen && (
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <div className="w-64 max-w-full">
            <Input
              size="sm"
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
            />
          </div>
          <Button type="button" variant="primary" size="sm" onClick={applyLink}>
            Áp dụng
          </Button>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => {
              run(editor, (c) => c.extendMarkRange("link").unsetLink());
              setLinkOpen(false);
            }}
          >
            Gỡ liên kết
          </Button>
          {linkError && (
            <p role="alert" className="wrap-anywhere text-xs text-danger">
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
        class: EDITOR_SURFACE_CLASS,
      },
    },
    onUpdate: ({ editor: e }) => {
      onChangeRef.current(serialize(e));
    },
  });

  return (
    // No ring on the wrapper: the editing surface and every toolbar control draw their own, so the
    // element that holds focus is the one that shows it.
    <div className="overflow-hidden rounded-control border border-line-strong bg-surface-card">
      {editor ? (
        <>
          <Toolbar editor={editor} />
          <EditorContent editor={editor} />
        </>
      ) : (
        <div role="status" className="px-3 py-2 text-sm text-text-2">
          Đang tải trình soạn thảo...
        </div>
      )}
    </div>
  );
}
