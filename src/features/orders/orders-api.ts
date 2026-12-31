/**
 * Order API calls: EP-025 (orders contract v1, OpenAPI 1.13.0), EP-027 and EP-028 (products contract,
 * built by T-363). Favorite filters (EP-064..EP-066) are added with the drawer (T-367).
 */
import type { ApiClient } from "@/lib/api/client";
import { buildQuery } from "@/lib/api/query";
import type { OrderListPage, OrderListQuery, OrderStatusListResponse, SalesChannelListResponse } from "./types";

/**
 * EP-025: one page of the orders of every channel, with the counts of the tab badges.
 * `buildQuery` leaves out undefined, null and empty values, so an unset filter sends no parameter.
 */
export function listOrders(client: ApiClient, query: OrderListQuery): Promise<OrderListPage> {
  const qs = buildQuery(query as Record<string, string | number | boolean | null | undefined>);
  return client.request<OrderListPage>(`/api/v1/orders${qs}`);
}

/** EP-027: the 18 statuses in lifecycle order, with their group names. */
export function listOrderStatuses(client: ApiClient): Promise<OrderStatusListResponse> {
  return client.request<OrderStatusListResponse>("/api/v1/order-statuses");
}

/** EP-028: the active sales channels, ordered by name. */
export function listSalesChannels(client: ApiClient): Promise<SalesChannelListResponse> {
  return client.request<SalesChannelListResponse>("/api/v1/sales-channels");
}
