/** EP-052, EP-053, EP-054, EP-055 — products-write-api.md v1. */
import type { ApiClient } from "@/lib/api/client";
import type { ReferenceItem } from "@/features/products/types";
import type { ProductDetail, ProductFile, ProductWriteBody } from "./types";

/**
 * Prices go up to 999 999 999 999 999 999, beyond the exact range of a JS number, so the
 * form keeps them as digit strings and they are written here as JSON integers.
 * A quote inside a user's text is escaped by JSON.stringify, so only real keys match.
 */
export function serializeProduct(body: ProductWriteBody): string {
  return JSON.stringify(body).replace(/"(purchasePrice|sellPrice|wholesalePrice)":"(\d+)"/g, '"$1":$2');
}

export function createProduct(client: ApiClient, body: ProductWriteBody): Promise<ProductDetail> {
  return client.request<ProductDetail>("/api/v1/products", { method: "POST", body: serializeProduct(body) });
}

export function updateProduct(client: ApiClient, id: string, body: ProductWriteBody): Promise<ProductDetail> {
  return client.request<ProductDetail>(`/api/v1/products/${encodeURIComponent(id)}`, {
    method: "PUT",
    body: serializeProduct(body),
  });
}

export function createBrand(client: ApiClient, name: string): Promise<ReferenceItem> {
  return client.request<ReferenceItem>("/api/v1/brands", { method: "POST", body: JSON.stringify({ name }) });
}

export function uploadProductFile(client: ApiClient, file: File): Promise<ProductFile> {
  const form = new FormData();
  form.append("file", file);
  return client.requestForm<ProductFile>("/api/v1/product-files", form);
}
