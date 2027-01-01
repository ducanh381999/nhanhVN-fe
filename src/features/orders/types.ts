/**
 * Order-list types for EP-025, EP-027 and EP-028 (orders contract v1, OpenAPI 1.13.0 and later).
 * Aliases of the generated schema; amounts are integer VND and the contract allows a digit string
 * for int64, so they are read with `toNumber` before display.
 */
import type { components, operations } from "@/lib/api/schema";

export type OrderListItem = components["schemas"]["OrderListItem"];
export type OrderListLine = components["schemas"]["OrderListLine"];
export type OrderListCustomer = components["schemas"]["OrderListCustomer"];
export type OrderListPage = components["schemas"]["OrderListPage"];
export type OrderTabCounts = components["schemas"]["OrderTabCounts"];

/** EP-067 (orders contract v2, OpenAPI 1.15.0). */
export type OrderNextStatus = components["schemas"]["OrderNextStatus"];
export type OrderStockEffect = OrderNextStatus["stockEffect"];
export type OrderStatusChangeRequest = components["schemas"]["OrderStatusChangeRequest"];
export type OrderStatusChangeResult = components["schemas"]["OrderStatusChangeResult"];

/** One short product of the 422 `stockInsufficient` answer (as EP-058; not in the generated schema). */
export interface OrderStockError {
  productId: string;
  productName: string;
  requested: number | string;
  available: number | string;
}

/** The seven groups of ADR-022: the four tabs and the three that only "Tất cả" lists. */
export type OrderStatusGroup = OrderListItem["statusGroup"];

/** The method of `OrderListItem.paymentMethod`, without the null of an order that has none. */
export type OrderPaymentMethod = NonNullable<OrderListItem["paymentMethod"]>;

/** `-createdAt` (default), `number` (ID ascending) or `-number` (ID descending). */
export type OrderSort = NonNullable<NonNullable<operations["ListOrders"]["parameters"]["query"]>["sort"]>;

/**
 * Query of EP-025. `number` can reach 9 223 372 036 854 775 807, beyond a JS number, so the digit
 * string is accepted; the URL text is the same.
 */
export type OrderListQuery = Omit<NonNullable<operations["ListOrders"]["parameters"]["query"]>, "number"> & {
  number?: number | string;
};

export type OrderStatusItem = components["schemas"]["OrderStatusItem"];
export type OrderStatusListResponse = components["schemas"]["OrderStatusListResponse"];

/** EP-028 returns the shared reference list: id, code (never null here) and name. */
export type SalesChannelListResponse = components["schemas"]["ReferenceListResponse"];

/** EP-064..EP-066: the field keys the user marked "hay dùng", in the order they were marked. */
export type OrderFilterFavorites = components["schemas"]["FilterFavorites"];
