import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { AXE_TAGS } from "./support/axe";
import { expectVisibleFocus } from "./support/focus";
import { expectNoHorizontalScroll } from "./support/layout";
import { expectNoMotion, withReducedMotion } from "./support/motion";

/**
 * Login screen browser checks (T-255, REQ-007 v3 AC-007-15, -16, -23, -24, -26, -27, -28).
 * This spec runs logged out: it must not use the stored login state. Credentials come only
 * from E2E_USERNAME and E2E_PASSWORD; no value is written in this file.
 */
test.use({ storageState: { cookies: [], origins: [] } });

const ERROR_TEXT = "Tên đăng nhập hoặc mật khẩu không đúng.";

test.describe("login: layout and accessibility", () => {
  test("no axe violations", async ({ page }) => {
    await page.goto("/login");
    await expect(page.getByRole("button", { name: "Đăng nhập" })).toBeVisible();
    const results = await new AxeBuilder({ page }).withTags(AXE_TAGS).analyze();
    const summary = results.violations.map((v) => ({
      rule: v.id,
      impact: v.impact,
      targets: v.nodes.map((n) => n.target.join(" ")),
    }));
    expect(summary, "axe violations on /login").toEqual([]);
  });

  test("no horizontal scroll at 360, 768 and 1280", async ({ page }) => {
    await page.goto("/login");
    await expect(page.getByRole("button", { name: "Đăng nhập" })).toBeVisible();
    await expectNoHorizontalScroll(page);
  });

  test("every Tab stop shows a visible focus indicator", async ({ page }) => {
    await page.goto("/login");
    await expect(page.getByLabel("Tên đăng nhập")).toBeVisible();
    // username, password, submit, with a margin.
    await expectVisibleFocus(page, 5);
  });

  test("no animation or transition on the form under reduced motion", async ({ page }) => {
    await withReducedMotion(page);
    await page.goto("/login");
    await expect(page.getByRole("button", { name: "Đăng nhập" })).toBeVisible();
    await expectNoMotion(page.locator("main"), "login screen");
  });
});

test.describe("login: states", () => {
  test("an empty submit shows the existing field messages", async ({ page }) => {
    await page.goto("/login");
    await page.getByRole("button", { name: "Đăng nhập" }).click();
    await expect(page.getByText("Tên đăng nhập là bắt buộc.")).toBeVisible();
    await expect(page.getByText("Mật khẩu là bắt buộc.")).toBeVisible();
  });

  test("an invalid login shows the existing error in an Alert", async ({ page }) => {
    await page.goto("/login");
    await page.getByLabel("Tên đăng nhập").fill("e2e-no-such-user");
    await page.getByLabel("Mật khẩu").fill("e2e-wrong-password");
    await page.getByRole("button", { name: "Đăng nhập" }).click();
    const alert = page.getByRole("alert").filter({ hasText: ERROR_TEXT });
    await expect(alert).toBeVisible();
    await expect(page).toHaveURL(/\/login/);
    await expect(page.getByLabel("Mật khẩu")).toBeFocused();
  });

  test("a valid login leaves /login", async ({ page }) => {
    const username = process.env.E2E_USERNAME;
    const password = process.env.E2E_PASSWORD;
    test.skip(!username || !password, "Blocked: E2E_USERNAME and E2E_PASSWORD are not set");
    await page.goto("/login");
    await page.getByLabel("Tên đăng nhập").fill(username!);
    await page.getByLabel("Mật khẩu").fill(password!);
    await page.getByRole("button", { name: "Đăng nhập" }).click();
    await page.waitForURL((url) => !url.pathname.startsWith("/login"), { timeout: 30_000 });
    await expect(page.getByRole("button", { name: "Đăng xuất" })).toBeVisible();
  });
});
