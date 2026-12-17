"use client";

/**
 * useApiResource — generic data-fetching hook backed by the typed API client.
 *
 * - Runs on mount and whenever `key` or the client changes.
 * - Sets `loading` state (does NOT keep stale data visible — AC-SCR002-6).
 * - Ignores stale responses via a cancellation flag (same pattern as
 *   useCurrentUser).
 * - Wraps non-ApiError rejections in an ApiError with status 0.
 * - `retry()` re-runs the same load function with the same key.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { type ApiClient, ApiError } from "@/lib/api/client";
import { useApiClient } from "@/lib/api/use-api-client";

export interface UseApiResourceResult<T> {
  status: "loading" | "success" | "error";
  data: T | null;
  error: ApiError | null;
  retry: () => void;
}

export function useApiResource<T>(
  load: (client: ApiClient) => Promise<T>,
  key: string,
): UseApiResourceResult<T> {
  const client = useApiClient();
  const [status, setStatus] = useState<"loading" | "success" | "error">(
    "loading",
  );
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<ApiError | null>(null);

  // Bump to force a retry without changing key
  const [retryCount, setRetryCount] = useState(0);

  // Keep stable ref so the effect closure always calls the latest load function.
  // Updated inside useEffect (not during render) per React Compiler rules.
  const loadRef = useRef(load);
  useEffect(() => {
    loadRef.current = load;
  });

  useEffect(() => {
    let cancelled = false;

    // Reset to loading before every fetch (no stale data shown).
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setStatus("loading");
    setData(null);
    setError(null);

    loadRef
      .current(client)
      .then((result) => {
        if (cancelled) return;
        setData(result);
        setStatus("success");
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        const apiErr =
          err instanceof ApiError
            ? err
            : new ApiError(
                err instanceof Error ? err.message : "Unknown error",
                0,
                { type: "", title: "Unknown error", status: 0, traceId: "" },
              );
        setError(apiErr);
        setStatus("error");
      });

    return () => {
      cancelled = true;
    };
  }, [key, client, retryCount]);

  const retry = useCallback(() => {
    setRetryCount((n) => n + 1);
  }, []);

  return { status, data, error, retry };
}
