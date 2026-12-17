"use client";

import React, { useEffect, useMemo, useState } from "react";
import { DashboardCard } from "./DashboardCard";
import { Select } from "@/components/ui/select";
import { useApiClient } from "@/lib/api/use-api-client";
import { useDepotFilter } from "@/features/depot-filter/useDepotFilter";
import { getTopProducts } from "./dashboard-api";
import { PERIOD_PRESETS, presetRange, type PeriodPreset } from "./period";
import { formatVnd, formatQty } from "@/lib/format/number";
import type { TopProducts } from "./order-domain-types";
import { ApiError } from "@/lib/api/client";

const LIMIT_OPTIONS = [
  { value: "5", label: "5" },
  { value: "10", label: "10" },
  { value: "20", label: "20" },
];

export function TopProductsCard() {
  const client = useApiClient();
  const { depotId } = useDepotFilter();
  const [preset, setPreset] = useState<PeriodPreset>("7d");
  const [limit, setLimit] = useState(10);
  const [status, setStatus] = useState<
    "loading" | "unavailable" | "error" | "success"
  >("loading");
  const [data, setData] = useState<TopProducts | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [retryCount, setRetryCount] = useState(0);

  const { from, to } = useMemo(() => presetRange(preset), [preset]);

  useEffect(() => {
    let cancelled = false;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setStatus("loading");
    setData(null);

    getTopProducts(client, { from, to, depotId, limit })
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
  }, [client, from, to, depotId, limit, retryCount]);

  const isEmpty = data?.products.length === 0;
  const cardState = (() => {
    if (status === "loading") return "loading";
    if (status === "unavailable") return "unavailable";
    if (status === "error") return "error";
    if (isEmpty) return "empty";
    return "success";
  })();

  return (
    <DashboardCard
      id="top-products"
      title="Sản phẩm bán chạy"
      state={cardState}
      error={errorMsg}
      onRetry={() => setRetryCount((n) => n + 1)}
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
