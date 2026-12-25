"use client";

/**
 * TagInput — "Tag website" (BR-035, AC-019-20). Enter or comma adds a tag; each tag is
 * trimmed and a duplicate (ignoring case) is dropped keeping the first spelling.
 * Count and length limits are enforced by the form validation and the server.
 *
 * Restyle (T-271): the field is the shared Input and the chips sit below it, as in the product
 * form's tag field. The chips used to share a bordered box with the text field, so the field had no
 * focus ring of its own. Behaviour, names and the keyboard handling are unchanged.
 */
import React, { useId, useState } from "react";
import { X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { normalizeTags, TAG_MAX_LENGTH } from "./validation";

export interface TagInputProps {
  label: string;
  tags: string[];
  onChange: (tags: string[]) => void;
  error?: string;
}

export function TagInput({ label, tags, onChange, error }: TagInputProps) {
  const uid = useId();
  const [text, setText] = useState("");

  function commit(raw: string) {
    const pieces = raw.split(",");
    const next = normalizeTags([...tags, ...pieces]);
    if (next.length !== tags.length || next.some((t, i) => t !== tags[i])) onChange(next);
    setText("");
  }

  return (
    <div>
      <label htmlFor={`${uid}-input`} className="mb-1 block text-sm font-medium text-text-2">
        {label}
      </label>
      <Input
        id={`${uid}-input`}
        type="text"
        value={text}
        maxLength={TAG_MAX_LENGTH}
        placeholder="Nhập tag rồi nhấn Enter"
        aria-invalid={error ? "true" : undefined}
        aria-describedby={error ? `${uid}-error` : undefined}
        className="aria-invalid:border-danger"
        onChange={(e) => {
          const v = e.target.value;
          if (v.includes(",")) commit(v);
          else setText(v);
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            // Enter inside the field adds a tag; it must not submit the form.
            e.preventDefault();
            commit(text);
          } else if (e.key === "Backspace" && !text && tags.length > 0) {
            onChange(tags.slice(0, -1));
          }
        }}
        onBlur={() => {
          if (text.trim()) commit(text);
        }}
      />
      {tags.length > 0 && (
        <ul aria-label={`${label} đã nhập`} className="mt-2 flex flex-wrap gap-2">
          {tags.map((tag) => (
            <li
              key={tag.toLowerCase()}
              className="inline-flex min-h-6 max-w-full items-center rounded-sm bg-surface-raised pl-2 text-xs font-medium text-text-2"
            >
              <span className="min-w-0 wrap-anywhere">{tag}</span>
              {/* 24 x 24 so the remove target is large enough (WCAG 2.5.8). */}
              <button
                type="button"
                aria-label={`Xóa tag ${tag}`}
                onClick={() => onChange(tags.filter((t) => t !== tag))}
                className="inline-flex size-6 shrink-0 items-center justify-center rounded-sm text-text-2 transition-colors duration-(--dur-hover) ease-ui hover:text-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <X aria-hidden="true" strokeWidth={1.5} className="size-3" />
              </button>
            </li>
          ))}
        </ul>
      )}
      {error && (
        <p id={`${uid}-error`} role="alert" className="mt-1 wrap-anywhere text-xs text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
