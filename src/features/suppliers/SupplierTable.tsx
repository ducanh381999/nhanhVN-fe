"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Check, CircleAlert, Ellipsis, Minus, SearchX } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { IconButton } from "@/components/ui/icon-button";
import { Menu, MenuItem, MENU_ITEM_CLASS } from "@/components/ui/menu";
import { SkeletonTableRows } from "@/components/ui/skeleton";
import { Table, TBody, THead, Td, Th, Tr } from "@/components/ui/table";
import { ConfirmDialog } from "@/features/supplier-products/ConfirmDialog";
import { cn } from "@/lib/utils";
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

/** Eight columns, in this order (VS-04); the last one is unnamed and read as "Thao tác". */
const HEADERS = ["Mã", "Tên", "Loại", "Điện thoại", "Người tạo", "Ghi chú", "Trạng thái", ""];

function Head() {
  return (
    <tr className="h-row border-b border-line">
      {HEADERS.map((h, i) => (
        <Th key={i} className="whitespace-nowrap">
          {h || <span className="sr-only">Thao tác</span>}
        </Th>
      ))}
    </tr>
  );
}

/**
 * The shared Table gives the scroll container a name, a tab stop, a ring and `relative`. The last
 * header holds `sr-only` text, which is absolutely positioned: an overflow container clips it only
 * when it is that text's containing block, so the old unpositioned wrapper let the text widen the
 * page at 360 px (BUG-017, the BUG-022 mechanism). The region label is the caption's wording.
 */
export function SupplierTable({ status, items, error, onRetry, onChangeStatus }: SupplierTableProps) {
  const [confirming, setConfirming] = useState<SupplierListItem | null>(null);
  const [pending, setPending] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  if (status === "loading") {
    return (
      <Table label="Danh sách nhà cung cấp (đang tải)" aria-busy="true">
        <caption className="sr-only">Danh sách nhà cung cấp (đang tải)</caption>
        <THead>
          <Head />
        </THead>
        <TBody>
          <SkeletonTableRows rows={5} columns={HEADERS.length} />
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
        <p>Không tải được danh sách nhà cung cấp.</p>
        {error?.problem?.traceId && (
          <p className="mt-1 font-mono text-xs text-text-2">Trace: {error.problem.traceId}</p>
        )}
      </Alert>
    );
  }

  if (items.length === 0) {
    return (
      <div className="rounded-card border border-line bg-surface-card">
        <EmptyState icon={<SearchX strokeWidth={1.5} className="size-5" />} title="Không tìm thấy nhà cung cấp" />
      </div>
    );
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
      <Table label="Danh sách nhà cung cấp">
        <caption className="sr-only">Danh sách nhà cung cấp</caption>
        <THead>
          <Head />
        </THead>
        <TBody>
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
        </TBody>
      </Table>
      {confirming && (
        <ConfirmDialog
          title="Ngừng giao dịch"
          message={`Bạn có chắc muốn ngừng giao dịch với nhà cung cấp "${confirming.name}"?`}
          confirmLabel="Ngừng giao dịch"
          pending={pending}
          error={actionError}
          onCancel={() => setConfirming(null)}
          onConfirm={() => void confirmDeactivate()}
        />
      )}
    </>
  );
}

/**
 * Status mark: a lucide Check in the success colour for an active supplier, a Minus in the muted
 * colour for an inactive one (a different shape, so colour is not the only cue). The two names
 * "Đang giao dịch" and "Ngừng giao dịch" stay as the role img name and title (VS-07, OQ-287-8).
 */
function StatusMark({ active, label }: { active: boolean; label: string }) {
  const Icon = active ? Check : Minus;
  return (
    <span role="img" aria-label={label} title={label} className={cn("inline-flex", active ? "text-success" : "text-text-3")}>
      <Icon aria-hidden="true" strokeWidth={1.5} className="size-4" />
    </span>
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
    <Tr>
      <Td code className="whitespace-nowrap text-text-2">
        {item.code ?? ""}
      </Td>
      <Td className="min-w-48">
        <Link
          href={`/products/suppliers/${item.id}/edit`}
          className="wrap-anywhere rounded-sm font-medium text-accent-ink hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {item.name}
        </Link>
      </Td>
      <Td className="whitespace-nowrap text-text-2">{SUPPLIER_TYPE_LABELS[item.type] ?? item.type}</Td>
      <Td className="whitespace-nowrap tabular-nums text-text-2">{item.phone ?? ""}</Td>
      <Td className="text-text-2">{item.createdByName ?? ""}</Td>
      <Td className="max-w-56 text-text-2">
        <span className="block truncate" title={item.note ?? undefined}>
          {item.note ?? ""}
        </span>
      </Td>
      <Td>
        <StatusMark active={active} label={SUPPLIER_STATUS_LABELS[item.status]} />
      </Td>
      <Td className="text-right">
        <RowMenu
          name={item.name}
          active={active}
          itemId={item.id}
          onDeactivate={onDeactivate}
          onReactivate={onReactivate}
        />
      </Td>
    </Tr>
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
    <div className="inline-flex flex-col items-end gap-1 text-left">
      <Menu
        trigger={(props) => (
          <IconButton
            {...props}
            aria-label={`Thao tác ${name}`}
            icon={<Ellipsis aria-hidden="true" strokeWidth={1.5} className="size-4" />}
          />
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
        <p role="alert" className="flex max-w-48 items-start gap-1 text-left text-xs text-danger">
          <CircleAlert aria-hidden="true" strokeWidth={1.5} className="size-4 shrink-0" />
          <span className="min-w-0 wrap-anywhere">{error}</span>
        </p>
      )}
    </div>
  );
}
