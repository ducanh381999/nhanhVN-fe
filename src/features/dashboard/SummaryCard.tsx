"use client";

import React, { useEffect, useMemo, useState } from "react";
import { DashboardCard } from "./DashboardCard";
import { Select } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { useApiClient } from "@/lib/api/use-api-client";
import { useDepotFilter } from "@/features/depot-filter/useDepotFilter";
import { getSummary } from "./dashboard-api";
import { PERIOD_PRESETS, presetRange, type PeriodPreset } from "./period";
import {
  formatSignedPercent,
  formatVnd,
  formatPercent,
  formatQty,
} from "@/lib/format/number";
import type { DashboardSummary } from "./order-domain-types";
import { ApiError } from "@/lib/api/client";

export function SummaryCard() {
  const client = useApiClient();
  const { depotId } = useDepotFilter();
  const [preset, setPreset] = useState<PeriodPreset>("7d");
  const [status, setStatus] = useState<
    "loading" | "unavailable" | "error" | "success"
  >("loading");
  const [data, setData] = useState<DashboardSummary | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [retryCount, setRetryCount] = useState(0);

  const { from, to } = useMemo(() => presetRange(preset), [preset]);

  useEffect(() => {
    let cancelled = false;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setStatus("loading");
    setData(null);

    getSummary(client, { from, to, depotId })
      .then((res) => {
        if (!cancelled) {
          setData(res);
          setStatus("success");
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          if (err instanceof ApiError && err.status === 404) {
            setStatus("unavailable");
          } else {
            setErrorMsg(
              err instanceof Error ? err.message : "Lỗi không xác định",
            );
            setStatus("error");
          }
        }
      });

    return () => {
      cancelled = true;
    };
  }, [client, from, to, depotId, retryCount]);

  const isEmpty =
    data?.channels.every(
      (c) => c.revenue === 0 && c.orderCount === 0,
    ) ?? false;

  const cardState = (() => {
    if (status === "loading") return "loading";
    if (status === "unavailable") return "unavailable";
    if (status === "error") return "error";
    if (isEmpty) return "empty";
    return "success";
  })();

  return (
    <DashboardCard
      id="summary"
      title="Tổng quan"
      state={cardState}
      error={errorMsg}
      onRetry={() => setRetryCount((n) => n + 1)}
      controls={
        <Select
          options={PERIOD_PRESETS.map((p) => ({
            value: p.value,
            label: p.label,
          }))}
          value={preset}
          onChange={(v) => {
            setPreset(v as PeriodPreset);
          }}
          size="sm"
          aria-label="Chọn kỳ"
        />
      }
      className="xl:col-span-2"
    >
      {data && (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <caption className="sr-only">Tổng quan doanh thu theo kênh</caption>
            <thead>
              <tr className="border-b border-gray-100 text-xs font-semibold text-gray-500">
                <th scope="col" className="py-2 pr-3 text-left">Kênh</th>
                <th scope="col" className="py-2 pr-3 text-right">Doanh thu</th>
                <th scope="col" className="py-2 pr-3 text-right">%DT</th>
                <th scope="col" className="py-2 pr-3 text-right">Số đơn</th>
                <th scope="col" className="py-2 pr-3 text-right">%ĐH</th>
                <th scope="col" className="py-2 pr-3 text-right">GTTB</th>
                <th scope="col" className="py-2 pr-3 text-right">Ads</th>
                <th scope="col" className="py-2 pr-3 text-right">Lợi nhuận</th>
                <th scope="col" className="py-2 pr-3 text-right">%LN</th>
                <th scope="col" className="py-2 text-right">%</th>
              </tr>
            </thead>
            <tbody>
              {data.channels.map((ch) => (
                <tr key={ch.id} className="border-b border-gray-50">
                  <td className="py-2 pr-3 font-medium">{ch.name}</td>
                  <td className="py-2 pr-3 text-right tabular-nums">
                    {formatVnd(ch.revenue)}
                  </td>
                  <td className="py-2 pr-3 text-right tabular-nums">
                    {formatPercent(ch.revenueShare)}
                  </td>
                  <td className="py-2 pr-3 text-right tabular-nums">
                    {formatQty(ch.orderCount)}
                  </td>
                  <td className="py-2 pr-3 text-right tabular-nums">
                    {formatPercent(ch.orderShare)}
                  </td>
                  <td className="py-2 pr-3 text-right tabular-nums">
                    {formatVnd(ch.avgOrderValue)}
                  </td>
                  <td className="py-2 pr-3 text-right tabular-nums">
                    {ch.adSpend != null ? formatVnd(ch.adSpend) : "—"}
                  </td>
                  <td className="py-2 pr-3 text-right tabular-nums">
                    {formatVnd(ch.profit)}
                  </td>
                  <td className="py-2 pr-3 text-right tabular-nums">
                    {formatPercent(ch.profitMargin)}
                  </td>
                  <td className="py-2 text-right">
                    {ch.revenueChange == null ? (
                      <span>—</span>
                    ) : ch.revenueChange > 0 ? (
                      <Badge variant="success">
                        {formatSignedPercent(ch.revenueChange)}
                      </Badge>
                    ) : ch.revenueChange < 0 ? (
                      <Badge variant="error">
                        {formatSignedPercent(ch.revenueChange)}
                      </Badge>
                    ) : (
                      <span>{formatSignedPercent(0)}</span>
                    )}
                  </td>
                </tr>
              ))}
              {/* Footer row */}
              <tr className="border-t border-gray-200 font-semibold">
                <td className="py-2 pr-3">Tổng</td>
                <td className="py-2 pr-3 text-right tabular-nums">
                  {formatVnd(data.totals.revenue)}
                </td>
                <td className="py-2 pr-3 text-right">—</td>
                <td className="py-2 pr-3 text-right tabular-nums">
                  {formatQty(data.totals.orderCount)}
                </td>
                <td className="py-2 pr-3 text-right">—</td>
                <td className="py-2 pr-3 text-right tabular-nums">
                  {formatVnd(data.totals.avgOrderValue)}
                </td>
                <td className="py-2 pr-3 text-right">—</td>
                <td className="py-2 pr-3 text-right tabular-nums">
                  {formatVnd(data.totals.profit)}
                </td>
                <td className="py-2 pr-3 text-right tabular-nums">
                  {formatPercent(data.totals.profitMargin)}
                </td>
                <td className="py-2 text-right">
                  {data.totals.revenueChange == null
                    ? "—"
                    : formatSignedPercent(data.totals.revenueChange)}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      )}
    </DashboardCard>
  );
}
