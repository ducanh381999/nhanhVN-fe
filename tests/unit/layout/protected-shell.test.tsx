/**
 * F-121: Regression tests for the full layout shell.
 *
 * Verifies that after the F-122 rework (<main> moved from AppShell into
 * (protected)/layout.tsx) the landmark tree is correct:
 *   - exactly one <header role="banner">
 *   - exactly one <main>
 *   - the banner is NOT inside the main
 *   - exactly one "Chọn cửa hàng" combobox with the expected depot options
 *
 * Also asserts that rendering <TopBar /> outside DepotFilterProvider throws.
 *
 * MSW lifecycle (server.listen / resetHandlers / server.close) is handled by
 * setupMswLifecycle() below.
 */
import { describe, it, expect, beforeEach, vi } from "vitest";
import { render, screen, waitFor, cleanup } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { server, setupMswLifecycle } from "../test-utils/msw";
import React from "react";

// Mock next/navigation so AuthGuard's useRouter() does not throw in JSDOM.
vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: vi.fn() }),
  usePathname: () => "/",
}));

setupMswLifecycle();
import { AppShell } from "@/components/layout/app-shell";
import ProtectedLayout from "@/app/(protected)/layout";
import { DashboardScreen } from "@/features/dashboard/DashboardScreen";
import { AuthContext, type AuthContextValue } from "@/features/auth/AuthProvider";
import { TopBar } from "@/components/layout/top-bar";

// Stub auth context — authenticated so AuthGuard passes through to children.
const MOCK_AUTH: AuthContextValue = {
  status: "authenticated",
  token: "test-token",
  login: async () => ({
    accessToken: "test-token",
    tokenType: "Bearer",
    expiresAt: "2099-12-31T00:00:00Z",
  }),
  logout: async () => {},
};

function MockAuthWrapper({ children }: { children: React.ReactNode }) {
  return (
    <AuthContext.Provider value={MOCK_AUTH}>{children}</AuthContext.Provider>
  );
}

// ─── Full-shell landmark tests ─────────────────────────────────────────────

describe("ProtectedShell landmark structure (F-121)", () => {
  // Provide EP-006 wildcard handler for every test so TopBar's useCurrentUser
  // does not trigger an unhandled-request error in strict MSW mode.
  beforeEach(() => {
    server.use(
      http.get("*/api/v1/users/me", () =>
        HttpResponse.json({ id: "u1", username: "admin", role: "admin" }),
      ),
    );
  });

  it("shell has exactly one banner element", async () => {
    render(
      <MockAuthWrapper>
        <AppShell>
          <ProtectedLayout>
            <DashboardScreen />
          </ProtectedLayout>
        </AppShell>
      </MockAuthWrapper>,
    );

    // Allow async context (depots, dashboard) to settle before checking landmarks
    await waitFor(() => {
      expect(screen.getAllByRole("banner")).toHaveLength(1);
    });
  });

  it("shell has exactly one main element", async () => {
    render(
      <MockAuthWrapper>
        <AppShell>
          <ProtectedLayout>
            <DashboardScreen />
          </ProtectedLayout>
        </AppShell>
      </MockAuthWrapper>,
    );

    await waitFor(() => {
      expect(screen.getAllByRole("main")).toHaveLength(1);
    });
  });

  it("banner is NOT inside main", async () => {
    render(
      <MockAuthWrapper>
        <AppShell>
          <ProtectedLayout>
            <DashboardScreen />
          </ProtectedLayout>
        </AppShell>
      </MockAuthWrapper>,
    );

    await waitFor(() => {
      const banner = screen.getByRole("banner");
      const main = screen.getByRole("main");
      expect(main.contains(banner)).toBe(false);
    });
  });

  it("has exactly one Chọn cửa hàng combobox with correct depot options", async () => {
    render(
      <MockAuthWrapper>
        <AppShell>
          <ProtectedLayout>
            <DashboardScreen />
          </ProtectedLayout>
        </AppShell>
      </MockAuthWrapper>,
    );

    // Wait for depots to load (EP-012 returns Cầu Giấy + Tây Sơn)
    await waitFor(() => {
      const combobox = screen.getByLabelText(/Chọn cửa hàng/i);
      const options = Array.from((combobox as HTMLSelectElement).options).map(
        (o) => o.text,
      );
      expect(options).toContain("Tất cả cửa hàng");
      expect(options).toContain("Cầu Giấy");
      expect(options).toContain("Tây Sơn");
    });

    // Exactly one combobox with that label
    expect(screen.getAllByLabelText(/Chọn cửa hàng/i)).toHaveLength(1);
  });
});

// ─── Provider-guard error test ─────────────────────────────────────────────

describe("useDepotFilter provider guard (F-121)", () => {
  it("rendering TopBar without DepotFilterProvider throws /DepotFilterProvider/", () => {
    // Silence React's own console.error for the render-time throw so the test
    // output stays clean (the throw is the expected behaviour, not a bug).
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});
    try {
      expect(() =>
        render(
          <MockAuthWrapper>
            <TopBar />
          </MockAuthWrapper>,
        ),
      ).toThrow(/DepotFilterProvider/);
    } finally {
      consoleError.mockRestore();
      // Manual cleanup because the render threw before RTL could register it
      cleanup();
    }
  });
});
