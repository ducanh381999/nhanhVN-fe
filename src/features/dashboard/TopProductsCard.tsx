"use client";

import React, { useMemo, useState } from "react";
import { DashboardCard, type DashboardCardState } from "./DashboardCard";
import { Select } from "@/components/ui/select";
import { useApiResource } from "@/lib/api/use-api-resource";
import { useDepotFilter } from "@/features/depot-filter/useDepotFilter";
import { getTopProducts } from "./dashboard-api";
import { PERIOD_PRESETS, presetRange, type PeriodPreset } from "./period";
import { formatVnd, formatQty } from "@/lib/format/number";
import type { TopProducts } from "./order-domain-types";

const LIMIT_OPTIONS = [
  { value: "5", label: "5" },
  { value: "10", label: "10" },
  { value: "20", label: "20" },
];

export function TopProductsCard() {
  const { depotId } = useDepotFilter();
  const [preset, setPreset] = useState<PeriodPreset>("7d");
  const [limit, setLimit] = useState(10);

  const { from, to } = useMemo(() => presetRange(preset), [preset]);

  const key = JSON.stringify({ endpoint: "top-products", from, to, depotId, limit });
  const { status: fetchStatus, data, error, retry } = useApiResource<TopProducts>(
    (client) => getTopProducts(client, { from, to, depotId, limit }),
    key,
  );

  const isEmpty = fetchStatus === "success" && (data?.products.length === 0);

  const cardState: DashboardCardState = (() => {
    if (fetchStatus === "loading") return "loading";
    if (fetchStatus === "error") return error?.status === 404 ? "unavailable" : "error";
    if (isEmpty) return "empty";
    return "success";
  })();

  return (
    <DashboardCard
      id="top-products"
      title="Sản phẩm bán chạy"
      state={cardState}
      error={fetchStatus === "error" ? (error?.message ?? null) : null}
      onRetry={retry}
      controls={
        <>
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
          <Select
            options={LIMIT_OPTIONS}
            value={String(limit)}
            onChange={(v) => setLimit(Number(v))}
            size="sm"
            aria-label="Số sản phẩm"
          />
        </>
      }
      className="xl:col-span-2"
    >
      {data && data.products.length > 0 && (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <caption className="sr-only">Top sản phẩm bán chạy</caption>
            <thead>
              <tr className="border-b border-gray-100 text-xs font-semibold text-gray-500">
                <th scope="col" className="py-2 pr-2 text-right w-8">#</th>
                <th scope="col" className="py-2 pr-3 text-left">Mã</th>
                <th scope="col" className="py-2 pr-3 text-left">Tên</th>
                <th scope="col" className="py-2 pr-3 text-right">SL bán</th>
                <th scope="col" className="py-2 pr-3 text-right">SL trả</th>
                <th scope="col" className="py-2 text-right">Doanh thu</th>
              </tr>
            </thead>
            <tbody>
              {data.products.map((p) => (
                <tr key={p.id} className="border-b border-gray-50">
                  <td className="py-1.5 pr-2 text-right text-xs text-gray-400 tabular-nums">
                    {p.rank}
                  </td>
                  <td className="py-1.5 pr-3 font-mono text-xs">{p.code}</td>
                  <td className="py-1.5 pr-3 max-w-xs truncate">{p.name}</td>
                  <td className="py-1.5 pr-3 text-right tabular-nums">
                    {formatQty(p.qtySold)}
                  </td>
                  <td className="py-1.5 pr-3 text-right tabular-nums">
                    {formatQty(p.qtyReturned)}
                  </td>
                  <td className="py-1.5 text-right tabular-nums">
                    {formatVnd(p.revenue)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </DashboardCard>
  );
}
