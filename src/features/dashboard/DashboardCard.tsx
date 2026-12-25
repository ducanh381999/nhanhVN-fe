"use client";

import React from "react";
import { SkeletonRows } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/ui/empty-state";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export type DashboardCardState =
  | "loading"
  | "unavailable"
  | "error"
  | "empty"
  | "success";

export interface DashboardCardProps {
  id: string;
  title: string;
  controls?: React.ReactNode;
  state: DashboardCardState;
  error?: string | null;
  onRetry?: () => void;
  children?: React.ReactNode;
  className?: string;
}

/**
 * One dashboard surface (REQ-007 v3, T-258): card radius and hairline from the tokens, no
 * shadow at rest, a 16/500 title, and the shared Skeleton, Alert and EmptyState for the
 * loading, error and empty states. Wording and behaviour are unchanged.
 */
export function DashboardCard({
  id,
  title,
  controls,
  state,
  error,
  onRetry,
  children,
  className = "",
}: DashboardCardProps) {
  const headingId = `dashboard-card-title-${id}`;

  return (
    <section
      aria-labelledby={headingId}
      className={cn(
        "flex min-w-0 flex-col overflow-hidden rounded-card border border-line bg-surface-card",
        className,
      )}
    >
      {/* Card header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-5 py-3">
        <h2 id={headingId} className="text-lg font-medium text-text">
          {title}
        </h2>
        {controls && <div className="flex flex-wrap items-center gap-2">{controls}</div>}
      </div>

      {/* Card body */}
      <div className="min-w-0 flex-1 p-5">
        {state === "loading" && <SkeletonRows rows={3} />}

        {state === "unavailable" && (
          <EmptyState
            className="py-8"
            title="Chưa có dữ liệu"
            description="Cần phân hệ đơn hàng (chưa triển khai)."
          />
        )}

        {state === "error" && (
          <Alert
            variant="error"
            action={
              onRetry ? (
                <Button variant="secondary" size="sm" onClick={onRetry}>
                  Thử lại
                </Button>
              ) : undefined
            }
          >
            {error ?? "Không tải được dữ liệu."}
          </Alert>
        )}

        {state === "empty" && (
          <EmptyState className="py-8" title="Không có dữ liệu cho bộ lọc này" />
        )}

        {state === "success" && children}
      </div>
    </section>
  );
}
