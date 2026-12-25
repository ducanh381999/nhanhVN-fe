"use client";

/** Edit category page body — loads EP-041 then renders CategoryForm (SCR-025, AC-019-23). */
import React from "react";
import { useParams } from "next/navigation";
import { PageContainer } from "@/components/layout/page-container";
import { Alert } from "@/components/ui/alert";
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
        <div role="status" aria-busy="true" className="flex items-center gap-2 text-sm text-text-2">
          {/* Same look as the shared Spinner; the status region around it carries the text. */}
          <span
            aria-hidden="true"
            data-essential-motion
            className="inline-block size-4 animate-spin rounded-full border-2 border-line-strong border-t-accent"
          />
          Đang tải thông tin danh mục...
        </div>
      </PageContainer>
    );
  }

  if (status === "error" || !data) {
    const notFound = error?.status === 404;
    return (
      <PageContainer title="Sửa danh mục">
        <Alert
          variant="error"
          action={
            notFound ? undefined : (
              <Button variant="secondary" size="sm" onClick={retry}>
                Thử lại
              </Button>
            )
          }
        >
          <p>{notFound ? "Không tìm thấy danh mục" : "Không tải được thông tin danh mục."}</p>
          {!notFound && error?.problem?.traceId && (
            <p className="mt-1 font-mono text-xs text-text-2">Trace: {error.problem.traceId}</p>
          )}
        </Alert>
      </PageContainer>
    );
  }

  return <CategoryForm initialData={data} />;
}
