"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { DashboardCard } from "./DashboardCard";
import { Select } from "@/components/ui/select";
import { useApiClient } from "@/lib/api/use-api-client";
import { useDepotFilter } from "@/features/depot-filter/useDepotFilter";
import { getOrderStatus } from "./dashboard-api";
import { PERIOD_PRESETS, presetRange, type PeriodPreset } from "./period";
import { formatPercent, formatQty } from "@/lib/format/number";
import type { OrderStatusBreakdown } from "./order-domain-types";
import { ApiError } from "@/lib/api/client";

export function OrderStatusCard() {
  const client = useApiClient();
  const { depotId } = useDepotFilter();
  const [preset, setPreset] = useState<PeriodPreset>("7d");
  const [status, setStatus] = useState<
    "loading" | "unavailable" | "error" | "empty" | "success"
  >("loading");
  const [data, setData] = useState<OrderStatusBreakdown | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [retryCount, setRetryCount] = useState(0);

  const { from, to } = useMemo(() => presetRange(preset), [preset]);

  useEffect(() => {
    let cancelled = false;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setStatus("loading");
    setData(null);

    getOrderStatus(client, { from, to, depotId })
      .then((res) => {
        if (!cancelled) {
          setData(res);
          const isEmpty = res.statuses.every((s) => s.count === 0);
          setStatus(isEmpty ? "empty" : "success");
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          if (err instanceof ApiError && err.status === 404) {
            setStatus("unavailable");
          } else {
            setErrorMsg(err instanceof Error ? err.message : "Lỗi");
            setStatus("error");
          }
        }
      });

    return () => {
      cancelled = true;
    };
  }, [client, from, to, depotId, retryCount]);

  return (
    <DashboardCard
      id="order-status"
      title="Trạng thái đơn hàng"
      state={status}
      error={errorMsg}
      onRetry={() => setRetryCount((n) => n + 1)}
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
        <ul className="divide-y divide-gray-50 text-sm">
          {data.statuses.map((s) => {
            const href = depotId
              ? `/orders?status=${s.code}&depotId=${depotId}`
              : `/orders?status=${s.code}`;
            return (
              <li key={s.code} className="flex items-center justify-between py-1.5">
                <span className="text-gray-700">{s.name}</span>
                <div className="flex items-center gap-3 text-right">
                  <span className="text-xs text-gray-400">
                    {formatPercent(s.share)}
                  </span>
                  <Link
                    href={href}
                    className="font-medium tabular-nums text-primary-600 hover:underline"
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
