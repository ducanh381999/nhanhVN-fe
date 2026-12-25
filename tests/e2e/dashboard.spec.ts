import { expect, test, type Page } from "@playwright/test";
import { expectNoAxeViolations } from "./support/axe";
import { expectVisibleFocus } from "./support/focus";
import { expectNoHorizontalScroll } from "./support/layout";
import { expectNoMotion, withReducedMotion } from "./support/motion";
import type { InventoryKpisResponse } from "../../src/features/dashboard/dashboard-api";
import type {
  DashboardSummary,
  OrderStatusBreakdown,
  RevenueChart,
  TopProducts,
} from "../../src/features/dashboard/order-domain-types";

/**
 * Dashboard browser checks (T-258, REQ-007 v3 AC-007-15..18, -22..24, -26..28).
 * Route "/" (SCR-002). F-169 found no axe or overflow finding here; these checks keep it so.
 * The card titles and key labels are the visual-AC floor (change-log CHG-003, V-25 and V-26):
 * the restyle must not rename them.
 */
const ROUTE = "/";
const CARD_TITLES = [
  "Tổng quan",
  "Doanh thu",
  "Trạng thái đơn hàng",
  "Số dư ví",
  "Sản phẩm bán chạy",
  "Tồn kho",
];
const INVENTORY_LABELS = ["Tổng tồn", "Giá trị vốn", "Giá trị bán"];

/** Opens the dashboard and waits until every card has left its loading state. */
async function openDashboard(page: Page): Promise<void> {
  await page.goto(ROUTE);
  await expect(
    page.getByRole("region", { name: "Doanh thu", exact: true }),
    "Blocked: dashboard not shown (stack down or not logged in)",
  ).toBeVisible();
  await expect(
    page.getByRole("status", { name: "Đang tải" }),
    "cards still loading",
  ).toHaveCount(0);
}

test.describe("dashboard (T-258)", () => {
  test("shows the six card titles and the inventory key labels", async ({ page }) => {
    await openDashboard(page);
    for (const name of CARD_TITLES) {
      await expect(
        page.getByRole("heading", { name, exact: true }).first(),
        `card title "${name}"`,
      ).toBeVisible();
    }
    const inventory = page.getByRole("region", { name: "Tồn kho", exact: true });
    for (const label of INVENTORY_LABELS) {
      await expect(
        inventory.getByText(label, { exact: true }),
        `inventory label "${label}" (Blocked if the inventory endpoint has no data)`,
      ).toBeVisible();
    }
  });

  test("no axe violations (WCAG 2.2 AA)", async ({ page }) => {
    await openDashboard(page);
    await expectNoAxeViolations(page, ROUTE);
  });

  test("no horizontal page scroll at 360, 768 and 1280", async ({ page }) => {
    await openDashboard(page);
    await expectNoHorizontalScroll(page);
  });

  test("with stubbed data (EP-013..EP-016, EP-017 inventory): axe, no page scroll and distinct legend swatches", async ({
    page,
  }) => {
    // F-182: every card is in its success state, whatever the test stack holds. The shapes are
    // typed from the schema types the app itself uses, so a contract drift fails type-check.
    const days = 14;
    const channels = [
      { id: "ch-1", name: "Admin" },
      { id: "ch-2", name: "Bán lẻ" },
      { id: "ch-3", name: "Shopee" },
      { id: "ch-4", name: "TikTok Shop" },
      { id: "ch-5", name: "Facebook" },
    ];
    const dates = Array.from({ length: days }, (_, i) => {
      const d = new Date(Date.UTC(2026, 11, 10 + i));
      return d.toISOString().slice(0, 10);
    });
    const revenueChart: RevenueChart = {
      from: dates[0],
      to: dates[days - 1],
      depotId: null,
      channels,
      data: dates.map((date, di) => {
        const byChannel = channels.map((ch, ci) => ({
          channelId: ch.id,
          revenue: (ci + 1) * 1_000_000 + ((di * 7 + ci * 3) % 5) * 400_000,
        }));
        return {
          date,
          revenue: byChannel.reduce((sum, b) => sum + b.revenue, 0),
          orderCount: 20 + di,
          byChannel,
        };
      }),
    };
    const summary: DashboardSummary = {
      from: dates[0],
      to: dates[days - 1],
      depotId: null,
      channels: channels.map((ch, ci) => ({
        id: ch.id,
        name: ch.name,
        revenue: (ci + 1) * 14_000_000,
        revenueShare: 6.7 * (ci + 1),
        orderCount: 60 + ci * 10,
        orderShare: 15 + ci,
        avgOrderValue: 250_000,
        adSpend: null,
        profit: (ci + 1) * 3_000_000,
        profitMargin: 21.4,
        revenueChange: ci === 4 ? null : 12 - ci * 5,
      })),
      totals: {
        revenue: 210_000_000,
        orderCount: 400,
        avgOrderValue: 525_000,
        adSpend: null,
        profit: 45_000_000,
        profitMargin: 21.4,
        revenueChange: 8,
      },
    };
    const orderStatus: OrderStatusBreakdown = {
      from: dates[0],
      to: dates[days - 1],
      depotId: null,
      statuses: [
        { code: 1, name: "Mới", group: "open", count: 40, share: 20 },
        { code: 2, name: "Đang xử lý", group: "open", count: 60, share: 30 },
        { code: 3, name: "Đang giao", group: "open", count: 40, share: 20 },
        { code: 4, name: "Hoàn thành", group: "done", count: 50, share: 25 },
        { code: 5, name: "Đã hủy", group: "closed", count: 10, share: 5 },
      ],
    };
    const topProducts: TopProducts = {
      from: dates[0],
      to: dates[days - 1],
      depotId: null,
      products: Array.from({ length: 5 }, (_, i) => ({
        rank: i + 1,
        id: `p-${i + 1}`,
        code: `SP00${i + 1}`,
        name: `Sản phẩm mẫu ${i + 1}`,
        qtySold: 120 - i * 15,
        qtyReturned: i,
        revenue: (120 - i * 15) * 150_000,
      })),
    };
    const inventory: InventoryKpisResponse = {
      depotId: null,
      totalQtyOnHand: 1850,
      totalCostValue: 320_000_000,
      totalSellValue: 450_000_000,
      asOf: "2026-12-23T08:00:00Z",
    };

    const stubs: Array<[RegExp, unknown]> = [
      [/\/api\/v1\/dashboard\/summary(\?|$)/, summary],
      [/\/api\/v1\/dashboard\/revenue-chart(\?|$)/, revenueChart],
      [/\/api\/v1\/dashboard\/order-status(\?|$)/, orderStatus],
      [/\/api\/v1\/dashboard\/top-products(\?|$)/, topProducts],
      [/\/api\/v1\/dashboard\/inventory-kpis(\?|$)/, inventory],
    ];
    for (const [pattern, body] of stubs) {
      await page.route(pattern, async (route) => {
        // The API may sit on another origin than the app; answer CORS for it as well.
        const origin = route.request().headers()["origin"];
        const cors: Record<string, string> = origin
          ? {
              "access-control-allow-origin": origin,
              "access-control-allow-credentials": "true",
              "access-control-allow-headers": "*",
              "access-control-allow-methods": "GET, OPTIONS",
            }
          : {};
        if (route.request().method() === "OPTIONS") {
          await route.fulfill({ status: 204, headers: cors });
          return;
        }
        await route.fulfill({ status: 200, contentType: "application/json", headers: cors, body: JSON.stringify(body) });
      });
    }

    await openDashboard(page); // fresh load of "/" with the stubs in place
    await expect(
      page.getByRole("table", { name: "Doanh thu theo kênh và ngày" }),
      "revenue chart in its success state",
    ).toBeAttached();

    // Legend swatches: a real colour each, all different from each other.
    const swatches = page
      .getByRole("region", { name: "Doanh thu", exact: true })
      .first()
      .locator("figure span.size-3.rounded-sm");
    await expect(swatches).toHaveCount(channels.length);
    const colours = await swatches.evaluateAll((els) =>
      els.map((el) => getComputedStyle(el).backgroundColor),
    );
    for (const colour of colours) {
      expect(colour, "legend swatch colour").not.toBe("");
      expect(colour, "legend swatch is transparent").not.toBe("transparent");
      expect(colour, "legend swatch is transparent").not.toMatch(/^rgba\(\s*\d+,\s*\d+,\s*\d+,\s*0\s*\)$/);
    }
    expect(new Set(colours).size, `swatch colours differ: ${colours.join(" | ")}`).toBe(colours.length);

    for (const width of [360, 768, 1280]) {
      await page.setViewportSize({ width, height: 800 });
      await expectNoAxeViolations(page, `${ROUTE} (stubbed data, ${width}px)`);
    }
    await expectNoHorizontalScroll(page);

    // F-188, AC-007-28: at 360 px the Summary and Top products tables scroll sideways, so their
    // wrappers are named, focusable regions. Tab must reach each one and show a focus indicator.
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto(ROUTE);
    await expect(
      page.getByRole("status", { name: "Đang tải" }),
      "cards still loading",
    ).toHaveCount(0);
    await expect(page.getByRole("region", { name: "Doanh thu", exact: true })).toBeVisible();
    for (const regionName of ["Tổng quan doanh thu theo kênh", "Top sản phẩm bán chạy"]) {
      const region = page.getByRole("region", { name: regionName, exact: true });
      await expect(region, `region "${regionName}" present`).toBeAttached();
      await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
      let reached = false;
      for (let stop = 0; stop < 60 && !reached; stop++) {
        await page.keyboard.press("Tab");
        reached = await region.evaluate((el) => el === document.activeElement);
      }
      expect(reached, `Tab did not reach region "${regionName}" within 60 stops`).toBe(true);
      const ring = await region.evaluate((el) => {
        const s = getComputedStyle(el);
        return {
          outline: s.outlineStyle !== "none" && parseFloat(s.outlineWidth) > 0,
          shadow: s.boxShadow !== "none",
        };
      });
      expect(
        ring.outline || ring.shadow,
        `region "${regionName}" has no visible focus indicator (outline or box-shadow)`,
      ).toBe(true);
    }
    // Every tab stop of the populated dashboard, scroll regions included.
    await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
    await page.goto(ROUTE);
    await expect(page.getByRole("region", { name: "Doanh thu", exact: true })).toBeVisible();
    await expectVisibleFocus(page, 60);
  });

  test("every Tab stop shows a visible focus indicator", async ({ page }) => {
    await openDashboard(page);
    await expectVisibleFocus(page);
  });

  test("no animation or transition in the cards under reduced motion", async ({ page }) => {
    await withReducedMotion(page);
    await openDashboard(page);
    for (const name of CARD_TITLES) {
      await expectNoMotion(
        page.getByRole("region", { name, exact: true }).first(),
        `card "${name}"`,
      );
    }
  });
});
