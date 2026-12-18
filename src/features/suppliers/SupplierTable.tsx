"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { Menu, MenuItem, MENU_ITEM_CLASS } from "@/components/ui/menu";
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

/** Vietnamese text by status; ApiError.message is the English problem title (F-131). */
function statusMessage(e: ApiError, fallback: string): string {
  if (e.status === 404) return "Nhà cung cấp không còn tồn tại. Vui lòng tải lại danh sách.";
  if (e.status === 403) return "Bạn không có quyền thực hiện thao tác này.";
  return fallback;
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
      setActionError(statusMessage(e as ApiError, "Không thể ngừng giao dịch. Vui lòng thử lại."));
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
        <Dialog title="Ngừng giao dịch" dismissable={!pending} onClose={() => setConfirming(null)}>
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
        </Dialog>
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
  const [error, setError] = useState<string | null>(null);

  return (
    <div className="inline-block text-left">
      <Menu
        trigger={(props) => (
          <button
            {...props}
            aria-label={`Thao tác ${name}`}
            className="rounded px-2 py-1 text-gray-700 hover:bg-gray-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500"
          >
            ⋯
          </button>
        )}
      >
        <Link role="menuitem" tabIndex={-1} href={`/products/suppliers/${itemId}/edit`} className={MENU_ITEM_CLASS}>
          Sửa
        </Link>
        {active ? (
          <MenuItem onClick={onDeactivate}>Ngừng giao dịch</MenuItem>
        ) : (
          <MenuItem
            onClick={() => {
              setError(null);
              onReactivate().catch((e: unknown) =>
                setError(statusMessage(e as ApiError, "Không thể kích hoạt lại. Vui lòng thử lại.")),
              );
            }}
          >
            Kích hoạt lại
          </MenuItem>
        )}
      </Menu>
      {error && (
        <p role="alert" className="text-xs text-danger-600">
          {error}
        </p>
      )}
    </div>
  );
}
