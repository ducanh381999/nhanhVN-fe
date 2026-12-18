"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import type { ApiError } from "@/lib/api/client";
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
const COLUMNS = ["", "#", "Tên", "Mã", "Ảnh", "Icon", "Trạng thái", "Thứ tự", "Số SP", ""];
const thClass = "px-3 py-2 text-left";

function Head({ allSelected, someSelected, onTogglePage, disabled }: {
  allSelected: boolean;
  someSelected: boolean;
  onTogglePage: (checked: boolean) => void;
  disabled: boolean;
}) {
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (ref.current) ref.current.indeterminate = someSelected && !allSelected;
  }, [someSelected, allSelected]);
  return (
    <tr className="border-b border-gray-200 bg-gray-50 text-xs font-semibold uppercase tracking-wide text-gray-600">
      {COLUMNS.map((h, i) => (
        <th key={i} scope="col" className={thClass}>
          {i === 0 ? (
            <input
              ref={ref}
              type="checkbox"
              aria-label="Chọn tất cả danh mục trên trang"
              checked={allSelected}
              disabled={disabled}
              onChange={(e) => onTogglePage(e.target.checked)}
            />
          ) : i === COLUMNS.length - 1 ? (
            <span className="sr-only">Thao tác</span>
          ) : (
            h
          )}
        </th>
      ))}
    </tr>
  );
}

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
      <div className="overflow-x-auto">
        <table aria-busy="true" className="w-full text-sm">
          <caption className="sr-only">Danh sách danh mục (đang tải)</caption>
          <thead>
            <Head allSelected={false} someSelected={false} onTogglePage={onTogglePage} disabled />
          </thead>
          <tbody>
            {Array.from({ length: 5 }, (_, i) => (
              <tr key={i} className="border-b border-gray-100">
                {COLUMNS.map((_h, j) => (
                  <td key={j} className="px-3 py-2.5">
                    <div className="h-4 animate-pulse rounded bg-gray-200" />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  if (status === "error") {
    return (
      <div role="alert" className="rounded border border-gray-200 p-6 text-sm text-gray-700">
        <p>Không tải được danh sách danh mục.</p>
        {error?.problem?.traceId && <p className="mt-1 text-xs text-gray-500">Trace: {error.problem.traceId}</p>}
        <Button variant="secondary" size="sm" className="mt-3" onClick={onRetry}>
          Thử lại
        </Button>
      </div>
    );
  }

  if (items.length === 0) {
    return <EmptyState title="Không có dữ liệu" />;
  }

  const selectedOnPage = items.filter((i) => selectedIds.has(i.id)).length;

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <caption className="sr-only">Danh sách danh mục</caption>
        <thead>
          <Head
            allSelected={selectedOnPage === items.length}
            someSelected={selectedOnPage > 0}
            onTogglePage={onTogglePage}
            disabled={false}
          />
        </thead>
        <tbody>
          {items.map((item, index) => {
            const active = item.status === "active";
            return (
              <tr key={item.id} className="border-b border-gray-100 hover:bg-gray-50">
                <td className="px-3 py-2.5">
                  <input
                    type="checkbox"
                    aria-label={`Chọn ${item.name}`}
                    checked={selectedIds.has(item.id)}
                    onChange={() => onToggleRow(item.id)}
                  />
                </td>
                <td className="px-3 py-2.5 tabular-nums text-gray-600">{rowOffset + index + 1}</td>
                <td className="px-3 py-2.5">
                  <Link
                    href={`/products/categories/${item.id}/edit`}
                    className="rounded font-medium text-primary-700 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500"
                  >
                    {item.name}
                  </Link>
                </td>
                <td className="px-3 py-2.5 font-mono text-xs text-gray-700">{item.code ?? ""}</td>
                <td className="px-3 py-2.5">
                  <CategoryThumbnail fileId={item.imageFileId} alt={`Ảnh ${item.name}`} />
                </td>
                <td className="px-3 py-2.5">
                  <CategoryThumbnail fileId={item.iconFileId} alt={`Icon ${item.name}`} />
                </td>
                <td className="px-3 py-2.5">
                  <span
                    role="img"
                    aria-label={CATEGORY_STATUS_LABELS[item.status]}
                    title={CATEGORY_STATUS_LABELS[item.status]}
                    className={active ? "text-green-700" : "text-gray-500"}
                  >
                    {active ? "✓" : "○"}
                  </span>
                </td>
                <td className="px-3 py-2.5">
                  <DisplayOrderInput
                    key={`${item.id}:${item.displayOrder ?? ""}`}
                    categoryName={item.name}
                    value={item.displayOrder}
                    onSave={(v) => onSaveOrder(item, v)}
                  />
                </td>
                <td className="px-3 py-2.5 tabular-nums">
                  {item.productCount > 0 && (
                    <Link
                      href={`/products?categoryId=${item.id}`}
                      className="rounded text-primary-700 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500"
                    >
                      {fmt.format(item.productCount)}
                    </Link>
                  )}
                </td>
                <td className="px-3 py-2.5 text-right">
                  <RowMenu item={item} onRowAction={onRowAction} />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function RowMenu({
  item,
  onRowAction,
}: {
  item: CategoryListItem;
  onRowAction: (item: CategoryListItem, action: CategoryRowAction) => void;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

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
    onRowAction(item, action);
  };

  return (
    <div ref={ref} className="relative inline-block text-left">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Thao tác ${item.name}`}
        className="rounded px-2 py-1 text-gray-700 hover:bg-gray-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500"
        onClick={() => setOpen((o) => !o)}
        onKeyDown={(e) => {
          if (e.key === "Escape") setOpen(false);
        }}
      >
        ⋯
      </button>
      {open && (
        <div
          role="menu"
          className="absolute right-0 z-20 mt-1 w-44 rounded border border-gray-200 bg-white py-1 shadow-md"
          onKeyDown={(e) => {
            if (e.key === "Escape") setOpen(false);
          }}
        >
          <Link role="menuitem" href={`/products/categories/${item.id}/edit`} className={itemClass}>
            Sửa
          </Link>
          {item.status === "active" ? (
            <button type="button" role="menuitem" className={itemClass} onClick={run("deactivate")}>
              Ngừng hoạt động
            </button>
          ) : (
            <button type="button" role="menuitem" className={itemClass} onClick={run("activate")}>
              Kích hoạt
            </button>
          )}
          <button type="button" role="menuitem" className={itemClass} onClick={run("delete")}>
            Xóa
          </button>
        </div>
      )}
    </div>
  );
}
