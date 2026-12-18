"use client";

/**
 * CategoryListScreen — SCR-024. EP-040 (list), EP-044 (order), EP-045/EP-046 (status),
 * EP-047/EP-048 (delete). AC-019-1..11, -29..41. technical-design §21.4.
 */
import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { PageContainer } from "@/components/layout/page-container";
import { ConfirmDialog } from "@/features/supplier-products/ConfirmDialog";
import { RangePagination } from "@/features/suppliers/RangePagination";
import { ApiError } from "@/lib/api/client";
import { useApiClient } from "@/lib/api/use-api-client";
import { useApiResource } from "@/lib/api/use-api-resource";
import {
  bulkDeleteCategories,
  bulkSetCategoryStatus,
  deleteCategory,
  searchCategories,
  setCategoryDisplayOrder,
  setCategoryStatus,
} from "./categories-api";
import { deleteErrorLines } from "./blocked-message";
import { CategoryBulkActions } from "./CategoryBulkActions";
import { CategoryFilters, EMPTY_CATEGORY_FILTERS, type CategoryFilterValues } from "./CategoryFilters";
import { CategorySectionTabs } from "./CategorySectionTabs";
import { CategoryTable, type CategoryRowAction } from "./CategoryTable";
import type { CategoryListItem, CategoryListPage, CategorySearchQuery } from "./types";

const PAGE_SIZE = 50;
const NOTICE_MS = 3000;

type PendingAction =
  | { scope: "single"; action: CategoryRowAction; item: CategoryListItem }
  | { scope: "bulk"; action: CategoryRowAction; ids: string[] };

function dialogText(p: PendingAction): { title: string; message: string; confirmLabel: string } {
  const count = p.scope === "bulk" ? p.ids.length : 1;
  const subject = p.scope === "bulk" ? `${count} danh mục đã chọn` : `danh mục "${p.item.name}"`;
  if (p.action === "delete") {
    return { title: "Xóa danh mục", message: `Bạn có chắc muốn xóa ${subject}?`, confirmLabel: "Xóa" };
  }
  return {
    title: "Ngừng hoạt động",
    message: `Bạn có chắc muốn ngừng hoạt động ${subject}?`,
    confirmLabel: "Ngừng hoạt động",
  };
}

function genericError(e: unknown): string {
  return e instanceof ApiError && e.message ? e.message : "Có lỗi xảy ra. Vui lòng thử lại.";
}

export function CategoryListScreen() {
  const client = useApiClient();
  const [filters, setFilters] = useState<CategoryFilterValues>(EMPTY_CATEGORY_FILTERS);
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());
  const [pending, setPending] = useState<PendingAction | null>(null);
  const [busy, setBusy] = useState(false);
  const [dialogError, setDialogError] = useState<string | null>(null);
  const [blockedLines, setBlockedLines] = useState<string[] | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const query = useMemo<CategorySearchQuery>(
    () => ({ name: filters.name || undefined, code: filters.code || undefined, page, pageSize: PAGE_SIZE }),
    [filters, page],
  );
  const { status, data, error, retry } = useApiResource<CategoryListPage>(
    (c) => searchCategories(c, query),
    JSON.stringify(query),
  );

  const totalCount = data?.totalCount ?? 0;
  const lastPage = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));
  const pastEnd = status === "success" && totalCount > 0 && page > lastPage;
  useEffect(() => {
    // A page past the end returns no rows; clamp to the last real page (contract "Lists").
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (pastEnd) setPage(lastPage);
  }, [pastEnd, lastPage]);

  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(null), NOTICE_MS);
    return () => clearTimeout(t);
  }, [notice]);

  const clearMessages = () => {
    setActionError(null);
    setBlockedLines(null);
  };

  const afterSuccess = useCallback(() => {
    setSelected(new Set());
    retry();
  }, [retry]);

  const saveOrder = useCallback(
    async (item: CategoryListItem, value: number | null) => {
      await setCategoryDisplayOrder(client, item.id, value);
      setNotice("Đã lưu");
      retry();
    },
    [client, retry],
  );

  async function execute(p: PendingAction) {
    if (p.action === "delete") {
      if (p.scope === "single") await deleteCategory(client, p.item.id);
      else await bulkDeleteCategories(client, p.ids);
      return;
    }
    const next = p.action === "activate" ? "active" : "inactive";
    if (p.scope === "single") await setCategoryStatus(client, p.item.id, next);
    else await bulkSetCategoryStatus(client, p.ids, next);
  }

  async function runConfirmed(p: PendingAction) {
    setBusy(true);
    setDialogError(null);
    clearMessages();
    try {
      await execute(p);
      setPending(null);
      afterSuccess();
    } catch (e) {
      if (p.action === "delete" && e instanceof ApiError && e.status === 409) {
        setPending(null);
        setBlockedLines(deleteErrorLines(e));
      } else {
        setDialogError(genericError(e));
      }
    } finally {
      setBusy(false);
    }
  }

  async function runDirect(p: PendingAction) {
    clearMessages();
    try {
      await execute(p);
      afterSuccess();
    } catch (e) {
      setActionError(genericError(e));
    }
  }

  function request(p: PendingAction) {
    clearMessages();
    setDialogError(null);
    if (p.action === "activate") void runDirect(p);
    else setPending(p);
  }

  const items = data?.items ?? [];
  const text = pending ? dialogText(pending) : null;

  return (
    <PageContainer
      title="Danh mục"
      actions={
        <Link
          href="/products/categories/new"
          className="inline-flex h-9 items-center rounded bg-green-700 px-4 text-sm font-medium text-white hover:bg-green-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-green-600 focus-visible:ring-offset-1"
        >
          Thêm mới
        </Link>
      }
    >
      <CategorySectionTabs />
      <CategoryFilters
        onApply={(values) => {
          setFilters(values);
          setPage(1);
          setSelected(new Set());
        }}
      />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <CategoryBulkActions
          selectedCount={selected.size}
          onAction={(action) => request({ scope: "bulk", action, ids: [...selected] })}
        />
        <RangePagination
          page={page}
          pageSize={PAGE_SIZE}
          totalCount={status === "success" ? totalCount : 0}
          onPageChange={(p) => {
            setPage(p);
            setSelected(new Set());
          }}
        />
      </div>
      <p role="status" aria-live="polite" className="min-h-5 text-sm text-green-700">
        {notice}
      </p>
      {actionError && (
        <p role="alert" className="text-sm text-danger-600">
          {actionError}
        </p>
      )}
      {blockedLines && (
        <div role="alert" className="rounded border border-danger-600 p-3 text-sm text-danger-600">
          <ul className="list-inside list-disc">
            {blockedLines.map((line, i) => (
              <li key={i}>{line}</li>
            ))}
          </ul>
        </div>
      )}
      <CategoryTable
        status={status}
        items={items}
        error={error}
        onRetry={retry}
        rowOffset={(page - 1) * PAGE_SIZE}
        selectedIds={selected}
        onToggleRow={(id) =>
          setSelected((prev) => {
            const next = new Set(prev);
            if (next.has(id)) next.delete(id);
            else next.add(id);
            return next;
          })
        }
        onTogglePage={(checked) => setSelected(checked ? new Set(items.map((i) => i.id)) : new Set())}
        onSaveOrder={saveOrder}
        onRowAction={(item, action) => request({ scope: "single", action, item })}
      />
      {pending && text && (
        <ConfirmDialog
          title={text.title}
          message={text.message}
          confirmLabel={text.confirmLabel}
          pending={busy}
          error={dialogError}
          onConfirm={() => void runConfirmed(pending)}
          onCancel={() => setPending(null)}
        />
      )}
    </PageContainer>
  );
}
