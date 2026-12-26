"use client";

/**
 * SalesInvoiceListScreen: the invoice list (SCR-029) of one sales channel (ADR-030).
 * EP-057, AC-021-1..26, AC-021-37. The channel arrives as a prop; nothing here names a channel.
 */
import React, { useState } from "react";
import Link from "next/link";
import { Button, buttonClasses } from "@/components/ui/button";
import { PageContainer } from "@/components/layout/page-container";
import { useApiResource } from "@/lib/api/use-api-resource";
import { useDepotFilter } from "@/features/depot-filter/useDepotFilter";
import { RangePagination } from "@/features/suppliers/RangePagination";
import type { SalesChannelConfig } from "./channel";
import { defaultFilterState, PAGE_SIZE, toListQuery, type SalesInvoiceFilterState } from "./filter-state";
import { QuickFilterBar } from "./QuickFilterBar";
import { listSalesInvoices } from "./sales-invoices-api";
import { SalesInvoiceTable } from "./SalesInvoiceTable";
import { toNumber } from "@/lib/format/number";
import type { SalesInvoiceListPage } from "./types";

export function SalesInvoiceListScreen({ config }: { config: SalesChannelConfig }) {
  const { labels } = config;
  const { depotId } = useDepotFilter();
  const [filters, setFilters] = useState<SalesInvoiceFilterState>(() => defaultFilterState());
  const [page, setPage] = useState(1);
  // Back to page 1 when the store changes (previous-value pattern, as in the product list).
  const [prevDepotId, setPrevDepotId] = useState(depotId);
  if (depotId !== prevDepotId) {
    setPrevDepotId(depotId);
    setPage(1);
  }

  // Pressing "Lọc" again with the same values reloads the list.
  const [revision, setRevision] = useState(0);

  const key = JSON.stringify({ channel: config.channel, filters, depotId, page, revision });
  const { status, data, error, retry } = useApiResource<SalesInvoiceListPage>(
    (client) => listSalesInvoices(client, toListQuery(config, filters, depotId, page)),
    key,
  );

  function apply(next: SalesInvoiceFilterState) {
    setFilters(next);
    setPage(1);
    setRevision((r) => r + 1);
  }

  return (
    <PageContainer
      title={labels.title}
      actions={
        <>
          <Button variant="secondary" disabled title={labels.unsupported}>
            {labels.actions}
          </Button>
          <Link href={`${config.routeBase}/new`} className={buttonClasses("primary")}>
            {labels.addNew}
          </Link>
        </>
      }
    >
      <div role="tablist" aria-label={labels.title} className="flex gap-1 border-b border-line">
        <button
          type="button"
          role="tab"
          id="sales-tab-all"
          aria-selected="true"
          aria-controls="sales-tabpanel"
          className="-mb-px border-b-2 border-accent px-3 py-2 text-base font-medium text-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {labels.tabAll}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected="false"
          disabled
          title={labels.unsupported}
          className="px-3 py-2 text-base text-text-3 disabled:cursor-not-allowed"
        >
          {labels.tabConfirmPayment}
        </button>
      </div>

      <div id="sales-tabpanel" role="tabpanel" aria-labelledby="sales-tab-all" className="flex flex-col gap-4">
        <QuickFilterBar config={config} applied={filters} onApply={apply} />

        <SalesInvoiceTable
          config={config}
          status={status}
          items={data?.items ?? []}
          error={error}
          onRetry={retry}
        />

        {status === "success" && data && (
          <RangePagination
            page={page}
            pageSize={PAGE_SIZE}
            totalCount={toNumber(data.totalCount)}
            onPageChange={setPage}
          />
        )}
      </div>
    </PageContainer>
  );
}
