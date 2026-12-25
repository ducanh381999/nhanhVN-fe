"use client";

import React from "react";
import Link from "next/link";
import { Check, Ellipsis, Minus, SearchX } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { EmptyState } from "@/components/ui/empty-state";
import { IconButton } from "@/components/ui/icon-button";
import { Menu, MenuItem, MENU_ITEM_CLASS } from "@/components/ui/menu";
import { SkeletonTableRows } from "@/components/ui/skeleton";
import { Table, TBody, THead, Td, Th, Tr } from "@/components/ui/table";
import type { ApiError } from "@/lib/api/client";
import { cn } from "@/lib/utils";
import { CategoryThumbnail } from "./CategoryThumbnail";
import { DisplayOrderInput } from "./DisplayOrderInput";
import { CATEGORY_STATUS_LABELS, type CategoryListItem } from "./types";

export type CategoryRowAction = "activate" | "deactivate" | "delete";

export interface CategoryTableProps {
  status: "loading" | "success" | "error";
  items: CategoryListItem[];
  error: ApiError | null;
  onRetry: () => void;
  /** Row number offset: (page - 1) * pageSize. */
  rowOffset: number;
  selectedIds: ReadonlySet<string>;
  onToggleRow: (id: string) => void;
  onTogglePage: (checked: boolean) => void;
  onSaveOrder: (item: CategoryListItem, value: number | null) => Promise<void>;
  onRowAction: (item: CategoryListItem, action: CategoryRowAction) => void;
}

const fmt = new Intl.NumberFormat("vi-VN");
/** Ten columns, in this order (VM-05): the tick column, eight named columns, the unnamed row-menu column. */
const COLUMNS = ["", "#", "Tên", "Mã", "Ảnh", "Icon", "Trạng thái", "Thứ tự", "Số SP", ""];

function Head({ allSelected, someSelected, onTogglePage, disabled }: {
  allSelected: boolean;
  someSelected: boolean;
  onTogglePage: (checked: boolean) => void;
  disabled: boolean;
}) {
  return (
    <tr className="h-row border-b border-line">
      {COLUMNS.map((h, i) => (
        <Th key={i} className={cn("whitespace-nowrap", i === 0 && "w-10")}>
          {i === 0 ? (
            <Checkbox
              aria-label="Chọn tất cả danh mục trên trang"
              checked={allSelected}
              indeterminate={someSelected && !allSelected}
              disabled={disabled}
              onChange={onTogglePage}
            />
          ) : i === COLUMNS.length - 1 ? (
            <span className="sr-only">Thao tác</span>
          ) : (
            h
          )}
        </Th>
      ))}
    </tr>
  );
}

/**
 * The shared Table gives the scroll container a name, a tab stop, a ring and `relative`: the last
 * header holds `sr-only` text, which is absolutely positioned, and an overflow container clips it
 * only when it is that text's containing block (BUG-022 mechanism, F-169). The region label is the
 * caption's wording.
 */
export function CategoryTable({
  status,
  items,
  error,
  onRetry,
  rowOffset,
  selectedIds,
  onToggleRow,
  onTogglePage,
  onSaveOrder,
  onRowAction,
}: CategoryTableProps) {
  if (status === "loading") {
    return (
      <Table label="Danh sách danh mục (đang tải)" aria-busy="true">
        <caption className="sr-only">Danh sách danh mục (đang tải)</caption>
        <THead>
          <Head allSelected={false} someSelected={false} onTogglePage={onTogglePage} disabled />
        </THead>
        <TBody>
          <SkeletonTableRows rows={5} columns={COLUMNS.length} />
        </TBody>
      </Table>
    );
  }

  if (status === "error") {
    return (
      <Alert
        variant="error"
        action={
          <Button variant="secondary" size="sm" onClick={onRetry}>
            Thử lại
          </Button>
        }
      >
        <p>Không tải được danh sách danh mục.</p>
        {error?.problem?.traceId && <p className="mt-1 font-mono text-xs text-text-2">Trace: {error.problem.traceId}</p>}
      </Alert>
    );
  }

  if (items.length === 0) {
    return (
      <div className="rounded-card border border-line bg-surface-card">
        <EmptyState icon={<SearchX strokeWidth={1.5} className="size-5" />} title="Không có dữ liệu" />
      </div>
    );
  }

  const selectedOnPage = items.filter((i) => selectedIds.has(i.id)).length;

  return (
    <Table label="Danh sách danh mục">
      <caption className="sr-only">Danh sách danh mục</caption>
      <THead>
        <Head
          allSelected={selectedOnPage === items.length}
          someSelected={selectedOnPage > 0}
          onTogglePage={onTogglePage}
          disabled={false}
        />
      </THead>
      <TBody>
        {items.map((item, index) => {
          const checked = selectedIds.has(item.id);
          return (
            <Tr key={item.id} selected={checked}>
              <Td>
                <Checkbox aria-label={`Chọn ${item.name}`} checked={checked} onChange={() => onToggleRow(item.id)} />
              </Td>
              <Td className="tabular-nums text-text-2">{rowOffset + index + 1}</Td>
              <Td className="min-w-48">
                <Link
                  href={`/products/categories/${item.id}/edit`}
                  className="wrap-anywhere rounded-sm font-medium text-accent-ink hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {item.name}
                </Link>
              </Td>
              <Td code className="wrap-anywhere text-text-2">
                {item.code ?? ""}
              </Td>
              <Td>
                <CategoryThumbnail fileId={item.imageFileId} alt={`Ảnh ${item.name}`} />
              </Td>
              <Td>
                <CategoryThumbnail fileId={item.iconFileId} alt={`Icon ${item.name}`} />
              </Td>
              <Td>
                <StatusMark active={item.status === "active"} label={CATEGORY_STATUS_LABELS[item.status]} />
              </Td>
              <Td>
                <DisplayOrderInput
                  key={`${item.id}:${item.displayOrder ?? ""}`}
                  categoryName={item.name}
                  value={item.displayOrder}
                  onSave={(v) => onSaveOrder(item, v)}
                />
              </Td>
              <Td className="tabular-nums">
                {item.productCount > 0 && (
                  <Link
                    href={`/products?categoryId=${item.id}`}
                    className="rounded-sm text-accent-ink hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    {fmt.format(item.productCount)}
                  </Link>
                )}
              </Td>
              <Td className="text-right">
                <RowMenu item={item} onRowAction={onRowAction} />
              </Td>
            </Tr>
          );
        })}
      </TBody>
    </Table>
  );
}

/**
 * Status mark: a lucide Check in the success colour for an active category, a Minus in the muted
 * colour for an inactive one (a different shape, so colour is not the only cue). The two names
 * "Hoạt động" and "Ngừng hoạt động" stay as the role img name and title (VM-07, OQ-287-8).
 */
function StatusMark({ active, label }: { active: boolean; label: string }) {
  const Icon = active ? Check : Minus;
  return (
    <span role="img" aria-label={label} title={label} className={cn("inline-flex", active ? "text-success" : "text-text-3")}>
      <Icon aria-hidden="true" strokeWidth={1.5} className="size-4" />
    </span>
  );
}

/**
 * The shared Menu with an icon button as its trigger (it was a hand-written menu whose items had a
 * background highlight and no ring). "Sửa" is a link used as a menu item, so it takes `role`,
 * `tabIndex={-1}` and the shared item class.
 */
function RowMenu({
  item,
  onRowAction,
}: {
  item: CategoryListItem;
  onRowAction: (item: CategoryListItem, action: CategoryRowAction) => void;
}) {
  return (
    <Menu
      trigger={(props) => (
        <IconButton
          {...props}
          aria-label={`Thao tác ${item.name}`}
          icon={<Ellipsis aria-hidden="true" strokeWidth={1.5} className="size-4" />}
        />
      )}
    >
      <Link role="menuitem" tabIndex={-1} href={`/products/categories/${item.id}/edit`} className={MENU_ITEM_CLASS}>
        Sửa
      </Link>
      {item.status === "active" ? (
        <MenuItem onClick={() => onRowAction(item, "deactivate")}>Ngừng hoạt động</MenuItem>
      ) : (
        <MenuItem onClick={() => onRowAction(item, "activate")}>Kích hoạt</MenuItem>
      )}
      <MenuItem className="text-danger" onClick={() => onRowAction(item, "delete")}>
        Xóa
      </MenuItem>
    </Menu>
  );
}
