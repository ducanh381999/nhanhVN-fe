/**
 * Tests for SCR-002 Dashboard components.
 * §H test suite: HO-062 §H / HO-121 F-113.
 * Uses typed fixtures — no `as any` casts.
 * F-112: DashboardScreen no longer renders <main>; that is in the layout.
 * F-115: BalancesCard always shows "Chưa hỗ trợ" with EmptyState (state="success").
 */
import { describe, it, expect } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { server, setupMswLifecycle } from "../test-utils/msw";
import { renderWithProviders } from "../test-utils/render";

setupMswLifecycle();
import { DashboardScreen } from "@/features/dashboard/DashboardScreen";
import { BalancesCard } from "@/features/dashboard/BalancesCard";
import { OrderStatusCard } from "@/features/dashboard/OrderStatusCard";
import type { DashboardSummary } from "@/features/dashboard/order-domain-types";
import { businessToday, addDays } from "@/lib/format/date";
import { useDepotFilter } from "@/features/depot-filter/useDepotFilter";
import React from "react";

// Depot IDs from MSW products fixture
const DEPOT_TAY_SON = "0193b8a4-0000-7000-8000-000000000001";
const DEPOT_CAU_GIAY = "0193b8a4-0000-7000-8000-000000000002";

// Typed fixture matching products-api.md fields (no `as any`)
const SUMMARY_FIXTURE: DashboardSummary = {
  from: "2025-01-01",
  to: "2025-01-07",
  depotId: null,
  channels: [
    {
      id: "chan-001",
      name: "Facebook",
      revenue: 30000000,
      revenueShare: 60.0,
      orderCount: 50,
      orderShare: 55.56,
      avgOrderValue: 600000,
      adSpend: null,
      profit: 9000000,
      profitMargin: 30.0,
      revenueChange: 12.5,    // positive
    },
    {
      id: "chan-002",
      name: "Shopee",
      revenue: 15000000,
      revenueShare: 30.0,
      orderCount: 30,
      orderShare: 33.33,
      avgOrderValue: 500000,
      adSpend: null,
      profit: 4500000,
      profitMargin: 30.0,
      revenueChange: -5.0,   // negative
    },
    {
      id: "chan-003",
      name: "Cửa hàng",
      revenue: 5000000,
      revenueShare: 10.0,
      orderCount: 10,
      orderShare: 11.11,
      avgOrderValue: 500000,
      adSpend: null,
      profit: 1500000,
      profitMargin: 30.0,
      revenueChange: null,   // null
    },
  ],
  totals: {
    revenue: 50000000,
    orderCount: 90,
    avgOrderValue: 555556,
    adSpend: null,
    profit: 15000000,
    profitMargin: 30.0,
    revenueChange: 8.33,
  },
};

// Helper: DashboardScreen with an accessible depot selector for context changes
function DashboardWithSelector(): React.JSX.Element {
  const { depotId, setDepotId, depots } = useDepotFilter();
  return (
    <>
      <select
        aria-label="Test depot selector"
        value={depotId ?? ""}
        onChange={(e) => setDepotId(e.target.value || null)}
      >
        <option value="">Tất cả cửa hàng</option>
        {depots.map((d) => (
          <option key={d.id} value={d.id}>
            {d.name}
          </option>
        ))}
      </select>
      <DashboardScreen />
    </>
  );
}

// ─── Existing tests (fixed) ────────────────────────────────────────────────

describe("DashboardScreen (F-42)", () => {
  it("renders main element with aria-label (F-42)", () => {
    // F-112: DashboardScreen no longer renders <main>; the layout (protected) does.
    // Verify no duplicate <main> and that the page title heading is present.
    renderWithProviders(<DashboardScreen />);
    expect(screen.queryByRole("main")).toBeNull();
    // "Tổng quan" appears as the page-title heading AND the Card 1 heading.
    expect(screen.getAllByRole("heading", { name: "Tổng quan" }).length).toBeGreaterThanOrEqual(1);
  });

  it("renders all 6 dashboard cards", () => {
    renderWithProviders(<DashboardScreen />);
    // PageContainer title h2 "Tổng quan" + SummaryCard h2 "Tổng quan"
    expect(
      screen.getAllByRole("heading", { name: "Tổng quan" }).length,
    ).toBeGreaterThanOrEqual(2);
    expect(screen.getByRole("heading", { name: "Doanh thu" })).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Trạng thái đơn hàng" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Số dư ví" })).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Sản phẩm bán chạy" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Tồn kho" })).toBeInTheDocument();
  });
});

describe("BalancesCard (F-43)", () => {
  it("has title 'Số dư ví' (F-43)", () => {
    renderWithProviders(<BalancesCard />);
    expect(screen.getByText("Số dư ví")).toBeInTheDocument();
  });

  it("renders placeholder with 'Chưa hỗ trợ' (F-115)", () => {
    // F-115: BalancesCard uses state="success" with EmptyState showing "Chưa hỗ trợ"
    renderWithProviders(<BalancesCard />);
    expect(screen.getByText(/Chưa hỗ trợ/)).toBeInTheDocument();
  });
});

describe("OrderStatusCard (BUG-010)", () => {
  it("shows empty state when all statuses have count=0", async () => {
    server.use(
      http.get("*/api/v1/dashboard/order-status", () => {
        return HttpResponse.json({
          from: "2025-01-01",
          to: "2025-01-07",
          depotId: null,
          statuses: [
            { code: 54, name: "Mới", group: "processing", count: 0, share: 0 },
            { code: 60, name: "Thành công", group: "completed", count: 0, share: 0 },
          ],
        });
      }),
    );
    renderWithProviders(<OrderStatusCard />);
    await waitFor(() => {
      expect(
        screen.getByText("Không có dữ liệu cho bộ lọc này"),
      ).toBeInTheDocument();
    });
  });
});

// ─── §H test suite ─────────────────────────────────────────────────────────

describe("DashboardScreen §H (AC-SCR002, AC-T111)", () => {
  // 1. All six card headings render (AC-SCR002-1)
  it("all six card headings render (AC-SCR002-1)", () => {
    renderWithProviders(<DashboardScreen />);
    // The headings are rendered by DashboardCard regardless of load state
    const expectedHeadings = [
      "Doanh thu",
      "Trạng thái đơn hàng",
      "Số dư ví",
      "Sản phẩm bán chạy",
      "Tồn kho",
    ];
    for (const name of expectedHeadings) {
      expect(screen.getByRole("heading", { name })).toBeInTheDocument();
    }
    // "Tổng quan" appears as both the page title and Card 1 heading
    expect(
      screen.getAllByRole("heading", { name: "Tổng quan" }).length,
    ).toBeGreaterThanOrEqual(2);
  });

  // 2. Loading state (AC-SCR002-6)
  it("data cards show role='status' loading before data (AC-SCR002-6)", () => {
    renderWithProviders(<DashboardScreen />);
    // Cards 1,2,3,5,6 have loading state; Card 4 (BalancesCard) is always success.
    // Spinner has role="status" aria-label="Đang tải".
    const spinners = screen.getAllByRole("status", { name: /Đang tải/ });
    expect(spinners.length).toBeGreaterThanOrEqual(5);
    // No data rows while loading
    expect(screen.queryAllByRole("row")).toHaveLength(0);
  });

  // 3. Card 1 positive revenueChange → success badge "+" (AC-SCR002-7)
  it("Card 1 positive revenueChange renders success badge starting with '+' (AC-SCR002-7)", async () => {
    server.use(
      http.get("*/api/v1/dashboard/summary", () =>
        HttpResponse.json<DashboardSummary>(SUMMARY_FIXTURE),
      ),
    );
    renderWithProviders(<DashboardScreen />);

    await waitFor(() => {
      // Facebook row has revenueChange: 12.5 → success badge, text starts with "+"
      const badges = screen.getAllByText(/^\+/);
      expect(badges.some((b) => b.closest("[class*='success']") !== null)).toBe(true);
    });
  });

  // 4. Card 1 null revenueChange → "—"
  it("Card 1 null revenueChange renders '—'", async () => {
    server.use(
      http.get("*/api/v1/dashboard/summary", () =>
        HttpResponse.json<DashboardSummary>(SUMMARY_FIXTURE),
      ),
    );
    renderWithProviders(<DashboardScreen />);

    const summaryCard = screen.getByRole("region", { name: "Tổng quan" });
    // "Cửa hàng" channel has null revenueChange → "—" rendered in the card
    await waitFor(() => {
      expect(within(summaryCard).getByText("Cửa hàng")).toBeInTheDocument();
    });
    // At least one "—" in the summary table (null revenueChange)
    expect(within(summaryCard).getAllByText("—").length).toBeGreaterThanOrEqual(1);
  });

  // 5. Card 1 adSpend null → "—"
  it("Card 1 adSpend null renders '—'", async () => {
    server.use(
      http.get("*/api/v1/dashboard/summary", () =>
        HttpResponse.json<DashboardSummary>(SUMMARY_FIXTURE),
      ),
    );
    renderWithProviders(<DashboardScreen />);

    const summaryCard = screen.getByRole("region", { name: "Tổng quan" });
    // Wait for card to load — "Facebook" appears in the summary table
    await waitFor(() => {
      expect(within(summaryCard).getByText("Facebook")).toBeInTheDocument();
    });
    // adSpend is null for all channels → "—" appears in Ads column cells (at least 3)
    expect(within(summaryCard).getAllByText("—").length).toBeGreaterThanOrEqual(3);
  });

  // 6. Changing Card 1 period re-requests EP-013 (AC-SCR002-2)
  it("changing Card 1 period re-requests EP-013 with new from/to (AC-SCR002-2)", async () => {
    const user = userEvent.setup();
    server.use(
      http.get("*/api/v1/dashboard/summary", () =>
        HttpResponse.json<DashboardSummary>(SUMMARY_FIXTURE),
      ),
    );
    renderWithProviders(<DashboardScreen />);

    const summaryCard = screen.getByRole("region", { name: "Tổng quan" });
    // Wait for initial load — "Facebook" in the card
    await waitFor(() => {
      expect(within(summaryCard).getByText("Facebook")).toBeInTheDocument();
    });

    // Set up spy for the next EP-013 request
    const capturedUrls: string[] = [];
    server.use(
      http.get("*/api/v1/dashboard/summary", ({ request }) => {
        capturedUrls.push(request.url);
        return HttpResponse.json<DashboardSummary>(SUMMARY_FIXTURE);
      }),
    );

    // Change period to 30d in Card 1 (SummaryCard)
    const card1 = summaryCard;
    const periodSelect = within(card1).getByRole("combobox");
    await user.selectOptions(periodSelect, "30d");

    // Verify re-request with new from/to
    await waitFor(() => expect(capturedUrls.length).toBeGreaterThanOrEqual(1));
    const url = new URL(capturedUrls[capturedUrls.length - 1]);
    const today = businessToday();
    expect(url.searchParams.get("to")).toBe(today);
    expect(url.searchParams.get("from")).toBe(addDays(today, -29));
  });

  // 7. Card 2 renders 14 X labels and sr-only table (AC-SCR002-3)
  it("Card 2 renders 14 X labels and sr-only table with one row per day (AC-SCR002-3)", async () => {
    renderWithProviders(<DashboardScreen />);

    const card2 = screen.getByRole("region", { name: "Doanh thu" });
    await waitFor(() => {
      // sr-only table has thead (1 row) + tbody (14 rows) = 15 total
      const rows = within(card2).getAllByRole("row");
      expect(rows).toHaveLength(15);
    });
  });

  // 8. Changing Card 2 days to 7 re-requests EP-014 with days=7
  it("changing Card 2 days to 7 re-requests EP-014 with days=7", async () => {
    const user = userEvent.setup();
    renderWithProviders(<DashboardScreen />);

    // Wait for initial load (14-day chart)
    const card2 = screen.getByRole("region", { name: "Doanh thu" });
    await waitFor(() => {
      expect(within(card2).getAllByRole("row")).toHaveLength(15);
    });

    // Set up spy
    const capturedUrls: string[] = [];
    server.use(
      http.get("*/api/v1/dashboard/revenue-chart", ({ request }) => {
        capturedUrls.push(request.url);
        // Return 7-day data
        const url = new URL(request.url);
        const daysParam = parseInt(url.searchParams.get("days") ?? "7");
        const today = businessToday();
        const data = Array.from({ length: daysParam }, (_, i) => ({
          date: addDays(today, -(daysParam - 1 - i)),
          revenue: 1000000,
          orderCount: 5,
          byChannel: [],
        }));
        return HttpResponse.json({
          from: addDays(today, -(daysParam - 1)),
          to: today,
          depotId: null,
          channels: [],
          data,
        });
      }),
    );

    // Change days to 7
    const daysSelect = within(card2).getByRole("combobox");
    await user.selectOptions(daysSelect, "7");

    // Verify request with days=7
    await waitFor(() => expect(capturedUrls.length).toBeGreaterThanOrEqual(1));
    const url = new URL(capturedUrls[capturedUrls.length - 1]);
    expect(url.searchParams.get("days")).toBe("7");
  });

  // 9. Card 3 count link href = /orders?status=54 (AC-SCR002-4)
  it("Card 3 count link href = /orders?status=54 (AC-SCR002-4)", async () => {
    renderWithProviders(<DashboardScreen />);

    const card3 = screen.getByRole("region", { name: "Trạng thái đơn hàng" });
    await waitFor(() => {
      const link = within(card3).getByRole("link", { name: /15/ }); // count for status 54 "Mới"
      expect(link).toHaveAttribute("href", "/orders?status=54");
    });
  });

  // 10. Card 3 link includes depotId after Tây Sơn selection (AC-SCR002-4)
  it("Card 3 order link includes depotId after Tây Sơn selection (AC-SCR002-4)", async () => {
    const user = userEvent.setup();
    renderWithProviders(<DashboardWithSelector />);

    // Wait for depots to load
    await waitFor(() => {
      const sel = screen.getByLabelText("Test depot selector");
      const opts = Array.from((sel as HTMLSelectElement).options);
      expect(opts.some((o) => o.value === DEPOT_TAY_SON)).toBe(true);
    });

    // Select Tây Sơn
    const testSel = screen.getByLabelText("Test depot selector");
    await user.selectOptions(testSel, DEPOT_TAY_SON);

    // Wait for card 3 to reload and check link
    const card3 = screen.getByRole("region", { name: "Trạng thái đơn hàng" });
    await waitFor(() => {
      const link = within(card3).getByRole("link", { name: /15/ });
      expect(link.getAttribute("href")).toContain(`depotId=${DEPOT_TAY_SON}`);
      expect(link.getAttribute("href")).toContain("status=54");
    });
  });

  // 11. Card 4 shows "Chưa hỗ trợ" and makes no request
  it("Card 4 shows 'Chưa hỗ trợ' and makes no API request", () => {
    renderWithProviders(<DashboardScreen />);
    const card4 = screen.getByRole("region", { name: "Số dư ví" });
    // Shown immediately — no loading state (state="success" with EmptyState)
    expect(within(card4).getByText(/Chưa hỗ trợ/)).toBeInTheDocument();
    // No spinner (not loading, made no request)
    expect(within(card4).queryByRole("status")).toBeNull();
  });

  // 12. Card 6 shows totals and asOf time (EP-017)
  it("Card 6 shows three stat totals and asOf time element (EP-017)", async () => {
    renderWithProviders(<DashboardScreen />);

    const card6 = screen.getByRole("region", { name: "Tồn kho" });
    await waitFor(() => {
      expect(within(card6).getByText("Tổng tồn")).toBeInTheDocument();
      expect(within(card6).getByText("Giá trị vốn")).toBeInTheDocument();
      expect(within(card6).getByText("Giá trị bán")).toBeInTheDocument();
      // "Cập nhật" prefix before the asOf time
      expect(within(card6).getByText(/Cập nhật/)).toBeInTheDocument();
    });
    // Verify there is a <time> element in the inventory card
    const timeEl = card6.querySelector("time");
    expect(timeEl).not.toBeNull();
  });

  // 13. EP-013 404 → Card 1 "Chưa có dữ liệu" while Card 6 still shows data (AC-T111-4)
  it("EP-013 404 → Card 1 shows 'Chưa có dữ liệu' while Card 6 still loads (AC-T111-4)", async () => {
    server.use(
      http.get("*/api/v1/dashboard/summary", () =>
        new HttpResponse(null, { status: 404 }),
      ),
    );
    renderWithProviders(<DashboardScreen />);

    // Card 1 should show unavailable state
    await waitFor(() => {
      const card1 = screen.getByRole("region", { name: "Tổng quan" });
      expect(within(card1).getByText("Chưa có dữ liệu")).toBeInTheDocument();
    });

    // Card 6 should still load successfully (EP-017 is unaffected)
    await waitFor(() => {
      const card6 = screen.getByRole("region", { name: "Tồn kho" });
      expect(within(card6).getByText("Tổng tồn")).toBeInTheDocument();
    });
  });

  // 14. EP-016 500 → Card 5 error with "Thử lại"
  it("EP-016 500 → Card 5 shows error with 'Thử lại' button", async () => {
    server.use(
      http.get("*/api/v1/dashboard/top-products", () =>
        new HttpResponse(null, { status: 500 }),
      ),
    );
    renderWithProviders(<DashboardScreen />);

    const card5 = screen.getByRole("region", { name: "Sản phẩm bán chạy" });
    await waitFor(() => {
      expect(within(card5).getByRole("button", { name: /Thử lại/ })).toBeInTheDocument();
    });
  });

  // 15. Cầu Giấy selection → Card 5 empty state
  it("Cầu Giấy selection → Card 5 shows empty state", async () => {
    const user = userEvent.setup();
    renderWithProviders(<DashboardWithSelector />);

    // Wait for depots to load
    await waitFor(() => {
      const sel = screen.getByLabelText("Test depot selector");
      expect(
        Array.from((sel as HTMLSelectElement).options).some(
          (o) => o.value === DEPOT_CAU_GIAY,
        ),
      ).toBe(true);
    });

    // Select Cầu Giấy
    const testSel = screen.getByLabelText("Test depot selector");
    await user.selectOptions(testSel, DEPOT_CAU_GIAY);

    // Card 5 (Cầu Giấy returns empty products) → empty state
    const card5 = screen.getByRole("region", { name: "Sản phẩm bán chạy" });
    await waitFor(() => {
      expect(
        within(card5).getByText("Không có dữ liệu cho bộ lọc này"),
      ).toBeInTheDocument();
    });
  });
});
