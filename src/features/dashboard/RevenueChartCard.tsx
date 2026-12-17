"use client";

import React, { useState } from "react";
import { DashboardCard, type DashboardCardState } from "./DashboardCard";
import { RevenueChart } from "./RevenueChart";
import { Select } from "@/components/ui/select";
import { useApiResource } from "@/lib/api/use-api-resource";
import { useDepotFilter } from "@/features/depot-filter/useDepotFilter";
import { getRevenueChart } from "./dashboard-api";
import type { RevenueChart as RevenueChartData } from "./order-domain-types";

const DAYS_OPTIONS = [
  { value: "7", label: "7 ngày" },
  { value: "14", label: "14 ngày" },
  { value: "30", label: "30 ngày" },
];

export function RevenueChartCard() {
  const { depotId } = useDepotFilter();
  const [days, setDays] = useState(14);

  const key = JSON.stringify({ endpoint: "revenue-chart", days, depotId });
  const { status: fetchStatus, data, error, retry } = useApiResource<RevenueChartData>(
    (client) => getRevenueChart(client, { days, depotId }),
    key,
  );

  const cardState: DashboardCardState = (() => {
    if (fetchStatus === "loading") return "loading";
    if (fetchStatus === "error") return error?.status === 404 ? "unavailable" : "error";
    return "success";
  })();

  return (
    <DashboardCard
      id="revenue-chart"
      title="Doanh thu"
      state={cardState}
      error={fetchStatus === "error" ? (error?.message ?? null) : null}
      onRetry={retry}
      controls={
        <Select
          options={DAYS_OPTIONS}
          value={String(days)}
          onChange={(v) => setDays(Number(v))}
          size="sm"
          aria-label="Số ngày"
        />
      }
      className="xl:col-span-2"
    >
      {data && <RevenueChart data={data} />}
    </DashboardCard>
  );
}
