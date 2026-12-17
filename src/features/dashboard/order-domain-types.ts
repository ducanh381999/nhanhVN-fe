/**
 * Hand-written types for EP-013..EP-016 dashboard endpoints.
 * These types are TEMPORARY until the order-domain contract snapshot
 * is added to contracts/openapi.json and schema.d.ts is regenerated (ADR-020).
 *
 * Field names and types match products-api.md v2 "Dashboard endpoints" exactly.
 * ADR-016: revenue, profit, ad-spend etc. are INTEGER VND (number, not float).
 */

/** EP-013 GET /api/v1/dashboard/summary */
export interface ChannelSummary {
  id: string;
  name: string;
  /** Integer VND */
  revenue: number;
  /** % — channel revenue / total revenue */
  revenueShare: number;
  orderCount: number;
  /** % — channel orders / total orders */
  orderShare: number;
  /** Integer VND, revenue / orderCount */
  avgOrderValue: number;
  /** Integer VND | null — always null in v1 (no data source) */
  adSpend: number | null;
  /** Integer VND — can be negative */
  profit: number;
  /** % — profit / revenue */
  profitMargin: number;
  /** % | null — revenue change vs previous period; null when previousRevenue === 0 */
  revenueChange: number | null;
}

export interface SummaryTotals {
  /** Integer VND */
  revenue: number;
  orderCount: number;
  /** Integer VND */
  avgOrderValue: number;
  /** Integer VND | null — always null in v1 */
  adSpend: number | null;
  /** Integer VND */
  profit: number;
  /** % */
  profitMargin: number;
  /** % | null */
  revenueChange: number | null;
}

export interface DashboardSummary {
  from: string;
  to: string;
  depotId: string | null;
  channels: ChannelSummary[];
  totals: SummaryTotals;
}

/** EP-014 GET /api/v1/dashboard/revenue-chart */
export interface RevenueChartChannelRef {
  id: string;
  name: string;
}

export interface RevenueChartByChannel {
  channelId: string;
  /** Integer VND */
  revenue: number;
}

export interface RevenueChartEntry {
  date: string;
  /** Integer VND */
  revenue: number;
  orderCount: number;
  byChannel: RevenueChartByChannel[];
}

export interface RevenueChart {
  from: string;
  to: string;
  depotId: string | null;
  channels: RevenueChartChannelRef[];
  data: RevenueChartEntry[];
}

/** EP-015 GET /api/v1/dashboard/order-status */
export interface OrderStatusEntry {
  code: number;
  name: string;
  group: string;
  count: number;
  /** % — count / total × 100 */
  share: number;
}

export interface OrderStatusBreakdown {
  from: string;
  to: string;
  depotId: string | null;
  statuses: OrderStatusEntry[];
}

/** EP-016 GET /api/v1/dashboard/top-products */
export interface TopProductEntry {
  rank: number;
  id: string;
  code: string;
  name: string;
  qtySold: number;
  qtyReturned: number;
  /** Integer VND */
  revenue: number;
}

export interface TopProducts {
  from: string;
  to: string;
  depotId: string | null;
  products: TopProductEntry[];
}
