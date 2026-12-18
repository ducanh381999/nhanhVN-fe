"use client";

import React, { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import type { CategoryRowAction } from "./CategoryTable";

export const BULK_HINT = "Chọn ít nhất một danh mục để thao tác.";

export interface CategoryBulkActionsProps {
  selectedCount: number;
  onAction: (action: CategoryRowAction) => void;
}

/** "Thao tác" menu: Kích hoạt, Ngừng hoạt động, Xóa; disabled with a hint when nothing is ticked. */
export function CategoryBulkActions({ selectedCount, onAction }: CategoryBulkActionsProps) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const disabled = selectedCount === 0;

  useEffect(() => {
    if (!open) return;
    function onDoc(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, [open]);

  const itemClass =
    "block w-full px-3 py-2 text-left text-sm text-gray-800 hover:bg-gray-100 focus-visible:bg-gray-100 focus-visible:outline-none";
  const run = (action: CategoryRowAction) => () => {
    setOpen(false);
    onAction(action);
  };

  return (
    <div ref={ref} className="relative inline-flex items-center gap-2">
      <Button
        variant="secondary"
        disabled={disabled}
        aria-haspopup="menu"
        aria-expanded={open && !disabled}
        aria-describedby={disabled ? "bulk-hint" : undefined}
        onClick={() => setOpen((o) => !o)}
        onKeyDown={(e) => {
          if (e.key === "Escape") setOpen(false);
        }}
      >
        Thao tác
      </Button>
      {disabled && (
        <span id="bulk-hint" className="text-xs text-gray-500">
          {BULK_HINT}
        </span>
      )}
      {open && !disabled && (
        <div
          role="menu"
          className="absolute left-0 top-full z-20 mt-1 w-44 rounded border border-gray-200 bg-white py-1 shadow-md"
          onKeyDown={(e) => {
            if (e.key === "Escape") setOpen(false);
          }}
        >
          <button type="button" role="menuitem" className={itemClass} onClick={run("activate")}>
            Kích hoạt
          </button>
          <button type="button" role="menuitem" className={itemClass} onClick={run("deactivate")}>
            Ngừng hoạt động
          </button>
          <button type="button" role="menuitem" className={itemClass} onClick={run("delete")}>
            Xóa
          </button>
        </div>
      )}
    </div>
  );
}
