"use client";

/**
 * Edit customer page — loads CustomerDetail via EP-021, then renders
 * CustomerForm in edit mode.
 */
import React from "react";
import { useParams } from "next/navigation";
import { PageContainer } from "@/components/layout/page-container";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { useApiResource } from "@/lib/api/use-api-resource";
import { getCustomer } from "@/features/customers/customers-api";
import { CustomerForm } from "@/features/customers/CustomerForm";
import type { CustomerDetail } from "@/features/customers/types";

export default function EditCustomerPage() {
  const params = useParams<{ id: string }>();
  const id = params?.id ?? "";

  const { status, data, error, retry } = useApiResource<CustomerDetail>(
    (client) => getCustomer(client, id),
    `customer-edit-${id}`,
  );

  if (status === "loading") {
    return (
      <PageContainer title="Sửa khách hàng">
        <div
          role="status"
          aria-label="Đang tải..."
          aria-busy="true"
          className="flex items-center gap-2 text-sm text-text-2"
        >
          {/* Same look as the shared Spinner; the status region around it carries the name. */}
          <span
            aria-hidden="true"
            data-essential-motion
            className="inline-block size-4 animate-spin rounded-full border-2 border-line-strong border-t-accent"
          />
          Đang tải thông tin khách hàng...
        </div>
      </PageContainer>
    );
  }

  if (status === "error" || !data) {
    return (
      <PageContainer title="Sửa khách hàng">
        <Alert
          variant="error"
          action={
            <Button variant="secondary" size="sm" onClick={retry}>
              Thử lại
            </Button>
          }
        >
          <p>Không tải được thông tin khách hàng.</p>
          {error?.problem?.traceId && (
            <p className="mt-1 font-mono text-xs text-text-2">
              Trace: {error.problem.traceId}
            </p>
          )}
        </Alert>
      </PageContainer>
    );
  }

  return <CustomerForm initialData={data} customerId={id} />;
}
