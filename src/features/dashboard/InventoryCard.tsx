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
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap gap-x-6 gap-y-4">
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
          <p className="text-xs text-text-3">
            Cập nhật{" "}
            <time dateTime={data.asOf}>{formatInstant(data.asOf)}</time>
          </p>
        </div>
      )}
    </DashboardCard>
  );
}

/** A label and a key figure (28/32, weight 500, tabular). No box, icon or sparkline. */
function StatTile({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-48 flex-1">
      <p className="text-sm text-text-2">{label}</p>
      <p className="mt-1 break-words text-3xl font-medium tabular-nums text-text">
        {value}
      </p>
    </div>
  );
}
