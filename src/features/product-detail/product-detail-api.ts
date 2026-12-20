/** EP-008 — products-api.md v3. */
import type { ProductDetail } from "@/features/product-form/types";
import { getExactMoney } from "@/features/products/exact-money";
import type { ApiClient } from "@/lib/api/client";

export function getProduct(client: ApiClient, id: string): Promise<ProductDetail> {
  return getExactMoney<ProductDetail>(client, `/api/v1/products/${encodeURIComponent(id)}`);
}
