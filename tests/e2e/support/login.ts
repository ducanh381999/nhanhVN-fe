import type { Page } from "@playwright/test";

/**
 * Logs in through the real login form (SCR-016) and waits until the app leaves /login.
 * Credentials are passed in by the caller; this file never reads or stores them.
 */
export async function login(page: Page, username: string, password: string): Promise<void> {
  await page.goto("/login");
  await page.getByLabel("Tên đăng nhập").fill(username);
  await page.getByLabel("Mật khẩu").fill(password);
  await page.getByRole("button", { name: "Đăng nhập" }).click();
  try {
    await page.waitForURL((url) => !url.pathname.startsWith("/login"), { timeout: 30_000 });
  } catch {
    throw new Error(
      "Blocked: login did not complete (the form stayed on /login). Check E2E_USERNAME and E2E_PASSWORD against the test stack.",
    );
  }
}
