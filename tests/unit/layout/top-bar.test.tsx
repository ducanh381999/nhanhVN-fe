/**
 * Tests for TopBar component.
 * §H: username + logout; EP-006 500 → "–" + logout still works.
 *
 * Lifecycle (server.listen / resetHandlers / server.close) is handled by
 * tests/unit/test-utils/msw.ts via its beforeAll/afterEach/afterAll hooks.
 */
import { describe, it, expect, beforeEach } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { server, setupMswLifecycle } from "../test-utils/msw";
import { renderWithProviders } from "../test-utils/render";

setupMswLifecycle();
import { TopBar } from "@/components/layout/top-bar";

describe("TopBar", () => {
  // Provide EP-006 wildcard handler so every test that renders TopBar does not
  // trigger an unhandled-request error (base authHandlers uses a relative path
  // that does not match http://api.test/... in strict MSW mode).
  beforeEach(() => {
    server.use(
      http.get("*/api/v1/users/me", () =>
        HttpResponse.json({ id: "u1", username: "admin", role: "admin" }),
      ),
    );
  });

  it("renders the store selector", () => {
    renderWithProviders(<TopBar />);
    expect(screen.getByRole("combobox")).toBeInTheDocument();
  });

  it("renders with aria-label on store selector", () => {
    renderWithProviders(<TopBar />);
    expect(screen.getByLabelText(/chọn cửa hàng/i)).toBeInTheDocument();
  });
});

describe("TopBar §H — user info (AC-SCR001-2)", () => {
  // EP-006 success → username and logout button rendered
  it("shows username and logout button on successful EP-006 response", async () => {
    server.use(
      http.get("*/api/v1/users/me", () =>
        HttpResponse.json({ id: "u1", username: "admin_user", role: "admin" }),
      ),
    );
    renderWithProviders(<TopBar />);

    await waitFor(() => {
      // username appears (may be visually hidden on small breakpoints but still in DOM)
      expect(screen.getByText("admin_user")).toBeInTheDocument();
    });

    // Logout button is present
    expect(screen.getByRole("button", { name: /đăng xuất/i })).toBeInTheDocument();
  });

  // EP-006 500 → "–" fallback + logout button still works
  it("EP-006 500 → shows '–' fallback and logout button is still present", async () => {
    server.use(
      http.get("*/api/v1/users/me", () => new HttpResponse(null, { status: 500 })),
    );
    renderWithProviders(<TopBar />);

    await waitFor(() => {
      // "–" dash shown when user cannot be loaded
      expect(screen.getByText("–")).toBeInTheDocument();
    });

    // Logout button is still usable
    expect(screen.getByRole("button", { name: /đăng xuất/i })).toBeInTheDocument();
  });
});
