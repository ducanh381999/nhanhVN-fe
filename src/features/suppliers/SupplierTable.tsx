"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import type { ApiError } from "@/lib/api/client";
import {
  SUPPLIER_STATUS_LABELS,
  SUPPLIER_TYPE_LABELS,
  type SupplierListItem,
  type SupplierStatus,
} from "./types";

export interface SupplierTableProps {
  status: "loading" | "success" | "error";
  items: SupplierListItem[];
  error: ApiError | null;
  onRetry: () => void;
  /** Resolves when the status was changed; rejects with an ApiError otherwise. */
  onChangeStatus: (item: SupplierListItem, status: SupplierStatus) => Promise<void>;
}

const HEADERS = ["Mã", "Tên", "Loại", "Điện thoại", "Người tạo", "Ghi chú", "Trạng thái", ""];

function Head() {
  return (
    <tr className="border-b border-gray-200 bg-gray-50 text-xs font-semibold uppercase tracking-wide text-gray-600">
      {HEADERS.map((h, i) => (
        <th key={i} scope="col" className="px-3 py-2 text-left">
          {h || <span className="sr-only">Thao tác</span>}
        </th>
      ))}
    </tr>
  );
}

export function SupplierTable({ status, items, error, onRetry, onChangeStatus }: SupplierTableProps) {
  const [confirming, setConfirming] = useState<SupplierListItem | null>(null);
  const [pending, setPending] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const openerRef = useRef<HTMLElement | null>(null);

  // Focus management: move focus into the dialog, restore it on close.
  const isConfirming = confirming !== null;
  useEffect(() => {
    if (isConfirming) {
      openerRef.current = document.activeElement as HTMLElement | null;
      dialogRef.current?.focus();
    } else {
      openerRef.current?.focus();
      openerRef.current = null;
    }
  }, [isConfirming]);

  if (status === "loading") {
    return (
      <div className="overflow-x-auto">
        <table aria-busy="true" className="w-full text-sm">
          <caption className="sr-only">Danh sách nhà cung cấp (đang tải)</caption>
          <thead>
            <Head />
          </thead>
          <tbody>
            {Array.from({ length: 5 }, (_, i) => (
              <tr key={i} className="border-b border-gray-100">
                {HEADERS.map((_h, j) => (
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
        <p>Không tải được danh sách nhà cung cấp.</p>
        {error?.problem?.traceId && (
          <p className="mt-1 text-xs text-gray-500">Trace: {error.problem.traceId}</p>
        )}
        <Button variant="secondary" size="sm" className="mt-3" onClick={onRetry}>
          Thử lại
        </Button>
      </div>
    );
  }

  if (items.length === 0) {
    return <EmptyState title="Không tìm thấy nhà cung cấp" />;
  }

  async function confirmDeactivate() {
    if (!confirming) return;
    setPending(true);
    setActionError(null);
    try {
      await onChangeStatus(confirming, "inactive");
      setConfirming(null);
    } catch (e) {
      setActionError((e as ApiError).message || "Có lỗi xảy ra. Vui lòng thử lại.");
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <caption className="sr-only">Danh sách nhà cung cấp</caption>
          <thead>
            <Head />
          </thead>
          <tbody>
            {items.map((item) => (
              <Row
                key={item.id}
                item={item}
                onDeactivate={() => {
                  setActionError(null);
                  setConfirming(item);
                }}
                onReactivate={() => onChangeStatus(item, "active")}
              />
            ))}
          </tbody>
        </table>
      </div>
      {confirming && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <div
            ref={dialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="deactivate-title"
            tabIndex={-1}
            onKeyDown={(e) => {
              if (e.key === "Escape" && !pending) setConfirming(null);
            }}
            className="w-full max-w-sm rounded bg-white p-5 shadow-lg outline-none"
          >
            <h3 id="deactivate-title" className="text-base font-semibold text-gray-900">
              Ngừng giao dịch
            </h3>
            <p className="mt-2 text-sm text-gray-700">
              Bạn có chắc muốn ngừng giao dịch với nhà cung cấp &quot;{confirming.name}&quot;?
            </p>
            {actionError && (
              <p role="alert" className="mt-2 text-sm text-danger-600">
                {actionError}
              </p>
            )}
            <div className="mt-4 flex justify-end gap-2">
              <Button variant="secondary" disabled={pending} onClick={() => setConfirming(null)}>
                Huỷ
              </Button>
              <Button variant="destructive" loading={pending} onClick={() => void confirmDeactivate()}>
                Ngừng giao dịch
              </Button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

function Row({
  item,
  onDeactivate,
  onReactivate,
}: {
  item: SupplierListItem;
  onDeactivate: () => void;
  onReactivate: () => Promise<void>;
}) {
  const active = item.status === "active";
  return (
    <tr className="border-b border-gray-100 hover:bg-gray-50">
      <td className="px-3 py-2.5 font-mono text-xs text-gray-700">{item.code ?? ""}</td>
      <td className="px-3 py-2.5">
        <Link
          href={`/products/suppliers/${item.id}/edit`}
          className="rounded font-medium text-primary-700 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500"
        >
          {item.name}
        </Link>
      </td>
      <td className="px-3 py-2.5 text-gray-700">{SUPPLIER_TYPE_LABELS[item.type] ?? item.type}</td>
      <td className="px-3 py-2.5 text-gray-700">{item.phone ?? ""}</td>
      <td className="px-3 py-2.5 text-gray-700">{item.createdByName ?? ""}</td>
      <td className="max-w-56 px-3 py-2.5 text-gray-700">
        <span className="block truncate" title={item.note ?? undefined}>
          {item.note ?? ""}
        </span>
      </td>
      <td className="px-3 py-2.5">
        <span
          role="img"
          aria-label={SUPPLIER_STATUS_LABELS[item.status]}
          title={SUPPLIER_STATUS_LABELS[item.status]}
          className={active ? "text-green-700" : "text-gray-500"}
        >
          {active ? "●" : "○"}
        </span>
      </td>
      <td className="px-3 py-2.5 text-right">
        <RowMenu
          name={item.name}
          active={active}
          itemId={item.id}
          onDeactivate={onDeactivate}
          onReactivate={onReactivate}
        />
      </td>
    </tr>
  );
}

function RowMenu({
  name,
  active,
  itemId,
  onDeactivate,
  onReactivate,
}: {
  name: string;
  active: boolean;
  itemId: string;
  onDeactivate: () => void;
  onReactivate: () => Promise<void>;
}) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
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

  return (
    <div ref={ref} className="relative inline-block text-left">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Thao tác ${name}`}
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
          <Link role="menuitem" href={`/products/suppliers/${itemId}/edit`} className={itemClass}>
            Sửa
          </Link>
          {active ? (
            <button
              type="button"
              role="menuitem"
              className={itemClass}
              onClick={() => {
                setOpen(false);
                onDeactivate();
              }}
            >
              Ngừng giao dịch
            </button>
          ) : (
            <button
              type="button"
              role="menuitem"
              className={itemClass}
              onClick={() => {
                setOpen(false);
                setError(null);
                onReactivate().catch((e: unknown) =>
                  setError((e as ApiError).message || "Có lỗi xảy ra."),
                );
              }}
            >
              Kích hoạt lại
            </button>
          )}
        </div>
      )}
      {error && (
        <p role="alert" className="text-xs text-danger-600">
          {error}
        </p>
      )}
    </div>
  );
}
