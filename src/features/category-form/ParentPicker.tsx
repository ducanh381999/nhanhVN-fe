"use client";

/**
 * ParentPicker — "Chọn danh mục cha" (BR-029, AC-019-26..28). Options come from EP-049
 * (active categories; `excludeId` removes the edited category and its descendants).
 * Typing narrows the list by name; "Xóa danh mục cha" sets the root (parentId = null).
 * An inactive current parent is shown with a suffix and kept when unchanged.
 */
import React, { useRef, useState } from "react";
import { Combobox } from "@/features/supplier-products/Combobox";
import type { CategoryOption } from "@/features/categories/types";
import { getCategoryParentOptions } from "@/features/categories/categories-api";
import { useApiClient } from "@/lib/api/use-api-client";

export interface ParentPickerProps {
  /** Selected parent id, or null for the root. */
  value: string | null;
  /** Label of the current parent (with the inactive suffix when it is inactive). */
  initialLabel: string;
  excludeId?: string;
  onChange: (parentId: string | null) => void;
  error?: string;
}

export function parentLabel(name: string | null, status: string | null): string {
  if (!name) return "";
  return status === "inactive" ? `${name} (ngừng hoạt động)` : name;
}

export function ParentPicker({ value, initialLabel, excludeId, onChange, error }: ParentPickerProps) {
  const client = useApiClient();
  const [selectedLabel, setSelectedLabel] = useState(initialLabel);
  const [text, setText] = useState(initialLabel);
  const [options, setOptions] = useState<CategoryOption[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const started = useRef(false);

  function load() {
    if (started.current) return;
    started.current = true;
    setLoading(true);
    setLoadError(false);
    getCategoryParentOptions(client, excludeId)
      .then((res) => setOptions(res.items))
      .catch(() => {
        setLoadError(true);
        started.current = false; // allow a retry on the next open
      })
      .finally(() => setLoading(false));
  }

  const query = text.trim().toLowerCase();
  // While the text equals the selected label the user has not typed yet: show every option.
  const shown =
    !query || text === selectedLabel ? options : options.filter((o) => o.name.toLowerCase().includes(query));

  return (
    <div>
      <Combobox<CategoryOption>
        label="Chọn danh mục cha"
        text={text}
        onTextChange={setText}
        onOpen={load}
        onBlurText={() => setText(selectedLabel)}
        items={shown}
        loading={loading}
        loadError={loadError}
        placeholder="Không chọn (danh mục gốc)"
        emptyText="Không có danh mục phù hợp."
        getKey={(o) => o.id}
        getLabel={(o) => o.name}
        onSelect={(o) => {
          setSelectedLabel(o.name);
          setText(o.name);
          onChange(o.id);
        }}
        error={error}
      />
      {value !== null && (
        // min-h-6: a 24 px target (WCAG 2.5.8); the link colour is the accent ink token.
        <button
          type="button"
          onClick={() => {
            setSelectedLabel("");
            setText("");
            onChange(null);
          }}
          className="mt-1 inline-flex min-h-6 items-center rounded-sm text-sm text-accent-ink hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          Xóa danh mục cha
        </button>
      )}
    </div>
  );
}
