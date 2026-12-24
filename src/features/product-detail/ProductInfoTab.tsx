"use client";

/** Tab "Thông tin" of SCR-027 (PO-005 image 4; AC-020-52..59). */
import React from "react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Tag } from "@/components/ui/tag";
import {
  PRODUCT_STATUS_LABELS,
  PRODUCT_TYPE_LABELS,
  type ProductDetail,
} from "@/features/product-form/types";
import { cn } from "@/lib/utils";
import { formatAmount, formatCreatedAt, formatMargin } from "./format";

const CARD = "rounded-card border border-line bg-surface-card p-4 sm:p-5";
const INFO_CARD = `${CARD} grid gap-x-4 gap-y-2 text-sm sm:grid-cols-2`;

/**
 * One "Label: value" pair. `figure` sets the value in the mono, tabular face (codes, amounts,
 * dates); an unset value stays empty. `wrap-anywhere` lets a long unbroken value wrap in place.
 */
function Info({
  label,
  children,
  wide,
  figure,
}: {
  label: string;
  children: React.ReactNode;
  wide?: boolean;
  figure?: boolean;
}) {
  return (
    <div className={cn("flex gap-1", wide && "sm:col-span-2")}>
      <dt className="shrink-0 text-text-2">{label}:</dt>
      <dd className={cn("min-w-0 font-medium text-text wrap-anywhere", figure && "font-mono tabular-nums")}>
        {children}
      </dd>
    </div>
  );
}

function Price({ value, margin }: { value: number | string | null; margin: number | string | null }) {
  const percent = formatMargin(margin);
  return (
    <>
      {formatAmount(value)}
      {percent !== null && <span className="font-normal text-text-2"> (Lãi: {percent})</span>}
    </>
  );
}

export function ProductInfoTab({ product }: { product: ProductDetail }) {
  return (
    <div className="space-y-4">
      <div className={cn(CARD, "flex flex-wrap items-center justify-between gap-2")}>
        <h3 className="text-lg font-medium text-text">Thông tin</h3>
        <p className="text-sm text-text-2">
          Trạng thái: <Badge variant="info">{PRODUCT_STATUS_LABELS[product.status]}</Badge>
        </p>
      </div>

      <div className="grid items-start gap-4 md:grid-cols-3">
        <div className="min-w-0 space-y-4 md:col-span-2">
          <dl className={INFO_CARD}>
            <Info label="Tên" wide>{product.name}</Info>
            <Info label="Mã" figure>{product.code}</Info>
            <Info label="Mã vạch" figure>{product.barcode}</Info>
            <Info label="Mã sản phẩm cha" figure>{product.parentCode}</Info>
            <Info label="Thương hiệu">{product.brandName}</Info>
            <Info label="Danh mục">{product.categoryName}</Info>
            <Info label="Nhà cung cấp">
              {product.supplierId && (
                <Link
                  href={`/products/suppliers/${product.supplierId}/edit`}
                  className="rounded-sm text-accent-ink hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {product.supplierName}
                </Link>
              )}
            </Info>
            <Info label="Loại sản phẩm">{PRODUCT_TYPE_LABELS[product.productType]}</Info>
            <Info label="Đơn vị tính">{product.unit}</Info>
            <Info label="Người tạo" wide>{product.createdByName}</Info>
            <Info label="Ngày tạo" wide figure>{formatCreatedAt(product.createdAt)}</Info>
            <Info label="Khối lượng" wide figure>
              {product.weightGrams === null ? "" : `${formatAmount(product.weightGrams)} gr`}
            </Info>
          </dl>

          <dl className={INFO_CARD}>
            <Info label="Giá nhập" figure>{formatAmount(product.purchasePrice)}</Info>
            <Info label="Giá bán" figure>
              <Price value={product.sellPrice} margin={product.sellMarginPercent} />
            </Info>
            <Info label="Giá vốn" figure>{formatAmount(product.costPrice)}</Info>
            <Info label="Giá sỉ" figure>
              <Price value={product.wholesalePrice} margin={product.wholesaleMarginPercent} />
            </Info>
          </dl>
        </div>

        <section aria-label="Nhãn" className={cn(CARD, "min-w-0")}>
          <h3 className="text-lg font-medium text-text">Nhãn</h3>
          {product.tags.length > 0 && (
            <ul className="mt-3 flex flex-wrap gap-2">
              {product.tags.map((tag) => (
                <li key={tag} className="flex max-w-full">
                  <Tag label={tag} className="min-w-0 max-w-full wrap-anywhere" />
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
