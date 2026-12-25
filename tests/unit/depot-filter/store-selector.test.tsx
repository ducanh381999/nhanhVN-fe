/**
 * Tests for StoreSelector component and DepotFilter §H integration.
 * §H: EP-012 options, 500 → hint + still enabled, disabled while loading,
 *     selection updates context.
 */
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, cleanup, waitFor, fireEvent } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { server, setupMswLifecycle } from "../test-utils/msw";
import { renderWithProviders } from "../test-utils/render";

setupMswLifecycle();
import { StoreSelector } from "@/components/layout/store-selector";
import { TopBar } from "@/components/layout/top-bar";
import { useDepotFilter } from "@/features/depot-filter/useDepotFilter";
import React from "react";

// Depot IDs from MSW products fixture
const DEPOT_TAY_SON = "0193b8a4-0000-7000-8000-000000000001";

// ─── Existing StoreSelector unit tests ────────────────────────────────────

const OPTIONS = [
  { value: "all", label: "Tất cả" },
  { value: "depot-1", label: "Cửa hàng A" },
  { value: "depot-2", label: "Cửa hàng B" },
];

describe("StoreSelector", () => {
  afterEach(cleanup);

  it("renders with aria-label", () => {
    render(<StoreSelector value="all" options={OPTIONS} onChange={vi.fn()} />);
    expect(screen.getByLabelText(/chọn cửa hàng/i)).toBeInTheDocument();
  });

  it("renders all options", () => {
    render(<StoreSelector value="all" options={OPTIONS} onChange={vi.fn()} />);
    OPTIONS.forEach((opt) => {
      expect(screen.getByText(opt.label)).toBeInTheDocument();
    });
  });

  it("shows current value", () => {
    render(<StoreSelector value="depot-1" options={OPTIONS} onChange={vi.fn()} />);
    const select = screen.getByRole("combobox");
    expect((select as HTMLSelectElement).value).toBe("depot-1");
  });

  it("calls onChange when option is selected", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<StoreSelector value="all" options={OPTIONS} onChange={onChange} />);
    const select = screen.getByRole("combobox");
    await user.selectOptions(select, "depot-1");
    expect(onChange).toHaveBeenCalledWith("depot-1");
  });

  it("is disabled when disabled prop is true", () => {
    render(<StoreSelector value="all" options={OPTIONS} onChange={vi.fn()} disabled />);
    expect(screen.getByRole("combobox")).toBeDisabled();
  });
});

// ─── §H integration tests (TopBar + DepotFilterProvider + MSW) ───────────

// Helper: show the current depotId from context for testing selection effects
function DepotDisplay(): React.JSX.Element {
  const { depotId } = useDepotFilter();
  return <div data-testid="depot-id">{depotId ?? "null"}</div>;
}

describe("DepotFilter §H (AC-SCR001-3)", () => {
  // EP-012 options: "Tất cả cửa hàng", "Cầu Giấy", "Tây Sơn"
  it("EP-012 options include 'Tất cả cửa hàng', 'Cầu Giấy', 'Tây Sơn' (AC-SCR001-3)", async () => {
    // Override auth handler to return correct format
    server.use(
      http.get("*/api/v1/users/me", () =>
        HttpResponse.json({ id: "u1", username: "admin", role: "admin" }),
      ),
    );
    renderWithProviders(<TopBar />);

    await waitFor(() => {
      const select = screen.getByLabelText(/Chọn cửa hàng/i);
      const options = Array.from((select as HTMLSelectElement).options).map(
        (o) => o.text,
      );
      expect(options).toContain("Tất cả cửa hàng");
      expect(options).toContain("Cầu Giấy");
      expect(options).toContain("Tây Sơn");
    });
  });

  // Selecting "Tây Sơn" updates context depotId
  it("selecting 'Tây Sơn' updates context depotId", async () => {
    const user = userEvent.setup();
    server.use(
      http.get("*/api/v1/users/me", () =>
        HttpResponse.json({ id: "u1", username: "admin", role: "admin" }),
      ),
    );
    renderWithProviders(
      <>
        <TopBar />
        <DepotDisplay />
      </>,
    );

    // Wait for depots to load
    await waitFor(() => {
      const select = screen.getByLabelText(/Chọn cửa hàng/i);
      expect(
        Array.from((select as HTMLSelectElement).options).some(
          (o) => o.value === DEPOT_TAY_SON,
        ),
      ).toBe(true);
    });

    // Select Tây Sơn by value
    const select = screen.getByLabelText(/Chọn cửa hàng/i);
    await user.selectOptions(select, DEPOT_TAY_SON);

    await waitFor(() => {
      expect(screen.getByTestId("depot-id")).toHaveTextContent(DEPOT_TAY_SON);
    });
  });

  // EP-012 500 → only "Tất cả cửa hàng" + error hint, still enabled
  it("EP-012 500 → only 'Tất cả cửa hàng' option, error hint shown, still enabled", async () => {
    server.use(
      http.get("*/api/v1/depots", () => new HttpResponse(null, { status: 500 })),
      http.get("*/api/v1/users/me", () =>
        HttpResponse.json({ id: "u1", username: "admin", role: "admin" }),
      ),
    );
    renderWithProviders(<TopBar />);

    // Wait for loading to finish (error state)
    await waitFor(() => {
      const select = screen.getByLabelText(/Chọn cửa hàng/i);
      // Only "Tất cả cửa hàng" (no depots loaded)
      const options = Array.from((select as HTMLSelectElement).options).map(
        (o) => o.text,
      );
      expect(options).toEqual(["Tất cả cửa hàng"]);
      // Still enabled (error state keeps selector usable)
      expect(select).not.toBeDisabled();
    });

    // Error hint shown via Tooltip on hover
    const select = screen.getByLabelText(/Chọn cửa hàng/i);
    // F-161: the select itself is the tooltip trigger (no wrapper span), so hover it directly.
    fireEvent.mouseEnter(select);
    await waitFor(() => {
      expect(screen.getByRole("tooltip")).toHaveTextContent(
        /Không tải được danh sách cửa hàng/,
      );
    });
    // The focused control carries aria-describedby that points at the tooltip.
    expect(select.getAttribute("aria-describedby")).toBeTruthy();
    expect(select.getAttribute("data-slot")).toBe("tooltip-trigger");
  });

  // Disabled while loading
  it("store selector is disabled while depots are loading", () => {
    // Never-resolving handler keeps status in "loading"
    server.use(
      http.get("*/api/v1/depots", () => new Promise<never>(() => {})),
      http.get("*/api/v1/users/me", () =>
        HttpResponse.json({ id: "u1", username: "admin", role: "admin" }),
      ),
    );
    renderWithProviders(<TopBar />);

    // Immediately after render, depots are still loading → selector disabled
    const select = screen.getByLabelText(/Chọn cửa hàng/i);
    expect(select).toBeDisabled();
  });
});
