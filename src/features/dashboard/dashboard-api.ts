/**
 * Dashboard API calls — EP-013..EP-017.
 * products-api.md v2 "Dashboard endpoints".
 */
import type { ApiClient } from "@/lib/api/client";
import { buildQuery } from "@/lib/api/query";
import type { components } from "@/lib/api/schema";
import type {
  DashboardSummary,
  OrderStatusBreakdown,
  RevenueChart,
  TopProducts,
} from "./order-domain-types";

export type InventoryKpisResponse =
  components["schemas"]["InventoryKpisResponse"];

export async function getSummary(
  client: ApiClient,
  params: { from: string; to: string; depotId: string | null },
): Promise<DashboardSummary> {
  const qs = buildQuery({
    from: params.from,
    to: params.to,
    depotId: params.depotId ?? undefined,
  });
  return client.request<DashboardSummary>(
    `/api/v1/dashboard/summary${qs}`,
  );
}

export async function getRevenueChart(
  client: ApiClient,
  params: { days: number; depotId: string | null },
): Promise<RevenueChart> {
  const qs = buildQuery({
    days: params.days,
    depotId: params.depotId ?? undefined,
  });
  return client.request<RevenueChart>(
    `/api/v1/dashboard/revenue-chart${qs}`,
  );
}

export async function getOrderStatus(
  client: ApiClient,
  params: { from: string; to: string; depotId: string | null },
): Promise<OrderStatusBreakdown> {
  const qs = buildQuery({
    from: params.from,
    to: params.to,
    depotId: params.depotId ?? undefined,
  });
  return client.request<OrderStatusBreakdown>(
    `/api/v1/dashboard/order-status${qs}`,
  );
}

export async function getTopProducts(
  client: ApiClient,
  params: {
    from: string;
    to: string;
    depotId: string | null;
    limit: number;
  },
): Promise<TopProducts> {
  const qs = buildQuery({
    from: params.from,
    to: params.to,
    depotId: params.depotId ?? undefined,
    limit: params.limit,
  });
  return client.request<TopProducts>(
    `/api/v1/dashboard/top-products${qs}`,
  );
}

export async function getInventoryKpis(
  client: ApiClient,
  params: { depotId: string | null },
): Promise<InventoryKpisResponse> {
  const qs = buildQuery({ depotId: params.depotId ?? undefined });
  return client.request<InventoryKpisResponse>(
    `/api/v1/dashboard/inventory-kpis${qs}`,
  );
}
