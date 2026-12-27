"use client";

/**
 * SalesInvoiceListScreen: the invoice list (SCR-029) of one sales channel (ADR-030).
 * EP-057, AC-021-1..26, AC-021-37. The channel arrives as a prop; nothing here names a channel.
 * The differences between channels (tabs, empty banner, disabled controls, kept state) come from
 * optional keys of the setting; absent keys give the default list (technical-design §25.6).
 */
import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ChevronDown } from "lucide-react";
import { Button, buttonClasses } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { PageContainer } from "@/components/layout/page-container";
import { useCurrentUser } from "@/features/auth/useCurrentUser";
import { useApiClient } from "@/lib/api/use-api-client";
import { useApiResource } from "@/lib/api/use-api-resource";
import { useDepotFilter } from "@/features/depot-filter/useDepotFilter";
import { RangePagination } from "@/features/suppliers/RangePagination";
import type { ListTab, SalesChannelConfig } from "./channel";
import { FilterDrawer } from "./FilterDrawer";
import type { FilterableChannelConfig } from "./filter-fields";
import { defaultFilterState, PAGE_SIZE, toListQuery, type SalesInvoiceFilterState } from "./filter-state";
import { dropKeptListState, keepListState, peekKeptListState } from "./list-state-memory";
import { QuickFilterBar } from "./QuickFilterBar";
import { cancelSalesInvoice, listSalesInvoices } from "./sales-invoices-api";
import { SalesInvoiceTable } from "./SalesInvoiceTable";
import { toNumber } from "@/lib/format/number";
import type { SalesInvoice, SalesInvoiceListPage } from "./types";

/** The tabs of a setting without `tabs`: the two built tabs, the second one not usable yet. */
function tabsOf(config: SalesChannelConfig): ListTab[] {
  return (
    config.tabs ?? [
      { key: "all", label: config.labels.tabAll },
      { key: "confirm-payment", label: config.labels.tabConfirmPayment, disabled: true },
    ]
  );
}

export function SalesInvoiceListScreen({ config }: { config: FilterableChannelConfig }) {
  return config.keepListState ? <KeptStateGate config={config} /> : <ListBody config={config} userId={null} />;
}

/** The kept state belongs to a user, so the list waits for the user (success or failure) before it starts. */
function KeptStateGate({ config }: { config: FilterableChannelConfig }) {
  const { user, error } = useCurrentUser();
  if (!user && !error) {
    return (
      <PageContainer title={config.labels.title}>
        <Skeleton className="h-10 w-full" />
      </PageContainer>
    );
  }
  return <ListBody config={config} userId={user?.id ?? null} />;
}

function ListBody({ config, userId }: { config: FilterableChannelConfig; userId: string | null }) {
  const { labels } = config;
  const tabs = tabsOf(config);
  const { depotId, setDepotId } = useDepotFilter();
  const [drawerOpen, setDrawerOpen] = useState(false);
  // Kept state of this user (ADR-033 D-4): read when the list opens, dropped once it is on screen.
  const [restored] = useState(() => (config.keepListState ? peekKeptListState(config.channel, userId) : null));
  useEffect(() => {
    if (config.keepListState) dropKeptListState(config.channel);
  }, [config.keepListState, config.channel]);
  // The quick bar keeps its own draft; a new key makes it start again from the applied values
  // after the drawer changed them (AC-021-34, -35). A quick-bar apply does not change it.
  const [barKey, setBarKey] = useState(0);
  const [filters, setFilters] = useState<SalesInvoiceFilterState>(() => restored?.filters ?? defaultFilterState());
  const [page, setPage] = useState(restored?.page ?? 1);
  const [tabKey, setTabKey] = useState(() => {
    const found = tabs.find((t) => t.key === restored?.tabKey && !t.disabled);
    return (found ?? tabs.find((t) => !t.disabled) ?? tabs[0]).key;
  });
  const activeTab = tabs.find((t) => t.key === tabKey) ?? tabs[0];
  // The characteristic is read from the active tab; it is not part of the filter state, so
  // "Xóa bộ lọc" keeps it (AC-022-28) and a tab switch keeps the applied filters (AC-022-11).
  const characteristic = activeTab.characteristic;
  // Back to page 1 when the store changes (previous-value pattern, as in the product list).
  const [prevDepotId, setPrevDepotId] = useState(depotId);
  if (depotId !== prevDepotId) {
    setPrevDepotId(depotId);
    setPage(1);
  }

  // Pressing "Lọc" again with the same values reloads the list.
  const [revision, setRevision] = useState(0);

  const key = JSON.stringify({ channel: config.channel, filters, depotId, page, revision, characteristic });
  const { status, data, error, retry } = useApiResource<SalesInvoiceListPage>(
    (client) => listSalesInvoices(client, toListQuery(config, filters, depotId, page, characteristic)),
    key,
  );

  // EP-063. A rejection (404, 409, 5xx) goes back to the table, which shows its message in the dialog.
  const client = useApiClient();
  const cancelInvoice = useCallback(
    async (invoice: SalesInvoice) => {
      await cancelSalesInvoice(client, invoice.id, config.channel);
      retry();
    },
    [client, retry, config.channel],
  );

  // A cancel can empty the last page (an invoice leaves "Có công nợ"): go to the last page that has rows (D17-4).
  const loadedTotal = status === "success" && data ? toNumber(data.totalCount) : 0;
  const lastPage = Math.ceil(loadedTotal / PAGE_SIZE);
  if (status === "success" && data && page > 1 && data.items.length === 0 && loadedTotal > 0 && lastPage < page) {
    setPage(lastPage);
  }

  function apply(next: SalesInvoiceFilterState) {
    setFilters(next);
    setPage(1);
    setRevision((r) => r + 1);
  }

  function selectTab(tab: ListTab) {
    if (tab.disabled || tab.key === tabKey) return;
    setTabKey(tab.key);
    setPage(1);
  }

  // Remember tab, applied filters and page when the user leaves for the create screen.
  function rememberListState() {
    if (config.keepListState && userId) {
      keepListState(config.channel, { userId, tabKey, filters, page });
    }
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

  const createEnabled = config.createEnabled !== false;

  return (
    <PageContainer
      title={labels.title}
      actions={
        <>
          <Button variant="secondary" disabled title={labels.unsupported}>
            {labels.actions}
          </Button>
          <div className="flex">
            {createEnabled ? (
              <Link
                href={`${config.routeBase}/new`}
                className={buttonClasses("primary", undefined, config.createMenu ? "rounded-r-none" : undefined)}
                onClick={rememberListState}
              >
                {labels.addNew}
              </Link>
            ) : (
              <Button
                variant="primary"
                disabled
                title={labels.unsupported}
                className={config.createMenu ? "rounded-r-none" : undefined}
              >
                {labels.addNew}
              </Button>
            )}
            {config.createMenu && (
              <Button
                type="button"
                variant="primary"
                className="rounded-l-none border-l border-accent-text/30 px-2"
                aria-label={`${labels.addNew} (${labels.unsupported})`}
                title={labels.unsupported}
                disabled
              >
                <ChevronDown aria-hidden="true" strokeWidth={1.5} className="size-4" />
              </Button>
            )}
          </div>
        </>
      }
    >
      <div role="tablist" aria-label={labels.title} className="flex gap-1 border-b border-line">
        {tabs.map((tab) => {
          const active = tab.key === activeTab.key;
          return (
            <button
              key={tab.key}
              type="button"
              role="tab"
              id={`sales-tab-${tab.key}`}
              aria-selected={active}
              aria-controls={active ? "sales-tabpanel" : undefined}
              disabled={tab.disabled}
              title={tab.disabled ? labels.unsupported : undefined}
              className={
                active
                  ? "-mb-px border-b-2 border-accent px-3 py-2 text-base font-medium text-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  : tab.disabled
                    ? "px-3 py-2 text-base text-text-3 disabled:cursor-not-allowed"
                    : "px-3 py-2 text-base text-text-2 hover:text-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              }
              onClick={() => selectTab(tab)}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      <div
        id="sales-tabpanel"
        role="tabpanel"
        aria-labelledby={`sales-tab-${activeTab.key}`}
        className="flex flex-col gap-4"
      >
        <div ref={barRef}>
          <QuickFilterBar
            key={barKey}
            config={config}
            applied={filters}
            onApply={apply}
            onOpenDrawer={config.filterFields?.length ? () => setDrawerOpen(true) : undefined}
            characteristic={characteristic}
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
