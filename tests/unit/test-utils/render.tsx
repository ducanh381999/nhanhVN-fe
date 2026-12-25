/**
 * Test rendering utilities.
 * Uses a MockAuthProvider to avoid the Next.js App Router requirement
 * in AuthProvider (which calls useRouter() from next/navigation).
 */
import React from "react";
import { render, cleanup, type RenderOptions, type RenderResult } from "@testing-library/react";
import { afterEach } from "vitest";
import { AuthContext, type AuthContextValue } from "@/features/auth/AuthProvider";
import { DepotFilterProvider } from "@/features/depot-filter/DepotFilterProvider";
import { TooltipProvider } from "@/components/ui/tooltip";

// Auto-cleanup after each test (global afterEach for all files using this module)
afterEach(cleanup);

/** Mock auth context — authenticated with a stub token. */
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

function MockAuthProvider({ children }: { children: React.ReactNode }) {
  return (
    <AuthContext.Provider value={MOCK_AUTH}>
      {children}
    </AuthContext.Provider>
  );
}

function AllProviders({ children }: { children: React.ReactNode }) {
  return (
    <MockAuthProvider>
      <DepotFilterProvider>
        <TooltipProvider delayDuration={0}>{children}</TooltipProvider>
      </DepotFilterProvider>
    </MockAuthProvider>
  );
}

export function renderWithProviders(
  ui: React.ReactElement,
  options?: Omit<RenderOptions, "wrapper">
): RenderResult {
  return render(ui, { wrapper: AllProviders, ...options });
}

export * from "@testing-library/react";
