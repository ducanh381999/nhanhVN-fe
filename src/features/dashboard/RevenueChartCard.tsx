"use client";

import React, { useEffect, useState } from "react";
import { DashboardCard } from "./DashboardCard";
import { RevenueChart } from "./RevenueChart";
import { Select } from "@/components/ui/select";
import { useApiClient } from "@/lib/api/use-api-client";
import { useDepotFilter } from "@/features/depot-filter/useDepotFilter";
import { getRevenueChart } from "./dashboard-api";
import type { RevenueChart as RevenueChartData } from "./order-domain-types";
import { ApiError } from "@/lib/api/client";

const DAYS_OPTIONS = [
  { value: "7", label: "7 ngày" },
  { value: "14", label: "14 ngày" },
  { value: "30", label: "30 ngày" },
];

export function RevenueChartCard() {
  const client = useApiClient();
  const { depotId } = useDepotFilter();
  const [days, setDays] = useState(14);
  const [status, setStatus] = useState<
    "loading" | "unavailable" | "error" | "success"
  >("loading");
  const [data, setData] = useState<RevenueChartData | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    let cancelled = false;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setStatus("loading");
    setData(null);

    getRevenueChart(client, { days, depotId })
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
            setErrorMsg(err instanceof Error ? err.message : "Lỗi");
            setStatus("error");
          }
        }
      });

    return () => {
      cancelled = true;
    };
  }, [client, days, depotId, retryCount]);

  return (
    <DashboardCard
      id="revenue-chart"
      title="Doanh thu"
      state={status}
      error={errorMsg}
      onRetry={() => setRetryCount((n) => n + 1)}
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
