"use client";

/**
 * OrderFilterDrawer: SCR-035, the advanced filter of the order list (REQ-023 BR-116, BR-147, BR-148;
 * technical-design §26.5 "Drawer"; AC-023-25..54). It opens from the chevron of "Lọc" on the shared
 * `DrawerFrame` (ADR-037 D-2), always on "Tất cả bộ lọc", with the 49 fields in four columns and a star
 * beside each. The second tab, "Bộ lọc hay dùng", draws the starred fields in the order of marking.
 *
 * - One draft, two tabs: both tabs draw a field with the same component from the same draft, so a value
 *   typed on one tab shows on the other. Nothing reaches the list until "Lọc"; closing (icon or Esc)
 *   drops the draft, because the drawer is mounted only while open and the next opening starts from the
 *   last applied values (the shared store value included).
 * - "Lọc" checks every range. On a wrong value it shows the message at the field, opens "Tất cả bộ lọc"
 *   if the field is not on the tab in view, and stays open (AC-023-31). Otherwise the caller applies the
 *   state from page 1 and closes.
 * - "Xóa bộ lọc" clears both tabs and the store, restores Ngày tạo, applies at once and stays open
 *   (ASSUMPTION A-5). The tab in view and the stars are kept.
 * - A star changes at once and is saved by `useFilterFavorites`; a failure restores that star only and
 *   shows a message with a retry. If the favorites cannot be read, the first tab still filters, every
 *   star is disabled, and the second tab says so with a retry.
 */
import React, { useId, useRef, useState } from "react";
import { Search, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { ApiClient } from "@/lib/api/client";
import { useApiResource } from "@/lib/api/use-api-resource";
import { useDepotFilter } from "@/features/depot-filter/useDepotFilter";
import { DrawerFrame } from "@/features/sales-documents/DrawerFrame";
import {
  listCategoryOptions,
  listCustomerTagOptions,
  type ReferenceOption,
} from "@/features/sales-documents/sales-invoices-api";
import { FavoriteStar } from "./FavoriteStar";
import {
  ERROR_FIELD,
  FILTER_COLUMNS,
  fieldOfKey,
  fieldsOfColumn,
  type OrderFilterField,
} from "./order-filter-fields";
import {
  defaultFilterState,
  drawerDraftOf,
  filtersFromDraft,
  normalizeDrawerDraft,
  validateDrawerDraft,
  type OrderDrawerErrors,
  type OrderFilterState,
} from "./order-filter-state";
import { OrderFilterFieldControl, type OrderFilterFieldData, type SetDraft } from "./OrderFilterFieldControl";
import type { OrderStatusCatalogue } from "./OrderQuickFilterBar";
import { listSalesChannels } from "./orders-api";
import { useFilterFavorites } from "./useFilterFavorites";

export interface OrderFilterDrawerProps {
  /** The last applied filters: the draft starts from them. */
  applied: OrderFilterState;
  /** The shared store value, null for "Tất cả cửa hàng". */
  depotId: string | null;
  /** The 18 statuses of EP-027, already requested by the page. */
  statuses: OrderStatusCatalogue;
  /** "Lọc": a checked state and the store to hand over; the caller applies them from page 1 and closes. */
  onApply: (filters: OrderFilterState, depotId: string | null) => void;
  /** "Xóa bộ lọc": the caller resets the filters and the store from page 1; the drawer stays open. */
  onClear: () => void;
  /** Close icon or Escape: the draft is dropped. */
  onClose: () => void;
}

type DrawerTab = "all" | "favorites";

const TABS: readonly { key: DrawerTab; label: string }[] = [
  { key: "all", label: "Tất cả bộ lọc" },
  { key: "favorites", label: "Bộ lọc hay dùng" },
];

const TAB_BASE = "px-3 py-2 text-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
const TAB_ON = "-mb-px border-b-2 border-accent font-medium text-text";
const TAB_OFF = "text-text-2 hover:text-text";
const GRID = "grid grid-cols-1 items-start gap-x-6 gap-y-4 sm:grid-cols-2 xl:grid-cols-4";
const LINK_BUTTON = "underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

/** EP-028 as the options of Kênh bán. */
async function loadChannelOptions(client: ApiClient): Promise<ReferenceOption[]> {
  const res = await listSalesChannels(client);
  return res.items.map((c) => ({ id: c.id, name: c.name }));
}

export function OrderFilterDrawer({ applied, depotId, statuses, onApply, onClear, onClose }: OrderFilterDrawerProps) {
  const uid = useId();
  const { depots, status: depotsStatus } = useDepotFilter();
  const categories = useApiResource<ReferenceOption[]>(listCategoryOptions, "order-drawer-categories");
  const customerTags = useApiResource<ReferenceOption[]>(listCustomerTagOptions, "order-drawer-customer-tags");
  const channels = useApiResource<ReferenceOption[]>(loadChannelOptions, "order-drawer-channels");
  const favorites = useFilterFavorites();

  const [draft, setDraft] = useState(() => drawerDraftOf(applied, depotId));
  const [errors, setErrors] = useState<OrderDrawerErrors>({});
  // The drawer always opens on the first tab (BR-148, AC-023-51).
  const [tab, setTab] = useState<DrawerTab>("all");
  const tabButtons = useRef<Record<DrawerTab, HTMLButtonElement | null>>({ all: null, favorites: null });

  const set: SetDraft = (key, value) => setDraft((d) => ({ ...d, [key]: value }));

  const data: OrderFilterFieldData = {
    statuses,
    stores: { status: depotsStatus, items: depots },
    channels: { status: channels.status, items: channels.data ?? [] },
    categories: { status: categories.status, items: categories.data ?? [] },
    customerTags: { status: customerTags.status, items: customerTags.data ?? [] },
  };

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const next = normalizeDrawerDraft(draft);
    const found = validateDrawerDraft(next);
    setErrors(found);
    const failing = (Object.keys(found) as (keyof OrderDrawerErrors)[]).map((k) => ERROR_FIELD[k]);
    if (failing.length > 0) {
      // A field that is not starred is drawn on the first tab only, so the message would not be seen.
      if (tab === "favorites" && failing.some((key) => !favorites.isMarked(key))) setTab("all");
      return;
    }
    const { filters, depotId: store } = filtersFromDraft(next);
    onApply(filters, store);
  }

  function clear() {
    setDraft(drawerDraftOf(defaultFilterState(), null));
    setErrors({});
    onClear();
  }

  const tabId = (key: DrawerTab) => `${uid}-tab-${key}`;
  const panelId = `${uid}-panel`;

  /** WAI-ARIA tabs: arrows move between the two (wrapping), Home and End jump; focus follows selection. */
  function onTabKeyDown(e: React.KeyboardEvent<HTMLButtonElement>, key: DrawerTab) {
    const index = TABS.findIndex((t) => t.key === key);
    let target: number;
    if (e.key === "ArrowRight") target = (index + 1) % TABS.length;
    else if (e.key === "ArrowLeft") target = (index + TABS.length - 1) % TABS.length;
    else if (e.key === "Home") target = 0;
    else if (e.key === "End") target = TABS.length - 1;
    else return;
    e.preventDefault();
    const next = TABS[target].key;
    setTab(next);
    tabButtons.current[next]?.focus();
  }

  function renderRow(field: OrderFilterField) {
    const marked = favorites.isMarked(field.key);
    return (
      <li key={field.key} data-field={field.key} className="flex items-start gap-1">
        {/* The label above a control is 24 px high; the star is centred on the 36 px control. */}
        <div className="mt-6 flex h-row shrink-0 items-center">
          <FavoriteStar
            label={field.label}
            marked={marked}
            unavailable={favorites.load !== "success"}
            unsupported={field.support === "disabled" && !marked}
            busy={favorites.isBusy(field.key)}
            onToggle={() => {
              favorites.toggle(field.key);
              // An unmarked field leaves this tab and takes its star, and the focus, with it.
              if (tab === "favorites" && marked) tabButtons.current.favorites?.focus();
            }}
          />
        </div>
        <div className="min-w-0 flex-1">
          <OrderFilterFieldControl field={field} id={`${uid}-${tab}-${field.key}`} draft={draft} set={set} errors={errors} data={data} />
        </div>
      </li>
    );
  }

  const markedFields = favorites.keys
    .map((key) => fieldOfKey(key))
    .filter((field): field is OrderFilterField => field !== undefined);

  return (
    <DrawerFrame
      title="Bộ lọc nâng cao"
      widthClass="max-w-7xl"
      onClose={onClose}
      onSubmit={submit}
      footer={
        <>
          <Button type="submit" leftIcon={<Search aria-hidden="true" strokeWidth={1.5} className="size-4" />}>
            Lọc
          </Button>
          <Button
            type="button"
            variant="secondary"
            leftIcon={<X aria-hidden="true" strokeWidth={1.5} className="size-4" />}
            onClick={clear}
          >
            Xóa bộ lọc
          </Button>
        </>
      }
    >
      <div role="tablist" aria-label="Loại bộ lọc" className="sticky top-0 z-10 flex gap-1 border-b border-line bg-surface-card">
        {TABS.map((t) => {
          const selected = t.key === tab;
          return (
            <button
              key={t.key}
              ref={(el) => {
                tabButtons.current[t.key] = el;
              }}
              type="button"
              role="tab"
              id={tabId(t.key)}
              aria-selected={selected}
              aria-controls={selected ? panelId : undefined}
              tabIndex={selected ? 0 : -1}
              className={`${TAB_BASE} ${selected ? TAB_ON : TAB_OFF}`}
              onClick={() => setTab(t.key)}
              onKeyDown={(e) => onTabKeyDown(e, t.key)}
            >
              {t.label}
            </button>
          );
        })}
      </div>

      {favorites.failures.length > 0 && (
        <div role="alert" className="mt-4 flex flex-col gap-2 rounded-control border border-danger bg-danger-tint px-3 py-2 text-sm text-danger">
          {favorites.failures.map((failure) => {
            const label = fieldOfKey(failure.key)?.label ?? failure.key;
            return (
              <p key={failure.key} className="flex flex-wrap items-center gap-2">
                <span>
                  {failure.change === "mark" ? "Không đánh dấu được" : "Không bỏ đánh dấu được"} bộ lọc hay dùng: {label}.
                </span>
                <button type="button" aria-label={`Thử lại: ${label}`} className={LINK_BUTTON} onClick={() => favorites.retry(failure.key)}>
                  Thử lại
                </button>
              </p>
            );
          })}
        </div>
      )}

      <div role="tabpanel" id={panelId} aria-labelledby={tabId(tab)} className="pt-5">
        {tab === "all" ? (
          <div className={GRID}>
            {FILTER_COLUMNS.map((column) => (
              <ul key={column} data-column={column} className="flex min-w-0 flex-col gap-4">
                {fieldsOfColumn(column).map(renderRow)}
              </ul>
            ))}
          </div>
        ) : (
          <>
            {favorites.load === "loading" && (
              <p role="status" className="text-base text-text-2">
                Đang tải bộ lọc hay dùng…
              </p>
            )}
            {favorites.load === "error" && (
              <p role="alert" className="text-base text-danger">
                Không tải được danh sách bộ lọc hay dùng.{" "}
                <button type="button" className={LINK_BUTTON} onClick={favorites.retryLoad}>
                  Tải lại bộ lọc hay dùng
                </button>
              </p>
            )}
            {favorites.load === "success" && markedFields.length === 0 && (
              <p className="text-base text-text-2">
                Chưa có bộ lọc nào được đánh dấu. Nhấn ngôi sao cạnh một bộ lọc ở tab “Tất cả bộ lọc” để đánh dấu, bộ lọc đó sẽ hiện ở đây.
              </p>
            )}
            {favorites.load === "success" && markedFields.length > 0 && <ul className={GRID}>{markedFields.map(renderRow)}</ul>}
          </>
        )}
      </div>
    </DrawerFrame>
  );
}
