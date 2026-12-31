"use client";

/**
 * FilterDrawer: SCR-030 "Tìm kiếm", drawn from the channel's field schema (ADR-030, BR-064,
 * AC-021-27..36, -38). It edits a draft copy; nothing reaches the list until "Lọc". It is mounted
 * only while open, so the draft starts from the last applied values and closing discards the draft.
 * The modal surface, focus handling and footer are the shared DrawerFrame (ADR-037 D-2).
 */
import React, { useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import type { ApiClient } from "@/lib/api/client";
import { useApiResource } from "@/lib/api/use-api-resource";
import { useDepotFilter } from "@/features/depot-filter/useDepotFilter";
import { ReferenceFilterField } from "@/features/products/ReferenceFilterField";
import { DateRangeField } from "./DateRangeField";
import { DrawerFrame } from "./DrawerFrame";
import type { FilterableChannelConfig, FilterFieldSchema, ReferenceSource } from "./filter-fields";
import {
  defaultFilterState,
  normalizeFilters,
  validateFilters,
  type FilterErrors,
  type SalesInvoiceFilterState,
} from "./filter-state";
import {
  listCategoryOptions,
  listCustomerTagOptions,
  listUserOptions,
  type ReferenceOption,
} from "./sales-invoices-api";

export interface FilterDrawerProps {
  config: FilterableChannelConfig;
  /** The last applied filters: the draft starts from them. */
  applied: SalesInvoiceFilterState;
  /** The shared store selection, "all stores" when null. */
  depotId: string | null;
  /** "Lọc": validated, normalized values; the caller applies them from page 1 and closes. */
  onApply: (filters: SalesInvoiceFilterState, depotId: string | null) => void;
  /** "Xóa bộ lọc": the caller resets to the default range from page 1; the drawer stays open. */
  onClear: () => void;
  /** Close icon or Escape: the draft is dropped. */
  onClose: () => void;
}

const LOADERS: Record<ReferenceSource, (client: ApiClient) => Promise<ReferenceOption[]>> = {
  categories: listCategoryOptions,
  users: listUserOptions,
  customerTags: listCustomerTagOptions,
};

const LABEL = "mb-1 block text-sm font-medium text-text-2";
const HINT = "mt-1 text-sm text-text-3";
const ERROR = "mt-1 text-sm text-danger";

/** The list of one reference field is loaded when its field is drawn; a failure disables only it. */
function ReferenceSelect({
  label,
  source,
  value,
  onChange,
}: {
  label: string;
  source: ReferenceSource;
  value: string;
  onChange: (id: string) => void;
}) {
  const { status, data } = useApiResource<ReferenceOption[]>(LOADERS[source], JSON.stringify(source));
  return <ReferenceFilterField label={label} value={value} onChange={onChange} items={data ?? []} status={status} />;
}

export function FilterDrawer({ config, applied, depotId, onApply, onClear, onClose }: FilterDrawerProps) {
  const { labels } = config;
  const fields = config.filterFields ?? [];
  const uid = useId();
  const { depots, status: depotsStatus } = useDepotFilter();
  const [draft, setDraft] = useState(applied);
  const [draftDepotId, setDraftDepotId] = useState(depotId ?? "");
  const [errors, setErrors] = useState<FilterErrors>({});

  function set(key: keyof SalesInvoiceFilterState, value: string) {
    setDraft((d) => ({ ...d, [key]: value }));
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const next = normalizeFilters(draft);
    const found = validateFilters(next);
    setErrors(found);
    if (found.number || found.range) return;
    onApply(next, draftDepotId || null);
  }

  function clear() {
    setDraft(defaultFilterState());
    setDraftDepotId("");
    setErrors({});
    onClear();
  }

  const fieldId = (key: string) => `${uid}-${key.replace(/\s+/g, "-")}`;

  function renderField(field: FilterFieldSchema, index: number) {
    switch (field.kind) {
      case "number": {
        const id = fieldId(field.key);
        return (
          <div key={field.key}>
            <label htmlFor={id} className={LABEL}>
              {field.label}
            </label>
            <Input
              id={id}
              inputMode="numeric"
              autoComplete="off"
              maxLength={19}
              autoFocus
              value={draft.number}
              aria-invalid={errors.number ? true : undefined}
              aria-describedby={errors.number ? `${id}-error` : undefined}
              onChange={(e) => set("number", e.target.value)}
            />
            {errors.number && (
              <p id={`${id}-error`} role="alert" className={ERROR}>
                {errors.number}
              </p>
            )}
          </div>
        );
      }
      case "select": {
        const id = fieldId(field.key);
        const failed = depotsStatus === "error";
        return (
          <div key={field.key}>
            <label htmlFor={id} className={LABEL}>
              {field.label}
            </label>
            <Select
              id={id}
              aria-describedby={failed ? `${id}-note` : undefined}
              options={[
                { value: "", label: labels.allStores },
                ...depots.map((d) => ({ value: d.id, label: d.name })),
              ]}
              value={draftDepotId}
              disabled={depotsStatus !== "success"}
              onChange={(v) => setDraftDepotId(String(v))}
            />
            {failed && (
              <p id={`${id}-note`} role="alert" className={ERROR}>
                Không tải được danh sách.
              </p>
            )}
          </div>
        );
      }
      case "dateRange":
        return (
          <div key={field.key} className="sm:col-span-2">
            <DateRangeField
              label={field.label}
              value={{ from: draft.from, to: draft.to }}
              error={errors.range}
              onChange={(range) => setDraft((d) => ({ ...d, ...range }))}
            />
          </div>
        );
      case "text": {
        const id = fieldId(field.key);
        return (
          <div key={field.key}>
            <label htmlFor={id} className={LABEL}>
              {field.label}
            </label>
            <Input
              id={id}
              autoComplete="off"
              maxLength={field.maxLength}
              value={draft[field.key] ?? ""}
              onChange={(e) => set(field.key, e.target.value)}
            />
          </div>
        );
      }
      case "reference":
        return (
          <ReferenceSelect
            key={field.key}
            label={field.label}
            source={field.source}
            value={draft[field.key] ?? ""}
            onChange={(v) => set(field.key, v)}
          />
        );
      case "disabled": {
        const id = fieldId(`off-${index}`);
        return (
          <div key={field.key}>
            <label htmlFor={id} className={LABEL}>
              {field.label}
            </label>
            <Input id={id} disabled aria-describedby={`${id}-note`} />
            <p id={`${id}-note`} className={HINT}>
              {labels.unsupported}
            </p>
          </div>
        );
      }
    }
  }

  return (
    <DrawerFrame
      title="Tìm kiếm"
      onClose={onClose}
      onSubmit={submit}
      footer={
        <>
          <Button type="submit">{labels.filterApply}</Button>
          <Button type="button" variant="secondary" onClick={clear}>
            Xóa bộ lọc
          </Button>
        </>
      }
    >
      <div className="grid grid-cols-1 items-start gap-x-8 gap-y-4 sm:max-lg:grid-cols-2 lg:grid-cols-3">
        {fields.map(renderField)}
      </div>
    </DrawerFrame>
  );
}
