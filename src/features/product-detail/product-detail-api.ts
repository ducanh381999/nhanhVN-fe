/** EP-008 — products-api.md v3. */
import type { ProductDetail } from "@/features/product-form/types";
import type { ApiClient } from "@/lib/api/client";

export function getProduct(client: ApiClient, id: string): Promise<ProductDetail> {
  return client.request<ProductDetail>(`/api/v1/products/${encodeURIComponent(id)}`);
}
