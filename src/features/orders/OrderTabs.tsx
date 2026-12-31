"use client";

/**
 * OrderTabs: the nine tabs of SCR-034 in the order of BR-113, with the badges of BR-114.
 * "Xác nhận", "In & đóng gói", "Đang chuyển" and "Cần xử lý" each stand for one status group of
 * ADR-022 and are sent as `statusGroup`; the other four are disabled with "Chưa hỗ trợ". The badge
 * shows the number of orders of that group for the store (red on "Cần xử lý", blue on the others),
 * and is hidden at 0 and on "Tất cả". Arrow keys, Home and End move between the usable tabs.
 * AC-023-6, 11, 13, 77.
 */
import React, { useRef } from "react";
import { formatQty, toNumber } from "@/lib/format/number";
import type { OrderStatusGroup, OrderTabCounts } from "./types";

const UNSUPPORTED = "Chưa hỗ trợ";

export type OrderTabKey =
  | "all"
  | "confirmPayment"
  | "processing"
  | "warehouse"
  | "shipping"
  | "stockPending"
  | "payment"
  | "complaint"
  | "gh1p";

interface OrderTabDef {
  key: OrderTabKey;
  label: string;
  disabled?: boolean;
}

/** BR-113: the order of the strip. */
export const ORDER_TABS: readonly OrderTabDef[] = [
  { key: "all", label: "Tất cả" },
  { key: "confirmPayment", label: "Xác nhận thanh toán", disabled: true },
  { key: "processing", label: "Xác nhận" },
  { key: "warehouse", label: "In & đóng gói" },
  { key: "shipping", label: "Đang chuyển" },
  { key: "stockPending", label: "Cần xử lý" },
  { key: "payment", label: "Thanh toán", disabled: true },
  { key: "complaint", label: "Khiếu nại", disabled: true },
  { key: "gh1p", label: "GH1P", disabled: true },
];

/** The tabs that have a badge, and so a group of `OrderTabCounts`. */
type BadgeGroup = keyof OrderTabCounts;

function badgeGroupOf(key: OrderTabKey): BadgeGroup | null {
  return key === "processing" || key === "warehouse" || key === "shipping" || key === "stockPending" ? key : null;
}

/** The `statusGroup` an active tab sends; null on "Tất cả" (and on the disabled tabs, which never become active). */
export function statusGroupOfTab(key: OrderTabKey): OrderStatusGroup | null {
  return badgeGroupOf(key);
}

export interface OrderTabsProps {
  active: OrderTabKey;
  /** From the last successful list answer; null shows no badge. */
  counts: OrderTabCounts | null;
  onSelect: (key: OrderTabKey) => void;
  /** Accessible name of the tab strip. */
  label: string;
  tabId: (key: OrderTabKey) => string;
  /** Id of the panel the active tab controls. */
  panelId: string;
}

const TAB_BASE = "px-3 py-2 text-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
const TAB_ON = "-mb-px border-b-2 border-accent font-medium text-text";
const TAB_OFF = "text-text-2 hover:text-text";
const TAB_DISABLED = "text-text-3 disabled:cursor-not-allowed";

export function OrderTabs({ active, counts, onSelect, label, tabId, panelId }: OrderTabsProps) {
  const buttons = useRef(new Map<OrderTabKey, HTMLButtonElement>());
  const usable = ORDER_TABS.filter((t) => !t.disabled);

  /** WAI-ARIA tabs: arrows move between the usable tabs (wrapping), Home and End jump to the ends; focus follows selection. */
  function onKeyDown(e: React.KeyboardEvent<HTMLButtonElement>, key: OrderTabKey) {
    const index = usable.findIndex((t) => t.key === key);
    const last = usable.length - 1;
    let target: number;
    if (e.key === "ArrowRight") target = index === last ? 0 : index + 1;
    else if (e.key === "ArrowLeft") target = index === 0 ? last : index - 1;
    else if (e.key === "Home") target = 0;
    else if (e.key === "End") target = last;
    else return;
    e.preventDefault();
    const next = usable[target];
    onSelect(next.key);
    buttons.current.get(next.key)?.focus();
  }

  return (
    <div role="tablist" aria-label={label} className="flex flex-wrap items-center gap-1">
      {ORDER_TABS.map((tab) => {
        const selected = tab.key === active;
        const group = badgeGroupOf(tab.key);
        const count = group && counts ? toNumber(counts[group]) : 0;
        return (
          <button
            key={tab.key}
            ref={(el) => {
              if (el) buttons.current.set(tab.key, el);
              else buttons.current.delete(tab.key);
            }}
            type="button"
            role="tab"
            id={tabId(tab.key)}
            aria-selected={selected}
            aria-controls={selected ? panelId : undefined}
            tabIndex={selected ? 0 : -1}
            disabled={tab.disabled}
            title={tab.disabled ? UNSUPPORTED : undefined}
            // The name says what the badge counts; it still contains the visible text (WCAG 2.5.3).
            aria-label={count > 0 ? `${tab.label} ${formatQty(count)} đơn` : undefined}
            className={`${TAB_BASE} ${selected ? TAB_ON : tab.disabled ? TAB_DISABLED : TAB_OFF}`}
            onClick={() => onSelect(tab.key)}
            onKeyDown={(e) => onKeyDown(e, tab.key)}
          >
            {tab.label}
            {count > 0 && (
              <span
                className={`ml-1.5 inline-flex min-w-5 items-center justify-center rounded-full px-1.5 text-xs font-medium tabular-nums ${
                  group === "stockPending" ? "bg-danger text-white" : "bg-accent text-accent-text"
                }`}
              >
                {formatQty(count)}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
