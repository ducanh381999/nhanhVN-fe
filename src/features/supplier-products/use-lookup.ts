"use client";

import { useEffect, useRef, useState } from "react";
import type { ApiClient } from "@/lib/api/client";
import { useApiClient } from "@/lib/api/use-api-client";

export const LOOKUP_DEBOUNCE_MS = 300;

export interface LookupState<T> {
  items: T[];
  loading: boolean;
  error: boolean;
}

/**
 * Debounced option loader for comboboxes. Runs only while `enabled`; a response
 * that arrives after a newer request (or after unmount) is ignored.
 */
export function useLookup<T>(
  enabled: boolean,
  key: string,
  load: (client: ApiClient) => Promise<T[]>,
): LookupState<T> {
  const client = useApiClient();
  const [state, setState] = useState<LookupState<T>>({ items: [], loading: false, error: false });
  const loadRef = useRef(load);
  useEffect(() => {
    loadRef.current = load;
  });

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setState((s) => ({ ...s, loading: true, error: false }));
    const timer = setTimeout(() => {
      loadRef
        .current(client)
        .then((items) => {
          if (!cancelled) setState({ items, loading: false, error: false });
        })
        .catch(() => {
          if (!cancelled) setState({ items: [], loading: false, error: true });
        });
    }, LOOKUP_DEBOUNCE_MS);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [enabled, key, client]);

  return state;
}
