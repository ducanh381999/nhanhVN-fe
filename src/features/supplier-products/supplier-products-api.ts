/**
 * Supplier-product API calls — EP-035..EP-039, suppliers-api.md v1.
 */
import type { ApiClient } from "@/lib/api/client";
import { buildQuery } from "@/lib/api/query";
import type {
  BulkDeleteResult,
  CreateSupplierProductsBody,
  CreateSupplierProductsResult,
  SelectableProduct,
  SelectableProductsQuery,
  SupplierProductListPage,
  SupplierProductSearchQuery,
} from "./types";

/** EP-035 */
export function listSupplierProducts(
  client: ApiClient,
  query: SupplierProductSearchQuery,
): Promise<SupplierProductListPage> {
  return client.request<SupplierProductListPage>(
    `/api/v1/supplier-products${buildQuery({ ...query })}`,
  );
}

/** EP-036 */
export function listSelectableProducts(
  client: ApiClient,
  supplierId: string,
  query: SelectableProductsQuery,
): Promise<{ items: SelectableProduct[] }> {
  return client.request<{ items: SelectableProduct[] }>(
    `/api/v1/suppliers/${encodeURIComponent(supplierId)}/selectable-products${buildQuery({ ...query })}`,
  );
}

/** EP-037 */
export function createSupplierProducts(
  client: ApiClient,
  body: CreateSupplierProductsBody,
): Promise<CreateSupplierProductsResult> {
  return client.request<CreateSupplierProductsResult>("/api/v1/supplier-products", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

/** EP-038 (204) */
export function deleteSupplierProduct(client: ApiClient, id: string): Promise<void> {
  return client.request<void>(`/api/v1/supplier-products/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
}

/** EP-039 */
export function bulkDeleteSupplierProducts(
  client: ApiClient,
  ids: string[],
): Promise<BulkDeleteResult> {
  return client.request<BulkDeleteResult>("/api/v1/supplier-products/bulk-delete", {
    method: "POST",
    body: JSON.stringify({ ids }),
  });
}
