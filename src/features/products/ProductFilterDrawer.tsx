"use client";

/**
 * ProductFilterDrawer — SCR-028 (REQ-020, AC-020-65..84).
 * Edits a draft copy of the filters; nothing reaches the list until "Lọc".
 * Mounted only while open, so the draft starts from the applied values.
 *
 * Sits on the shared modal surface (ADR-027 D-4): portal, inert page behind, scroll lock,
 * focus trap, Escape and focus return come from there. The field order and the three
 * columns are unchanged (VL-15).
 */
import React, { useEffect, useId, useRef, useState } from "react";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ModalSurface } from "@/components/ui/dialog";
import { IconButton } from "@/components/ui/icon-button";
import { Input, inputClasses } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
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

/**
 * The look of the shared Drawer, but wide: its own class is fixed at max-w-md, and the
 * three field columns need max-w-5xl. Candidate for a size prop on the shared Drawer.
 */
const DRAWER_WIDE_CLASS =
  "inset-y-0 right-0 flex h-full w-full max-w-5xl flex-col overflow-y-auto rounded-l-panel border-l border-line bg-surface-card p-5 shadow-modal " +
  "data-[state=open]:animate-drawer-in data-[state=closed]:animate-drawer-out";

const LABEL = "mb-1 block text-sm font-medium text-text-2";
const HINT = "mt-1 text-sm text-text-3";
const ERROR = "mt-1 text-sm text-danger";
const INVALID = "aria-invalid:border-danger";
/**
 * A date input has four Tab stops: day, month, year, then the calendar icon. On the icon, focus sits in
 * the browser's shadow tree, so the input no longer matches :focus (the ring of inputClasses goes) but
 * still matches :focus-within. The last class keeps the invalid border over the focus border.
 */
const DATE_FOCUS =
  "focus-within:border-ring focus-within:ring-1 focus-within:ring-ring aria-invalid:focus-within:border-danger";
const TAB_RING = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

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
  // Read while rendering, before the first field takes focus: the control that opened the drawer.
  const [opener] = useState<HTMLElement | null>(() =>
    typeof document === "undefined" ? null : (document.activeElement as HTMLElement | null),
  );
  const [draft, setDraft] = useState(applied);
  const [draftDepotId, setDraftDepotId] = useState(depotId ?? "");
  const [errors, setErrors] = useState<FilterErrors>({});

  const { status: suppliersStatus, data: suppliersData } = useApiResource<ReferenceListResponse>(
    (client) => listSuppliers(client),
    JSON.stringify("suppliers"),
  );

  // Focus goes back to the opener as soon as the drawer unmounts (the shared surface does it
  // again on a timer, which is what a browser shows).
  useEffect(
    () => () => {
      if (opener?.isConnected) opener.focus({ preventScroll: true });
    },
    [opener],
  );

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

  // Called by the shared surface on Escape. An open option list consumes the first Escape (AC-020-89).
  function requestClose() {
    if (panelRef.current?.querySelector('[role="combobox"][aria-expanded="true"]')) return;
    onClose();
  }

  // On the document, so the Tab trap still works when focus has left the panel (BUG-011).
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
        <Input
          id={`${uid}-${key}`}
          autoFocus={autoFocus}
          maxLength={100}
          value={draft[key]}
          onChange={(e) => set(key, e.target.value)}
        />
      </div>
    );
  }

  // The visible label names the select (`htmlFor`), so a click on it focuses the select, and the
  // note under it (the depot list error) is the select's description.
  function selectField(
    label: string,
    value: string,
    options: [value: string, label: string][],
    onChange: (value: string) => void,
    extra?: { disabled?: boolean; error?: string; hint?: string },
  ) {
    const note = extra?.error ?? extra?.hint;
    const fieldId = idFor(label);
    return (
      <div>
        <label htmlFor={fieldId} className={LABEL}>
          {label}
        </label>
        <Select
          id={fieldId}
          aria-describedby={note ? `${fieldId}-note` : undefined}
          options={options.map(([v, text]) => ({ value: v, label: text }))}
          value={value}
          disabled={extra?.disabled}
          onChange={(v) => onChange(String(v))}
        />
        {note && (
          <p
            id={`${fieldId}-note`}
            role={extra?.error ? "alert" : undefined}
            className={extra?.error ? ERROR : HINT}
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
        <Input id={fieldId} disabled aria-describedby={`${fieldId}-note`} />
        <p id={`${fieldId}-note`} className={HINT}>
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
    const common = {
      id: `${uid}-${key}`,
      value: draft[key],
      "aria-invalid": errors[range] ? true : undefined,
      "aria-describedby": errors[range] ? `${uid}-${range}-error` : undefined,
      onChange: (e: React.ChangeEvent<HTMLInputElement>) => set(key, e.target.value),
    };
    return (
      <div className="min-w-0 flex-1">
        <label htmlFor={common.id} className={LABEL}>
          {label}
        </label>
        {range === "created" ? (
          // The shared Input has no date type.
          <input type="date" className={inputClasses("md", `${INVALID} ${DATE_FOCUS}`)} {...common} />
        ) : (
          <Input inputMode="numeric" className={INVALID} {...common} />
        )}
      </div>
    );
  }

  function rangeMessage(range: keyof FilterErrors) {
    return (
      errors[range] && (
        <p id={`${uid}-${range}-error`} role="alert" className={ERROR}>
          {errors[range]}
        </p>
      )
    );
  }

  return (
    <ModalSurface title="Bộ lọc sản phẩm" onClose={requestClose} contentClassName={DRAWER_WIDE_CLASS}>
      <div ref={panelRef} className="mt-3">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line">
          <div role="tablist" aria-label="Loại bộ lọc" className="flex gap-4">
            <button
              type="button"
              role="tab"
              id={`${uid}-tab-all`}
              aria-selected="true"
              aria-controls={`${uid}-panel`}
              className={`-mb-px rounded-t-control border-b-2 border-accent py-2 text-base font-medium text-text ${TAB_RING}`}
            >
              Tất cả bộ lọc
            </button>
            <button
              type="button"
              role="tab"
              aria-selected="false"
              disabled
              className="cursor-not-allowed py-2 text-base text-text-3"
            >
              Bộ lọc hay dùng <span className="text-sm">({UNSUPPORTED})</span>
            </button>
          </div>
          <IconButton
            aria-label="Đóng bộ lọc"
            onClick={onClose}
            icon={<X aria-hidden="true" strokeWidth={1.5} className="size-5" />}
          />
        </div>

        <form id={`${uid}-panel`} role="tabpanel" aria-labelledby={`${uid}-tab-all`} onSubmit={submit} noValidate>
          {/*
            One column, two from sm, three from lg (VL-15). The two ranges do not overlap on purpose,
            so the result does not depend on the order the rules are emitted in. Every breakpoint is in
            rem now (T-289 R-3 removed the px overrides from globals.css that once made Tailwind emit
            the lg rules before the sm rules and let a plain sm:grid-cols-2 beat lg:grid-cols-3 at
            1280, T-261 host run). The e2e check at 1280 (products-list spec) still measures three columns.
          */}
          <div className="grid grid-cols-1 items-start gap-x-8 gap-y-4 py-6 sm:max-lg:grid-cols-2 lg:grid-cols-3">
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
              <label className="flex h-row items-center gap-2 text-sm text-text-3">
                <input type="checkbox" disabled aria-describedby={`${uid}-parent-stock-note`} className="size-4" />
                Tồn theo SP cha
              </label>
              <p id={`${uid}-parent-stock-note`} className={HINT}>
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
                <div className="w-20 shrink-0">
                  <Select
                    aria-label="Điều kiện cân nặng"
                    options={[
                      { value: ">=", label: ">=" },
                      { value: "<=", label: "<=" },
                      { value: "=", label: "=" },
                    ]}
                    value={draft.weightOperator}
                    onChange={(v) => set("weightOperator", v as ProductFilterState["weightOperator"])}
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <Input
                    id={`${uid}-weight`}
                    inputMode="numeric"
                    className={INVALID}
                    value={draft.weightGrams}
                    aria-invalid={errors.weight ? true : undefined}
                    aria-describedby={errors.weight ? `${uid}-weight-error` : undefined}
                    onChange={(e) => set("weightGrams", e.target.value)}
                  />
                </div>
              </div>
              {rangeMessage("weight")}
            </div>
          </div>

          <div className="flex items-center justify-between border-t border-line pt-4">
            <Button type="submit">Lọc</Button>
            <Button type="button" variant="secondary" onClick={clear}>
              Xóa bộ lọc
            </Button>
          </div>
        </form>
      </div>
    </ModalSurface>
  );
}
