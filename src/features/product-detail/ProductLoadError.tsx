"use client";

/** Failed EP-008 load: unknown id (AC-020-63) or another error with retry (AC-020-64). */
import React from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import type { ApiError } from "@/lib/api/client";

export interface ProductLoadErrorProps {
  notFound: boolean;
  error?: ApiError | null;
  onRetry?: () => void;
  /** Lets the modal close itself when the user goes back to the list. */
  onBackToList?: () => void;
}

export function ProductLoadError({ notFound, error, onRetry, onBackToList }: ProductLoadErrorProps) {
  return (
    <div role="alert" className="rounded border border-gray-200 bg-white p-4 text-sm text-gray-700">
      <p>{notFound ? "Không tìm thấy sản phẩm" : "Không tải được thông tin sản phẩm."}</p>
      {notFound ? (
        <Link href="/products" onClick={onBackToList} className="mt-2 inline-block text-primary-600 hover:underline">
          Quay lại danh sách sản phẩm
        </Link>
      ) : (
        <>
          {error?.problem?.traceId && <p className="mt-1 text-xs text-gray-500">Trace: {error.problem.traceId}</p>}
          <Button variant="secondary" size="sm" className="mt-3" onClick={onRetry}>
            Thử lại
          </Button>
        </>
      )}
    </div>
  );
}
