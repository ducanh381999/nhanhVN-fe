/**
 * Products API calls — EP-007, EP-009, EP-010.
 * products-api.md v1.
 */
import type { ApiClient } from "@/lib/api/client";
import { buildQuery } from "@/lib/api/query";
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
  return client.request<ProductListPage>(`/api/v1/products${qs}`);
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
