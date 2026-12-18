"use client";

/** Edit supplier page body — loads EP-031 then renders SupplierForm. */
import React from "react";
import { useParams } from "next/navigation";
import { PageContainer } from "@/components/layout/page-container";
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
        <div role="status" aria-busy="true" className="text-sm text-gray-600">
          Đang tải thông tin nhà cung cấp...
        </div>
      </PageContainer>
    );
  }

  if (status === "error" || !data) {
    const notFound = error?.status === 404;
    return (
      <PageContainer title="Sửa nhà cung cấp">
        <div role="alert" className="text-sm text-gray-700">
          <p>{notFound ? "Không tìm thấy nhà cung cấp." : "Không tải được thông tin nhà cung cấp."}</p>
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

  return <SupplierForm initialData={data} />;
}
