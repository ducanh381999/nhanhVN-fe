"use client";

/**
 * SupplierProductListScreen — SCR-022. EP-035 (list), EP-038 (delete), EP-039 (bulk delete).
 * AC-018-23..29, AC-018-42, AC-018-43.
 */
import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { PageContainer } from "@/components/layout/page-container";
import { Button } from "@/components/ui/button";
import { RangePagination } from "@/features/suppliers/RangePagination";
import { SupplierSectionTabs } from "@/features/suppliers/SupplierSectionTabs";
import { useApiClient } from "@/lib/api/use-api-client";
import { useApiResource } from "@/lib/api/use-api-resource";
import type { ApiError } from "@/lib/api/client";
import { ConfirmDialog } from "./ConfirmDialog";
import {
  EMPTY_FILTERS,
  SupplierProductFilters,
  type SupplierProductFilterValues,
} from "./SupplierProductFilters";
import { SupplierProductTable } from "./SupplierProductTable";
import {
  bulkDeleteSupplierProducts,
  deleteSupplierProduct,
  listSupplierProducts,
} from "./supplier-products-api";
import type {
  SupplierProductListItem,
  SupplierProductListPage,
  SupplierProductSearchQuery,
} from "./types";

const PAGE_SIZE = 50;
const NO_IDS: ReadonlySet<string> = new Set();

export function toFilterQuery(f: SupplierProductFilterValues): SupplierProductSearchQuery {
  return {
    supplierCode: f.supplierCode || undefined,
    supplierId: f.supplier?.id,
    product: f.product || undefined,
    repeated: f.repeated ? true : undefined,
    parentOnly: f.parentOnly ? true : undefined,
  };
}

export function SupplierProductListScreen() {
  const client = useApiClient();
  const [filters, setFilters] = useState<SupplierProductFilterValues>(EMPTY_FILTERS);
  const [page, setPage] = useState(1);

  const query = useMemo<SupplierProductSearchQuery>(
    () => ({ ...toFilterQuery(filters), page, pageSize: PAGE_SIZE }),
    [filters, page],
  );
  const { status, data, error, retry } = useApiResource<SupplierProductListPage>(
    (c) => listSupplierProducts(c, query),
    JSON.stringify(query),
  );

  // Ticked rows belong to one loaded page: a reload (new data object) clears them.
  const [selection, setSelection] = useState<{ owner: unknown; ids: ReadonlySet<string> }>({
    owner: null,
    ids: NO_IDS,
  });
  const selected = data !== null && selection.owner === data ? selection.ids : NO_IDS;
  const items = data?.items ?? [];

  function toggle(id: string) {
    const next = new Set(selected);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelection({ owner: data, ids: next });
  }
  function toggleAll(checked: boolean) {
    setSelection({ owner: data, ids: checked ? new Set(items.map((i) => i.id)) : NO_IDS });
  }

  const [rowToDelete, setRowToDelete] = useState<SupplierProductListItem | null>(null);
  const [bulkOpen, setBulkOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  async function run(action: () => Promise<unknown>, close: () => void) {
    if (pending) return;
    setPending(true);
    setActionError(null);
    try {
      await action();
      close();
      retry();
    } catch (e) {
      const ae = e as ApiError;
      setActionError(
        ae.status === 404
          ? "Dòng này không còn tồn tại. Vui lòng tải lại danh sách."
          : "Không thể xóa. Vui lòng thử lại.",
      );
    } finally {
      setPending(false);
    }
  }

  const totalCount = data?.totalCount ?? 0;
  const lastPage = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));
  // A page past the end returns no rows (for example after deleting the last row): clamp.
  const pastEnd = status === "success" && totalCount > 0 && page > lastPage;
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (pastEnd) setPage(lastPage);
  }, [pastEnd, lastPage]);

  return (
    <PageContainer
      title="Nhà cung cấp"
      actions={
        <>
          <ActionsMenu selectedCount={selected.size} onBulkDelete={() => { setActionError(null); setBulkOpen(true); }} />
          <Link
            href="/products/supplier-products/new"
            className="inline-flex h-9 items-center rounded bg-green-700 px-4 text-sm font-medium text-white hover:bg-green-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-green-600 focus-visible:ring-offset-1"
          >
            Thêm mới
          </Link>
        </>
      }
    >
      <SupplierSectionTabs active="supplier-products" />
      <SupplierProductFilters
        onApply={(values) => {
          setFilters(values);
          setPage(1);
        }}
      />
      <RangePagination
        page={page}
        pageSize={PAGE_SIZE}
        totalCount={status === "success" ? totalCount : 0}
        onPageChange={setPage}
      />
      <SupplierProductTable
        status={status}
        items={items}
        error={error}
        onRetry={retry}
        selectedIds={selected}
        onToggle={toggle}
        onToggleAll={toggleAll}
        onDelete={(item) => {
          setActionError(null);
          setRowToDelete(item);
        }}
      />
      {rowToDelete && (
        <ConfirmDialog
          title="Xóa sản phẩm nhà cung cấp"
          message={`Bạn có chắc muốn xóa sản phẩm "${rowToDelete.productCode}" khỏi nhà cung cấp "${rowToDelete.supplierName}"?`}
          confirmLabel="Xóa"
          pending={pending}
          error={actionError}
          onCancel={() => setRowToDelete(null)}
          onConfirm={() => void run(() => deleteSupplierProduct(client, rowToDelete.id), () => setRowToDelete(null))}
        />
      )}
      {bulkOpen && (
        <ConfirmDialog
          title="Xóa các dòng đã chọn"
          message={`Bạn có chắc muốn xóa ${selected.size} dòng đã chọn?`}
          confirmLabel="Xóa"
          pending={pending}
          error={actionError}
          onCancel={() => setBulkOpen(false)}
          onConfirm={() => void run(() => bulkDeleteSupplierProducts(client, [...selected]), () => setBulkOpen(false))}
        />
      )}
    </PageContainer>
  );
}

function ActionsMenu({ selectedCount, onBulkDelete }: { selectedCount: number; onBulkDelete: () => void }) {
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
      <Button
        variant="secondary"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        onKeyDown={(e) => {
          if (e.key === "Escape") setOpen(false);
        }}
      >
        Thao tác
      </Button>
      {open && (
        <div
          role="menu"
          className="absolute right-0 z-20 mt-1 w-56 rounded border border-gray-200 bg-white py-1 shadow-md"
          onKeyDown={(e) => {
            if (e.key === "Escape") setOpen(false);
          }}
        >
          <button
            type="button"
            role="menuitem"
            disabled={selectedCount === 0}
            className="block w-full px-3 py-2 text-left text-sm text-gray-800 hover:bg-gray-100 focus-visible:bg-gray-100 focus-visible:outline-none disabled:cursor-not-allowed disabled:text-gray-400 disabled:hover:bg-transparent"
            onClick={() => {
              setOpen(false);
              onBulkDelete();
            }}
          >
            Xóa các dòng đã chọn
          </button>
        </div>
      )}
    </div>
  );
}
