"use client";

/** Edit supplier page body — loads EP-031 then renders SupplierForm. */
import React from "react";
import { useParams } from "next/navigation";
import { PageContainer } from "@/components/layout/page-container";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { useApiResource } from "@/lib/api/use-api-resource";
import { getSupplier } from "./suppliers-api";
import { SupplierForm } from "./SupplierForm";
import type { SupplierDetail } from "./types";

export function SupplierEditScreen() {
  const params = useParams<{ id: string }>();
  const id = params?.id ?? "";
  const { status, data, error, retry } = useApiResource<SupplierDetail>(
    (client) => getSupplier(client, id),
    `supplier-edit-${id}`,
  );

  if (status === "loading") {
    return (
      <PageContainer title="Sửa nhà cung cấp">
        <div role="status" aria-busy="true" className="flex items-center gap-2 text-sm text-text-2">
          {/* Same look as the shared Spinner; the status region around it carries the text. */}
          <span
            aria-hidden="true"
            data-essential-motion
            className="inline-block size-4 animate-spin rounded-full border-2 border-line-strong border-t-accent"
          />
          Đang tải thông tin nhà cung cấp...
        </div>
      </PageContainer>
    );
  }

  if (status === "error" || !data) {
    const notFound = error?.status === 404;
    return (
      <PageContainer title="Sửa nhà cung cấp">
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
          <p>{notFound ? "Không tìm thấy nhà cung cấp." : "Không tải được thông tin nhà cung cấp."}</p>
          {!notFound && error?.problem?.traceId && (
            <p className="mt-1 font-mono text-xs text-text-2">Trace: {error.problem.traceId}</p>
          )}
        </Alert>
      </PageContainer>
    );
  }

  return <SupplierForm initialData={data} />;
}
