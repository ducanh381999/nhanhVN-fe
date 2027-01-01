/**
 * Order API calls: EP-025 (orders contract v1, OpenAPI 1.13.0), EP-027 and EP-028 (products contract,
 * built by T-363), the favorite filters EP-064..EP-066 (orders contract v1, OpenAPI 1.14.0) and the
 * status change EP-067 (orders contract v2, OpenAPI 1.15.0).
 */
import type { ApiClient } from "@/lib/api/client";
import { buildQuery } from "@/lib/api/query";
import type {
  OrderFilterFavorites,
  OrderListPage,
  OrderListQuery,
  OrderStatusChangeRequest,
  OrderStatusChangeResult,
  OrderStatusListResponse,
  SalesChannelListResponse,
} from "./types";

/**
 * EP-067: move one order to another status and its stock with it. A retry of the same attempt sends the
 * same `requestId`, and then nothing changes twice.
 */
export function changeOrderStatus(
  client: ApiClient,
  orderId: string,
  body: OrderStatusChangeRequest,
): Promise<OrderStatusChangeResult> {
  return client.request<OrderStatusChangeResult>(`/api/v1/orders/${encodeURIComponent(orderId)}/status-changes`, {
    method: "POST",
    body: JSON.stringify(body),
  });
}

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

const FAVORITES = "/api/v1/orders/filter-favorites";

/** EP-064: the signed-in user's marked filters in the order they were marked (a new user has four). */
export function listFilterFavorites(client: ApiClient): Promise<OrderFilterFavorites> {
  return client.request<OrderFilterFavorites>(FAVORITES);
}

/**
 * EP-065: mark one field. `fieldKey` is one of the 49 keys of the contract; the answer is the whole list
 * with the key at the end, unchanged when it was already marked. 404 for an unknown key, 422
 * `filterNotAvailable` for a key that cannot be marked yet.
 */
export function markFilterFavorite(client: ApiClient, fieldKey: string): Promise<OrderFilterFavorites> {
  return client.request<OrderFilterFavorites>(`${FAVORITES}/${encodeURIComponent(fieldKey)}`, { method: "PUT" });
}

/** EP-066: unmark one field (allowed for a field that cannot be marked); the answer is the list without it. */
export function unmarkFilterFavorite(client: ApiClient, fieldKey: string): Promise<OrderFilterFavorites> {
  return client.request<OrderFilterFavorites>(`${FAVORITES}/${encodeURIComponent(fieldKey)}`, { method: "DELETE" });
}
