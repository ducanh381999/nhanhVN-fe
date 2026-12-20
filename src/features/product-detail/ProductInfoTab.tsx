"use client";

/** Tab "Thông tin" of SCR-027 (PO-005 image 4; AC-020-52..59). */
import React from "react";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import {
  PRODUCT_STATUS_LABELS,
  PRODUCT_TYPE_LABELS,
  type ProductDetail,
} from "@/features/product-form/types";
import { formatAmount, formatCreatedAt, formatMargin } from "./format";

const cardClass = "rounded border border-gray-200 bg-white p-4";

function Info({ label, children, wide }: { label: string; children: React.ReactNode; wide?: boolean }) {
  return (
    <div className={`flex gap-1 ${wide ? "sm:col-span-2" : ""}`}>
      <dt className="shrink-0 text-gray-600">{label}:</dt>
      <dd className="min-w-0 break-words font-medium text-gray-900">{children}</dd>
    </div>
  );
}

function Price({ value, margin }: { value: number | string | null; margin: number | string | null }) {
  const percent = formatMargin(margin);
  return (
    <>
      {formatAmount(value)}
      {percent !== null && <span className="font-normal"> (Lãi: {percent})</span>}
    </>
  );
}

export function ProductInfoTab({ product }: { product: ProductDetail }) {
  return (
    <div className="space-y-4">
      <div className={`${cardClass} flex flex-wrap items-center justify-between gap-2`}>
        <h3 className="text-base font-semibold text-gray-900">Thông tin</h3>
        <p className="text-sm text-gray-700">
          Trạng thái: <Badge variant="info">{PRODUCT_STATUS_LABELS[product.status]}</Badge>
        </p>
      </div>

      <div className="grid items-start gap-4 md:grid-cols-3">
        <div className="space-y-4 md:col-span-2">
          <dl className={`${cardClass} grid gap-x-4 gap-y-2 text-sm sm:grid-cols-2`}>
            <Info label="Tên" wide>{product.name}</Info>
            <Info label="Mã">{product.code}</Info>
            <Info label="Mã vạch">{product.barcode}</Info>
            <Info label="Mã sản phẩm cha">{product.parentCode}</Info>
            <Info label="Thương hiệu">{product.brandName}</Info>
            <Info label="Danh mục">{product.categoryName}</Info>
            <Info label="Nhà cung cấp">
              {product.supplierId && (
                <Link href={`/products/suppliers/${product.supplierId}/edit`} className="text-primary-600 hover:underline">
                  {product.supplierName}
                </Link>
              )}
            </Info>
            <Info label="Loại sản phẩm">{PRODUCT_TYPE_LABELS[product.productType]}</Info>
            <Info label="Đơn vị tính">{product.unit}</Info>
            <Info label="Người tạo" wide>{product.createdByName}</Info>
            <Info label="Ngày tạo" wide>{formatCreatedAt(product.createdAt)}</Info>
            <Info label="Khối lượng" wide>
              {product.weightGrams === null ? "" : `${formatAmount(product.weightGrams)} gr`}
            </Info>
          </dl>

          <dl className={`${cardClass} grid gap-x-4 gap-y-2 text-sm sm:grid-cols-2`}>
            <Info label="Giá nhập">{formatAmount(product.purchasePrice)}</Info>
            <Info label="Giá bán">
              <Price value={product.sellPrice} margin={product.sellMarginPercent} />
            </Info>
            <Info label="Giá vốn">{formatAmount(product.costPrice)}</Info>
            <Info label="Giá sỉ">
              <Price value={product.wholesalePrice} margin={product.wholesaleMarginPercent} />
            </Info>
          </dl>
        </div>

        <section aria-label="Nhãn" className={cardClass}>
          <h3 className="text-base font-semibold text-gray-900">Nhãn</h3>
          {product.tags.length > 0 && (
            <ul className="mt-3 flex flex-wrap gap-2">
              {product.tags.map((tag) => (
                <li key={tag} className="rounded bg-gray-100 px-2 py-0.5 text-sm text-gray-800">
                  {tag}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
