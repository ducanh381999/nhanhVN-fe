"use client";

/**
 * ProductFilterDrawer — SCR-028 (REQ-020, AC-020-65..84).
 * Edits a draft copy of the filters; nothing reaches the list until "Lọc".
 * Mounted only while open, so the draft starts from the applied values.
 */
import React, { useEffect, useId, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { useApiResource } from "@/lib/api/use-api-resource";
import { listSuppliers } from "./products-api";
import { ReferenceFilterField } from "./ReferenceFilterField";
import {
  EMPTY_FILTERS,
  validateFilters,
  type FilterErrors,
  type ProductFilterState,
} from "./filter-state";
import type { CategoryItem, ReferenceItem, ReferenceListResponse } from "./types";

type LoadStatus = "loading" | "success" | "error";

export interface ProductFilterDrawerProps {
  applied: ProductFilterState;
  depotId: string | null;
  depots: { id: string; name: string }[];
  depotsStatus: LoadStatus;
  categories: CategoryItem[];
  categoriesStatus: LoadStatus;
  brands: ReferenceItem[];
  brandsStatus: LoadStatus;
  onApply: (filters: ProductFilterState, depotId: string | null) => void;
  /** "Xóa bộ lọc": the drawer stays open. */
  onClear: () => void;
  onClose: () => void;
}

const UNSUPPORTED = "Chưa hỗ trợ";

const FOCUSABLE =
  'button:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

const CONTROL =
  "h-9 w-full rounded border border-gray-300 bg-white px-3 text-sm outline-none focus:border-primary-500 focus:ring-1 focus:ring-primary-500 disabled:cursor-not-allowed disabled:bg-gray-50 disabled:text-gray-400 aria-invalid:border-danger-600";

const LABEL = "mb-1 block text-sm font-medium text-gray-700";

export function ProductFilterDrawer({
  applied,
  depotId,
  depots,
  depotsStatus,
  categories,
  categoriesStatus,
  brands,
  brandsStatus,
  onApply,
  onClear,
  onClose,
}: ProductFilterDrawerProps) {
  const uid = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  const [draft, setDraft] = useState(applied);
  const [draftDepotId, setDraftDepotId] = useState(depotId ?? "");
  const [errors, setErrors] = useState<FilterErrors>({});

  const { status: suppliersStatus, data: suppliersData } = useApiResource<ReferenceListResponse>(
    (client) => listSuppliers(client),
    JSON.stringify("suppliers"),
  );

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    panelRef.current?.querySelector<HTMLElement>("[data-autofocus]")?.focus();
    return () => opener?.focus?.();
  }, []);

  function set<K extends keyof ProductFilterState>(key: K, value: ProductFilterState[K]) {
    setDraft((d) => ({ ...d, [key]: value }));
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const found = validateFilters(draft);
    setErrors(found);
    if (Object.keys(found).length === 0) onApply(draft, draftDepotId || null);
  }

  function clear() {
    setDraft(EMPTY_FILTERS);
    setDraftDepotId("");
    setErrors({});
    onClear();
  }

  // On the document, so Esc and the Tab trap still work when focus has left the panel.
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        // An open option list consumes the first Escape.
        if (!e.defaultPrevented) onClose();
        return;
      }
      const panel = panelRef.current;
      if (e.key !== "Tab" || !panel) return;
      const items = Array.from(panel.querySelectorAll<HTMLElement>(FOCUSABLE));
      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement;
      const outside = !panel.contains(active);
      if (e.shiftKey && (active === first || active === panel || outside)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && (active === last || outside)) {
        e.preventDefault();
        first.focus();
      }
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  // No whitespace allowed: aria-describedby reads it as a list of ids.
  const idFor = (label: string) => `${uid}-${label.replace(/\s+/g, "-")}`;

  function textField(
    key: "q" | "id" | "apiId" | "parentId" | "tag",
    label: string,
    autoFocus = false,
  ) {
    return (
      <div>
        <label htmlFor={`${uid}-${key}`} className={LABEL}>
          {label}
        </label>
        <input
          data-autofocus={autoFocus || undefined}
          id={`${uid}-${key}`}
          type="text"
          maxLength={100}
          className={CONTROL}
          value={draft[key]}
          onChange={(e) => set(key, e.target.value)}
        />
      </div>
    );
  }

  function selectField(
    label: string,
    value: string,
    options: [value: string, label: string][],
    onChange: (value: string) => void,
    extra?: { disabled?: boolean; error?: string; hint?: string },
  ) {
    const fieldId = idFor(label);
    const note = extra?.error ?? extra?.hint;
    return (
      <div>
        <label htmlFor={fieldId} className={LABEL}>
          {label}
        </label>
        <select
          id={fieldId}
          className={CONTROL}
          value={value}
          disabled={extra?.disabled}
          aria-describedby={note ? `${fieldId}-note` : undefined}
          onChange={(e) => onChange(e.target.value)}
        >
          {options.map(([v, text]) => (
            <option key={v} value={v}>
              {text}
            </option>
          ))}
        </select>
        {note && (
          <p
            id={`${fieldId}-note`}
            role={extra?.error ? "alert" : undefined}
            className={`mt-0.5 text-xs ${extra?.error ? "text-danger-600" : "text-gray-500"}`}
          >
            {note}
          </p>
        )}
      </div>
    );
  }

  function unsupportedField(label: string) {
    const fieldId = idFor(label);
    return (
      <div>
        <label htmlFor={fieldId} className={LABEL}>
          {label}
        </label>
        <input id={fieldId} type="text" className={CONTROL} disabled aria-describedby={`${fieldId}-note`} />
        <p id={`${fieldId}-note`} className="mt-0.5 text-xs text-gray-500">
          {UNSUPPORTED}
        </p>
      </div>
    );
  }

  function rangeInput(
    key: "qtyFrom" | "qtyTo" | "priceFrom" | "priceTo" | "createdFrom" | "createdTo",
    label: string,
    range: "qty" | "price" | "created",
  ) {
    return (
      <div className="min-w-0 flex-1">
        <label htmlFor={`${uid}-${key}`} className={LABEL}>
          {label}
        </label>
        <input
          id={`${uid}-${key}`}
          type={range === "created" ? "date" : "text"}
          inputMode={range === "created" ? undefined : "numeric"}
          className={CONTROL}
          value={draft[key]}
          aria-invalid={errors[range] ? true : undefined}
          aria-describedby={errors[range] ? `${uid}-${range}-error` : undefined}
          onChange={(e) => set(key, e.target.value)}
        />
      </div>
    );
  }

  function rangeMessage(range: keyof FilterErrors) {
    return (
      errors[range] && (
        <p id={`${uid}-${range}-error`} role="alert" className="mt-0.5 text-xs text-danger-600">
          {errors[range]}
        </p>
      )
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/60">
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label="Bộ lọc sản phẩm"
        tabIndex={-1}
        className="flex h-full w-full max-w-5xl flex-col overflow-y-auto bg-gray-50 shadow-lg outline-none"
      >
        <div className="flex items-center justify-between border-b border-gray-200 px-4">
          <div role="tablist" aria-label="Loại bộ lọc" className="flex gap-4">
            <button
              type="button"
              role="tab"
              id={`${uid}-tab-all`}
              aria-selected="true"
              aria-controls={`${uid}-panel`}
              className="border-b-2 border-primary-600 py-3 text-sm font-medium text-gray-900"
            >
              Tất cả bộ lọc
            </button>
            <button type="button" role="tab" aria-selected="false" disabled className="py-3 text-sm text-gray-400">
              Bộ lọc hay dùng <span className="text-xs">({UNSUPPORTED})</span>
            </button>
          </div>
          <button
            type="button"
            aria-label="Đóng bộ lọc"
            onClick={onClose}
            className="h-8 w-8 rounded text-gray-600 hover:bg-gray-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500"
          >
            ✕
          </button>
        </div>

        <form id={`${uid}-panel`} role="tabpanel" aria-labelledby={`${uid}-tab-all`} onSubmit={submit} noValidate>
          <div className="grid grid-cols-1 items-start gap-x-8 gap-y-3 p-4 sm:grid-cols-2 sm:p-8 lg:grid-cols-3">
            {selectField(
              "Cửa hàng",
              draftDepotId,
              [["", "Tất cả cửa hàng"], ...depots.map((d): [string, string] => [d.id, d.name])],
              setDraftDepotId,
              {
                disabled: depotsStatus !== "success",
                error: depotsStatus === "error" ? "Không tải được danh sách." : undefined,
              },
            )}
            {textField("id", "ID")}
            {textField("q", "Tên, mã sản phẩm", true)}

            <ReferenceFilterField
              label="Danh mục"
              value={draft.categoryId}
              onChange={(v) => set("categoryId", v)}
              items={categories}
              status={categoriesStatus}
              unknownLabel="Danh mục đã ngừng hoạt động"
            />
            {/* qtyFrom/qtyTo always apply to qtyAvailable in EP-007. */}
            {selectField("Tồn", "available", [["available", "Có thể bán"]], () => {})}
            {unsupportedField("Danh mục nội bộ")}

            {textField("apiId", "ID từ API")}
            <div className="sm:pt-6">
              <label className="flex items-center gap-2 text-sm text-gray-400">
                <input type="checkbox" disabled aria-describedby={`${uid}-parent-stock-note`} />
                Tồn theo SP cha
              </label>
              <p id={`${uid}-parent-stock-note`} className="mt-0.5 text-xs text-gray-500">
                {UNSUPPORTED}
              </p>
            </div>
            {unsupportedField("IMEI")}

            {textField("parentId", "ID cha")}
            <div>
              <div className="flex gap-2">
                {rangeInput("qtyFrom", "Tồn từ", "qty")}
                {rangeInput("qtyTo", "Tồn đến", "qty")}
              </div>
              {rangeMessage("qty")}
            </div>
            <fieldset className="min-w-0">
              <legend className="sr-only">Ngày tạo</legend>
              <div className="flex gap-2">
                {rangeInput("createdFrom", "Ngày tạo từ", "created")}
                {rangeInput("createdTo", "Ngày tạo đến", "created")}
              </div>
              {rangeMessage("created")}
            </fieldset>

            {selectField(
              "Cha con",
              draft.parentChildMode,
              [["all", "Tất cả"], ["parent", "Cha"], ["child", "Con"]],
              (v) => set("parentChildMode", v as ProductFilterState["parentChildMode"]),
            )}
            {selectField(
              "Trạng thái tồn",
              draft.inventoryStatus,
              [["", "Tất cả"], ["inStock", "Còn hàng"], ["outOfStock", "Hết hàng"]],
              (v) => set("inventoryStatus", v as ProductFilterState["inventoryStatus"]),
            )}
            <ReferenceFilterField
              label="Thương hiệu"
              value={draft.brandId}
              onChange={(v) => set("brandId", v)}
              items={brands}
              status={brandsStatus}
            />

            {selectField(
              "Loại",
              draft.productType,
              [["", "Tất cả"], ["standard", "Sản phẩm"], ["serial", "Serial"], ["combo", "Combo"], ["service", "Dịch vụ"]],
              (v) => set("productType", v as ProductFilterState["productType"]),
            )}
            <ReferenceFilterField
              label="Nhà cung cấp"
              value={draft.supplierId}
              onChange={(v) => set("supplierId", v)}
              items={suppliersData?.items ?? []}
              status={suppliersStatus}
            />
            {textField("tag", "Nhãn")}

            {selectField(
              "Giá",
              draft.priceField,
              [["sellPrice", "Giá bán"], ["costPrice", "Giá vốn"]],
              (v) => set("priceField", v as ProductFilterState["priceField"]),
            )}
            {unsupportedField("Đặc điểm")}
            {unsupportedField("Tag website")}

            <div>
              <div className="flex gap-2">
                {rangeInput("priceFrom", "Giá từ", "price")}
                {rangeInput("priceTo", "Giá đến", "price")}
              </div>
              {rangeMessage("price")}
            </div>
            {selectField(
              "Trạng thái bán",
              draft.saleStatus,
              [["", "Tất cả"], ["true", "Đang bán"], ["false", "Ngừng bán"]],
              (v) => set("saleStatus", v as ProductFilterState["saleStatus"]),
            )}
            <div>
              <label htmlFor={`${uid}-weight`} className={LABEL}>
                Cân nặng (gam)
              </label>
              <div className="flex gap-2">
                <select
                  aria-label="Điều kiện cân nặng"
                  className={`${CONTROL} !w-20`}
                  value={draft.weightOperator}
                  onChange={(e) => set("weightOperator", e.target.value as ProductFilterState["weightOperator"])}
                >
                  <option value=">=">&gt;=</option>
                  <option value="<=">&lt;=</option>
                  <option value="=">=</option>
                </select>
                <input
                  id={`${uid}-weight`}
                  type="text"
                  inputMode="numeric"
                  className={CONTROL}
                  value={draft.weightGrams}
                  aria-invalid={errors.weight ? true : undefined}
                  aria-describedby={errors.weight ? `${uid}-weight-error` : undefined}
                  onChange={(e) => set("weightGrams", e.target.value)}
                />
              </div>
              {rangeMessage("weight")}
            </div>
          </div>

          <div className="flex justify-between border-t border-gray-200 p-4">
            <Button type="submit">Lọc</Button>
            <Button type="button" variant="secondary" onClick={clear}>
              Xóa bộ lọc
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
