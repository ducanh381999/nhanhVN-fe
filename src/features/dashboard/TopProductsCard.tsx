"use client";

import React, { useMemo, useState } from "react";
import { DashboardCard, type DashboardCardState } from "./DashboardCard";
import { Select } from "@/components/ui/select";
import { Td, Th, Tr } from "@/components/ui/table";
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
        // Scrollable wrapper: focusable and named so a keyboard user can scroll the table (axe scrollable-region-focusable).
        <div
          role="region"
          tabIndex={0}
          aria-label="Top sản phẩm bán chạy"
          className="overflow-x-auto rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <table className="w-full text-sm text-text">
            <caption className="sr-only">Top sản phẩm bán chạy</caption>
            <thead>
              <tr className="h-row border-b border-line">
                <Th numeric className="w-10 whitespace-nowrap">#</Th>
                <Th className="whitespace-nowrap">Mã</Th>
                <Th className="whitespace-nowrap">Tên</Th>
                <Th numeric className="whitespace-nowrap">SL bán</Th>
                <Th numeric className="whitespace-nowrap">SL trả</Th>
                <Th numeric className="whitespace-nowrap">Doanh thu</Th>
              </tr>
            </thead>
            <tbody>
              {data.products.map((p) => (
                <Tr key={p.id}>
                  <Td numeric className="text-text-3">
                    {p.rank}
                  </Td>
                  <Td code>{p.code}</Td>
                  <Td className="max-w-xs truncate">{p.name}</Td>
                  <Td numeric>{formatQty(p.qtySold)}</Td>
                  <Td numeric>{formatQty(p.qtyReturned)}</Td>
                  <Td numeric>{formatVnd(p.revenue)}</Td>
                </Tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </DashboardCard>
  );
}
