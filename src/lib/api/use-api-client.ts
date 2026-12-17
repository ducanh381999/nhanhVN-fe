"use client";

/**
 * useApiClient — returns a typed API client configured with the current auth
 * token. Re-memoised whenever the token or logout function changes.
 */
import { useMemo } from "react";
import { useAuth } from "@/features/auth/useAuth";
import { createApiClient, type ApiClient } from "@/lib/api/client";

export function useApiClient(): ApiClient {
  const { token, logout } = useAuth();

  return useMemo(
    () =>
      createApiClient({
        getAuthHeaders: (): Record<string, string> =>
          token ? { Authorization: `Bearer ${token}` } : {},
        onUnauthorized: () => {
          void logout();
        },
      }),
    [token, logout],
  );
}
