"use client";

/**
 * PosScreen: the create-invoice screen SCR-031 of one sales channel (ADR-030), shell of T-308:
 * one invoice tab, the store gate, product search and the line grid with Số tồn.
 * AC-021-40..-47, -85, -86, -95. The channel arrives as a prop; nothing here names a channel.
 */
import React, { useCallback, useEffect, useId, useReducer, useRef, useState } from "react";
import { PageContainer } from "@/components/layout/page-container";
import { Alert } from "@/components/ui/alert";
import { Select } from "@/components/ui/select";
import { useDepotFilter } from "@/features/depot-filter/useDepotFilter";
import { useApiClient } from "@/lib/api/use-api-client";
import { LineItemGrid } from "./LineItemGrid";
import { getStockAvailability, toPosProduct, type SalesProduct } from "./pos-api";
import { initialInvoice, posReducer, type PosChannelConfig } from "./pos-state";
import { ProductSearchBox } from "./ProductSearchBox";

const tabBase =
  "px-3 py-2 text-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
const tabOn = "-mb-px border-b-2 border-accent font-medium text-text";
const tabOff = "text-text-3 disabled:cursor-not-allowed";

export function PosScreen({ config }: { config: PosChannelConfig }) {
  const { labels } = config;
  const client = useApiClient();
  const { depotId, setDepotId, depots, status: depotsStatus } = useDepotFilter();
  const [invoice, dispatch] = useReducer(posReducer, initialInvoice);
  const [stockRevision, setStockRevision] = useState(0);
  const storeId = useId();
  const searchRef = useRef<HTMLInputElement>(null);

  // The stock effect reads the lines as they are when the store changes, not as a dependency.
  const linesRef = useRef(invoice.lines);
  useEffect(() => {
    linesRef.current = invoice.lines;
  });

  // Store change (or retry): every line gets its Số tồn of the new store (AC-021-86).
  useEffect(() => {
    const ids = linesRef.current.map((l) => l.productId);
    if (!depotId || ids.length === 0) return;
    let cancelled = false;
    dispatch({ type: "stockLoading" });
    getStockAvailability(client, depotId, ids)
      .then((items) => {
        if (!cancelled) dispatch({ type: "stockLoaded", items });
      })
      .catch(() => {
        if (!cancelled) dispatch({ type: "stockFailed" });
      });
    return () => {
      cancelled = true;
    };
  }, [client, depotId, stockRevision]);

  // F3 opens the search (the browser's own find is suppressed on this screen).
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key !== "F3") return;
      e.preventDefault();
      searchRef.current?.focus();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const pick = useCallback(
    (p: SalesProduct) => dispatch({ type: "addProduct", product: toPosProduct(p, config.priceField) }),
    [config.priceField],
  );

  const storeOptions = depots.map((d) => ({ value: d.id, label: d.name }));

  return (
    <PageContainer title={labels.title}>
      <div role="tablist" aria-label={labels.title} className="flex gap-1 border-b border-line">
        <button
          type="button"
          role="tab"
          id="pos-invoice-tab"
          aria-selected="true"
          aria-controls="pos-invoice-panel"
          className={`${tabBase} ${tabOn}`}
        >
          {`${labels.invoiceTab} 1`}
        </button>
      </div>

      <div id="pos-invoice-panel" role="tabpanel" aria-labelledby="pos-invoice-tab" className="flex flex-col gap-4">
        <div className="flex flex-wrap items-end gap-4">
          <div className="flex w-56 min-w-0 flex-col gap-1">
            <label htmlFor={storeId} className="text-sm font-medium text-text-2">
              {labels.storeLabel}
            </label>
            <Select
              id={storeId}
              options={storeOptions}
              placeholder={labels.storePlaceholder}
              value={depotId ?? ""}
              disabled={depotsStatus === "loading"}
              onChange={(v) => setDepotId((v as string) === "" ? null : (v as string))}
            />
          </div>
          <ProductSearchBox labels={labels} depotId={depotId} onPick={pick} inputRef={searchRef} key={depotId ?? "none"} />
        </div>

        {!depotId && <Alert variant="warning">{labels.storeGate}</Alert>}

        <LineItemGrid
          labels={labels}
          lines={invoice.lines}
          storeSelected={depotId !== null}
          onToggleSelected={(productId, selected) => dispatch({ type: "toggleSelected", productId, selected })}
          onRemoveSelected={() => dispatch({ type: "removeSelected" })}
          onRetryStock={() => setStockRevision((n) => n + 1)}
        />

        <div className="flex flex-col gap-2">
          <div role="tablist" aria-label={labels.customerTab} className="flex gap-1 border-b border-line">
            <button
              type="button"
              role="tab"
              id="pos-customer-tab"
              aria-selected="true"
              aria-controls="pos-customer-panel"
              className={`${tabBase} ${tabOn}`}
            >
              {labels.customerTab}
            </button>
            {labels.disabledTabs.map((name) => (
              <button
                key={name}
                type="button"
                role="tab"
                aria-selected="false"
                disabled
                title={labels.unsupported}
                className={`${tabBase} ${tabOff}`}
              >
                {name}
              </button>
            ))}
          </div>
          <div id="pos-customer-panel" role="tabpanel" aria-labelledby="pos-customer-tab" className="py-2 text-sm text-text-2">
            {labels.customerTabHint}
          </div>
        </div>
      </div>
    </PageContainer>
  );
}
