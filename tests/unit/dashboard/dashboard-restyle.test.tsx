/**
 * T-258 restyle checks (REQ-007 v3 AC-007-15, -16, -27): the revenue chart draws one lead
 * series in the accent and the others in neutral steps, with no hex colour and no fixed
 * inline size; the card states use the shared Alert and Skeleton. Typed fixtures only.
 */
import { afterEach, describe, it, expect, vi } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import React from "react";
import { RevenueChart } from "@/features/dashboard/RevenueChart";
import { DashboardCard } from "@/features/dashboard/DashboardCard";
import type { RevenueChart as RevenueChartData } from "@/features/dashboard/order-domain-types";

afterEach(cleanup);

const CHART: RevenueChartData = {
  from: "2025-01-01",
  to: "2025-01-02",
  depotId: null,
  channels: [
    { id: "c1", name: "Facebook" },
    { id: "c2", name: "Shopee" },
    { id: "c3", name: "Cửa hàng" },
  ],
  data: [
    {
      date: "2025-01-01",
      revenue: 600,
      orderCount: 3,
      byChannel: [
        { channelId: "c1", revenue: 100 },
        { channelId: "c2", revenue: 400 },
        { channelId: "c3", revenue: 100 },
      ],
    },
    {
      date: "2025-01-02",
      revenue: 800,
      orderCount: 4,
      byChannel: [
        { channelId: "c1", revenue: 200 },
        { channelId: "c2", revenue: 500 },
        { channelId: "c3", revenue: 100 },
      ],
    },
  ],
};

function bars(container: HTMLElement): HTMLElement[] {
  return Array.from(container.querySelectorAll<HTMLElement>("[title]"));
}

describe("RevenueChart lead series (design-direction section 6)", () => {
  it("draws only the channel with the most revenue in the accent", () => {
    const { container } = render(<RevenueChart data={CHART} />);
    const all = bars(container);
    expect(all).toHaveLength(6);
    for (const bar of all) {
      const isShopee = bar.getAttribute("title")?.startsWith("Shopee") ?? false;
      expect(bar.className.includes("bg-accent"), bar.getAttribute("title") ?? "").toBe(isShopee);
    }
  });

  it("gives the other channels distinct neutral steps and no hue", () => {
    const { container } = render(<RevenueChart data={CHART} />);
    const legendSwatches = Array.from(
      container.querySelectorAll<HTMLElement>('span[aria-hidden="true"]'),
    );
    const fills = legendSwatches.map((s) => s.className.match(/bg-[\w/.-]+/)?.[0]);
    expect(new Set(fills).size).toBe(3);
    expect(fills.filter((f) => f === "bg-accent")).toHaveLength(1);
    for (const f of fills) expect(f).toMatch(/^bg-(accent|text(\/\d+)?)$/);
  });

  it("uses no hex colour and no inline colour or fixed height", () => {
    const { container } = render(<RevenueChart data={CHART} />);
    expect(container.innerHTML).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
    expect(container.innerHTML).not.toMatch(/background-color|height: ?120/);
  });

  it("with no revenue at all, nothing takes the accent", () => {
    const empty: RevenueChartData = {
      ...CHART,
      data: CHART.data.map((e) => ({
        ...e,
        byChannel: e.byChannel.map((b) => ({ ...b, revenue: 0 })),
      })),
    };
    const { container } = render(<RevenueChart data={empty} />);
    expect(container.querySelector(".bg-accent")).toBeNull();
  });

  it("keeps the legend names and the screen-reader table", () => {
    render(<RevenueChart data={CHART} />);
    expect(screen.getByRole("table", { name: "Doanh thu theo kênh và ngày" })).toBeInTheDocument();
    expect(screen.getAllByText("Facebook").length).toBeGreaterThanOrEqual(2);
  });
});

describe("DashboardCard states (AC-007-27)", () => {
  it("loading shows the shared skeleton status", () => {
    render(<DashboardCard id="t" title="Thẻ" state="loading" />);
    expect(screen.getByRole("status", { name: "Đang tải" })).toBeInTheDocument();
  });

  it("error shows the shared alert with the message and a working retry", async () => {
    const onRetry = vi.fn();
    render(<DashboardCard id="t" title="Thẻ" state="error" error="Lỗi mạng" onRetry={onRetry} />);
    const alert = screen.getByRole("alert");
    expect(within(alert).getByText("Lỗi mạng")).toBeInTheDocument();
    await userEvent.setup().click(within(alert).getByRole("button", { name: "Thử lại" }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it("error without a message falls back to the existing wording", () => {
    render(<DashboardCard id="t" title="Thẻ" state="error" />);
    expect(screen.getByText("Không tải được dữ liệu.")).toBeInTheDocument();
  });

  it("empty and unavailable keep their wording", () => {
    const { rerender } = render(<DashboardCard id="t" title="Thẻ" state="empty" />);
    expect(screen.getByText("Không có dữ liệu cho bộ lọc này")).toBeInTheDocument();
    rerender(<DashboardCard id="t" title="Thẻ" state="unavailable" />);
    expect(screen.getByText("Chưa có dữ liệu")).toBeInTheDocument();
  });
});
