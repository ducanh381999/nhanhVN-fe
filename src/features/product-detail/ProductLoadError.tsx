"use client";

/** Failed EP-008 load: unknown id (AC-020-63) or another error with retry (AC-020-64). */
import React from "react";
import Link from "next/link";
import { Alert } from "@/components/ui/alert";
import { Button, buttonClasses } from "@/components/ui/button";
import type { ApiError } from "@/lib/api/client";

export interface ProductLoadErrorProps {
  notFound: boolean;
  error?: ApiError | null;
  onRetry?: () => void;
  /** Lets the modal close itself when the user goes back to the list. */
  onBackToList?: () => void;
}

export function ProductLoadError({ notFound, error, onRetry, onBackToList }: ProductLoadErrorProps) {
  if (notFound) {
    return (
      <Alert
        variant="error"
        action={
          <Link href="/products" onClick={onBackToList} className={buttonClasses("secondary", "sm")}>
            Quay lại danh sách sản phẩm
          </Link>
        }
      >
        Không tìm thấy sản phẩm
      </Alert>
    );
  }
  return (
    <Alert
      variant="error"
      action={
        <Button variant="secondary" size="sm" onClick={onRetry}>
          Thử lại
        </Button>
      }
    >
      <p>Không tải được thông tin sản phẩm.</p>
      {error?.problem?.traceId && (
        <p className="mt-1 font-mono text-xs text-text-2">Trace: {error.problem.traceId}</p>
      )}
    </Alert>
  );
}
