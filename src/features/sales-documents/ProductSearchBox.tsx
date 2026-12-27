"use client";

/**
 * ProductSearchBox: "(F3) Tìm sản phẩm" of SCR-031 (EP-059, AC-021-42, -45..-47, -85, -95).
 * Types are debounced 250 ms; results show the Số tồn of the invoice store. A serial or combo
 * product is listed disabled with its reason and cannot be picked.
 */
import React, { useEffect, useId, useState } from "react";
import { Search } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { inputClasses } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { useApiClient } from "@/lib/api/use-api-client";
import { DEFAULT_PRICE_FIELD, type SalesPriceField } from "./channel";
import { formatAmount } from "./format";
import { searchSalesProducts, type SalesProduct } from "./pos-api";
import type { PosLabels } from "./pos-state";
import { toNumber } from "@/lib/format/number";

export const SEARCH_DEBOUNCE_MS = 250;
const MAX_QUERY = 100;

/** A blank wholesale price is shown as a dash; no other price field replaces it. */
function shownPrice(v: number | string | null): string {
  return v === null ? "—" : formatAmount(v);
}

type Outcome = { key: string; status: "success"; items: SalesProduct[] } | { key: string; status: "error" };

export interface ProductSearchBoxProps {
  labels: PosLabels;
  /** The channel's product price field: the price shown in each result. */
  priceField?: SalesPriceField;
  /** The invoice store; without one the box is off (store gate, AC-021-41). */
  depotId: string | null;
  onPick: (product: SalesProduct) => void;
  inputRef?: React.Ref<HTMLInputElement>;
}

export function ProductSearchBox({ labels, priceField = DEFAULT_PRICE_FIELD, depotId, onPick, inputRef }: ProductSearchBoxProps) {
  const client = useApiClient();
  const inputId = useId();
  const listId = useId();
  const [query, setQuery] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [open, setOpen] = useState(false);

  const trimmed = query.trim();
  const key = depotId && trimmed ? `${depotId}|${trimmed}|${attempt}` : null;

  useEffect(() => {
    if (!key || !depotId) return;
    let cancelled = false;
    const timer = setTimeout(() => {
      searchSalesProducts(client, depotId, trimmed)
        .then((res) => {
          if (!cancelled) setOutcome({ key, status: "success", items: res.items });
        })
        .catch(() => {
          if (!cancelled) setOutcome({ key, status: "error" });
        });
    }, SEARCH_DEBOUNCE_MS);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [client, depotId, trimmed, key]);

  // A result belongs to the key it was asked for; anything else is still loading.
  const current = key && outcome?.key === key ? outcome : null;
  const items = current?.status === "success" ? current.items : [];
  const showPanel = open && key !== null;

  function pick(index: number) {
    const product = items[index];
    if (!product || !product.sellable) return;
    onPick(product);
    setQuery("");
    setOpen(false);
    setActiveIndex(0);
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Escape") {
      setOpen(false);
    } else if (e.key === "ArrowDown" && items.length > 0) {
      e.preventDefault();
      setOpen(true);
      setActiveIndex((i) => Math.min(i + 1, items.length - 1));
    } else if (e.key === "ArrowUp" && items.length > 0) {
      e.preventDefault();
      setActiveIndex((i) => Math.max(i - 1, 0));
    } else if (e.key === "Enter" && showPanel && items.length > 0) {
      e.preventDefault();
      pick(activeIndex);
    }
  }

  return (
    <div className="relative w-full max-w-xl">
      <label htmlFor={inputId} className="mb-1 block text-sm font-medium text-text-2">
        {labels.searchLabel}
      </label>
      <div className="relative">
        <Search
          aria-hidden="true"
          strokeWidth={1.5}
          className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-text-3"
        />
        <input
          id={inputId}
          ref={inputRef}
          type="text"
          role="combobox"
          aria-expanded={showPanel}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={showPanel && items.length > 0 ? `${listId}-${activeIndex}` : undefined}
          autoComplete="off"
          maxLength={MAX_QUERY}
          disabled={!depotId}
          placeholder={labels.searchPlaceholder}
          value={query}
          className={inputClasses("md", "pl-9")}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
            setActiveIndex(0);
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => setOpen(false)}
          onKeyDown={onKeyDown}
        />
      </div>

      {showPanel && (
        // Keep focus in the input while the pointer picks or retries; the panel closes on blur.
        <div
          onMouseDown={(e) => e.preventDefault()}
          className="absolute z-20 mt-1 w-full rounded-card border border-line bg-surface-card shadow-md"
        >
          {current === null && (
            <p role="status" className="px-3 py-3 text-sm text-text-2">
              {labels.searching}
            </p>
          )}
          {current?.status === "error" && (
            <Alert
              variant="error"
              className="m-2"
              action={
                <Button variant="secondary" size="sm" onClick={() => setAttempt((n) => n + 1)}>
                  {labels.retry}
                </Button>
              }
            >
              {labels.searchError}
            </Alert>
          )}
          {current?.status === "success" && items.length === 0 && (
            <p role="status" className="px-3 py-3 text-sm text-text-2">
              {labels.searchEmpty}
            </p>
          )}
          <ul
            id={listId}
            role="listbox"
            aria-label={labels.searchLabel}
            className={cn("max-h-80 overflow-y-auto", items.length === 0 && "hidden")}
          >
            {items.map((p, index) => (
              <li
                key={p.id}
                id={`${listId}-${index}`}
                role="option"
                aria-selected={index === activeIndex}
                aria-disabled={!p.sellable || undefined}
                onClick={() => pick(index)}
                className={cn(
                  "flex items-center justify-between gap-3 px-3 py-2 text-sm",
                  p.sellable ? "cursor-pointer hover:bg-surface-raised" : "cursor-not-allowed text-text-3",
                  index === activeIndex && p.sellable && "bg-accent-subtle",
                )}
              >
                <span className="min-w-0">
                  <span className="block wrap-anywhere">{p.name}</span>
                  <span className="block font-mono text-xs tabular-nums text-text-3">{p.code}</span>
                </span>
                <span className="shrink-0 text-right">
                  {p.sellable ? (
                    <>
                      <span className="block font-mono tabular-nums">{shownPrice(p[priceField])}</span>
                      <span className="block text-xs text-text-2">
                        {labels.stockLabel}:{" "}
                        <span className="font-mono tabular-nums">
                          {p.stockTracked && p.qtyAvailable !== null
                            ? formatAmount(toNumber(p.qtyAvailable))
                            : labels.stockNotTracked}
                        </span>
                      </span>
                    </>
                  ) : (
                    <span className="block text-xs">{p.unsupportedReason ?? labels.unsupported}</span>
                  )}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
