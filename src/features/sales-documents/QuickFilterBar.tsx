"use client";

import React, { useId, useState } from "react";
import { ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { inputClasses } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { useDepotFilter } from "@/features/depot-filter/useDepotFilter";
import type { SalesChannelConfig } from "./channel";
import { DateRangeField } from "./DateRangeField";
import {
  normalizeFilters,
  validateFilters,
  type FilterErrors,
  type SalesInvoiceFilterState,
} from "./filter-state";

export interface QuickFilterBarProps {
  config: SalesChannelConfig;
  applied: SalesInvoiceFilterState;
  /** Applies a validated filter set; the list goes back to page 1. */
  onApply: (next: SalesInvoiceFilterState) => void;
  /** Opens the advanced drawer. Without it the arrow of "Lọc" is shown but disabled. */
  onOpenDrawer?: () => void;
  /** Characteristic of the active tab. With the setting's caption and options it shows the select, never empty. */
  characteristic?: string;
}

/**
 * Quick filters of the list. The store is the shared header selector state (BR-061); the other
 * fields are drafted here and applied together by "Lọc" (BR-063).
 */
export function QuickFilterBar({ config, applied, onApply, onOpenDrawer, characteristic }: QuickFilterBarProps) {
  const { labels } = config;
  const { depotId, setDepotId, depots, status: depotsStatus } = useDepotFilter();
  const [draft, setDraft] = useState<SalesInvoiceFilterState>(applied);
  const [errors, setErrors] = useState<FilterErrors>({});
  const numberId = useId();
  const numberErrorId = useId();
  const customerId = useId();
  const productId = useId();
  const characteristicId = useId();
  const characteristicLabel = labels.characteristic;

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const next = normalizeFilters(draft);
    const found = validateFilters(next);
    setErrors(found);
    if (found.number || found.range) return;
    setDraft(next);
    onApply(next);
  }

  const storeOptions = [
    { value: "", label: labels.allStores },
    ...depots.map((d) => ({ value: d.id, label: d.name })),
  ];
  const field = "flex min-w-0 flex-col gap-1";
  const caption = "text-sm font-medium text-text-2";

  return (
    <form role="search" aria-label="Bộ lọc nhanh" className="flex flex-wrap items-start gap-3" onSubmit={submit}>
      <div className={`${field} w-36`}>
        <label htmlFor={numberId} className={caption}>
          {labels.numberFilter}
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

      <div className={`${field} w-48`}>
        <span className={caption} aria-hidden="true">
          {labels.storeFilter}
        </span>
        <Select
          aria-label={labels.storeFilter}
          options={storeOptions}
          value={depotId ?? ""}
          disabled={depotsStatus === "loading"}
          onChange={(v) => setDepotId((v as string) === "" ? null : (v as string))}
        />
      </div>

      <DateRangeField
        label={labels.rangeLabel}
        value={{ from: draft.from, to: draft.to }}
        error={errors.range}
        onChange={(range) => setDraft({ ...draft, ...range })}
      />

      <div className={`${field} w-48`}>
        <label htmlFor={customerId} className={caption}>
          {labels.customerFilter}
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

      {config.showProductQuickFilter !== false && (
        <div className={`${field} w-48`}>
          <label htmlFor={productId} className={caption}>
            {labels.productFilter}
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
      )}

      {/* One value, the active tab's: there is no empty choice, so it cannot be cleared (BR-097). */}
      {characteristicLabel && characteristic && (
        <div className={`${field} w-48`}>
          <label htmlFor={characteristicId} className={caption}>
            {characteristicLabel}
          </label>
          <Select
            id={characteristicId}
            options={[{ value: characteristic, label: config.characteristicOptions?.[characteristic] ?? characteristic }]}
            value={characteristic}
          />
        </div>
      )}

      {/* Split button: the main part applies the quick filters, the arrow opens the drawer. */}
      <div className="mt-6 flex">
        <Button type="submit" variant="primary" className="rounded-r-none">
          {labels.filterApply}
        </Button>
        <Button
          type="button"
          variant="primary"
          className="rounded-l-none border-l border-accent-text/30 px-2"
          aria-label={labels.filterMore}
          title={onOpenDrawer ? undefined : labels.unsupported}
          disabled={!onOpenDrawer}
          onClick={onOpenDrawer}
        >
          <ChevronDown aria-hidden="true" strokeWidth={1.5} className="size-4" />
        </Button>
      </div>
    </form>
  );
}
