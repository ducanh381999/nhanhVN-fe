/**
 * Category API calls — EP-040..EP-049 and EP-051, categories-api.md v1.
 * EP-050 (upload) belongs to T-214.
 */
import type { ApiClient } from "@/lib/api/client";
import { buildQuery } from "@/lib/api/query";
import type {
  CategoryDetail,
  CategoryListPage,
  CategoryOption,
  CategorySearchQuery,
  CategoryStatus,
  CategoryWriteFields,
} from "./types";

const BASE = "/api/v1/categories";

/** EP-040 */
export function searchCategories(client: ApiClient, query: CategorySearchQuery): Promise<CategoryListPage> {
  return client.request<CategoryListPage>(
    `${BASE}/search${buildQuery(query as Record<string, string | number | undefined>)}`,
  );
}

/** EP-041 */
export function getCategory(client: ApiClient, id: string): Promise<CategoryDetail> {
  return client.request<CategoryDetail>(`${BASE}/${id}`);
}

/** EP-042 */
export function createCategory(client: ApiClient, body: CategoryWriteFields): Promise<CategoryDetail> {
  return client.request<CategoryDetail>(BASE, { method: "POST", body: JSON.stringify(body) });
}

/** EP-043 (full replacement) */
export function updateCategory(
  client: ApiClient,
  id: string,
  body: CategoryWriteFields,
): Promise<CategoryDetail> {
  return client.request<CategoryDetail>(`${BASE}/${id}`, { method: "PUT", body: JSON.stringify(body) });
}

/** EP-044 — 204 */
export function setCategoryDisplayOrder(
  client: ApiClient,
  id: string,
  displayOrder: number | null,
): Promise<void> {
  return client.request<void>(`${BASE}/${id}/display-order`, {
    method: "PATCH",
    body: JSON.stringify({ displayOrder }),
  });
}

/** EP-045 — 204 */
export function setCategoryStatus(client: ApiClient, id: string, status: CategoryStatus): Promise<void> {
  return client.request<void>(`${BASE}/${id}/status`, {
    method: "PATCH",
    body: JSON.stringify({ status }),
  });
}

/** EP-046 */
export function bulkSetCategoryStatus(
  client: ApiClient,
  ids: string[],
  status: CategoryStatus,
): Promise<{ updatedCount: number }> {
  return client.request<{ updatedCount: number }>(`${BASE}/bulk-status`, {
    method: "POST",
    body: JSON.stringify({ ids, status }),
  });
}

/** EP-047 — 204; 409 carries CategoryDeleteBlocked in `ApiError.problem`. */
export function deleteCategory(client: ApiClient, id: string): Promise<void> {
  return client.request<void>(`${BASE}/${id}`, { method: "DELETE" });
}

/** EP-048 — 409 carries CategoryDeleteBlocked in `ApiError.problem`. */
export function bulkDeleteCategories(client: ApiClient, ids: string[]): Promise<{ deletedCount: number }> {
  return client.request<{ deletedCount: number }>(`${BASE}/bulk-delete`, {
    method: "POST",
    body: JSON.stringify({ ids }),
  });
}

/** EP-049 */
export function getCategoryParentOptions(
  client: ApiClient,
  excludeId?: string,
): Promise<{ items: CategoryOption[] }> {
  return client.request<{ items: CategoryOption[] }>(`${BASE}/parent-options${buildQuery({ excludeId })}`);
}

/** EP-051 — file bytes with the Bearer header; null on 204 (not expected). */
export function fetchCategoryFile(client: ApiClient, id: string): Promise<{ blob: Blob } | null> {
  return client.requestBlob(`/api/v1/category-files/${id}`);
}
