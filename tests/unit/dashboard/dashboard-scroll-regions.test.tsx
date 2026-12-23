/**
 * T-280 (axe scrollable-region-focusable, AC-007-28): each scrollable table wrapper on the
 * dashboard is a named, focusable region so a keyboard user can scroll it. Typed fixtures only.
 */
import { describe, it, expect } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { server, setupMswLifecycle } from "../test-utils/msw";
import { renderWithProviders } from "../test-utils/render";
import { DashboardScreen } from "@/features/dashboard/DashboardScreen";
import type { DashboardSummary, TopProducts } from "@/features/dashboard/order-domain-types";

setupMswLifecycle();

const SUMMARY: DashboardSummary = {
  from: "2025-01-01",
  to: "2025-01-07",
  depotId: null,
  channels: [
    {
      id: "chan-001",
      name: "Facebook",
      revenue: 30000000,
      revenueShare: 100,
      orderCount: 50,
      orderShare: 100,
      avgOrderValue: 600000,
      adSpend: null,
      profit: 9000000,
      profitMargin: 30,
      revenueChange: 12.5,
    },
  ],
  totals: {
    revenue: 30000000,
    orderCount: 50,
    avgOrderValue: 600000,
    adSpend: null,
    profit: 9000000,
    profitMargin: 30,
    revenueChange: 12.5,
  },
};

const TOP: TopProducts = {
  from: "2025-01-01",
  to: "2025-01-07",
  depotId: null,
  products: [
    { rank: 1, id: "p-1", code: "SP001", name: "Sản phẩm mẫu", qtySold: 10, qtyReturned: 0, revenue: 1500000 },
  ],
};

describe("dashboard table scroll wrappers (T-280)", () => {
  it.each(["Tổng quan doanh thu theo kênh", "Top sản phẩm bán chạy"])(
    "%s is a focusable named region",
    async (name) => {
      server.use(
        http.get("*/api/v1/dashboard/summary", () => HttpResponse.json<DashboardSummary>(SUMMARY)),
        http.get("*/api/v1/dashboard/top-products", () => HttpResponse.json<TopProducts>(TOP)),
      );
      renderWithProviders(<DashboardScreen />);
      const region = await waitFor(() => screen.getByRole("region", { name }));
      expect(region).toHaveAttribute("tabindex", "0");
      expect(region.querySelector("table")).not.toBeNull();
    },
  );
});
