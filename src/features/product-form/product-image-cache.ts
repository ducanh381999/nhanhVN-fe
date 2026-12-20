/**
 * EP-056 image bytes need the Bearer header, so they are fetched and shown as object URLs,
 * cached per file id for the session (products-write-api.md "Frontend notes").
 */
import type { ApiClient } from "@/lib/api/client";

const cache = new Map<string, Promise<string>>();

export function loadProductImageUrl(client: ApiClient, fileId: string): Promise<string> {
  let url = cache.get(fileId);
  if (!url) {
    url = client.requestBlob(`/api/v1/product-files/${encodeURIComponent(fileId)}`).then((result) => {
      if (!result) throw new Error("Empty image response");
      return URL.createObjectURL(result.blob);
    });
    cache.set(fileId, url);
    // A failed load must be retried next time, not cached.
    url.catch(() => cache.delete(fileId));
  }
  return url;
}
