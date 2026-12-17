"use client";

import React from "react";
import { DashboardCard } from "./DashboardCard";
import { useApiResource } from "@/lib/api/use-api-resource";
import { useDepotFilter } from "@/features/depot-filter/useDepotFilter";
import { getInventoryKpis, type InventoryKpisResponse } from "./dashboard-api";
import { formatVnd, formatQty, toNumber } from "@/lib/format/number";
import { formatInstant } from "@/lib/format/date";

export function InventoryCard() {
  const { depotId } = useDepotFilter();

  const key = JSON.stringify({ endpoint: "inventory", depotId });
  const { status, data, error, retry } = useApiResource<InventoryKpisResponse>(
    (client) => getInventoryKpis(client, { depotId }),
    key,
  );

  return (
    <DashboardCard
      id="inventory"
      title="Tồn kho"
      state={status}
      error={status === "error" ? (error?.message ?? null) : null}
      onRetry={retry}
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
