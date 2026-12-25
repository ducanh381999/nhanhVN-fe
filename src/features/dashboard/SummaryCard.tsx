"use client";

import React, { useMemo, useState } from "react";
import { DashboardCard, type DashboardCardState } from "./DashboardCard";
import { Select } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Td, Th, Tr } from "@/components/ui/table";
import { useApiResource } from "@/lib/api/use-api-resource";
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

export function SummaryCard() {
  const { depotId } = useDepotFilter();
  const [preset, setPreset] = useState<PeriodPreset>("7d");

  const { from, to } = useMemo(() => presetRange(preset), [preset]);

  const key = JSON.stringify({ endpoint: "summary", from, to, depotId });
  const { status: fetchStatus, data, error, retry } = useApiResource<DashboardSummary>(
    (client) => getSummary(client, { from, to, depotId }),
    key,
  );

  const isEmpty =
    fetchStatus === "success" &&
    (data?.channels.every((c) => c.revenue === 0 && c.orderCount === 0) ?? false);

  const cardState: DashboardCardState = (() => {
    if (fetchStatus === "loading") return "loading";
    if (fetchStatus === "error") return error?.status === 404 ? "unavailable" : "error";
    if (isEmpty) return "empty";
    return "success";
  })();

  return (
    <DashboardCard
      id="summary"
      title="Tổng quan"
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
        // Scrollable wrapper: focusable and named so a keyboard user can scroll the table (axe scrollable-region-focusable).
        <div
          role="region"
          tabIndex={0}
          aria-label="Tổng quan doanh thu theo kênh"
          className="overflow-x-auto rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <table className="w-full text-sm text-text">
            <caption className="sr-only">Tổng quan doanh thu theo kênh</caption>
            <thead>
              <tr className="h-row border-b border-line">
                <Th className="whitespace-nowrap">Kênh</Th>
                <Th numeric className="whitespace-nowrap">Doanh thu</Th>
                <Th numeric className="whitespace-nowrap">%DT</Th>
                <Th numeric className="whitespace-nowrap">Số đơn</Th>
                <Th numeric className="whitespace-nowrap">%ĐH</Th>
                <Th numeric className="whitespace-nowrap">GTTB</Th>
                <Th numeric className="whitespace-nowrap">Ads</Th>
                <Th numeric className="whitespace-nowrap">Lợi nhuận</Th>
                <Th numeric className="whitespace-nowrap">%LN</Th>
                <Th numeric className="whitespace-nowrap">%</Th>
              </tr>
            </thead>
            <tbody>
              {data.channels.map((ch) => (
                <Tr key={ch.id}>
                  <Td className="font-medium">{ch.name}</Td>
                  <Td numeric>{formatVnd(ch.revenue)}</Td>
                  <Td numeric>{formatPercent(ch.revenueShare)}</Td>
                  <Td numeric>{formatQty(ch.orderCount)}</Td>
                  <Td numeric>{formatPercent(ch.orderShare)}</Td>
                  <Td numeric>{formatVnd(ch.avgOrderValue)}</Td>
                  <Td numeric>{ch.adSpend != null ? formatVnd(ch.adSpend) : "—"}</Td>
                  <Td numeric>{formatVnd(ch.profit)}</Td>
                  <Td numeric>{formatPercent(ch.profitMargin)}</Td>
                  <Td numeric>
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
                  </Td>
                </Tr>
              ))}
              {/* Footer row */}
              <Tr className="border-t border-line-strong font-medium">
                <Td>Tổng</Td>
                <Td numeric>{formatVnd(data.totals.revenue)}</Td>
                <Td numeric>—</Td>
                <Td numeric>{formatQty(data.totals.orderCount)}</Td>
                <Td numeric>—</Td>
                <Td numeric>{formatVnd(data.totals.avgOrderValue)}</Td>
                <Td numeric>—</Td>
                <Td numeric>{formatVnd(data.totals.profit)}</Td>
                <Td numeric>{formatPercent(data.totals.profitMargin)}</Td>
                <Td numeric>
                  {data.totals.revenueChange == null
                    ? "—"
                    : formatSignedPercent(data.totals.revenueChange)}
                </Td>
              </Tr>
            </tbody>
          </table>
        </div>
      )}
    </DashboardCard>
  );
}
