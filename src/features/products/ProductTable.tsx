"use client";

import React from "react";
import Link from "next/link";
import { ProductImage } from "@/features/product-detail/ProductImage";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { formatVnd, toNumber } from "@/lib/format/number";
import type { ProductListItem } from "./types";
import type { ApiError } from "@/lib/api/client";

const exactVnd = new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND", maximumFractionDigits: 0 });

/** A digit string is an amount above 2^53 (see exact-money.ts); BigInt keeps every digit. */
function formatPrice(value: number | string): string {
  return typeof value === "string" && /^\d+$/.test(value) ? exactVnd.format(BigInt(value)) : formatVnd(value);
}

export interface ProductTableProps {
  status: "loading" | "success" | "error";
  items: ProductListItem[];
  error: ApiError | null;
  onRetry: () => void;
  /** Opens the detail over the list; without it the name link goes to the detail page. */
  onOpenDetail?: (productId: string) => void;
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
      <div className="overflow-x-auto">
        <table aria-busy="true" className="w-full text-sm">
          <caption className="sr-only">Danh sách sản phẩm (đang tải)</caption>
          <thead>
            <TableHead />
          </thead>
          <tbody>
            {Array.from({ length: 5 }, (_, i) => (
              <tr key={i} className="border-b border-gray-100">
                {Array.from({ length: 7 }, (__, j) => (
                  <td key={j} className="px-3 py-2.5">
                    <div className="h-4 rounded bg-gray-200 animate-pulse" />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  if (status === "error") {
    return (
      <div className="rounded border border-gray-200 p-6 text-sm text-gray-700">
        <p>Không tải được danh sách sản phẩm.</p>
        {error?.problem?.traceId && (
          <p className="mt-1 text-xs text-gray-400">
            Trace: {error.problem.traceId}
          </p>
        )}
        <Button
          variant="secondary"
          size="sm"
          className="mt-3"
          onClick={onRetry}
        >
          Thử lại
        </Button>
      </div>
    );
  }

  if (items.length === 0) {
    return <EmptyState title="Không tìm thấy sản phẩm" />;
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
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
    </div>
  );
}

function TableHead() {
  return (
    <tr className="border-b border-gray-200 bg-gray-50 text-xs font-semibold uppercase tracking-wide text-gray-500">
      <th scope="col" className="px-3 py-2 text-left">
        Mã
      </th>
      <th scope="col" className="px-3 py-2 text-left">
        Tên
      </th>
      <th scope="col" className="px-3 py-2 text-left">
        Thương hiệu
      </th>
      <th scope="col" className="px-3 py-2 text-right">
        Tồn
      </th>
      <th scope="col" className="px-3 py-2 text-right">
        Giá vốn
      </th>
      <th scope="col" className="px-3 py-2 text-right">
        Giá bán
      </th>
      <th scope="col" className="px-3 py-2 text-left">
        Trạng thái
      </th>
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
    <tr className="border-b border-gray-100 hover:bg-gray-50">
      {/* Mã */}
      <td className="px-3 py-2.5 font-mono text-xs text-gray-700">
        {item.code}
      </td>
      {/* Tên + barcode */}
      <td className="px-3 py-2.5">
        <div className="flex items-center gap-2">
          <ProductImage
            fileId={item.imageFileId}
            imageUrl={item.imageUrl}
            alt=""
            className="h-10 w-10 shrink-0 rounded object-cover"
            placeholder={() => (
              <span aria-hidden="true" className="h-10 w-10 shrink-0 rounded bg-gray-100" />
            )}
          />
          <div className="min-w-0">
            <Link href={`/products/${item.id}`} onClick={openDetail} className="font-medium text-primary-600 hover:underline">
              {item.name}
            </Link>
            {item.barcode != null && (
              <span className="block text-xs text-gray-400">{item.barcode}</span>
            )}
          </div>
        </div>
      </td>
      {/* Thương hiệu */}
      <td className="px-3 py-2.5 text-gray-600">
        {item.brandName ?? "—"}
      </td>
      {/* Tồn */}
      <td className="px-3 py-2.5 text-right">
        {isOutOfStock ? (
          <Badge variant="error">
            <span className="sr-only">Hết hàng: </span>
            {qty}
          </Badge>
        ) : (
          <span className="text-gray-700">{qty}</span>
        )}
      </td>
      {/* Giá vốn */}
      <td className="px-3 py-2.5 text-right tabular-nums text-gray-700">
        {formatPrice(item.costPrice)}
      </td>
      {/* Giá bán */}
      <td className="px-3 py-2.5 text-right tabular-nums text-gray-700">
        {formatPrice(item.sellPrice)}
      </td>
      {/* Trạng thái */}
      <td className="px-3 py-2.5">
        {item.isActive ? (
          <Badge variant="success">Đang bán</Badge>
        ) : (
          <Badge variant="default">Ngừng bán</Badge>
        )}
      </td>
    </tr>
  );
}
