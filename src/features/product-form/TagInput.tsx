"use client";

/** "Nhãn": Enter or "+" adds a label; trimmed, unique ignoring case, at most 20 (BR-056). */
import React, { useState } from "react";
import { Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ADD_BUTTON_CLASS, FIELD_LABEL, FieldError } from "./fields";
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
      <label htmlFor="product-tag" className={FIELD_LABEL}>
        Nhãn
      </label>
      <div className="flex gap-2">
        <Input
          id="product-tag"
          value={draft}
          aria-invalid={shownError ? "true" : undefined}
          aria-describedby={shownError ? "product-tag-error" : undefined}
          className="aria-invalid:border-danger"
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
        <Button type="button" variant="secondary" aria-label="Thêm nhãn" onClick={add} className={ADD_BUTTON_CLASS}>
          <Plus aria-hidden="true" strokeWidth={1.5} className="size-4" />
        </Button>
      </div>
      {tags.length > 0 && (
        // The chip uses the look of the shared Tag. The shared Tag names its remove button "Xoá <label>",
        // and VD-20 fixes the name "Xóa nhãn <tag>", so the chip is built here (audit exception).
        <ul aria-label="Nhãn đã nhập" className="mt-2 flex flex-wrap gap-2">
          {tags.map((tag) => (
            <li
              key={tag.toLowerCase()}
              className="inline-flex min-h-6 max-w-full items-center rounded-sm bg-surface-raised pl-2 text-xs font-medium text-text-2"
            >
              <span className="min-w-0 wrap-anywhere">{tag}</span>
              {/* 24 x 24 so the remove target is large enough (WCAG 2.5.8). */}
              <button
                type="button"
                aria-label={`Xóa nhãn ${tag}`}
                onClick={() => {
                  setRejected(null);
                  onTagsChange(tags.filter((t) => t !== tag));
                }}
                className="inline-flex size-6 shrink-0 items-center justify-center rounded-sm text-text-2 transition-colors duration-(--dur-hover) ease-ui hover:text-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <X aria-hidden="true" strokeWidth={1.5} className="size-3" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <FieldError id="product-tag-error" message={shownError} />
    </div>
  );
}
