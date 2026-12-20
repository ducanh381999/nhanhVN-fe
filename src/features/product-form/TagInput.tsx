"use client";

/** "Nhãn": Enter or "+" adds a label; trimmed, unique ignoring case, at most 20 (BR-056). */
import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FieldError } from "./fields";
import { normalizeTags, TAG_COUNT_MESSAGE, TAG_LENGTH_MESSAGE, TAG_MAX_COUNT, TAG_MAX_LENGTH } from "./validation";

export interface TagInputProps {
  tags: string[];
  draft: string;
  onTagsChange: (tags: string[]) => void;
  onDraftChange: (draft: string) => void;
  error?: string;
}

export function TagInput({ tags, draft, onTagsChange, onDraftChange, error }: TagInputProps) {
  const [rejected, setRejected] = useState<string | null>(null);
  const shownError = rejected ?? error;

  function add() {
    const next = normalizeTags([...tags, draft]);
    if (draft.trim().length > TAG_MAX_LENGTH) return setRejected(TAG_LENGTH_MESSAGE);
    if (next.length > TAG_MAX_COUNT) return setRejected(TAG_COUNT_MESSAGE);
    setRejected(null);
    onTagsChange(next);
    onDraftChange("");
  }

  return (
    <div>
      <label htmlFor="product-tag" className="mb-1 block text-sm font-medium text-gray-700">
        Nhãn
      </label>
      <div className="flex gap-1">
        <Input
          id="product-tag"
          value={draft}
          aria-invalid={shownError ? "true" : undefined}
          aria-describedby={shownError ? "product-tag-error" : undefined}
          onChange={(e) => {
            setRejected(null);
            onDraftChange(e.target.value);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault(); // adds a label; must not submit the form
              add();
            }
          }}
        />
        <Button type="button" variant="secondary" aria-label="Thêm nhãn" onClick={add}>
          +
        </Button>
      </div>
      {tags.length > 0 && (
        <ul aria-label="Nhãn đã nhập" className="mt-1 flex flex-wrap gap-1">
          {tags.map((tag) => (
            <li key={tag.toLowerCase()} className="inline-flex items-center gap-1 rounded bg-gray-100 px-2 py-0.5 text-sm text-gray-800">
              <span className="break-all">{tag}</span>
              <button
                type="button"
                aria-label={`Xóa nhãn ${tag}`}
                onClick={() => {
                  setRejected(null);
                  onTagsChange(tags.filter((t) => t !== tag));
                }}
                className="text-gray-500 hover:text-gray-800 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-primary-500"
              >
                ✕
              </button>
            </li>
          ))}
        </ul>
      )}
      <FieldError id="product-tag-error" message={shownError} />
    </div>
  );
}
