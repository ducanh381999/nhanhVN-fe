"use client";

/**
 * SalesInvoiceListScreen: the invoice list (SCR-029) of one sales channel (ADR-030).
 * EP-057, AC-021-1..26, AC-021-37. The channel arrives as a prop; nothing here names a channel.
 */
import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Button, buttonClasses } from "@/components/ui/button";
import { PageContainer } from "@/components/layout/page-container";
import { useApiClient } from "@/lib/api/use-api-client";
import { useApiResource } from "@/lib/api/use-api-resource";
import { useDepotFilter } from "@/features/depot-filter/useDepotFilter";
import { RangePagination } from "@/features/suppliers/RangePagination";
import { FilterDrawer } from "./FilterDrawer";
import type { FilterableChannelConfig } from "./filter-fields";
import { defaultFilterState, PAGE_SIZE, toListQuery, type SalesInvoiceFilterState } from "./filter-state";
import { QuickFilterBar } from "./QuickFilterBar";
import { cancelSalesInvoice, listSalesInvoices } from "./sales-invoices-api";
import { SalesInvoiceTable } from "./SalesInvoiceTable";
import { toNumber } from "@/lib/format/number";
import type { SalesInvoice, SalesInvoiceListPage } from "./types";

export function SalesInvoiceListScreen({ config }: { config: FilterableChannelConfig }) {
  const { labels } = config;
  const { depotId, setDepotId } = useDepotFilter();
  const [drawerOpen, setDrawerOpen] = useState(false);
  // The quick bar keeps its own draft; a new key makes it start again from the applied values
  // after the drawer changed them (AC-021-34, -35). A quick-bar apply does not change it.
  const [barKey, setBarKey] = useState(0);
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

  // EP-063. A rejection (404, 409, 5xx) goes back to the table, which shows its message in the dialog.
  const client = useApiClient();
  const cancelInvoice = useCallback(
    async (invoice: SalesInvoice) => {
      await cancelSalesInvoice(client, invoice.id);
      retry();
    },
    [client, retry],
  );

  function apply(next: SalesInvoiceFilterState) {
    setFilters(next);
    setPage(1);
    setRevision((r) => r + 1);
  }

  // The remounted bar has a new arrow button: the old opener is gone, so focus goes to the new one.
  const barRef = useRef<HTMLDivElement>(null);
  const refocusArrow = useRef(false);
  useEffect(() => {
    if (drawerOpen || !refocusArrow.current) return;
    refocusArrow.current = false;
    barRef.current?.querySelector<HTMLElement>(`button[aria-label="${labels.filterMore}"]`)?.focus();
  }, [drawerOpen, labels.filterMore]);

  function applyFromDrawer(next: SalesInvoiceFilterState, nextDepotId: string | null) {
    setDepotId(nextDepotId);
    apply(next);
    setBarKey((k) => k + 1);
    refocusArrow.current = true;
    setDrawerOpen(false);
  }

  function clearFromDrawer() {
    setDepotId(null);
    apply(defaultFilterState());
    setBarKey((k) => k + 1);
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
        <div ref={barRef}>
          <QuickFilterBar
            key={barKey}
            config={config}
            applied={filters}
            onApply={apply}
            onOpenDrawer={config.filterFields?.length ? () => setDrawerOpen(true) : undefined}
          />
        </div>
        {drawerOpen && (
          <FilterDrawer
            config={config}
            applied={filters}
            depotId={depotId}
            onApply={applyFromDrawer}
            onClear={clearFromDrawer}
            onClose={() => setDrawerOpen(false)}
          />
        )}

        <SalesInvoiceTable
          config={config}
          status={status}
          items={data?.items ?? []}
          error={error}
          onRetry={retry}
          onCancelInvoice={cancelInvoice}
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
