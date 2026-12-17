"use client";

import React from "react";
import { Spinner } from "@/components/ui/spinner";
import { EmptyState } from "@/components/ui/empty-state";
import { Button } from "@/components/ui/button";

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
      className={[
        "flex flex-col rounded-lg border border-gray-200 bg-white overflow-hidden",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
    >
      {/* Card header */}
      <div className="flex items-center justify-between gap-2 border-b border-gray-100 px-4 py-3">
        <h2 id={headingId} className="text-sm font-semibold text-gray-900">
          {title}
        </h2>
        {controls && <div className="flex items-center gap-2">{controls}</div>}
      </div>

      {/* Card body */}
      <div className="flex-1 p-4">
        {state === "loading" && (
          <div className="flex items-center justify-center py-8">
            <Spinner />
          </div>
        )}

        {state === "unavailable" && (
          <EmptyState
            title="Chưa có dữ liệu"
            description="Cần phân hệ đơn hàng (chưa triển khai)."
          />
        )}

        {state === "error" && (
          <div className="text-sm text-gray-700">
            <p>{error ?? "Không tải được dữ liệu."}</p>
            {onRetry && (
              <Button
                variant="secondary"
                size="sm"
                className="mt-3"
                onClick={onRetry}
              >
                Thử lại
              </Button>
            )}
          </div>
        )}

        {state === "empty" && (
          <EmptyState title="Không có dữ liệu cho bộ lọc này" />
        )}

        {state === "success" && children}
      </div>
    </section>
  );
}
