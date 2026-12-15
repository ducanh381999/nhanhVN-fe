"use client";

/**
 * React Context provider for authentication state (ADR-015 decision b).
 * - Status: "checking" (initial/SSR) | "authenticated" | "unauthenticated"
 * - Token + expiresAt persisted in localStorage under "nhanhvn.auth"
 * - login() calls EP-004; logout() calls EP-005 then always clears locally
 * - onUnauthorized from createApiClient clears the store and redirects to /login
 * - Timer clears the session at expiresAt (Q-016-2)
 */
import React, {
  createContext,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useRouter } from "next/navigation";
import { createAuthApi, type AuthApi } from "./auth-api";
import {
  clearStoredAuth,
  readStoredAuth,
  writeStoredAuth,
} from "./token-storage";
import type { LoginResponse } from "./types";

// ---------- state types ----------

export type AuthStatus = "checking" | "authenticated" | "unauthenticated";

interface AuthState {
  status: AuthStatus;
  token: string | null;
  expiresAt: string | null;
}

// ---------- context ----------

export interface AuthContextValue {
  status: AuthStatus;
  token: string | null;
  /** Call EP-004; stores the token on success; throws ApiError on failure. */
  login: (username: string, password: string) => Promise<LoginResponse>;
  /**
   * Calls EP-005 then ALWAYS clears the local store and navigates to /login,
   * even if EP-005 fails (REQ-016 fail-safe, ADR-015 d).
   */
  logout: () => Promise<void>;
}

export const AuthContext = createContext<AuthContextValue | null>(null);

// ---------- provider ----------

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();

  const [state, setState] = useState<AuthState>({
    status: "checking",
    token: null,
    expiresAt: null,
  });

  // Keep the current token in a ref so callbacks can read it without
  // capturing stale state from closure.
  const tokenRef = useRef<string | null>(null);
  useEffect(() => {
    tokenRef.current = state.token;
  }, [state.token]);

  // Expiry timer ref — cleared on logout or token change.
  const expiryTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearSession = useCallback(() => {
    clearStoredAuth();
    if (expiryTimerRef.current !== null) {
      clearTimeout(expiryTimerRef.current);
      expiryTimerRef.current = null;
    }
    setState({ status: "unauthenticated", token: null, expiresAt: null });
  }, []);

  const scheduleExpiry = useCallback(
    (expiresAt: string) => {
      if (expiryTimerRef.current !== null) {
        clearTimeout(expiryTimerRef.current);
      }
      const ms = new Date(expiresAt).getTime() - Date.now();
      if (ms > 0) {
        expiryTimerRef.current = setTimeout(() => {
          clearSession();
        }, ms);
      }
    },
    [clearSession],
  );

  // On mount: read localStorage and resolve from "checking".
  // Must be in useEffect so it only runs client-side (no SSR hydration mismatch).
  // The direct setState calls here are intentional: this is a one-time initialization
  // from an external system (localStorage), which is the documented use-case for effects.
  useEffect(() => {
    const stored = readStoredAuth();
    if (stored) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setState({
        status: "authenticated",
        token: stored.accessToken,
        expiresAt: stored.expiresAt,
      });
      scheduleExpiry(stored.expiresAt);
    } else {
      setState({ status: "unauthenticated", token: null, expiresAt: null });
    }
    // intentionally empty deps — runs once on mount to read localStorage
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Clean up expiry timer on unmount.
  useEffect(() => {
    return () => {
      if (expiryTimerRef.current !== null) {
        clearTimeout(expiryTimerRef.current);
      }
    };
  }, []);

  // getAuthHeaders reads from the ref so it always has the latest value.
  const getAuthHeaders = useCallback((): Record<string, string> => {
    if (tokenRef.current) {
      return { Authorization: `Bearer ${tokenRef.current}` };
    }
    return {};
  }, []);

  // onUnauthorized: clear and redirect (not for login 401 — that is skipUnauthorizedHandler=true)
  const onUnauthorized = useCallback(() => {
    clearSession();
    router.replace("/login");
  }, [clearSession, router]);

  // Create the auth API once using a ref. The callbacks use stable refs so the
  // instance never needs to be recreated. Using a ref avoids running createAuthApi
  // on every render while also not triggering the react-hooks/refs lint rule
  // (which fires on useMemo when ref-reading callbacks are passed as arguments).
  const authApiRef = useRef<AuthApi | null>(null);
  if (authApiRef.current === null) {
    // Lazy initialization on first render — safe, this is a factory call, not a side-effect.
    // The callbacks getAuthHeaders and onUnauthorized use refs internally so they always
    // read the latest values when called, not during render. The eslint-disable below is
    // intentional: the rule fires because the callbacks capture tokenRef, but they only
    // read tokenRef.current when invoked (in event handlers / async code), never during render.
    // eslint-disable-next-line react-hooks/refs
    authApiRef.current = createAuthApi({ getAuthHeaders, onUnauthorized });
  }
  const authApi = authApiRef.current;

  const login = useCallback(
    async (username: string, password: string): Promise<LoginResponse> => {
      const response = await authApi.login({ username, password });
      writeStoredAuth({
        accessToken: response.accessToken,
        expiresAt: response.expiresAt,
      });
      setState({
        status: "authenticated",
        token: response.accessToken,
        expiresAt: response.expiresAt,
      });
      scheduleExpiry(response.expiresAt);
      return response;
    },
    [authApi, scheduleExpiry],
  );

  const logout = useCallback(async (): Promise<void> => {
    // Always clear locally even if the server call fails (ADR-015 d, REQ-016 fail-safe).
    // The catch block intentionally swallows EP-005 errors so callers never need to
    // handle a rejection from logout() — the local session is always cleared.
    try {
      if (tokenRef.current) {
        await authApi.logout();
      }
    } catch {
      // EP-005 returned an error (401, 500, network).
      // Per spec, we still clear locally — handled in finally.
    } finally {
      clearSession();
      router.replace("/login");
    }
  }, [authApi, clearSession, router]);

  const value = useMemo<AuthContextValue>(
    () => ({ status: state.status, token: state.token, login, logout }),
    [state.status, state.token, login, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
