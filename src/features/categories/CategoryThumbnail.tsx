"use client";

/**
 * CategoryThumbnail — EP-051 through `requestBlob` (Bearer header), shown via an object URL.
 * Files are immutable per id, so one object URL per id is kept for the whole session
 * (module-level map; nothing is revoked, no URL is created per render). A failed fetch
 * renders an empty cell, never a broken image. Exported for SCR-025 (T-214).
 */
import React, { useEffect, useState } from "react";
import type { ApiClient } from "@/lib/api/client";
import { useApiClient } from "@/lib/api/use-api-client";
import { fetchCategoryFile } from "./categories-api";

const urlCache = new Map<string, Promise<string | null>>();

function loadObjectUrl(client: ApiClient, fileId: string): Promise<string | null> {
  const cached = urlCache.get(fileId);
  if (cached) return cached;
  const promise = fetchCategoryFile(client, fileId)
    .then((result) => (result ? URL.createObjectURL(result.blob) : null))
    .catch(() => null)
    .then((url) => {
      // Do not remember a failure: a later mount may retry.
      if (url === null) urlCache.delete(fileId);
      return url;
    });
  urlCache.set(fileId, promise);
  return promise;
}

export interface CategoryThumbnailProps {
  fileId: string | null;
  /** Full alt text, e.g. `Ảnh ${name}` or `Icon ${name}`. */
  alt: string;
  className?: string;
}

export function CategoryThumbnail({ fileId, alt, className = "h-10 w-10" }: CategoryThumbnailProps) {
  const client = useApiClient();
  const [loaded, setLoaded] = useState<{ id: string; url: string } | null>(null);

  useEffect(() => {
    if (!fileId) return;
    let cancelled = false;
    void loadObjectUrl(client, fileId).then((url) => {
      if (!cancelled && url) setLoaded({ id: fileId, url });
    });
    return () => {
      cancelled = true;
    };
  }, [client, fileId]);

  if (!fileId || loaded?.id !== fileId) return null;
  // eslint-disable-next-line @next/next/no-img-element -- blob: object URL, next/image cannot optimise it
  return <img src={loaded.url} alt={alt} className={`${className} rounded-sm border border-line object-cover`} />;
}
