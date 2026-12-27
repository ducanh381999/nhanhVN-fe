"use client";

import React, { useState } from "react";
import { Banknote, CreditCard, Ellipsis, FileSearch, Image as ImageIcon, Landmark, Wallet } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Menu, MenuItem } from "@/components/ui/menu";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TBody, THead, Td, Th, Tr } from "@/components/ui/table";
import { Tag } from "@/components/ui/tag";
import { ProductImage } from "@/features/product-detail/ProductImage";
import { ConfirmDialog } from "@/features/supplier-products/ConfirmDialog";
import type { ApiError } from "@/lib/api/client";
import type { ListColumnKey, SalesChannelConfig } from "./channel";
import { formatAmount, formatDayMonthTime, formatDiscountPercent } from "./format";
import { LabelChips } from "./LabelChips";
import { INVOICE_CANCELLED, type SalesInvoice, type SalesInvoiceLine } from "./types";
import { toNumber } from "@/lib/format/number";

const PAYMENT: Record<string, { label: string; Icon: typeof Banknote }> = {
  cash: { label: "Tiền mặt", Icon: Banknote },
  bankTransfer: { label: "Chuyển khoản", Icon: Landmark },
  card: { label: "Quẹt thẻ", Icon: CreditCard },
  other: { label: "Khác", Icon: Wallet },
};

/** Rows have the height of their content: a line can carry a thumbnail and two text lines. */
const ROW = "h-auto align-top";
const CELL = "py-2";
const PAGE_LABEL_LOADING_SUFFIX = " (đang tải)";

const CANCEL_ACTION = "Hủy hóa đơn";
const CANCELLED_MARK = "Đã hủy";
const CANCEL_CONFIRM = (n: string) => `Bạn có chắc muốn hủy hóa đơn ${n}? Hàng sẽ được trả lại kho của cửa hàng bán.`;

/** The confirmation text; a channel with `cancelPaidNotice` adds it when money was received (D17-3, AC-022-88). */
function cancelMessageText(config: SalesChannelConfig, invoice: SalesInvoice): string {
  const base = CANCEL_CONFIRM(String(invoice.number));
  const notice = config.labels.cancelPaidNotice;
  const paid = toNumber(invoice.paidAmount);
  if (!notice || !(paid > 0)) return base;
  return `${base} ${notice.replace("{amount}", formatAmount(paid))}`;
}

/** Vietnamese text by status; ApiError.message is the English problem title. */
function cancelMessage(e: ApiError): string {
  const code = (e.problem as ({ code?: string } | undefined))?.code;
  if (e.status === 409 && code === "alreadyCancelled") return "Hóa đơn đã được hủy.";
  if (e.status === 409 && code === "conflict") return "Hệ thống đang bận, vui lòng thử lại.";
  if (e.status === 404) return "Hóa đơn không còn tồn tại.";
  const trace = e.problem?.traceId;
  return `Không thể hủy hóa đơn. Vui lòng thử lại.${trace ? ` (Trace: ${trace})` : ""}`;
}

/** The list on screen is out of date after a 404 or a 409 other than a busy database (`conflict`). */
function makesListStale(e: ApiError): boolean {
  if (e.status === 404) return true;
  return e.status === 409 && (e.problem as ({ code?: string } | undefined))?.code !== "conflict";
}

export interface SalesInvoiceTableProps {
  config: SalesChannelConfig;
  status: "loading" | "success" | "error";
  items: SalesInvoice[];
  error: ApiError | null;
  onRetry: () => void;
  /**
   * Cancels one invoice (EP-063); resolves when done, rejects with an ApiError otherwise.
   * Without it the row menu stays disabled (read-only table).
   */
  onCancelInvoice?: (invoice: SalesInvoice) => Promise<void>;
}

export function SalesInvoiceTable({ config, status, items, error, onRetry, onCancelInvoice }: SalesInvoiceTableProps) {
  const { labels, listColumns } = config;
  // `rowCancelEnabled` false keeps the action visible but disabled (as a read-only table).
  const cancelHandler = config.rowCancelEnabled === false ? undefined : onCancelInvoice;
  const [confirming, setConfirming] = useState<SalesInvoice | null>(null);
  const [pending, setPending] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  // After a 404 / 409 the list on screen is out of date: reload it when the dialog is closed.
  const [stale, setStale] = useState(false);

  async function confirmCancel() {
    if (!confirming || !onCancelInvoice) return;
    setPending(true);
    setActionError(null);
    try {
      await onCancelInvoice(confirming);
      setConfirming(null);
    } catch (e) {
      const ae = e as ApiError;
      setActionError(cancelMessage(ae));
      if (makesListStale(ae)) setStale(true);
    } finally {
      setPending(false);
    }
  }

  function closeDialog() {
    setConfirming(null);
    setActionError(null);
    if (stale) {
      setStale(false);
      onRetry();
    }
  }

  if (status === "error") {
    return (
      <Alert
        variant="error"
        action={
          <Button variant="secondary" size="sm" onClick={onRetry}>
            Thử lại
          </Button>
        }
      >
        <p>{labels.loadError}</p>
        {error?.problem?.traceId && (
          <p className="mt-1 font-mono text-xs text-text-2">Trace: {error.problem.traceId}</p>
        )}
      </Alert>
    );
  }

  const banner = status === "success" && items.length === 0 && config.emptyResult === "banner";
  if (status === "success" && items.length === 0 && !banner) {
    return (
      <div className="rounded-card border border-line bg-surface-card">
        <EmptyState icon={<FileSearch strokeWidth={1.5} className="size-5" />} title={labels.emptyTitle} />
      </div>
    );
  }

  const loading = status === "loading";
  const name = loading ? `${labels.tableName}${PAGE_LABEL_LOADING_SUFFIX}` : labels.tableName;

  return (
    <>
    {/* AC-022-27: the banner sits above the table; the header stays and the body is empty. */}
    {banner && <Alert variant="warning">{labels.emptyTitle}</Alert>}
    <Table label={name} aria-busy={loading || undefined}>
      <caption className="sr-only">{name}</caption>
      <THead>
        <tr className="h-row border-b border-line">
          {listColumns.map((c) => (
            <Th key={c.key} numeric={c.numeric} className="whitespace-nowrap">
              {c.header}
            </Th>
          ))}
          <Th className="w-10">
            <span className="sr-only">{labels.actions}</span>
          </Th>
        </tr>
      </THead>
      {loading ? (
        <TBody>
          {Array.from({ length: 5 }, (_, i) => (
            <Tr key={i} className="h-14">
              {Array.from({ length: listColumns.length + 1 }, (__, j) => (
                <Td key={j} className={CELL}>
                  <Skeleton className="h-4 w-full" />
                </Td>
              ))}
            </Tr>
          ))}
        </TBody>
      ) : (
        items.map((invoice) => (
          <InvoiceGroup
            key={invoice.id}
            config={config}
            invoice={invoice}
            onCancel={
              cancelHandler
                ? () => {
                    setActionError(null);
                    setStale(false);
                    setConfirming(invoice);
                  }
                : undefined
            }
          />
        ))
      )}
    </Table>
    {confirming && (
      <ConfirmDialog
        title={CANCEL_ACTION}
        message={cancelMessageText(config, confirming)}
        confirmLabel={CANCEL_ACTION}
        pending={pending}
        error={actionError}
        onCancel={closeDialog}
        onConfirm={() => void confirmCancel()}
      />
    )}
    </>
  );
}

/** One invoice: one sub-row per line; invoice-level cells span all of them (BR-066). */
function InvoiceGroup({
  config,
  invoice,
  onCancel,
}: {
  config: SalesChannelConfig;
  invoice: SalesInvoice;
  onCancel?: () => void;
}) {
  const span = invoice.lines.length;
  const discount = toNumber(invoice.discountTotal);
  const cancelled = invoice.status === INVOICE_CANCELLED;

  return (
    <TBody>
      {invoice.lines.map((line, index) => (
        <Tr key={String(line.lineNo)} className={ROW}>
          {config.listColumns.map((column) => {
            // A line cell sits on every sub-row; an invoice cell only on the first and spans them all.
            if (isLineColumn(column.key)) {
              return (
                <Td key={column.key} numeric={column.numeric} className={`${CELL} ${LINE_CELL_WIDTH[column.key] ?? ""}`}>
                  {renderLineCell(column.key, line)}
                </Td>
              );
            }
            if (index !== 0) return null;
            return (
              <Td
                key={column.key}
                numeric={column.numeric}
                rowSpan={span}
                className={`${CELL} align-top ${INVOICE_CELL_WIDTH[column.key] ?? ""}`}
              >
                {renderInvoiceCell(column.key, invoice, discount, cancelled)}
              </Td>
            );
          })}
          {index === 0 && (
            <>
              {/* Row menu: only "Hủy hóa đơn", only for a completed invoice (AC-021-100, -104, -105) */}
              <Td rowSpan={span} className={`${CELL} align-top`}>
                {cancelled ? null : onCancel ? (
                  <Menu
                    trigger={(props) => (
                      <Button
                        {...props}
                        variant="ghost"
                        size="sm"
                        className="px-2"
                        aria-label={`${config.labels.actions} hóa đơn ${String(invoice.number)}`}
                      >
                        <Ellipsis aria-hidden="true" strokeWidth={1.5} className="size-4" />
                      </Button>
                    )}
                  >
                    <MenuItem onClick={onCancel}>{CANCEL_ACTION}</MenuItem>
                  </Menu>
                ) : (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="px-2"
                    disabled
                    title={config.labels.unsupported}
                    aria-label={`${config.labels.actions} hóa đơn ${String(invoice.number)}`}
                  >
                    <Ellipsis aria-hidden="true" strokeWidth={1.5} className="size-4" />
                  </Button>
                )}
              </Td>
            </>
          )}
        </Tr>
      ))}
    </TBody>
  );
}

/** Columns that show one value per line; every other column shows one value per invoice. */
type LineColumnKey = "product" | "price" | "quantity";

function isLineColumn(key: ListColumnKey): key is LineColumnKey {
  return key === "product" || key === "price" || key === "quantity";
}

const LINE_CELL_WIDTH: Partial<Record<ListColumnKey, string>> = { product: "min-w-56" };

const INVOICE_CELL_WIDTH: Partial<Record<ListColumnKey, string>> = {
  creator: "min-w-28",
  number: "min-w-24",
  customer: "min-w-36",
  note: "max-w-64 min-w-40",
};

/** The content of one invoice-level cell (BR-066). */
function renderInvoiceCell(key: ListColumnKey, invoice: SalesInvoice, discount: number, cancelled: boolean) {
  switch (key) {
    case "creator":
      return (
        <>
          <span className="block">{invoice.createdBy.username}</span>
          <span className="block font-mono text-xs tabular-nums text-text-3">
            {formatDayMonthTime(invoice.createdAt)}
          </span>
        </>
      );
    case "number":
      return (
        <>
          <span className="block font-mono tabular-nums">{String(invoice.number)}</span>
          {cancelled ? (
            <Tag label={CANCELLED_MARK} className="mt-1" />
          ) : (
            invoice.stockIssued && <Tag label="ĐÃ XUẤT TỒN" variant="primary" className="mt-1" />
          )}
          <div className="mt-1">
            <LabelChips labels={invoice.labels} />
          </div>
        </>
      );
    case "customer":
      return (
        invoice.customer && (
          <>
            <span className="block wrap-anywhere">{invoice.customer.name}</span>
            {invoice.customer.phone && (
              <span className="block font-mono text-xs tabular-nums text-text-3">{invoice.customer.phone}</span>
            )}
          </>
        )
      );
    case "discount":
      return (
        discount > 0 && (
          <>
            <span>{formatAmount(invoice.discountTotal)}</span>
            {invoice.discountPercent !== null && (
              <span className="block text-xs text-text-3">({formatDiscountPercent(invoice.discountPercent)})</span>
            )}
          </>
        )
      );
    case "total":
      return formatAmount(invoice.totalAmount);
    case "payment":
      return <PaymentCell method={invoice.paymentMethod} amount={formatAmount(invoice.paidAmount)} />;
    case "note":
      return invoice.note && <span className="block whitespace-pre-wrap wrap-anywhere">{invoice.note}</span>;
    default:
      return null;
  }
}

/** The content of one line-level cell: Sản phẩm, Giá bán (with the orange invoice-discount share) or SL. */
function renderLineCell(key: LineColumnKey, line: SalesInvoiceLine) {
  const share = toNumber(line.allocatedDiscountAmount);
  switch (key) {
    case "product":
      return (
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
            <span className="block wrap-anywhere">{line.productName}</span>
            <span className="block font-mono text-xs tabular-nums text-text-3">{line.productCode}</span>
          </div>
        </div>
      );
    case "price":
      return (
        <>
          <span>{formatAmount(line.unitPrice)}</span>
          {share > 0 && (
            <span className="block text-xs text-warning">
              <span className="sr-only">Chiết khấu phân bổ: </span>
              <span>{formatAmount(line.allocatedDiscountAmount)}</span>
            </span>
          )}
        </>
      );
    case "quantity":
      return formatAmount(line.quantity);
  }
}

function PaymentCell({ method, amount }: { method: string; amount: string }) {
  const known = PAYMENT[method] ?? PAYMENT.other;
  return (
    <span className="inline-flex items-center justify-end gap-2">
      <known.Icon aria-hidden="true" strokeWidth={1.5} className="size-4 shrink-0 text-text-2" />
      <span className="sr-only">{known.label}: </span>
      <span>{amount}</span>
    </span>
  );
}
