/**
 * Products API calls — EP-007, EP-009, EP-010, EP-011.
 * products-api.md v3.
 */
import type { ApiClient } from "@/lib/api/client";
import { buildQuery } from "@/lib/api/query";
import { getExactMoney } from "./exact-money";
import type {
  CategoryListResponse,
  ProductListPage,
  ProductListQuery,
  ReferenceListResponse,
} from "./types";

export async function listProducts(
  client: ApiClient,
  query: ProductListQuery,
): Promise<ProductListPage> {
  const qs = buildQuery(
    query as Record<string, string | number | boolean | null | undefined>,
  );
  return getExactMoney<ProductListPage>(client, `/api/v1/products${qs}`);
}

export async function listCategories(
  client: ApiClient,
): Promise<CategoryListResponse> {
  return client.request<CategoryListResponse>("/api/v1/categories");
}

export async function listBrands(
  client: ApiClient,
): Promise<ReferenceListResponse> {
  return client.request<ReferenceListResponse>("/api/v1/brands");
}

/** EP-011: active suppliers, used by the filter drawer. */
export async function listSuppliers(
  client: ApiClient,
): Promise<ReferenceListResponse> {
  return client.request<ReferenceListResponse>("/api/v1/suppliers");
}
