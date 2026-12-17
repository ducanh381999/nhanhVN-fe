"use client";

/**
 * Fetches the current user from EP-006 GET /api/v1/users/me.
 * Returns loading / success / error states.
 * Re-fetches whenever the token changes.
 */
import { useEffect, useRef, useState } from "react";
import { useAuth } from "./useAuth";
import { createAuthApi } from "./auth-api";
import type { CurrentUser } from "./types";

interface UseCurrentUserResult {
  user: CurrentUser | null;
  loading: boolean;
  error: Error | null;
}

export function useCurrentUser(): UseCurrentUserResult {
  const { status, token, logout } = useAuth();
  const [user, setUser] = useState<CurrentUser | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  // Stable ref to logout so the effect doesn't re-run when it changes.
  const logoutRef = useRef(logout);
  useEffect(() => {
    logoutRef.current = logout;
  });

  useEffect(() => {
    if (status !== "authenticated" || !token) {
      // Clear user data when not authenticated.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setUser(null);
      setError(null);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setError(null);

    const api = createAuthApi({
      getAuthHeaders: () => {
        if (token) return { Authorization: `Bearer ${token}` };
        return {} as Record<string, string>;
      },
      onUnauthorized: () => {
        // 401 from /users/me clears the session
        logoutRef.current();
      },
    });

    api
      .getCurrentUser()
      .then((u) => {
        if (!cancelled) {
          setUser(u);
          setLoading(false);
        }
      })
      .catch((err: Error) => {
        if (!cancelled) {
          setError(err);
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [token, status]);

  return { user, loading, error };
}
