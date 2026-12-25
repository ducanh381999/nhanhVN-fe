"use client";

/**
 * SupplierListScreen — SCR-020. EP-029 (list), EP-033 (status), EP-034 (export).
 * AC-018-1..22.
 */
import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { PageContainer } from "@/components/layout/page-container";
import { Alert } from "@/components/ui/alert";
import { Button, buttonClasses } from "@/components/ui/button";
import { useApiResource } from "@/lib/api/use-api-resource";
import { useApiClient } from "@/lib/api/use-api-client";
import type { ApiError } from "@/lib/api/client";
import { exportSuppliers, searchSuppliers, setSupplierStatus } from "./suppliers-api";
import { EMPTY_FILTERS, SupplierFilters, type SupplierFilterValues } from "./SupplierFilters";
import { SupplierSectionTabs } from "./SupplierSectionTabs";
import { SupplierTable } from "./SupplierTable";
import { RangePagination } from "./RangePagination";
import type {
  SupplierListItem,
  SupplierListPage,
  SupplierSearchQuery,
  SupplierStatus,
} from "./types";

const PAGE_SIZE = 50;
const REVOKE_DELAY_MS = 1_000;

/** Business date (Asia/Ho_Chi_Minh) as YYYYMMDD for the download name. */
function businessDateStamp(now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ho_Chi_Minh" })
    .format(now)
    .replaceAll("-", "");
}

function toFilterQuery(f: SupplierFilterValues): SupplierSearchQuery {
  return {
    code: f.code || undefined,
    name: f.name || undefined,
    createdFrom: f.createdFrom || undefined,
    createdTo: f.createdTo || undefined,
    phone: f.phone || undefined,
    createdBy: f.createdBy || undefined,
    type: f.type || undefined,
    status: f.status || undefined,
  };
}

export function SupplierListScreen() {
  const client = useApiClient();
  const [filters, setFilters] = useState<SupplierFilterValues>(EMPTY_FILTERS);
  const [page, setPage] = useState(1);
  const [exporting, setExporting] = useState(false);
  const [exportMessage, setExportMessage] = useState<{ kind: "info" | "error"; text: string } | null>(null);

  const query = useMemo<SupplierSearchQuery>(
    () => ({ ...toFilterQuery(filters), page, pageSize: PAGE_SIZE }),
    [filters, page],
  );

  const { status, data, error, retry } = useApiResource<SupplierListPage>(
    (c) => searchSuppliers(c, query),
    JSON.stringify(query),
  );

  const handleChangeStatus = useCallback(
    async (item: SupplierListItem, next: SupplierStatus) => {
      await setSupplierStatus(client, item.id, next);
      retry();
    },
    [client, retry],
  );

  async function handleExport() {
    setExporting(true);
    setExportMessage(null);
    try {
      const result = await exportSuppliers(client, toFilterQuery(filters));
      if (result === null) {
        setExportMessage({ kind: "info", text: "Không có dữ liệu để xuất" });
        return;
      }
      const url = URL.createObjectURL(result.blob);
      try {
        const a = document.createElement("a");
        a.href = url;
        a.download = `nha-cung-cap-${businessDateStamp()}.csv`;
        document.body.appendChild(a);
        a.click();
        a.remove();
      } finally {
        // Revoking right after click() can cancel the download in some browsers.
        setTimeout(() => URL.revokeObjectURL(url), REVOKE_DELAY_MS);
      }
    } catch (e) {
      const ae = e as ApiError;
      setExportMessage({
        kind: "error",
        text: ae.problem?.detail || "Không thể xuất dữ liệu. Vui lòng thử lại.",
      });
    } finally {
      setExporting(false);
    }
  }

  const totalCount = data?.totalCount ?? 0;
  const lastPage = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));

  // A page past the end returns no rows; clamp to the last real page (contract "Lists").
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
          <Button variant="secondary" loading={exporting} onClick={() => void handleExport()}>
            Xuất dữ liệu
          </Button>
          {/* A link with the Button look; it was green and takes the accent (OQ-287-6). */}
          <Link href="/products/suppliers/new" className={buttonClasses("primary")}>
            Thêm mới
          </Link>
        </>
      }
    >
      <SupplierSectionTabs active="suppliers" />
      <SupplierFilters
        onApply={(values) => {
          setFilters(values);
          setPage(1);
        }}
      />
      {exportMessage &&
        (exportMessage.kind === "error" ? (
          <Alert variant="error">{exportMessage.text}</Alert>
        ) : (
          <p role="status" className="text-sm text-text-2">
            {exportMessage.text}
          </p>
        ))}
      <RangePagination
        page={page}
        pageSize={PAGE_SIZE}
        totalCount={status === "success" ? totalCount : 0}
        onPageChange={setPage}
      />
      <SupplierTable
        status={status}
        items={data?.items ?? []}
        error={error}
        onRetry={retry}
        onChangeStatus={handleChangeStatus}
      />
    </PageContainer>
  );
}
