/**
 * Tests for AuthGuard.tsx
 * AC-016-9: guard renders no protected content until valid token is confirmed;
 *           unauthenticated → redirects to /login.
 *
 * Strategy: mock useAuth to control auth status; mock next/navigation router.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import React from "react";

// ---- module mocks (hoisted before imports) ----

const mockReplace = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: mockReplace }),
}));

vi.mock("@/features/auth/useAuth", () => ({
  useAuth: vi.fn(),
}));

// ---- imports after mocks ----

import { AuthGuard } from "@/features/auth/AuthGuard";
import { useAuth } from "@/features/auth/useAuth";

const mockUseAuth = vi.mocked(useAuth);

function makeAuthValue(
  status: "checking" | "authenticated" | "unauthenticated",
  token: string | null = null,
) {
  return {
    status,
    token,
    login: vi.fn(),
    logout: vi.fn(),
  };
}

describe("AuthGuard — protected route", () => {
  afterEach(() => cleanup());
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("AC-016-9: unauthenticated → redirects to /login and never renders protected child", () => {
    mockUseAuth.mockReturnValue(makeAuthValue("unauthenticated"));

    render(
      <AuthGuard>
        <div data-testid="protected">Protected content</div>
      </AuthGuard>,
    );

    expect(mockReplace).toHaveBeenCalledWith("/login");
    expect(screen.queryByTestId("protected")).toBeNull();
  });

  it("AC-016-9: status=checking → renders loading state without protected child and without redirect", () => {
    mockUseAuth.mockReturnValue(makeAuthValue("checking"));

    render(
      <AuthGuard>
        <div data-testid="protected">Protected content</div>
      </AuthGuard>,
    );

    // No protected content while resolving
    expect(screen.queryByTestId("protected")).toBeNull();
    // No redirect yet — still checking
    expect(mockReplace).not.toHaveBeenCalled();
    // Loading indicator is shown
    expect(screen.getByRole("status")).toBeInTheDocument();
  });

  it("renders children when authenticated", () => {
    mockUseAuth.mockReturnValue(makeAuthValue("authenticated", "valid-token"));

    render(
      <AuthGuard>
        <div data-testid="protected">Protected content</div>
      </AuthGuard>,
    );

    expect(screen.getByTestId("protected")).toBeInTheDocument();
    expect(mockReplace).not.toHaveBeenCalled();
  });
});

describe("AuthGuard — publicOnly (e.g. /login)", () => {
  afterEach(() => cleanup());
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("AC-016-7 redirect: authenticated user on a publicOnly route → redirects to /", () => {
    mockUseAuth.mockReturnValue(makeAuthValue("authenticated", "valid-token"));

    render(
      <AuthGuard publicOnly>
        <div data-testid="login-form">Login form</div>
      </AuthGuard>,
    );

    expect(mockReplace).toHaveBeenCalledWith("/");
    expect(screen.queryByTestId("login-form")).toBeNull();
  });

  it("renders children when unauthenticated on a publicOnly route", () => {
    mockUseAuth.mockReturnValue(makeAuthValue("unauthenticated"));

    render(
      <AuthGuard publicOnly>
        <div data-testid="login-form">Login form</div>
      </AuthGuard>,
    );

    expect(screen.getByTestId("login-form")).toBeInTheDocument();
    expect(mockReplace).not.toHaveBeenCalled();
  });
});
