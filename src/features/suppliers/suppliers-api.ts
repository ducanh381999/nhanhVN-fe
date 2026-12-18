/**
 * Supplier API calls — EP-029..EP-034, suppliers-api.md v1.
 */
import type { ApiClient } from "@/lib/api/client";
import { buildQuery } from "@/lib/api/query";
import type {
  SupplierDetail,
  SupplierListPage,
  SupplierSearchQuery,
  SupplierStatus,
  SupplierWriteFields,
} from "./types";

function toQuery(query: SupplierSearchQuery): string {
  return buildQuery(
    query as Record<string, string | number | boolean | null | undefined>,
  );
}

/** EP-029 */
export function searchSuppliers(
  client: ApiClient,
  query: SupplierSearchQuery,
): Promise<SupplierListPage> {
  return client.request<SupplierListPage>(`/api/v1/suppliers/search${toQuery(query)}`);
}

/** EP-031 */
export function getSupplier(client: ApiClient, id: string): Promise<SupplierDetail> {
  return client.request<SupplierDetail>(`/api/v1/suppliers/${id}`);
}

/** EP-030 */
export function createSupplier(
  client: ApiClient,
  body: SupplierWriteFields,
): Promise<SupplierDetail> {
  return client.request<SupplierDetail>("/api/v1/suppliers", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

/** EP-032 (full replacement) */
export function updateSupplier(
  client: ApiClient,
  id: string,
  body: SupplierWriteFields,
): Promise<SupplierDetail> {
  return client.request<SupplierDetail>(`/api/v1/suppliers/${id}`, {
    method: "PUT",
    body: JSON.stringify(body),
  });
}

/** EP-033 */
export function setSupplierStatus(
  client: ApiClient,
  id: string,
  status: SupplierStatus,
): Promise<SupplierDetail> {
  return client.request<SupplierDetail>(`/api/v1/suppliers/${id}/status`, {
    method: "PATCH",
    body: JSON.stringify({ status }),
  });
}

/** EP-034 — null means 204 (nothing to export). page/pageSize are not sent. */
export function exportSuppliers(
  client: ApiClient,
  query: SupplierSearchQuery,
): Promise<{ blob: Blob } | null> {
  const { page: _page, pageSize: _pageSize, ...filters } = query;
  void _page;
  void _pageSize;
  return client.requestBlob(`/api/v1/suppliers/export${toQuery(filters)}`);
}
