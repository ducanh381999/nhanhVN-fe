"use client";

/**
 * TagInput — "Tag website" (BR-035, AC-019-20). Enter or comma adds a tag; each tag is
 * trimmed and a duplicate (ignoring case) is dropped keeping the first spelling.
 * Count and length limits are enforced by the form validation and the server.
 */
import React, { useId, useState } from "react";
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
      <label htmlFor={`${uid}-input`} className="mb-1 block text-sm font-medium text-gray-700">
        {label}
      </label>
      <div
        className={`flex flex-wrap items-center gap-1 rounded border bg-white px-2 py-1 focus-within:ring-1 ${
          error ? "border-danger-500 focus-within:ring-danger-500" : "border-gray-300 focus-within:border-primary-500 focus-within:ring-primary-500"
        }`}
      >
        <ul className="contents" aria-label={`${label} đã nhập`}>
          {tags.map((tag) => (
            <li key={tag.toLowerCase()} className="inline-flex items-center gap-1 rounded bg-gray-100 px-2 py-0.5 text-sm text-gray-800">
              <span>{tag}</span>
              <button
                type="button"
                aria-label={`Xóa tag ${tag}`}
                onClick={() => onChange(tags.filter((t) => t !== tag))}
                className="text-gray-500 hover:text-gray-800 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-primary-500"
              >
                ✕
              </button>
            </li>
          ))}
        </ul>
        <input
          id={`${uid}-input`}
          type="text"
          value={text}
          maxLength={TAG_MAX_LENGTH}
          placeholder="Nhập tag rồi nhấn Enter"
          aria-invalid={error ? "true" : undefined}
          aria-describedby={error ? `${uid}-error` : undefined}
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
          className="h-7 min-w-32 flex-1 border-0 bg-transparent px-1 text-sm outline-none"
        />
      </div>
      {error && (
        <p id={`${uid}-error`} role="alert" className="mt-0.5 text-xs text-danger-600">
          {error}
        </p>
      )}
    </div>
  );
}
