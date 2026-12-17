"use client";

import React, { useEffect, useState } from "react";
import { DashboardCard } from "./DashboardCard";
import { useApiClient } from "@/lib/api/use-api-client";
import { useDepotFilter } from "@/features/depot-filter/useDepotFilter";
import { getInventoryKpis, type InventoryKpisResponse } from "./dashboard-api";
import { formatVnd, formatQty, toNumber } from "@/lib/format/number";
import { formatInstant } from "@/lib/format/date";

export function InventoryCard() {
  const client = useApiClient();
  const { depotId } = useDepotFilter();
  const [status, setStatus] = useState<"loading" | "error" | "success">(
    "loading",
  );
  const [data, setData] = useState<InventoryKpisResponse | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    let cancelled = false;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setStatus("loading");
    setData(null);

    getInventoryKpis(client, { depotId })
      .then((res) => {
        if (!cancelled) {
          setData(res);
          setStatus("success");
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setErrorMsg(err instanceof Error ? err.message : "Lỗi");
          setStatus("error");
        }
      });

    return () => {
      cancelled = true;
    };
  }, [client, depotId, retryCount]);

  return (
    <DashboardCard
      id="inventory"
      title="Tồn kho"
      state={status}
      error={errorMsg}
      onRetry={() => setRetryCount((n) => n + 1)}
    >
      {data && (
        <div>
          <div className="grid grid-cols-3 gap-4 mb-3">
            <StatTile
              label="Tổng tồn"
              value={formatQty(toNumber(data.totalQtyOnHand))}
            />
            <StatTile
              label="Giá trị vốn"
              value={formatVnd(toNumber(data.totalCostValue))}
            />
            <StatTile
              label="Giá trị bán"
              value={formatVnd(toNumber(data.totalSellValue))}
            />
          </div>
          <p className="text-xs text-gray-400">
            Cập nhật{" "}
            <time dateTime={data.asOf}>{formatInstant(data.asOf)}</time>
          </p>
        </div>
      )}
    </DashboardCard>
  );
}

function StatTile({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded bg-gray-50 p-3">
      <p className="text-xs text-gray-500">{label}</p>
      <p className="mt-0.5 text-sm font-semibold text-gray-900 tabular-nums break-all">
        {value}
      </p>
    </div>
  );
}
