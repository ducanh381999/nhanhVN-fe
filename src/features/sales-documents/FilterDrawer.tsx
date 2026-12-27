"use client";

/**
 * FilterDrawer: SCR-030 "Tìm kiếm", drawn from the channel's field schema (ADR-030, BR-064,
 * AC-021-27..36, -38). It edits a draft copy; nothing reaches the list until "Lọc". It is mounted
 * only while open, so the draft starts from the last applied values and closing discards the draft.
 * Same modal surface and wide-drawer class pattern as the product drawer (ADR-027 D-4).
 */
import React, { useEffect, useId, useRef, useState } from "react";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ModalSurface } from "@/components/ui/dialog";
import { IconButton } from "@/components/ui/icon-button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import type { ApiClient } from "@/lib/api/client";
import { useApiResource } from "@/lib/api/use-api-resource";
import { useDepotFilter } from "@/features/depot-filter/useDepotFilter";
import { ReferenceFilterField } from "@/features/products/ReferenceFilterField";
import { DateRangeField } from "./DateRangeField";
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

const FOCUSABLE =
  'button:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

// Wide like the product drawer, but the body scrolls and the footer stays (AC-021-28).
const DRAWER_CLASS =
  "inset-y-0 right-0 flex h-full w-full max-w-5xl flex-col overflow-hidden rounded-l-panel border-l border-line bg-surface-card p-5 shadow-modal " +
  "data-[state=open]:animate-drawer-in data-[state=closed]:animate-drawer-out";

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
  const panelRef = useRef<HTMLDivElement>(null);
  const { depots, status: depotsStatus } = useDepotFilter();
  // Read while rendering, before the first field takes focus: the control that opened the drawer.
  const [opener] = useState<HTMLElement | null>(() =>
    typeof document === "undefined" ? null : (document.activeElement as HTMLElement | null),
  );
  const [draft, setDraft] = useState(applied);
  const [draftDepotId, setDraftDepotId] = useState(depotId ?? "");
  const [errors, setErrors] = useState<FilterErrors>({});

  // Focus goes back to the opener as soon as the drawer unmounts.
  useEffect(
    () => () => {
      if (opener?.isConnected) opener.focus({ preventScroll: true });
    },
    [opener],
  );

  // On the document, so Tab stays inside even when focus has left the panel.
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      const panel = panelRef.current;
      if (e.key !== "Tab" || !panel) return;
      const items = Array.from(panel.querySelectorAll<HTMLElement>(FOCUSABLE));
      const first = items[0];
      const last = items[items.length - 1];
      if (!first || !last) return;
      const active = document.activeElement;
      const outside = !panel.contains(active);
      if (e.shiftKey && (active === first || outside)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && (active === last || outside)) {
        e.preventDefault();
        first.focus();
      }
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, []);

  // An open option list consumes the first Escape.
  function requestClose() {
    if (panelRef.current?.querySelector('[role="combobox"][aria-expanded="true"]')) return;
    onClose();
  }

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
    <ModalSurface title="Tìm kiếm" onClose={requestClose} contentClassName={DRAWER_CLASS}>
      <div ref={panelRef} className="mt-3 flex min-h-0 flex-1 flex-col">
        <div className="absolute right-4 top-4">
          <IconButton
            aria-label="Đóng bộ lọc"
            onClick={onClose}
            icon={<X aria-hidden="true" strokeWidth={1.5} className="size-5" />}
          />
        </div>
        <form onSubmit={submit} noValidate className="flex min-h-0 flex-1 flex-col">
          <div className="flex-1 overflow-y-auto border-t border-line px-1 py-5">
            <div className="grid grid-cols-1 items-start gap-x-8 gap-y-4 sm:max-lg:grid-cols-2 lg:grid-cols-3">
              {fields.map(renderField)}
            </div>
          </div>
          <div className="flex items-center justify-between border-t border-line pt-4">
            <Button type="submit">{labels.filterApply}</Button>
            <Button type="button" variant="secondary" onClick={clear}>
              Xóa bộ lọc
            </Button>
          </div>
        </form>
      </div>
    </ModalSurface>
  );
}
