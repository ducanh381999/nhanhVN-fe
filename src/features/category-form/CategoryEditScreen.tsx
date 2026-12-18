"use client";

/** Edit category page body — loads EP-041 then renders CategoryForm (SCR-025, AC-019-23). */
import React from "react";
import { useParams } from "next/navigation";
import { PageContainer } from "@/components/layout/page-container";
import { Button } from "@/components/ui/button";
import { getCategory } from "@/features/categories/categories-api";
import type { CategoryDetail } from "@/features/categories/types";
import { useApiResource } from "@/lib/api/use-api-resource";
import { CategoryForm } from "./CategoryForm";

export function CategoryEditScreen() {
  const params = useParams<{ id: string }>();
  const id = params?.id ?? "";
  const { status, data, error, retry } = useApiResource<CategoryDetail>(
    (client) => getCategory(client, id),
    `category-edit-${id}`,
  );

  if (status === "loading") {
    return (
      <PageContainer title="Sửa danh mục">
        <div role="status" aria-busy="true" className="text-sm text-gray-600">
          Đang tải thông tin danh mục...
        </div>
      </PageContainer>
    );
  }

  if (status === "error" || !data) {
    const notFound = error?.status === 404;
    return (
      <PageContainer title="Sửa danh mục">
        <div role="alert" className="text-sm text-gray-700">
          <p>{notFound ? "Không tìm thấy danh mục" : "Không tải được thông tin danh mục."}</p>
          {!notFound && error?.problem?.traceId && (
            <p className="mt-1 text-xs text-gray-500">Trace: {error.problem.traceId}</p>
          )}
          {!notFound && (
            <Button variant="secondary" size="sm" className="mt-3" onClick={retry}>
              Thử lại
            </Button>
          )}
        </div>
      </PageContainer>
    );
  }

  return <CategoryForm initialData={data} />;
}
