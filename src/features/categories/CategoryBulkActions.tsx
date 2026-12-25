"use client";

import React from "react";
import { ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Menu, MenuItem } from "@/components/ui/menu";
import type { CategoryRowAction } from "./CategoryTable";

export const BULK_HINT = "Chọn ít nhất một danh mục để thao tác.";

export interface CategoryBulkActionsProps {
  selectedCount: number;
  onAction: (action: CategoryRowAction) => void;
}

/**
 * "Thao tác" menu: Kích hoạt, Ngừng hoạt động, Xóa; disabled with a hint when nothing is ticked.
 * It is the shared Menu (it was a hand-written one with no arrow-key handling and no ring on its items).
 */
export function CategoryBulkActions({ selectedCount, onAction }: CategoryBulkActionsProps) {
  const disabled = selectedCount === 0;

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Menu
        trigger={(props) => (
          <Button
            variant="secondary"
            {...props}
            disabled={disabled}
            aria-describedby={disabled ? "bulk-hint" : undefined}
            rightIcon={<ChevronDown aria-hidden="true" strokeWidth={1.5} className="size-4" />}
          >
            Thao tác
          </Button>
        )}
      >
        <MenuItem onClick={() => onAction("activate")}>Kích hoạt</MenuItem>
        <MenuItem onClick={() => onAction("deactivate")}>Ngừng hoạt động</MenuItem>
        <MenuItem onClick={() => onAction("delete")}>Xóa</MenuItem>
      </Menu>
      {disabled && (
        <span id="bulk-hint" className="text-sm text-text-2">
          {BULK_HINT}
        </span>
      )}
    </div>
  );
}
