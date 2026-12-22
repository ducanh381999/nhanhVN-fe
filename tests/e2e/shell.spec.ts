import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { AXE_TAGS } from "./support/axe";
import { expectVisibleFocus } from "./support/focus";
import { SCROLL_CHECK_WIDTHS } from "./support/layout";
import { expectNoMotion, withReducedMotion } from "./support/motion";

/**
 * Shell browser checks (T-254, REQ-007 v3 AC-007-15, -16, -21, -22, -23, -24, -26, -28):
 * top bar, horizontal menu, store selector. Closes F-1 (axe aria-prohibited-attr on the
 * avatar), F-2 (page overflow at 360) and F-161 (tooltip host is the select).
 * The shell is the same on every protected route, so the checks run on the supplier list,
 * as the wave 1 checks do. Axe is scoped to the shell regions: the page body belongs to
 * its own module task.
 */
const ROUTE = "/products/suppliers";
const DEPOT_HINT = "Không tải được danh sách cửa hàng";

async function openShell(page: Page): Promise<void> {
  await page.goto(ROUTE);
  await expect(
    page.getByRole("navigation", { name: "Điều hướng chính" }),
    "Blocked: shell not shown (stack down or not logged in)",
  ).toBeVisible();
  await expect(page.getByLabel("Chọn cửa hàng")).toBeVisible();
}

async function expectShellAxeClean(page: Page, label: string): Promise<void> {
  const results = await new AxeBuilder({ page })
    .withTags(AXE_TAGS)
    .include("header")
    .include('nav[aria-label="Điều hướng chính"]')
    .analyze();
  const summary = results.violations.map((v) => ({
    rule: v.id,
    impact: v.impact,
    targets: v.nodes.map((n) => n.target.join(" ")),
  }));
  expect(summary, `axe violations in the shell (${label})`).toEqual([]);
}

test.describe("shell: accessibility (AC-007-28, F-1)", () => {
  test("no axe violations in the top bar and the menu", async ({ page }) => {
    await openShell(page);
    await expectShellAxeClean(page, "closed");
  });

  test("no axe violations with a dropdown open", async ({ page }) => {
    await openShell(page);
    await page.getByRole("button", { name: "Sản phẩm" }).click();
    await expect(page.getByRole("link", { name: "Lô sản phẩm" })).toBeVisible();
    await expectShellAxeClean(page, "dropdown open");
  });

  test("the avatar carries no aria-label without a role", async ({ page }) => {
    await openShell(page);
    const offenders = await page.evaluate(() =>
      Array.from(document.querySelectorAll("header [aria-label]"))
        .filter((el) => !el.getAttribute("role") && !el.closest("[aria-hidden='true']"))
        .filter((el) => !["BUTTON", "A", "SELECT", "INPUT", "NAV"].includes(el.tagName))
        .map((el) => `${el.tagName.toLowerCase()}[${el.getAttribute("aria-label")}]`),
    );
    expect(offenders, "elements with aria-label, no role and not hidden").toEqual([]);
  });

  test("every Tab stop in the shell shows a visible focus indicator", async ({ page }) => {
    await openShell(page);
    // select + logout + 11 menu items, with a margin.
    await expectVisibleFocus(page, 16);
  });
});

test.describe("shell: responsive layout (AC-007-15, F-2)", () => {
  // Document-level overflow is not asserted here: on the supplier route the module's own table
  // (T-268) overflows at 360 and wave1.spec.ts still catches that. This test checks the shell.
  test("the shell does not overflow at 360, 768 and 1280", async ({ page }) => {
    await openShell(page);
    for (const width of SCROLL_CHECK_WIDTHS) {
      await page.setViewportSize({ width, height: 800 });
      await expect
        .poll(
          () =>
            page.evaluate((w) => {
              const parts = [
                document.querySelector("header"),
                document.querySelector('nav[aria-label="Điều hướng chính"]'),
                document.querySelector("main"),
              ];
              return parts.flatMap((el) => {
                if (!el) return ["missing region"];
                const issues: string[] = [];
                const name = el.tagName.toLowerCase();
                if (el.getBoundingClientRect().right > w) issues.push(`${name} right edge past ${w}`);
                // main scrolls its own content; only the header and the nav must fit without scrolling.
                if (name !== "main" && el.scrollWidth > el.clientWidth) {
                  issues.push(`${name} scrollWidth ${el.scrollWidth} > clientWidth ${el.clientWidth}`);
                }
                return issues;
              });
            }, width),
          { message: `shell overflow at width ${width}` },
        )
        .toEqual([]);
    }
  });

  for (const width of SCROLL_CHECK_WIDTHS) {
    test(`header and menu stay inside the viewport at ${width}`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      await openShell(page);
      for (const locator of [
        page.getByRole("banner"),
        page.getByRole("navigation", { name: "Điều hướng chính" }),
        page.getByLabel("Chọn cửa hàng"),
        page.getByRole("button", { name: "Đăng xuất" }),
      ]) {
        const box = await locator.boundingBox();
        expect(box, "has a layout box").not.toBeNull();
        expect(box!.x, "left edge").toBeGreaterThanOrEqual(0);
        expect(box!.x + box!.width, "right edge").toBeLessThanOrEqual(width);
      }
    });
  }

  test("the top bar is 56 px high from 1280 and wraps at 360", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await openShell(page);
    const wide = await page.getByRole("banner").boundingBox();
    expect(Math.round(wide!.height), "top bar height at 1280").toBe(56);
    await page.setViewportSize({ width: 360, height: 800 });
    const narrow = await page.getByRole("banner").boundingBox();
    expect(narrow!.height, "the bar wraps to a second row at 360").toBeGreaterThan(wide!.height);
  });

  test("a dropdown opened near the right edge stays inside the viewport at 360", async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await openShell(page);
    // "Khách hàng" is the rightmost item with a dropdown (Website, Khuyến mại, Cài đặt are links).
    await page.getByRole("button", { name: "Khách hàng" }).click();
    const panel = page.getByRole("navigation", { name: "Điều hướng chính" }).locator("div.shadow-float");
    await expect(panel).toBeVisible();
    const box = await panel.boundingBox();
    expect(box!.x).toBeGreaterThanOrEqual(0);
    expect(box!.x + box!.width).toBeLessThanOrEqual(360);
  });
});

test.describe("shell: layers (AC-007-21)", () => {
  test("the nav bar sits below the row-menu layer (45) and the modal layer (50)", async ({ page }) => {
    await openShell(page);
    const z = await page
      .getByRole("navigation", { name: "Điều hướng chính" })
      .evaluate((nav) => parseInt(getComputedStyle(nav.parentElement as HTMLElement).zIndex, 10));
    expect(z, "nav bar z-index").toBe(40);
    expect(z).toBeLessThan(45);
  });
});

test.describe("shell: store selector tooltip (F-161)", () => {
  test("the select is the trigger and carries aria-describedby on focus", async ({ page }) => {
    await page.route("**/api/v1/depots*", (route) =>
      route.fulfill({ status: 500, contentType: "application/json", body: "{}" }),
    );
    await openShell(page);

    const select = page.getByLabel("Chọn cửa hàng");
    await expect(select).toHaveAttribute("data-slot", "tooltip-trigger");
    await select.focus();
    const tip = page.locator('[data-slot="tooltip-content"]');
    await expect(tip).toBeVisible();
    await expect(tip).toHaveText(DEPOT_HINT);
    const describedBy = await select.getAttribute("aria-describedby");
    expect(describedBy, "the focused select has aria-describedby").toBeTruthy();
    await expect(page.locator(`[id="${describedBy}"]`)).toHaveText(DEPOT_HINT);

    await page.keyboard.press("Escape");
    await expect(tip).toBeHidden();
  });

  test("without an error there is no tooltip trigger on the select", async ({ page }) => {
    await openShell(page);
    await expect(page.getByLabel("Chọn cửa hàng")).not.toHaveAttribute("data-slot", "tooltip-trigger");
  });
});

test.describe("shell: menu with the keyboard (AC-007-22)", () => {
  test("Enter opens a dropdown, Tab reaches its first link, Escape closes it", async ({ page }) => {
    await openShell(page);
    const trigger = page.getByRole("button", { name: "Sản phẩm" });
    await trigger.focus();
    await page.keyboard.press("Enter");
    await expect(trigger).toHaveAttribute("aria-expanded", "true");

    await page.keyboard.press("Tab");
    const first = page
      .getByRole("navigation", { name: "Điều hướng chính" })
      .getByRole("link", { name: "Sản phẩm", exact: true });
    await expect(first, "Tab moves into the opened dropdown").toBeFocused();

    await page.keyboard.press("Escape");
    await expect(trigger).toHaveAttribute("aria-expanded", "false");
    await expect(page.getByRole("link", { name: "Lô sản phẩm" })).toBeHidden();
  });

  test("a click outside closes the dropdown", async ({ page }) => {
    await openShell(page);
    const trigger = page.getByRole("button", { name: "Kho hàng" });
    await trigger.click();
    await expect(trigger).toHaveAttribute("aria-expanded", "true");
    await page.mouse.click(5, 700);
    await expect(trigger).toHaveAttribute("aria-expanded", "false");
  });

  test("the open dropdown is above the page content and shows the elevation 2 shadow", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await openShell(page);
    await page.getByRole("button", { name: "Sản phẩm" }).click();
    const link = page.getByRole("link", { name: "Lô sản phẩm" });
    await expect(link).toBeVisible();
    const topmost = await link.evaluate((el) => {
      const r = el.getBoundingClientRect();
      const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
      return hit === el || el.contains(hit);
    });
    expect(topmost, "the dropdown link is the top element at its own centre").toBe(true);
    const shadow = await link.evaluate((el) => getComputedStyle(el.closest("div.shadow-float") as HTMLElement).boxShadow);
    expect(shadow, "panel box-shadow").not.toBe("none");
  });
});

test.describe("shell: reduced motion (AC-007-28)", () => {
  test("no animation or transition in the header and the menu, open or closed", async ({ page }) => {
    await withReducedMotion(page);
    await openShell(page);
    await expectNoMotion(page.getByRole("banner"), "top bar");
    await expectNoMotion(page.getByRole("navigation", { name: "Điều hướng chính" }), "menu");
    await page.getByRole("button", { name: "Sản phẩm" }).click();
    await expect(page.getByRole("link", { name: "Lô sản phẩm" })).toBeVisible();
    await expectNoMotion(page.getByRole("navigation", { name: "Điều hướng chính" }), "menu with a dropdown open");
  });
});
