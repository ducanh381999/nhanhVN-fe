"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { DashboardCard, type DashboardCardState } from "./DashboardCard";
import { Select } from "@/components/ui/select";
import { useApiResource } from "@/lib/api/use-api-resource";
import { useDepotFilter } from "@/features/depot-filter/useDepotFilter";
import { getOrderStatus } from "./dashboard-api";
import { PERIOD_PRESETS, presetRange, type PeriodPreset } from "./period";
import { formatPercent, formatQty } from "@/lib/format/number";
import type { OrderStatusBreakdown } from "./order-domain-types";

export function OrderStatusCard() {
  const { depotId } = useDepotFilter();
  const [preset, setPreset] = useState<PeriodPreset>("7d");

  const { from, to } = useMemo(() => presetRange(preset), [preset]);

  const key = JSON.stringify({ endpoint: "order-status", from, to, depotId });
  const { status: fetchStatus, data, error, retry } = useApiResource<OrderStatusBreakdown>(
    (client) => getOrderStatus(client, { from, to, depotId }),
    key,
  );

  const isEmpty =
    fetchStatus === "success" &&
    (data?.statuses.every((s) => s.count === 0) ?? false);

  const cardState: DashboardCardState = (() => {
    if (fetchStatus === "loading") return "loading";
    if (fetchStatus === "error") return error?.status === 404 ? "unavailable" : "error";
    if (isEmpty) return "empty";
    return "success";
  })();

  return (
    <DashboardCard
      id="order-status"
      title="Trạng thái đơn hàng"
      state={cardState}
      error={fetchStatus === "error" ? (error?.message ?? null) : null}
      onRetry={retry}
      controls={
        <Select
          options={PERIOD_PRESETS.map((p) => ({
            value: p.value,
            label: p.label,
          }))}
          value={preset}
          onChange={(v) => setPreset(v as PeriodPreset)}
          size="sm"
          aria-label="Chọn kỳ"
        />
      }
    >
      {data && (
        <ul className="divide-y divide-line text-sm">
          {data.statuses.map((s) => {
            const href = depotId
              ? `/orders?status=${s.code}&depotId=${depotId}`
              : `/orders?status=${s.code}`;
            return (
              <li
                key={s.code}
                className="flex h-row-compact items-center justify-between gap-4"
              >
                <span className="min-w-0 text-text">{s.name}</span>
                <div className="flex shrink-0 items-center gap-4 text-right">
                  <span className="font-mono text-xs tabular-nums text-text-3">
                    {formatPercent(s.share)}
                  </span>
                  <Link
                    href={href}
                    className="rounded-sm font-mono font-medium tabular-nums text-accent-ink transition-colors duration-(--dur-hover) ease-ui hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    {formatQty(s.count)}
                  </Link>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </DashboardCard>
  );
}
