"use client";

/**
 * LineItemGrid: the lines of the invoice on SCR-031 (AC-021-43..44, -48..-54, -85, -86, -95).
 * Price, quantity and the line discount are shown as text and edited in place (click or Enter, then
 * Enter or leave the field to apply, Esc to cancel); a value that fails its check shows a field error
 * and the previous value stays (AC-021-48, -50, -53). VAT is a selector (AC-021-49). Without
 * `onEditLine` the grid is read-only.
 */
import React, { useEffect, useId, useMemo, useRef, useState } from "react";
import { Image as ImageIcon, PackagePlus, Trash2, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { EmptyState } from "@/components/ui/empty-state";
import { inputClasses } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Table, TBody, THead, Td, Th, Tr } from "@/components/ui/table";
import { ProductImage } from "@/features/product-detail/ProductImage";
import { computeInvoice, MAX_QUANTITY, parseDigits, parsePercent, type CalcResult, type Discount } from "./calc";
import { formatAmount, formatDiscountPercent } from "./format";
import {
  isOverStock,
  resolveAmountLabels,
  type LinePatch,
  type PosAmountLabels,
  type PosLabels,
  type PosLine,
} from "./pos-state";

export interface LineItemGridProps {
  labels: PosLabels;
  lines: PosLine[];
  /** Without a store there is no Số tồn to show. */
  storeSelected: boolean;
  onToggleSelected: (productId: string, selected: boolean) => void;
  onRemoveSelected: () => void;
  onRetryStock: () => void;
  /** Edits of price, VAT, quantity and line discount; absent = read-only grid. */
  onEditLine?: (productId: string, patch: LinePatch) => void;
  /** Amounts of the invoice (one entry per line, same order); computed without an invoice discount when absent. */
  calc?: CalcResult;
  /** Server field errors of a line by product id (400 `lines[i].…`). */
  lineErrors?: Record<string, string>;
  /** Client errors on the price of a line by product id (a blank wholesale price, AC-022-38). */
  priceErrors?: Record<string, string>;
}

const VAT_RATES = [0, 5, 8, 10];

export function LineItemGrid({
  labels,
  lines,
  storeSelected,
  onToggleSelected,
  onRemoveSelected,
  onRetryStock,
  onEditLine,
  calc,
  lineErrors,
  priceErrors,
}: LineItemGridProps) {
  const text = resolveAmountLabels(labels);
  const amounts = useMemo(
    () =>
      calc ??
      computeInvoice(
        lines.map((l) => ({ unitPrice: l.unitPrice, quantity: l.quantity, discount: l.discount ?? null })),
        null,
      ),
    [calc, lines],
  );

  if (lines.length === 0) {
    return (
      <div className="rounded-card border border-line bg-surface-card">
        <EmptyState
          icon={<PackagePlus strokeWidth={1.5} className="size-5" />}
          title={labels.emptyGridTitle}
          description={labels.emptyGridHint}
        />
      </div>
    );
  }

  const selectedCount = lines.filter((l) => l.selected).length;
  const stockFailed = lines.some((l) => l.stock.status === "error");
  const c = labels.columns;

  return (
    <div className="flex flex-col gap-2">
      <div className="flex min-h-8 items-center gap-2">
        <Button
          variant="secondary"
          size="sm"
          disabled={selectedCount === 0}
          leftIcon={<Trash2 aria-hidden="true" strokeWidth={1.5} className="size-4" />}
          onClick={onRemoveSelected}
        >
          {labels.deleteSelected}
        </Button>
        {stockFailed && storeSelected && (
          <span role="alert" className="flex items-center gap-2 text-sm text-danger">
            {labels.stockError}
            <Button variant="secondary" size="sm" onClick={onRetryStock}>
              {labels.retry}
            </Button>
          </span>
        )}
      </div>

      <Table label={labels.gridName}>
        <caption className="sr-only">{labels.gridName}</caption>
        <THead>
          <tr className="h-row border-b border-line">
            <Th className="w-10">
              <span className="sr-only">{labels.deleteSelected}</span>
            </Th>
            <Th className="whitespace-nowrap">{c.product}</Th>
            <Th numeric className="whitespace-nowrap">
              {c.price}
            </Th>
            <Th numeric className="whitespace-nowrap">
              {c.vat}
            </Th>
            <Th numeric className="whitespace-nowrap">
              {c.quantity}
            </Th>
            <Th numeric className="whitespace-nowrap">
              {c.stock}
            </Th>
            <Th numeric className="whitespace-nowrap">
              {c.goodsAmount}
            </Th>
            <Th numeric className="whitespace-nowrap">
              {c.lineAmount}
            </Th>
            <Th numeric className="whitespace-nowrap">
              {text.columns.discount}
            </Th>
            <Th numeric className="whitespace-nowrap">
              {text.columns.pay}
            </Th>
          </tr>
        </THead>
        <TBody>
          {lines.map((line, i) => {
            const a = amounts.lines[i];
            const edit = onEditLine ? (patch: LinePatch) => onEditLine(line.productId, patch) : null;
            const serverError = lineErrors?.[line.productId];
            return (
              <Tr key={line.productId} selected={line.selected} className="h-auto">
                <Td className="py-2">
                  <Checkbox
                    checked={line.selected}
                    aria-label={`${labels.selectLine} ${line.code}`}
                    onChange={(checked) => onToggleSelected(line.productId, checked)}
                  />
                </Td>
                <Td className="min-w-56 py-2">
                  <div className="flex items-center gap-3">
                    <ProductImage
                      fileId={line.imageFileId}
                      imageUrl={line.imageUrl}
                      alt=""
                      className="size-10 shrink-0 rounded-control object-cover"
                      placeholder={() => (
                        <span
                          aria-hidden="true"
                          className="flex size-10 shrink-0 items-center justify-center rounded-control bg-surface-raised text-text-3"
                        >
                          <ImageIcon strokeWidth={1.5} className="size-5" />
                        </span>
                      )}
                    />
                    <div className="min-w-0">
                      <span className="block wrap-anywhere">{line.name}</span>
                      <span className="block font-mono text-xs tabular-nums text-text-3">{line.code}</span>
                      {serverError && (
                        <span role="alert" className="block font-sans text-xs text-danger">
                          {serverError}
                        </span>
                      )}
                    </div>
                  </div>
                </Td>
                <Td numeric className="py-2">
                  <InlineField
                    name={`${text.editPrice} ${line.code}`}
                    display={line.unitPrice === null ? "" : formatAmount(line.unitPrice)}
                    initial={line.unitPrice === null ? "" : String(line.unitPrice)}
                    externalError={priceErrors?.[line.productId]}
                    readOnly={!edit}
                    apply={(t) => {
                      const v = parseDigits(t);
                      if (v === null) return text.errors.price;
                      edit?.({ unitPrice: v });
                      return null;
                    }}
                  />
                </Td>
                <Td numeric className="py-2">
                  {edit ? (
                    <VatSelect
                      name={`${c.vat} ${line.code}`}
                      noneLabel={text.vatNone}
                      value={line.vatRate}
                      onChange={(vatRate) => edit({ vatRate })}
                    />
                  ) : line.vatRate === null ? (
                    "—"
                  ) : (
                    `${formatAmount(line.vatRate)}%`
                  )}
                </Td>
                <Td numeric className="py-2">
                  <InlineField
                    name={`${text.editQuantity} ${line.code}`}
                    display={formatAmount(line.quantity)}
                    initial={String(line.quantity)}
                    readOnly={!edit}
                    apply={(t) => {
                      const v = parseDigits(t);
                      if (v === null || v < 1 || v > MAX_QUANTITY) return text.errors.quantity;
                      edit?.({ quantity: v });
                      return null;
                    }}
                  />
                </Td>
                <Td numeric className="py-2">
                  <StockCell labels={labels} line={line} storeSelected={storeSelected} />
                </Td>
                <Td numeric className="py-2">
                  {formatAmount(a.goodsAmount)}
                </Td>
                <Td numeric className="py-2">
                  {formatAmount(a.lineAmount)}
                </Td>
                <Td numeric className="py-2">
                  <DiscountField
                    text={text}
                    code={line.code}
                    discount={line.discount ?? null}
                    goodsAmount={a.goodsAmount}
                    readOnly={!edit}
                    invalid={a.discountInvalid}
                    onApply={(discount) => edit?.({ discount })}
                  />
                </Td>
                <Td numeric className="py-2">
                  <span>{formatAmount(a.payAmount)}</span>
                  {a.allocatedDiscountAmount !== 0 && (
                    <span className="block font-sans text-xs text-warning">
                      {`-${formatAmount(a.allocatedDiscountAmount)}`}
                    </span>
                  )}
                </Td>
              </Tr>
            );
          })}
        </TBody>
      </Table>
    </div>
  );
}

const editButton =
  "rounded-control px-1 text-right font-mono tabular-nums hover:bg-surface-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

interface InlineFieldProps {
  /** Accessible name of the field, for example "Giá bán SP00011". */
  name: string;
  display: React.ReactNode;
  initial: string;
  readOnly: boolean;
  /** Checks and applies the typed text; returns the field error, or null when applied. */
  apply: (text: string) => string | null;
  /** An error that comes from outside (a save check); the field's own error wins. */
  externalError?: string;
}

/** A number shown as text; click or Enter opens an input, Enter or leaving applies it, Esc cancels. */
function InlineField({ name, display, initial, readOnly, apply, externalError }: InlineFieldProps) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const finished = useRef(false);
  const refocus = useRef(false);
  const errorId = useId();

  useEffect(() => {
    if (editing) inputRef.current?.select();
    else if (refocus.current) {
      refocus.current = false;
      buttonRef.current?.focus();
    }
  }, [editing]);

  if (readOnly) return <span>{display}</span>;

  function open() {
    finished.current = false;
    setDraft(initial);
    setEditing(true);
  }

  function finish(commit: boolean, moveFocus: boolean) {
    if (finished.current) return;
    finished.current = true;
    setError(commit ? apply(draft) : null);
    refocus.current = moveFocus;
    setEditing(false);
  }

  if (editing) {
    return (
      <input
        ref={inputRef}
        type="text"
        inputMode="numeric"
        aria-label={name}
        value={draft}
        autoComplete="off"
        className={inputClasses("sm", "w-28 text-right font-mono tabular-nums")}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={() => finish(true, false)}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            finish(true, true);
          } else if (e.key === "Escape") {
            e.preventDefault();
            finish(false, true);
          }
        }}
      />
    );
  }

  const shown = error ?? externalError ?? null;
  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        aria-label={name}
        aria-describedby={shown ? errorId : undefined}
        className={display === "" ? `${editButton} min-h-6 min-w-16` : editButton}
        onClick={open}
      >
        {display}
      </button>
      {shown && (
        <span id={errorId} role="alert" className="block max-w-48 font-sans text-xs text-danger">
          {shown}
        </span>
      )}
    </>
  );
}

function VatSelect({
  name,
  noneLabel,
  value,
  onChange,
}: {
  name: string;
  noneLabel: string;
  value: number | null;
  onChange: (v: number | null) => void;
}) {
  const options = [
    { value: "", label: noneLabel },
    ...VAT_RATES.map((r) => ({ value: String(r), label: `${r}%` })),
  ];
  return (
    <Select
      size="sm"
      aria-label={name}
      options={options}
      value={value === null ? "" : String(value)}
      className="w-24"
      onChange={(v) => onChange((v as string) === "" ? null : Number(v))}
    />
  );
}

function discountText(text: PosAmountLabels, d: Discount | null): string {
  if (d === null) return "—";
  return d.type === "percent" ? formatDiscountPercent(d.value) : `${formatAmount(d.value)}${text.amountSign}`;
}

interface DiscountFieldProps {
  text: PosAmountLabels;
  code: string;
  discount: Discount | null;
  goodsAmount: number;
  readOnly: boolean;
  invalid: boolean;
  onApply: (d: Discount | null) => void;
}

/** Line Chiết khấu: a value and a % / đ selector; empty or 0 removes it (AC-021-52, -53). */
function DiscountField({ text, code, discount, goodsAmount, readOnly, invalid, onApply }: DiscountFieldProps) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const [type, setType] = useState<Discount["type"]>("percent");
  const [error, setError] = useState<string | null>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const finished = useRef(false);
  const refocus = useRef(false);
  const errorId = useId();
  const name = `${text.editDiscount} ${code}`;

  useEffect(() => {
    if (editing) inputRef.current?.select();
    else if (refocus.current) {
      refocus.current = false;
      buttonRef.current?.focus();
    }
  }, [editing]);

  const shownError = error ?? (invalid ? text.errors.discountOver : null);

  if (readOnly) return <span>{discountText(text, discount)}</span>;

  function open() {
    finished.current = false;
    setType(discount?.type ?? "percent");
    setDraft(discount ? String(discount.value).replace(".", ",") : "");
    setEditing(true);
  }

  function finish(commit: boolean, moveFocus: boolean) {
    if (finished.current) return;
    finished.current = true;
    refocus.current = moveFocus;
    setEditing(false);
    if (!commit) {
      setError(null);
      return;
    }
    const t = draft.trim();
    if (t === "") {
      setError(null);
      onApply(null);
      return;
    }
    if (type === "percent") {
      const v = parsePercent(t);
      if (v === null || v > 100) return setError(text.errors.discountPercent);
      setError(null);
      onApply(v === 0 ? null : { type, value: v });
      return;
    }
    const v = parseDigits(t);
    if (v === null || v > goodsAmount) return setError(text.errors.discountAmount);
    setError(null);
    onApply(v === 0 ? null : { type, value: v });
  }

  if (editing) {
    return (
      <div
        ref={wrapRef}
        className="flex items-center justify-end gap-1"
        onBlur={(e) => {
          if (!wrapRef.current?.contains(e.relatedTarget as Node | null)) finish(true, false);
        }}
      >
        <input
          ref={inputRef}
          type="text"
          inputMode="decimal"
          aria-label={name}
          value={draft}
          autoComplete="off"
          className={inputClasses("sm", "w-24 text-right font-mono tabular-nums")}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              finish(true, true);
            } else if (e.key === "Escape") {
              e.preventDefault();
              finish(false, true);
            }
          }}
        />
        <Select
          size="sm"
          aria-label={`${text.discountTypeLabel} ${code}`}
          options={[
            { value: "percent", label: text.percentSign },
            { value: "amount", label: text.amountSign },
          ]}
          value={type}
          className="w-16"
          onChange={(v) => setType(v as Discount["type"])}
        />
      </div>
    );
  }

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        aria-label={`${name}: ${discountText(text, discount)}`}
        aria-describedby={shownError ? errorId : undefined}
        className={editButton}
        onClick={open}
      >
        {discountText(text, discount)}
      </button>
      {shownError && (
        <span id={errorId} role="alert" className="block max-w-48 font-sans text-xs text-danger">
          {shownError}
        </span>
      )}
    </>
  );
}

function StockCell({
  labels,
  line,
  storeSelected,
}: {
  labels: PosLabels;
  line: PosLine;
  storeSelected: boolean;
}) {
  const s = line.stock;
  if (!storeSelected) return <span aria-label={labels.stockLabel}>—</span>;
  if (s.status === "loading") return <span className="font-sans text-text-3">{labels.stockLoading}</span>;
  if (s.status === "error") return <span className="font-sans text-danger">—</span>;
  if (!s.tracked || s.available === null) {
    return <span className="font-sans text-text-2">{labels.stockNotTracked}</span>;
  }
  return (
    <span className="inline-flex flex-col items-end">
      <span>{formatAmount(s.available)}</span>
      {isOverStock(line) && (
        <span className="inline-flex items-center gap-1 font-sans text-xs text-warning">
          <TriangleAlert aria-hidden="true" strokeWidth={1.5} className="size-3" />
          {labels.stockOver}
        </span>
      )}
    </span>
  );
}
