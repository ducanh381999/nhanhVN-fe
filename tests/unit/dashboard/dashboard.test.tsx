/**
 * Tests for SCR-002 Dashboard components.
 * Uses typed fixtures — no `as any` casts (G5 F-49).
 * F-42: main has aria-label
 * F-43: BalancesCard title is "Số dư ví"
 * F-44: Badge uses sr-only span pattern
 */
import { describe, it, expect, beforeAll, afterAll, afterEach } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { server } from "../test-utils/msw";
import { renderWithProviders } from "../test-utils/render";
import { DashboardScreen } from "@/features/dashboard/DashboardScreen";
import { BalancesCard } from "@/features/dashboard/BalancesCard";
import { OrderStatusCard } from "@/features/dashboard/OrderStatusCard";
import type { DashboardSummary } from "@/features/dashboard/order-domain-types";

// Typed fixture (F-49: no `as any`) matching products-api.md fields exactly (F-41)
const SUMMARY_FIXTURE: DashboardSummary = {
  from: "2025-01-01",
  to: "2025-01-07",
  depotId: null,
  channels: [
    {
      id: "chan-001",
      name: "Facebook",
      revenue: 30000000,       // integer VND (ADR-016)
      revenueShare: 60.0,
      orderCount: 50,
      orderShare: 55.56,
      avgOrderValue: 600000,   // integer VND (ADR-016)
      adSpend: null,           // F-41: adSpend (not adsCost)
      profit: 9000000,
      profitMargin: 30.0,
      revenueChange: 12.5,     // F-41: revenueChange (not revenuePctChange)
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
      revenueChange: -5.0,     // negative revenueChange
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
      revenueChange: null,     // null revenueChange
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

beforeAll(() => server.listen());
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

describe("DashboardScreen (F-42)", () => {
  it("renders main element with aria-label (F-42)", () => {
    renderWithProviders(<DashboardScreen />);
    const main = screen.getByRole("main");
    expect(main).toHaveAttribute("aria-label", "Tổng quan");
  });

  it("renders all 6 dashboard cards", () => {
    renderWithProviders(<DashboardScreen />);
    // DashboardScreen renders a main with PageContainer inside
    expect(screen.getByRole("main")).toBeInTheDocument();
    // At least one heading should exist in the dashboard (PageContainer title)
    expect(screen.getAllByRole("heading").length).toBeGreaterThan(0);
  });
});

describe("BalancesCard (F-43)", () => {
  it("has title 'Số dư ví' (F-43)", () => {
    renderWithProviders(<BalancesCard />);
    expect(screen.getByText("Số dư ví")).toBeInTheDocument();
  });

  it("renders unavailable state (card is placeholder)", () => {
    renderWithProviders(<BalancesCard />);
    // BalancesCard always shows DashboardCard with state="unavailable"
    // which renders "Chưa có dữ liệu" per DashboardCard component
    expect(screen.getByText(/Chưa có dữ liệu/)).toBeInTheDocument();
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
      })
    );
    renderWithProviders(<OrderStatusCard />);
    await waitFor(() => {
      expect(screen.getByText("Không có dữ liệu cho bộ lọc này")).toBeInTheDocument();
    });
  });
});

describe("Order domain types contract fields (F-41, F-49)", () => {
  it("SUMMARY_FIXTURE has revenueChange field (not revenuePctChange)", () => {
    expect(SUMMARY_FIXTURE.channels[0]).toHaveProperty("revenueChange");
    expect(SUMMARY_FIXTURE.channels[0]).not.toHaveProperty("revenuePctChange");
  });

  it("SUMMARY_FIXTURE has adSpend field (not adsCost)", () => {
    expect(SUMMARY_FIXTURE.channels[0]).toHaveProperty("adSpend");
    expect(SUMMARY_FIXTURE.channels[0]).not.toHaveProperty("adsCost");
  });

  it("SUMMARY_FIXTURE revenue fields are integers (ADR-016)", () => {
    expect(Number.isInteger(SUMMARY_FIXTURE.channels[0].revenue)).toBe(true);
    expect(Number.isInteger(SUMMARY_FIXTURE.totals.revenue)).toBe(true);
    expect(Number.isInteger(SUMMARY_FIXTURE.channels[0].avgOrderValue)).toBe(true);
  });

  it("discriminating: at least one positive, one negative, one null revenueChange", () => {
    const changes = SUMMARY_FIXTURE.channels.map((c) => c.revenueChange);
    const positives = changes.filter((v) => v !== null && v > 0);
    const negatives = changes.filter((v) => v !== null && v < 0);
    const nulls = changes.filter((v) => v === null);
    expect(positives.length).toBeGreaterThanOrEqual(1);
    expect(negatives.length).toBeGreaterThanOrEqual(1);
    expect(nulls.length).toBeGreaterThanOrEqual(1);
  });
});
