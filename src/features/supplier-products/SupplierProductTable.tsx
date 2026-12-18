"use client";

import React, { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import type { ApiError } from "@/lib/api/client";
import type { SupplierProductListItem } from "./types";

export interface SupplierProductTableProps {
  status: "loading" | "success" | "error";
  items: SupplierProductListItem[];
  error: ApiError | null;
  onRetry: () => void;
  selectedIds: ReadonlySet<string>;
  onToggle: (id: string) => void;
  onToggleAll: (checked: boolean) => void;
  onDelete: (item: SupplierProductListItem) => void;
}

const HEADERS = [
  "Nhà cung cấp",
  "Mã SP",
  "Mã vạch",
  "Tên SP",
  "Lô hàng",
  "Mã NCC",
  "Mã sản phẩm NCC",
];
const COLS = HEADERS.length + 2; // checkbox + actions

const checkClass = "h-4 w-4 rounded border-gray-300 text-primary-600 focus:ring-primary-500";

export function SupplierProductTable({
  status,
  items,
  error,
  onRetry,
  selectedIds,
  onToggle,
  onToggleAll,
  onDelete,
}: SupplierProductTableProps) {
  if (status === "error") {
    return (
      <div role="alert" className="rounded border border-gray-200 p-6 text-sm text-gray-700">
        <p>Không tải được danh sách sản phẩm nhà cung cấp.</p>
        {error?.problem?.traceId && <p className="mt-1 text-xs text-gray-500">Trace: {error.problem.traceId}</p>}
        <Button variant="secondary" size="sm" className="mt-3" onClick={onRetry}>
          Thử lại
        </Button>
      </div>
    );
  }
  if (status === "success" && items.length === 0) {
    return <EmptyState title="Không tìm thấy sản phẩm nhà cung cấp" />;
  }

  const loading = status === "loading";
  const allChecked = !loading && items.length > 0 && items.every((i) => selectedIds.has(i.id));

  return (
    <div className="overflow-x-auto">
      <table aria-busy={loading || undefined} className="w-full text-sm">
        <caption className="sr-only">Danh sách sản phẩm nhà cung cấp{loading ? " (đang tải)" : ""}</caption>
        <thead>
          <tr className="border-b border-gray-200 bg-gray-50 text-xs font-semibold uppercase tracking-wide text-gray-600">
            <th scope="col" className="w-10 px-3 py-2">
              <input
                type="checkbox"
                className={checkClass}
                aria-label="Chọn tất cả"
                checked={allChecked}
                disabled={loading}
                onChange={(e) => onToggleAll(e.target.checked)}
              />
            </th>
            {HEADERS.map((h) => (
              <th key={h} scope="col" className="px-3 py-2 text-left">
                {h}
              </th>
            ))}
            <th scope="col" className="px-3 py-2">
              <span className="sr-only">Thao tác</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {loading
            ? Array.from({ length: 5 }, (_, i) => (
                <tr key={i} className="border-b border-gray-100">
                  {Array.from({ length: COLS }, (_c, j) => (
                    <td key={j} className="px-3 py-2.5">
                      <div className="h-4 animate-pulse rounded bg-gray-200" />
                    </td>
                  ))}
                </tr>
              ))
            : items.map((item) => (
                <Row
                  key={item.id}
                  item={item}
                  checked={selectedIds.has(item.id)}
                  onToggle={() => onToggle(item.id)}
                  onDelete={() => onDelete(item)}
                />
              ))}
        </tbody>
      </table>
    </div>
  );
}

function Row({
  item,
  checked,
  onToggle,
  onDelete,
}: {
  item: SupplierProductListItem;
  checked: boolean;
  onToggle: () => void;
  onDelete: () => void;
}) {
  return (
    <tr className="border-b border-gray-100 hover:bg-gray-50">
      <td className="px-3 py-2.5">
        <input
          type="checkbox"
          className={checkClass}
          aria-label={`Chọn ${item.productCode}`}
          checked={checked}
          onChange={onToggle}
        />
      </td>
      <td className="px-3 py-2.5 text-gray-800">{item.supplierName}</td>
      <td className="px-3 py-2.5 font-mono text-xs text-gray-700">{item.productCode}</td>
      <td className="px-3 py-2.5 text-gray-700">{item.productBarcode ?? ""}</td>
      <td className="px-3 py-2.5 text-gray-800">{item.productName}</td>
      <td className="px-3 py-2.5" />
      <td className="px-3 py-2.5 font-mono text-xs text-gray-700">{item.supplierCode ?? ""}</td>
      <td className="px-3 py-2.5" />
      <td className="px-3 py-2.5 text-right">
        <RowMenu label={item.productCode} onDelete={onDelete} />
      </td>
    </tr>
  );
}

function RowMenu({ label, onDelete }: { label: string; onDelete: () => void }) {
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

  return (
    <div ref={ref} className="relative inline-block text-left">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Thao tác ${label}`}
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
          className="absolute right-0 z-20 mt-1 w-36 rounded border border-gray-200 bg-white py-1 shadow-md"
          onKeyDown={(e) => {
            if (e.key === "Escape") setOpen(false);
          }}
        >
          <button
            type="button"
            role="menuitem"
            className="block w-full px-3 py-2 text-left text-sm text-danger-700 hover:bg-gray-100 focus-visible:bg-gray-100 focus-visible:outline-none"
            onClick={() => {
              setOpen(false);
              onDelete();
            }}
          >
            Xóa
          </button>
        </div>
      )}
    </div>
  );
}
