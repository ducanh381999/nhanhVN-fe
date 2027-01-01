"use client";

/**
 * OrderListScreen: the order list SCR-034 at Đơn hàng > Danh sách đơn hàng (REQ-023 phase O1,
 * technical-design §26.5 "Page"). EP-025 for the page and the tab badges, EP-027 for the status
 * select. Channel strip, nine tabs with badges, quick filters, sort on ID, paging of 50, the
 * dashboard link (BR-129), and the advanced filter drawer SCR-035 opened by the chevron of "Lọc"
 * (T-367). The quick bar and the drawer edit one applied filter state (BR-116).
 * AC-023-1..13, 15..24, 25..54, 55..57, 72, 73, 77.
 *
 * Phase O2: the status menu of a row opens `OrderStatusDialog`; after a change the same page is loaded
 * again, with its badges and tags (AC-023-14, 82).
 *
 * Nothing about the filters goes into the URL: a name or a phone typed in a filter must not reach the
 * address bar or the history.
 */
import React, { useEffect, useId, useState } from "react";
import { ChevronDown, Columns3, Pencil, Printer, Save } from "lucide-react";
import { PageContainer } from "@/components/layout/page-container";
import { Button } from "@/components/ui/button";
import { IconButton } from "@/components/ui/icon-button";
import { SkeletonRows } from "@/components/ui/skeleton";
import { useDepotFilter } from "@/features/depot-filter/useDepotFilter";
import { RangePagination } from "@/features/suppliers/RangePagination";
import { toNumber } from "@/lib/format/number";
import { useApiResource } from "@/lib/api/use-api-resource";
import { ChannelStrip } from "./ChannelStrip";
import { OrderFilterDrawer } from "./OrderFilterDrawer";
import { OrderQuickFilterBar, type OrderStatusCatalogue } from "./OrderQuickFilterBar";
import { OrderStatusDialog } from "./OrderStatusDialog";
import { OrderTable } from "./OrderTable";
import { ORDER_TABS, OrderTabs, statusGroupOfTab, type OrderTabKey } from "./OrderTabs";
import {
  applyQuickValues,
  defaultFilterState,
  PAGE_SIZE,
  toOrderQuery,
  type OrderFilterState,
  type OrderQuickValues,
} from "./order-filter-state";
import { listOrders, listOrderStatuses } from "./orders-api";
import type {
  OrderListItem,
  OrderListPage,
  OrderNextStatus,
  OrderSort,
  OrderStatusListResponse,
  OrderTabCounts,
} from "./types";

const UNSUPPORTED = "Chưa hỗ trợ";
const TITLE = "Danh sách đơn hàng";
const BREADCRUMBS = [{ label: "Đơn hàng" }, { label: TITLE }];

export interface OrderListScreenProps {
  /** `status` of the link (BR-129), already checked by the page against the 18 codes. */
  initialStatus?: number;
  /** `depotId` of the link, already checked by the page as a uuid. */
  initialDepotId?: string;
}

/**
 * The store of a link is applied through the shared store value once the store list is known: the
 * provider rejects an unknown id only after the list has loaded. If the list cannot be loaded, the id
 * is applied as it is. Returns true when nothing is left to apply, so the first list request is made
 * with the right store and no unfiltered list flashes (technical-design §26.5).
 */
function useLinkedStore(linkedDepotId: string | undefined): boolean {
  const { setDepotId, status } = useDepotFilter();
  const [applied, setApplied] = useState(linkedDepotId === undefined);
  useEffect(() => {
    if (applied || linkedDepotId === undefined || status === "loading") return;
    setDepotId(linkedDepotId);
    // One-shot hand-over to the shared store value: the screen opens once it has been asked.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setApplied(true);
  }, [applied, linkedDepotId, status, setDepotId]);
  return applied;
}

export function OrderListScreen({ initialStatus, initialDepotId }: OrderListScreenProps) {
  const storeReady = useLinkedStore(initialDepotId);
  if (!storeReady) {
    return (
      <PageContainer title={TITLE} breadcrumbs={BREADCRUMBS}>
        <SkeletonRows rows={3} />
      </PageContainer>
    );
  }
  return <OrderListBody initialStatus={initialStatus} />;
}

/** Next ID order: ascending, then descending, then ascending again (BR-117). */
function nextIdSort(sort: OrderSort): OrderSort {
  return sort === "number" ? "-number" : "number";
}

function OrderListBody({ initialStatus }: { initialStatus?: number }) {
  const { depotId, setDepotId } = useDepotFilter();
  const baseId = useId();
  const panelId = `${baseId}-panel`;
  const tabId = (key: OrderTabKey) => `${baseId}-tab-${key}`;

  const [filters, setFilters] = useState<OrderFilterState>(() => defaultFilterState(undefined, initialStatus));
  const [tab, setTab] = useState<OrderTabKey>("all");
  const [sort, setSort] = useState<OrderSort>("-createdAt");
  const [page, setPage] = useState(1);
  // Pressing "Lọc" again with the same values reloads the list.
  const [revision, setRevision] = useState(0);
  const [drawerOpen, setDrawerOpen] = useState(false);
  // The status change being confirmed. Held here, not in a row: a reload removes the rows.
  const [change, setChange] = useState<{ order: OrderListItem; target: OrderNextStatus } | null>(null);
  // Back to page 1 when the store changes, whoever changed it (previous-value pattern, as in the retail list).
  const [prevDepotId, setPrevDepotId] = useState(depotId);
  if (depotId !== prevDepotId) {
    setPrevDepotId(depotId);
    setPage(1);
  }

  const query = toOrderQuery({ filters, depotId, statusGroup: statusGroupOfTab(tab), sort, page });
  const { status, data, error, retry } = useApiResource<OrderListPage>(
    (client) => listOrders(client, query),
    JSON.stringify({ query, revision }),
  );
  const statuses = useApiResource<OrderStatusListResponse>((client) => listOrderStatuses(client), "order-statuses");
  const statusCatalogue: OrderStatusCatalogue = {
    load: statuses.status,
    items: statuses.data?.items ?? [],
    retry: statuses.retry,
  };

  // Badges: the counts of the last successful answer. They stay while the next page loads, so the tabs
  // do not jump, and go after a failed request or when the store changes (BR-114, §26.5).
  const [badges, setBadges] = useState<{ counts: OrderTabCounts; depotId: string | null } | null>(null);
  if (status === "success" && data && badges?.counts !== data.tabCounts) {
    setBadges({ counts: data.tabCounts, depotId });
  } else if (status === "error" && badges !== null) {
    setBadges(null);
  }
  const tabCounts = badges !== null && badges.depotId === depotId ? badges.counts : null;

  // A status change can empty the last page (the order leaves the tab or the filter): go to the last page
  // that has rows (the D17-4 pattern of the invoice list).
  if (status === "success" && data && page > 1 && data.items.length === 0) {
    const lastPage = Math.max(1, Math.ceil(toNumber(data.totalCount) / PAGE_SIZE));
    if (lastPage < page) setPage(lastPage);
  }

  function applyQuick(values: OrderQuickValues) {
    setDepotId(values.depotId);
    setFilters((f) => applyQuickValues(f, values));
    setPage(1);
    setRevision((r) => r + 1);
  }

  /** "Lọc" of the drawer: every value of both tabs, with the store, from page 1; the drawer closes. */
  function applyDrawer(next: OrderFilterState, nextDepotId: string | null) {
    setDepotId(nextDepotId);
    setFilters(next);
    setPage(1);
    setRevision((r) => r + 1);
    setDrawerOpen(false);
  }

  /**
   * "Xóa bộ lọc" of the drawer: every field, the store and Ngày tạo go back to their defaults at once
   * (ASSUMPTION A-5); the active tab, the sort and the stars stay, and the drawer stays open (BR-116).
   */
  function clearFilters() {
    setDepotId(null);
    setFilters(defaultFilterState());
    setPage(1);
    setRevision((r) => r + 1);
  }

  function selectTab(key: OrderTabKey) {
    if (key === tab || ORDER_TABS.find((t) => t.key === key)?.disabled) return;
    setTab(key);
    setPage(1);
  }

  function sortById() {
    setSort((s) => nextIdSort(s));
    setPage(1);
  }

  return (
    <PageContainer title={TITLE} breadcrumbs={BREADCRUMBS}>
      <ChannelStrip />

      <div className="flex items-center justify-between gap-2 border-b border-line">
        <OrderTabs
          active={tab}
          counts={tabCounts}
          label="Nhóm đơn hàng"
          tabId={tabId}
          panelId={panelId}
          onSelect={selectTab}
        />
        <IconButton
          variant="outline"
          disabled
          title={UNSUPPORTED}
          aria-label="Lưu chế độ xem"
          icon={<Save aria-hidden="true" strokeWidth={1.5} className="size-4" />}
        />
      </div>

      <div id={panelId} role="tabpanel" aria-labelledby={tabId(tab)} className="flex flex-col gap-4">
        <OrderQuickFilterBar
          applied={filters}
          statuses={statusCatalogue}
          onApply={applyQuick}
          onOpenDrawer={() => setDrawerOpen(true)}
        />

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex">
              <Button type="button" variant="primary" disabled title={UNSUPPORTED} className="rounded-r-none">
                Thêm mới
              </Button>
              <Button
                type="button"
                variant="primary"
                disabled
                title={UNSUPPORTED}
                aria-label={`Thêm mới (${UNSUPPORTED})`}
                className="rounded-l-none border-l border-accent-text/30 px-2"
              >
                <ChevronDown aria-hidden="true" strokeWidth={1.5} className="size-4" />
              </Button>
            </div>
            <Button type="button" variant="secondary" disabled title={UNSUPPORTED} aria-label="Chỉnh sửa">
              <Pencil aria-hidden="true" strokeWidth={1.5} className="size-4" />
              <ChevronDown aria-hidden="true" strokeWidth={1.5} className="size-4" />
            </Button>
            <Button
              type="button"
              variant="secondary"
              disabled
              title={UNSUPPORTED}
              rightIcon={<ChevronDown aria-hidden="true" strokeWidth={1.5} className="size-4" />}
            >
              Thao tác
            </Button>
            <Button
              type="button"
              variant="secondary"
              disabled
              title={UNSUPPORTED}
              leftIcon={<Printer aria-hidden="true" strokeWidth={1.5} className="size-4" />}
              rightIcon={<ChevronDown aria-hidden="true" strokeWidth={1.5} className="size-4" />}
            >
              In đơn
            </Button>
          </div>
          <div className="flex items-center gap-2">
            {status === "success" && data && (
              <RangePagination
                page={page}
                pageSize={PAGE_SIZE}
                totalCount={toNumber(data.totalCount)}
                onPageChange={setPage}
              />
            )}
            <IconButton
              variant="outline"
              disabled
              title={UNSUPPORTED}
              aria-label="Cài đặt cột"
              icon={<Columns3 aria-hidden="true" strokeWidth={1.5} className="size-4" />}
            />
          </div>
        </div>

        <OrderTable
          status={status}
          items={data?.items ?? []}
          error={error}
          onRetry={retry}
          sort={sort}
          onSortById={sortById}
          onChangeStatus={(order, target) => setChange({ order, target })}
        />
      </div>

      {change && (
        <OrderStatusDialog
          order={change.order}
          target={change.target}
          onReload={retry}
          onClose={() => setChange(null)}
        />
      )}

      {drawerOpen && (
        <OrderFilterDrawer
          applied={filters}
          depotId={depotId}
          statuses={statusCatalogue}
          onApply={applyDrawer}
          onClear={clearFilters}
          onClose={() => setDrawerOpen(false)}
        />
      )}
    </PageContainer>
  );
}
