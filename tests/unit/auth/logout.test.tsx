/**
 * Tests for logout behavior via useAuth hook + AuthProvider.
 * Key assertion: logout clears the stored token even when EP-005 returns 500
 * (REQ-016 fail-safe, ADR-015 d).
 *
 * Strategy: render AuthProvider with real localStorage + mocked fetch (500).
 *           Verify localStorage is cleared after logout() is called.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import React from "react";

// ---- module mocks ----

const mockReplace = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: mockReplace }),
}));

// ---- imports after mocks ----

import { AuthProvider } from "@/features/auth/AuthProvider";
import { useAuth } from "@/features/auth/useAuth";
import { STORAGE_KEY } from "@/features/auth/token-storage";

// A minimal test component that exposes auth status and a logout button.
function TestLogout() {
  const { logout, status } = useAuth();
  return (
    <div>
      <span data-testid="status">{status}</span>
      <button type="button" onClick={() => void logout()}>
        Logout
      </button>
    </div>
  );
}

function future(): string {
  return new Date(Date.now() + 86_400_000).toISOString();
}

describe("logout via useAuth hook", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it("clears the stored token even when EP-005 returns 500", async () => {
    const user = userEvent.setup();

    // Pre-load a valid token so AuthProvider initialises as authenticated.
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ accessToken: "live-token", expiresAt: future() }),
    );

    // Mock fetch: logout endpoint returns 500.
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        status: 500,
        ok: false,
        headers: new Headers(),
        json: () =>
          Promise.resolve({
            type: "",
            title: "Internal Server Error",
            status: 500,
            traceId: "trace-500",
          }),
      } as Response),
    );

    render(
      <AuthProvider>
        <TestLogout />
      </AuthProvider>,
    );

    // Wait for auth initialisation to resolve.
    await waitFor(() =>
      expect(screen.getByTestId("status")).toHaveTextContent("authenticated"),
    );

    // Trigger logout.
    await user.click(screen.getByRole("button", { name: "Logout" }));

    // Token must be cleared from localStorage regardless of EP-005 outcome.
    await waitFor(() =>
      expect(localStorage.getItem(STORAGE_KEY)).toBeNull(),
    );

    // AuthProvider redirects to /login after clearing the session.
    expect(mockReplace).toHaveBeenCalledWith("/login");
  });

  it("clears the stored token and redirects to /login on successful logout (EP-005 204)", async () => {
    const user = userEvent.setup();

    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ accessToken: "live-token", expiresAt: future() }),
    );

    // Mock fetch: logout endpoint returns 204.
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        status: 204,
        ok: true,
        headers: new Headers(),
        json: () => Promise.resolve(undefined),
      } as Response),
    );

    render(
      <AuthProvider>
        <TestLogout />
      </AuthProvider>,
    );

    await waitFor(() =>
      expect(screen.getByTestId("status")).toHaveTextContent("authenticated"),
    );

    await user.click(screen.getByRole("button", { name: "Logout" }));

    await waitFor(() =>
      expect(localStorage.getItem(STORAGE_KEY)).toBeNull(),
    );
    expect(mockReplace).toHaveBeenCalledWith("/login");
  });
});
