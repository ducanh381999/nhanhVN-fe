/**
 * Typed wrappers for auth endpoints EP-004, EP-005, EP-006.
 * Uses createApiClient from lib/api/client.
 * foundation-api.md v2, 1.1.0.
 */
import { createApiClient, type ApiClientConfig } from "@/lib/api/client";
import type { LoginRequest, LoginResponse, CurrentUser } from "./types";

/** Create a configured auth API bound to the provided client config. */
export function createAuthApi(config: ApiClientConfig) {
  const client = createApiClient(config);

  return {
    /**
     * EP-004 POST /api/v1/auth/login — public endpoint.
     * skipUnauthorizedHandler=true so a 401 is returned to the caller
     * rather than triggering onUnauthorized (which would redirect to /login
     * before the form can display the inline error).
     */
    async login(req: LoginRequest): Promise<LoginResponse> {
      return client.request<LoginResponse>("/api/v1/auth/login", {
        method: "POST",
        body: JSON.stringify(req),
        skipUnauthorizedHandler: true,
      });
    },

    /**
     * EP-005 POST /api/v1/auth/logout — authenticated.
     * Returns void; a 204 is treated as success.
     * Callers MUST clear the local token whether this succeeds or fails
     * (REQ-016 fail-safe, ADR-015 d).
     */
    async logout(): Promise<void> {
      return client.request<void>("/api/v1/auth/logout", {
        method: "POST",
      });
    },

    /**
     * EP-006 GET /api/v1/users/me — authenticated.
     */
    async getCurrentUser(): Promise<CurrentUser> {
      return client.request<CurrentUser>("/api/v1/users/me", {
        method: "GET",
      });
    },
  };
}

export type AuthApi = ReturnType<typeof createAuthApi>;
