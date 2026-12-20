"use client";

/**
 * A stored product image (EP-056 blob, cached per file id) or a legacy image address.
 * A failed load shows the placeholder, never a broken image (products-write-api "Frontend notes").
 */
import React, { useEffect, useState } from "react";
import { loadProductImageUrl } from "@/features/product-form/product-image-cache";
import { useApiClient } from "@/lib/api/use-api-client";

export type ImagePlaceholderState = "empty" | "loading" | "failed";

export interface ProductImageProps {
  fileId: string | null;
  /** Legacy address, used only when there is no file. */
  imageUrl: string | null;
  alt: string;
  className: string;
  placeholder: (state: ImagePlaceholderState, retry: () => void) => React.ReactNode;
}

export function ProductImage({ fileId, imageUrl, alt, className, placeholder }: ProductImageProps) {
  const client = useApiClient();
  const [attempt, setAttempt] = useState(0);
  const key = `${fileId}#${attempt}`;
  const [loaded, setLoaded] = useState<{ key: string; url: string | null } | null>(null);
  const [broken, setBroken] = useState<string | null>(null);

  useEffect(() => {
    if (!fileId) return;
    let cancelled = false;
    loadProductImageUrl(client, fileId)
      .then((url) => {
        if (!cancelled) setLoaded({ key, url });
      })
      .catch(() => {
        if (!cancelled) setLoaded({ key, url: null });
      });
    return () => {
      cancelled = true;
    };
  }, [client, fileId, key]);

  const current = loaded?.key === key ? loaded : null;
  const src = fileId ? (current?.url ?? null) : imageUrl;
  const failed = (fileId !== null && current !== null && current.url === null) || (src !== null && src === broken);

  if (src === null || failed) {
    const state = failed ? "failed" : fileId ? "loading" : "empty";
    return (
      <>
        {placeholder(state, () => {
          setBroken(null);
          setAttempt((n) => n + 1);
        })}
      </>
    );
  }

  // eslint-disable-next-line @next/next/no-img-element -- blob: URL or legacy address
  return <img src={src} alt={alt} className={className} onError={() => setBroken(src)} />;
}
