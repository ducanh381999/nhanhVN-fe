"use client";

/**
 * LineItemGrid: the lines of the invoice on SCR-031 (AC-021-43..44, -85, -86, -95).
 * Price, VAT and quantity are shown read-only here; editing comes with T-309.
 */
import React from "react";
import { Image as ImageIcon, PackagePlus, Trash2, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { EmptyState } from "@/components/ui/empty-state";
import { Table, TBody, THead, Td, Th, Tr } from "@/components/ui/table";
import { ProductImage } from "@/features/product-detail/ProductImage";
import { formatAmount } from "./format";
import { goodsAmount, isOverStock, type PosLabels, type PosLine } from "./pos-state";

export interface LineItemGridProps {
  labels: PosLabels;
  lines: PosLine[];
  /** Without a store there is no Số tồn to show. */
  storeSelected: boolean;
  onToggleSelected: (productId: string, selected: boolean) => void;
  onRemoveSelected: () => void;
  onRetryStock: () => void;
}

export function LineItemGrid({
  labels,
  lines,
  storeSelected,
  onToggleSelected,
  onRemoveSelected,
  onRetryStock,
}: LineItemGridProps) {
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
          </tr>
        </THead>
        <TBody>
          {lines.map((line) => (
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
                  </div>
                </div>
              </Td>
              <Td numeric className="py-2">
                {formatAmount(line.unitPrice)}
              </Td>
              <Td numeric className="py-2">
                {line.vatRate === null ? "—" : `${formatAmount(line.vatRate)}%`}
              </Td>
              <Td numeric className="py-2">
                {formatAmount(line.quantity)}
              </Td>
              <Td numeric className="py-2">
                <StockCell labels={labels} line={line} storeSelected={storeSelected} />
              </Td>
              <Td numeric className="py-2">
                {formatAmount(goodsAmount(line))}
              </Td>
              <Td numeric className="py-2">
                {formatAmount(goodsAmount(line))}
              </Td>
            </Tr>
          ))}
        </TBody>
      </Table>
    </div>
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
