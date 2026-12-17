/**
 * depots-api — EP-012 GET /api/v1/depots.
 * Returns the list of depots for the store selector.
 */
import type { ApiClient } from "@/lib/api/client";
import type { components } from "@/lib/api/schema";

export type DepotListResponse = components["schemas"]["DepotListResponse"];
export type DepotItem = components["schemas"]["DepotItemDto"];

export async function listDepots(client: ApiClient): Promise<DepotListResponse> {
  return client.request<DepotListResponse>("/api/v1/depots");
}
