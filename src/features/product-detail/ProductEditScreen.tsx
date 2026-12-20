"use client";

/** `/products/[id]/edit` — loads EP-008, then SCR-026 in edit mode (AC-020-44..48). */
import React from "react";
import { useParams } from "next/navigation";
import { PageContainer } from "@/components/layout/page-container";
import { Spinner } from "@/components/ui/spinner";
import { ProductForm } from "@/features/product-form/ProductForm";
import type { ProductDetail } from "@/features/product-form/types";
import { useApiResource } from "@/lib/api/use-api-resource";
import { isProductId } from "./format";
import { getProduct } from "./product-detail-api";
import { ProductLoadError } from "./ProductLoadError";

const TITLE = "Sửa sản phẩm";

export function ProductEditScreen() {
  const id = useParams<{ id: string }>()?.id ?? "";

  if (!isProductId(id)) {
    return (
      <PageContainer title={TITLE}>
        <ProductLoadError notFound />
      </PageContainer>
    );
  }
  return <ProductEditLoader key={id} id={id} />;
}

function ProductEditLoader({ id }: { id: string }) {
  const { status, data, error, retry } = useApiResource<ProductDetail>(
    (client) => getProduct(client, id),
    `product-edit-${id}`,
  );

  if (status === "success" && data) return <ProductForm initialData={data} />;

  return (
    <PageContainer title={TITLE}>
      {status === "loading" ? (
        <div aria-busy="true" className="flex justify-center p-8">
          <Spinner />
        </div>
      ) : (
        <ProductLoadError notFound={error?.status === 404} error={error} onRetry={retry} />
      )}
    </PageContainer>
  );
}
