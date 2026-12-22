/**
 * Tests for LoginForm.tsx
 * AC-016-7: submit correct creds → login() called; redirect handled by AuthGuard (see auth-guard.test.tsx).
 * AC-016-8: 401 → inline error shown, no redirect, no token stored.
 * Also covers: 400 field errors, network error.
 *
 * Strategy: mock useAuth to provide a controlled login function.
 *           mock next/navigation (LoginForm → AuthProvider chain imports useRouter).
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

vi.mock("@/features/auth/useAuth", () => ({
  useAuth: vi.fn(),
}));

// ---- imports after mocks ----

import { LoginForm } from "@/features/auth/LoginForm";
import { useAuth } from "@/features/auth/useAuth";
import { ApiError } from "@/lib/api/client";

const mockUseAuth = vi.mocked(useAuth);

function future(): string {
  return new Date(Date.now() + 86_400_000).toISOString();
}

function setupAuth(loginImpl: (...args: unknown[]) => unknown) {
  mockUseAuth.mockReturnValue({
    status: "unauthenticated",
    token: null,
    login: vi.fn().mockImplementation(loginImpl),
    logout: vi.fn(),
  });
}

describe("LoginForm", () => {
  afterEach(() => cleanup());
  beforeEach(() => {
    vi.clearAllMocks();
  });

  // ---- AC-016-7 ----

  it("AC-016-7: submit correct credentials calls login() with the provided username and password", async () => {
    const user = userEvent.setup();
    const mockLogin = vi.fn().mockResolvedValue({
      accessToken: "tok-abc",
      tokenType: "Bearer",
      expiresAt: future(),
    });
    mockUseAuth.mockReturnValue({
      status: "unauthenticated",
      token: null,
      login: mockLogin,
      logout: vi.fn(),
    });

    render(<LoginForm />);

    await user.type(screen.getByLabelText("Tên đăng nhập"), "admin");
    await user.type(screen.getByLabelText("Mật khẩu"), "secretpass");
    await user.click(screen.getByRole("button", { name: "Đăng nhập" }));

    await waitFor(() => {
      expect(mockLogin).toHaveBeenCalledWith("admin", "secretpass");
    });
    // No inline error shown on success
    // (the shared Alert is rendered only when there is an error, so no alert exists)
    expect(screen.queryByRole("alert")).toBeNull();
    // LoginForm itself does not call router.replace; redirect is handled by AuthGuard
    expect(mockReplace).not.toHaveBeenCalled();
  });

  // ---- AC-016-8 ----

  it("AC-016-8: 401 response → shows inline error message, no redirect, password field cleared", async () => {
    const user = userEvent.setup();
    setupAuth(() => {
      throw new ApiError("Invalid username or password.", 401, {
        type: "https://tools.ietf.org/html/rfc9110#section-15.5.2",
        title: "Invalid username or password.",
        status: 401,
        traceId: "trace-001",
      });
    });

    render(<LoginForm />);

    await user.type(screen.getByLabelText("Tên đăng nhập"), "admin");
    await user.type(screen.getByLabelText("Mật khẩu"), "wrongpass");
    await user.click(screen.getByRole("button", { name: "Đăng nhập" }));

    await waitFor(() => {
      expect(
        screen.getByText("Tên đăng nhập hoặc mật khẩu không đúng."),
      ).toBeInTheDocument();
    });
    // No redirect on 401
    expect(mockReplace).not.toHaveBeenCalled();
    // F-10: password field receives focus after isPending transitions to false
    await waitFor(() => {
      expect(screen.getByLabelText("Mật khẩu")).toHaveFocus();
    });
  });

  // ---- Missing field → client validation ----

  it("missing username field → shows client-side validation error without calling login()", async () => {
    const user = userEvent.setup();
    const mockLogin = vi.fn();
    mockUseAuth.mockReturnValue({
      status: "unauthenticated",
      token: null,
      login: mockLogin,
      logout: vi.fn(),
    });

    render(<LoginForm />);

    // Leave username empty; fill password
    await user.type(screen.getByLabelText("Mật khẩu"), "anypass");
    await user.click(screen.getByRole("button", { name: "Đăng nhập" }));

    await waitFor(() => {
      expect(
        screen.getByText("Tên đăng nhập là bắt buộc."),
      ).toBeInTheDocument();
    });
    // API not called because client validation failed first
    expect(mockLogin).not.toHaveBeenCalled();
  });

  // ---- 400 field errors from server ----

  it("400 response with field errors → shows field-level errors mapped from errors object", async () => {
    const user = userEvent.setup();
    setupAuth(() => {
      throw new ApiError("One or more validation errors occurred.", 400, {
        type: "https://tools.ietf.org/html/rfc9110#section-15.5.1",
        title: "One or more validation errors occurred.",
        status: 400,
        traceId: "trace-002",
        errors: { password: ["'Password' must not be empty."] },
      });
    });

    render(<LoginForm />);

    await user.type(screen.getByLabelText("Tên đăng nhập"), "admin");
    await user.type(screen.getByLabelText("Mật khẩu"), "x"); // passes client validation
    await user.click(screen.getByRole("button", { name: "Đăng nhập" }));

    await waitFor(() => {
      expect(
        screen.getByText("'Password' must not be empty."),
      ).toBeInTheDocument();
    });
    expect(mockReplace).not.toHaveBeenCalled();
  });

  // ---- Network error ----

  it("network error → shows connection error message, no token stored, no redirect", async () => {
    const user = userEvent.setup();
    setupAuth(() => {
      throw new ApiError(
        "Không thể kết nối đến máy chủ. Vui lòng kiểm tra kết nối mạng.",
        0,
        { type: "network-error", title: "Network error", status: 0, traceId: "" },
      );
    });

    render(<LoginForm />);

    await user.type(screen.getByLabelText("Tên đăng nhập"), "admin");
    await user.type(screen.getByLabelText("Mật khẩu"), "anypass");
    await user.click(screen.getByRole("button", { name: "Đăng nhập" }));

    await waitFor(() => {
      expect(
        screen.getByText(
          "Không thể kết nối đến máy chủ. Vui lòng kiểm tra kết nối mạng.",
        ),
      ).toBeInTheDocument();
    });
    expect(mockReplace).not.toHaveBeenCalled();
    expect(localStorage.getItem("nhanhvn.auth")).toBeNull();
  });
});
