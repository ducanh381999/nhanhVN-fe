"use client";

/**
 * OrderQuickFilterBar: the quick filters of SCR-034 and the split button "Lọc" (BR-115, BR-116,
 * BR-122; AC-023-15..23). Ngày tạo, Cửa hàng, ID, Trạng thái, Khách hàng and Sản phẩm are drafted
 * here and applied together by "Lọc" from page 1. Hãng vận chuyển and Mã vận đơn are disabled until O3
 * and are never part of the values. The store is a draft until "Lọc"; when the shared store value
 * (header selector) changes, the draft follows it. The chevron of "Lọc" opens the advanced drawer
 * (SCR-035) through `onOpenDrawer`; without it the chevron is shown but disabled. The bar and the drawer
 * are one filter state (BR-116): when the applied filters change, whoever changed them, the draft shows
 * them (AC-023-29: the drawer's "Lọc" and "Xóa bộ lọc" are mirrored here).
 */
import React, { useId, useState } from "react";
import { ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { inputClasses } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { useDepotFilter } from "@/features/depot-filter/useDepotFilter";
import { DateRangeField } from "@/features/sales-documents/DateRangeField";
import {
  normalizeQuickValues,
  quickValuesOf,
  validateQuickValues,
  type OrderFilterState,
  type OrderQuickErrors,
  type OrderQuickValues,
} from "./order-filter-state";
import { NativeSelect, StatusSelect } from "./StatusSelect";
import type { OrderStatusItem } from "./types";

const UNSUPPORTED = "Chưa hỗ trợ";
const ALL_STORES = "Tất cả cửa hàng";

export interface OrderStatusCatalogue {
  load: "loading" | "success" | "error";
  items: readonly OrderStatusItem[];
  retry: () => void;
}

export interface OrderQuickFilterBarProps {
  /** The applied filters; the bar starts its draft from them. */
  applied: OrderFilterState;
  statuses: OrderStatusCatalogue;
  /** Applies validated, trimmed values; the list goes back to page 1. */
  onApply: (values: OrderQuickValues) => void;
  /** Opens the advanced drawer. Without it the chevron of "Lọc" is shown but disabled. */
  onOpenDrawer?: () => void;
}

const FIELD = "flex min-w-0 flex-col gap-1";
const CAPTION = "text-sm font-medium text-text-2";

export function OrderQuickFilterBar({ applied, statuses, onApply, onOpenDrawer }: OrderQuickFilterBarProps) {
  const { depotId, depots, status: depotsLoad } = useDepotFilter();
  const [draft, setDraft] = useState<OrderQuickValues>(() => quickValuesOf(applied, depotId));
  const [errors, setErrors] = useState<OrderQuickErrors>({});
  // The shared store value changed (the header selector, or "Lọc" itself): the draft shows it.
  const [seenDepotId, setSeenDepotId] = useState(depotId);
  if (depotId !== seenDepotId) {
    setSeenDepotId(depotId);
    setDraft({ ...draft, depotId });
  }
  // The applied filters changed (this bar's "Lọc", or the drawer's "Lọc" or "Xóa bộ lọc"): the draft
  // starts again from them. The bar is not remounted, so the chevron keeps the focus the drawer returns to.
  const [seenApplied, setSeenApplied] = useState(applied);
  if (applied !== seenApplied) {
    setSeenApplied(applied);
    setDraft(quickValuesOf(applied, depotId));
    setErrors({});
  }

  const storeId = useId();
  const numberId = useId();
  const numberErrorId = useId();
  const statusId = useId();
  const statusNoteId = useId();
  const customerId = useId();
  const productId = useId();
  const carrierId = useId();
  const trackingId = useId();

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const next = normalizeQuickValues(draft);
    const found = validateQuickValues(next);
    setErrors(found);
    if (found.number || found.range) return;
    setDraft(next);
    onApply(next);
  }

  const storeOptions = [{ value: "", label: ALL_STORES }, ...depots.map((d) => ({ value: d.id, label: d.name }))];

  return (
    <form role="search" aria-label="Bộ lọc nhanh" className="flex flex-wrap items-start gap-3" onSubmit={submit}>
      <DateRangeField
        label="Ngày tạo"
        value={{ from: draft.from, to: draft.to }}
        error={errors.range}
        onChange={(range) => setDraft({ ...draft, ...range })}
      />

      <div className={`${FIELD} w-48`}>
        <label htmlFor={storeId} className={CAPTION}>
          Cửa hàng
        </label>
        <Select
          id={storeId}
          options={storeOptions}
          value={draft.depotId ?? ""}
          disabled={depotsLoad === "loading"}
          onChange={(v) => setDraft({ ...draft, depotId: (v as string) === "" ? null : (v as string) })}
        />
      </div>

      <div className={`${FIELD} w-36`}>
        <label htmlFor={numberId} className={CAPTION}>
          ID
        </label>
        <input
          id={numberId}
          type="text"
          inputMode="numeric"
          autoComplete="off"
          maxLength={19}
          value={draft.number}
          aria-invalid={errors.number ? true : undefined}
          aria-describedby={errors.number ? numberErrorId : undefined}
          className={inputClasses("md")}
          onChange={(e) => setDraft({ ...draft, number: e.target.value })}
        />
        {errors.number && (
          <p id={numberErrorId} role="alert" className="text-sm text-danger">
            {errors.number}
          </p>
        )}
      </div>

      <div className={`${FIELD} w-52`}>
        <label htmlFor={statusId} className={CAPTION}>
          Trạng thái
        </label>
        <StatusSelect
          id={statusId}
          value={draft.status}
          load={statuses.load}
          items={statuses.items}
          aria-describedby={statuses.load === "error" ? statusNoteId : undefined}
          onChange={(status) => setDraft({ ...draft, status })}
        />
        {statuses.load === "error" && (
          <p id={statusNoteId} className="text-sm text-danger">
            Không tải được danh sách trạng thái.{" "}
            <button type="button" className="underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" onClick={statuses.retry}>
              Tải lại trạng thái
            </button>
          </p>
        )}
      </div>

      <div className={`${FIELD} w-48`}>
        <label htmlFor={customerId} className={CAPTION}>
          Khách hàng
        </label>
        <input
          id={customerId}
          type="text"
          maxLength={100}
          autoComplete="off"
          value={draft.customer}
          className={inputClasses("md")}
          onChange={(e) => setDraft({ ...draft, customer: e.target.value })}
        />
      </div>

      <div className={`${FIELD} w-48`}>
        <label htmlFor={productId} className={CAPTION}>
          Sản phẩm
        </label>
        <input
          id={productId}
          type="text"
          maxLength={100}
          autoComplete="off"
          value={draft.product}
          className={inputClasses("md")}
          onChange={(e) => setDraft({ ...draft, product: e.target.value })}
        />
      </div>

      {/* Data fields of O3 (BR-122): visible, disabled with the hint, never sent. */}
      <div className={`${FIELD} w-48`}>
        <label htmlFor={carrierId} className={CAPTION}>
          Hãng vận chuyển
        </label>
        <NativeSelect id={carrierId} disabled title={UNSUPPORTED} value="" onChange={() => {}}>
          <option value="" />
        </NativeSelect>
      </div>
      <div className={`${FIELD} w-48`}>
        <label htmlFor={trackingId} className={CAPTION}>
          Mã vận đơn
        </label>
        <input id={trackingId} type="text" disabled title={UNSUPPORTED} value="" readOnly className={inputClasses("md")} />
      </div>

      {/* Split button: the main part applies the quick filters, the chevron opens the drawer. */}
      <div className="mt-6 flex">
        <Button type="submit" variant="primary" className="rounded-r-none">
          Lọc
        </Button>
        <Button
          type="button"
          variant="primary"
          className="rounded-l-none border-l border-accent-text/30 px-2"
          aria-label="Bộ lọc nâng cao"
          title={onOpenDrawer ? undefined : UNSUPPORTED}
          disabled={!onOpenDrawer}
          onClick={onOpenDrawer}
        >
          <ChevronDown aria-hidden="true" strokeWidth={1.5} className="size-4" />
        </Button>
      </div>
    </form>
  );
}
