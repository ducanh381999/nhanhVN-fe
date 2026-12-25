"use client";

import React from "react";
import { Ellipsis, SearchX } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { IconButton } from "@/components/ui/icon-button";
import { Menu, MenuItem } from "@/components/ui/menu";
import { SkeletonTableRows } from "@/components/ui/skeleton";
import { Table, TBody, THead, Td, Th, Tr } from "@/components/ui/table";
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

/** Seven named columns, in this order (VS-22), between the checkbox column and the row-menu column. */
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

/**
 * The shared Checkbox takes only a visible label, and these ticks are named by `aria-label` ("Chọn
 * tất cả", "Chọn <mã>"), so they stay native inputs with the class string of the shared Checkbox.
 */
const CHECKBOX =
  "size-4 rounded-sm border-line-strong accent-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 disabled:cursor-not-allowed disabled:opacity-50";

/**
 * The shared Table gives the scroll container a name, a tab stop, a ring and `relative` (the last
 * header holds `sr-only` text: BUG-022). The region label is the caption's wording.
 */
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
      <Alert
        variant="error"
        action={
          <Button variant="secondary" size="sm" onClick={onRetry}>
            Thử lại
          </Button>
        }
      >
        <p>Không tải được danh sách sản phẩm nhà cung cấp.</p>
        {error?.problem?.traceId && (
          <p className="mt-1 font-mono text-xs text-text-2">Trace: {error.problem.traceId}</p>
        )}
      </Alert>
    );
  }
  if (status === "success" && items.length === 0) {
    return (
      <div className="rounded-card border border-line bg-surface-card">
        <EmptyState
          icon={<SearchX strokeWidth={1.5} className="size-5" />}
          title="Không tìm thấy sản phẩm nhà cung cấp"
        />
      </div>
    );
  }

  const loading = status === "loading";
  const allChecked = !loading && items.length > 0 && items.every((i) => selectedIds.has(i.id));
  const name = `Danh sách sản phẩm nhà cung cấp${loading ? " (đang tải)" : ""}`;

  return (
    <Table label={name} aria-busy={loading || undefined}>
      <caption className="sr-only">{name}</caption>
      <THead>
        <tr className="h-row border-b border-line">
          <Th className="w-10">
            <input
              type="checkbox"
              className={CHECKBOX}
              aria-label="Chọn tất cả"
              checked={allChecked}
              disabled={loading}
              onChange={(e) => onToggleAll(e.target.checked)}
            />
          </Th>
          {HEADERS.map((h) => (
            <Th key={h} className="whitespace-nowrap">
              {h}
            </Th>
          ))}
          <Th>
            <span className="sr-only">Thao tác</span>
          </Th>
        </tr>
      </THead>
      <TBody>
        {loading ? (
          <SkeletonTableRows rows={5} columns={COLS} />
        ) : (
          items.map((item) => (
            <Row
              key={item.id}
              item={item}
              checked={selectedIds.has(item.id)}
              onToggle={() => onToggle(item.id)}
              onDelete={() => onDelete(item)}
            />
          ))
        )}
      </TBody>
    </Table>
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
    <Tr selected={checked}>
      <Td>
        <input
          type="checkbox"
          className={CHECKBOX}
          aria-label={`Chọn ${item.productCode}`}
          checked={checked}
          onChange={onToggle}
        />
      </Td>
      <Td className="min-w-40 wrap-anywhere">{item.supplierName}</Td>
      <Td code className="whitespace-nowrap text-text-2">
        {item.productCode}
      </Td>
      <Td code className="whitespace-nowrap text-text-2">
        {item.productBarcode ?? ""}
      </Td>
      <Td className="min-w-48 wrap-anywhere">{item.productName}</Td>
      <Td />
      <Td code className="whitespace-nowrap text-text-2">
        {item.supplierCode ?? ""}
      </Td>
      <Td />
      <Td className="text-right">
        <RowMenu label={item.productCode} onDelete={onDelete} />
      </Td>
    </Tr>
  );
}

function RowMenu({ label, onDelete }: { label: string; onDelete: () => void }) {
  return (
    <Menu
      panelClassName="w-36"
      trigger={(props) => (
        <IconButton
          {...props}
          aria-label={`Thao tác ${label}`}
          icon={<Ellipsis aria-hidden="true" strokeWidth={1.5} className="size-4" />}
        />
      )}
    >
      <MenuItem className="text-danger" onClick={onDelete}>
        Xóa
      </MenuItem>
    </Menu>
  );
}
