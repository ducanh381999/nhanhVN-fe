/**
 * Tests for useCurrentUser hook + SiteHeader rendering.
 * - Renders username from EP-006 (GET /api/v1/users/me).
 * - On 401 from EP-006, triggers onUnauthorized → calls logout().
 *
 * Strategy: mock useAuth (status/token/logout) and createAuthApi
 *           so getCurrentUser is controlled per test.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import React from "react";

// ---- module mocks ----

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: vi.fn() }),
}));

vi.mock("@/features/auth/useAuth", () => ({
  useAuth: vi.fn(),
}));

vi.mock("@/features/auth/auth-api", () => ({
  createAuthApi: vi.fn(),
}));

// ---- imports after mocks ----

import { SiteHeader } from "@/components/SiteHeader";
import { useAuth } from "@/features/auth/useAuth";
import { createAuthApi } from "@/features/auth/auth-api";
import { ApiError } from "@/lib/api/client";
import type { ApiClientConfig } from "@/lib/api/client";

const mockUseAuth = vi.mocked(useAuth);
const mockCreateAuthApi = vi.mocked(createAuthApi);

function makeAuthApi(getCurrentUser: () => Promise<unknown>) {
  return {
    login: vi.fn(),
    logout: vi.fn(),
    getCurrentUser: vi.fn().mockImplementation(getCurrentUser),
  };
}

describe("useCurrentUser / SiteHeader", () => {
  afterEach(() => cleanup());
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders the username returned by EP-006", async () => {
    mockUseAuth.mockReturnValue({
      status: "authenticated",
      token: "valid-token",
      login: vi.fn(),
      logout: vi.fn(),
    });

    mockCreateAuthApi.mockReturnValue(
      makeAuthApi(() =>
        Promise.resolve({ id: "user-1", username: "admin", role: "admin" }),
      ),
    );

    render(<SiteHeader />);

    await waitFor(() => {
      expect(screen.getByText("admin")).toBeInTheDocument();
    });
  });

  it("on 401 from EP-006 triggers onUnauthorized which calls logout()", async () => {
    const mockLogout = vi.fn().mockResolvedValue(undefined);

    mockUseAuth.mockReturnValue({
      status: "authenticated",
      token: "valid-token",
      login: vi.fn(),
      logout: mockLogout,
    });

    // createAuthApi receives a config with onUnauthorized — call it on 401
    mockCreateAuthApi.mockImplementation((config: ApiClientConfig) =>
      makeAuthApi(async () => {
        // Simulate client calling onUnauthorized before throwing (as createApiClient does)
        config.onUnauthorized?.();
        throw new ApiError("Unauthorized", 401, {
          type: "https://tools.ietf.org/html/rfc9110#section-15.5.2",
          title: "Unauthorized",
          status: 401,
          traceId: "trace-401",
        });
      }),
    );

    render(<SiteHeader />);

    await waitFor(() => {
      expect(mockLogout).toHaveBeenCalled();
    });
  });

  it("shows loading state while fetching current user", () => {
    mockUseAuth.mockReturnValue({
      status: "authenticated",
      token: "valid-token",
      login: vi.fn(),
      logout: vi.fn(),
    });

    // getCurrentUser never resolves during this test
    mockCreateAuthApi.mockReturnValue(
      makeAuthApi(() => new Promise(() => undefined)),
    );

    render(<SiteHeader />);

    // Loading indicator shown while in-flight
    expect(screen.getByRole("status")).toBeInTheDocument();
  });

  it("F-09: shows logout button in error state when useCurrentUser returns a non-401 error", async () => {
    mockUseAuth.mockReturnValue({
      status: "authenticated",
      token: "valid-token",
      login: vi.fn(),
      logout: vi.fn(),
    });

    // Simulate a 500 / network error from getCurrentUser (non-401)
    mockCreateAuthApi.mockReturnValue(
      makeAuthApi(() => Promise.reject(new Error("Internal server error"))),
    );

    render(<SiteHeader />);

    // Wait for the error state to settle (loading → error)
    await waitFor(() => {
      // Logout button should be visible even on error
      expect(screen.getByRole("button", { name: /đăng xuất/i })).toBeInTheDocument();
    });
    // No username shown in error state
    expect(screen.queryByText("admin")).not.toBeInTheDocument();
  });

  it("renders nothing for user info when not authenticated", () => {
    mockUseAuth.mockReturnValue({
      status: "unauthenticated",
      token: null,
      login: vi.fn(),
      logout: vi.fn(),
    });

    // createAuthApi should not be called (no token) — but mock it anyway for safety
    mockCreateAuthApi.mockReturnValue(
      makeAuthApi(() => Promise.reject(new Error("should not be called"))),
    );

    render(<SiteHeader />);

    // No username or logout button when unauthenticated
    expect(screen.queryByRole("button")).toBeNull();
  });
});
