import { expect, test, type Page } from "@playwright/test";
import { expectNoAxeViolations } from "./support/axe";
import { expectVisibleFocus } from "./support/focus";
import { expectNoHorizontalScroll } from "./support/layout";
import { expectNoMotion, withReducedMotion } from "./support/motion";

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
    page.getByRole("region", { name: "Doanh thu" }),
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
    const inventory = page.getByRole("region", { name: "Tồn kho" });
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
