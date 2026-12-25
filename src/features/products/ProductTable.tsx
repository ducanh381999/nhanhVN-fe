"use client";

import React from "react";
import Link from "next/link";
import { SearchX } from "lucide-react";
import { ProductImage } from "@/features/product-detail/ProductImage";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Skeleton } from "@/components/ui/skeleton";
import { Td, Th, Tr } from "@/components/ui/table";
import { formatVnd, toNumber } from "@/lib/format/number";
import type { ProductListItem } from "./types";
import type { ApiError } from "@/lib/api/client";

const exactVnd = new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND", maximumFractionDigits: 0 });

/** A digit string is an amount above 2^53 (see exact-money.ts); BigInt keeps every digit. */
function formatPrice(value: number | string): string {
  return typeof value === "string" && /^\d+$/.test(value) ? exactVnd.format(BigInt(value)) : formatVnd(value);
}

/** Seven columns: Mã, Tên, Thương hiệu, Tồn, Giá vốn, Giá bán, Trạng thái (VL-01). */
const COLUMNS = 7;
/** One row height for data and skeleton rows: a 40 px thumbnail plus 8 px above and below. */
const ROW = "h-14";
const CELL = "py-2";
const TABLE = "w-full text-sm text-text";

export interface ProductTableProps {
  status: "loading" | "success" | "error";
  items: ProductListItem[];
  error: ApiError | null;
  onRetry: () => void;
  /** Opens the detail over the list; without it the name link goes to the detail page. */
  onOpenDetail?: (productId: string) => void;
}

/**
 * The table scrolls sideways inside its own container when the screen is narrow. The container is
 * a named, focusable region so a keyboard user can scroll it (axe scrollable-region-focusable,
 * F-193). The shared Table cannot give its container a role or a tab stop yet (change P-1 is held
 * for PO approval), so the classes of its container are repeated here.
 *
 * `relative` is needed: the `sr-only` spans inside the cells ("Hết hàng: ") are absolutely
 * positioned, and an overflow container clips only the descendants whose containing block it is.
 * Without it they sit outside the clip and widen the page (77 px at 360, T-261 host run).
 */
function ScrollRegion({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div
      role="region"
      tabIndex={0}
      aria-label={label}
      className="relative overflow-x-auto rounded-card border border-line bg-surface-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      {children}
    </div>
  );
}

export function ProductTable({
  status,
  items,
  error,
  onRetry,
  onOpenDetail,
}: ProductTableProps) {
  if (status === "loading") {
    return (
      <ScrollRegion label="Danh sách sản phẩm (đang tải)">
        <table aria-busy="true" className={TABLE}>
          <caption className="sr-only">Danh sách sản phẩm (đang tải)</caption>
          <thead>
            <TableHead />
          </thead>
          <tbody>
            {Array.from({ length: 5 }, (_, i) => (
              <Tr key={i} className={ROW}>
                {Array.from({ length: COLUMNS }, (__, j) => (
                  <Td key={j} className={CELL}>
                    <Skeleton className="h-4 w-full" />
                  </Td>
                ))}
              </Tr>
            ))}
          </tbody>
        </table>
      </ScrollRegion>
    );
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
        <p>Không tải được danh sách sản phẩm.</p>
        {error?.problem?.traceId && (
          <p className="mt-1 font-mono text-xs text-text-2">Trace: {error.problem.traceId}</p>
        )}
      </Alert>
    );
  }

  if (items.length === 0) {
    return (
      <div className="rounded-card border border-line bg-surface-card">
        <EmptyState
          icon={<SearchX strokeWidth={1.5} className="size-5" />}
          title="Không tìm thấy sản phẩm"
        />
      </div>
    );
  }

  return (
    <ScrollRegion label="Danh sách sản phẩm">
      <table className={TABLE}>
        <caption className="sr-only">Danh sách sản phẩm</caption>
        <thead>
          <TableHead />
        </thead>
        <tbody>
          {items.map((item) => (
            <ProductRow key={item.id} item={item} onOpenDetail={onOpenDetail} />
          ))}
        </tbody>
      </table>
    </ScrollRegion>
  );
}

function TableHead() {
  return (
    <tr className="h-row border-b border-line">
      <Th className="whitespace-nowrap">Mã</Th>
      <Th className="whitespace-nowrap">Tên</Th>
      <Th className="whitespace-nowrap">Thương hiệu</Th>
      <Th numeric className="whitespace-nowrap">
        Tồn
      </Th>
      <Th numeric className="whitespace-nowrap">
        Giá vốn
      </Th>
      <Th numeric className="whitespace-nowrap">
        Giá bán
      </Th>
      <Th className="whitespace-nowrap">Trạng thái</Th>
    </tr>
  );
}

function ProductRow({ item, onOpenDetail }: { item: ProductListItem } & Pick<ProductTableProps, "onOpenDetail">) {
  const qty = toNumber(item.qtyAvailable);
  const isOutOfStock = qty <= 0;

  function openDetail(e: React.MouseEvent<HTMLAnchorElement>) {
    // Modified clicks keep the browser behaviour (open in a new tab or window).
    if (!onOpenDetail || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    e.currentTarget.focus(); // the modal returns focus here; not every browser focuses a clicked link
    onOpenDetail(item.id);
  }

  return (
    <Tr className={ROW}>
      {/* Mã */}
      <Td code className={`${CELL} text-text-2`}>
        {item.code}
      </Td>
      {/* Tên + barcode */}
      <Td className={`${CELL} min-w-60`}>
        <div className="flex items-center gap-3">
          <ProductImage
            fileId={item.imageFileId}
            imageUrl={item.imageUrl}
            alt=""
            className="size-10 shrink-0 rounded-control object-cover"
            placeholder={() => (
              <span aria-hidden="true" className="size-10 shrink-0 rounded-control bg-surface-raised" />
            )}
          />
          <div className="min-w-0">
            <Link
              href={`/products/${item.id}`}
              onClick={openDetail}
              className="wrap-anywhere rounded-sm font-medium text-accent-ink hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {item.name}
            </Link>
            {item.barcode != null && (
              <span className="block wrap-anywhere font-mono text-xs tabular-nums text-text-3">{item.barcode}</span>
            )}
          </div>
        </div>
      </Td>
      {/* Thương hiệu */}
      <Td className={`${CELL} text-text-2`}>{item.brandName ?? "—"}</Td>
      {/* Tồn */}
      <Td numeric className={CELL}>
        {isOutOfStock ? (
          <Badge variant="error">
            <span className="sr-only">Hết hàng: </span>
            {qty}
          </Badge>
        ) : (
          qty
        )}
      </Td>
      {/* Giá vốn */}
      <Td numeric className={CELL}>
        {formatPrice(item.costPrice)}
      </Td>
      {/* Giá bán */}
      <Td numeric className={CELL}>
        {formatPrice(item.sellPrice)}
      </Td>
      {/* Trạng thái */}
      <Td className={CELL}>
        {item.isActive ? (
          <Badge variant="success">Đang bán</Badge>
        ) : (
          <Badge variant="default">Ngừng bán</Badge>
        )}
      </Td>
    </Tr>
  );
}
