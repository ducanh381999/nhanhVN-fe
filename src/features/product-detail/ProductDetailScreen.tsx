"use client";

/** `/products/[id]` — SCR-027 as a full page (AC-020-50, -63). */
import React from "react";
import { useParams } from "next/navigation";
import { PageContainer } from "@/components/layout/page-container";
import { isProductId } from "./format";
import { ProductDetailView } from "./ProductDetailView";
import { ProductLoadError } from "./ProductLoadError";

export function ProductDetailScreen() {
  const id = useParams<{ id: string }>()?.id ?? "";

  return (
    <PageContainer breadcrumbs={[{ label: "Sản phẩm", href: "/products" }, { label: "Chi tiết" }]}>
      {isProductId(id) ? (
        <div className="overflow-hidden rounded-card border border-line bg-surface-card">
          <ProductDetailView key={id} productId={id} />
        </div>
      ) : (
        <ProductLoadError notFound />
      )}
    </PageContainer>
  );
}
