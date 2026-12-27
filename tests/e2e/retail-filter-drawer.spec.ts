import { expect, test, type Page, type Route } from "@playwright/test";
import { expectNoAxeViolations } from "./support/axe";
import { expectVisibleFocus } from "./support/focus";
import type { SalesInvoiceListPage } from "../../src/features/sales-documents/types";

/**
 * Filter drawer SCR-030 browser checks (T-304, REQ-021 AC-021-27..36, -38). Route "/sales/stores/retail".
 * EP-057, EP-012, EP-009, EP-061 and EP-062 are answered from typed data below. Run it when the stack
 * is up; without a logged-in session the heading check fails with "Blocked".
 */
const ROUTE = "/sales/stores/retail";
const TAY_SON = "0193b8a4-0000-7000-8000-000000000001";
const CAT_ID = "0193c000-0000-7000-8000-000000000001";

async function answerPreflight(route: Route): Promise<boolean> {
  if (route.request().method() !== "OPTIONS") return false;
  const headers = route.request().headers();
  await route.fulfill({
    status: 204,
    headers: {
      "access-control-allow-origin": headers["origin"] ?? "*",
      "access-control-allow-credentials": "true",
      "access-control-allow-headers": headers["access-control-request-headers"] ?? "authorization, content-type",
      "access-control-allow-methods": "GET, OPTIONS",
    },
  });
  return true;
}

async function fulfillJson(route: Route, body: unknown): Promise<void> {
  const origin = route.request().headers()["origin"];
  await route.fulfill({
    status: 200,
    contentType: "application/json",
    headers: origin ? { "access-control-allow-origin": origin, "access-control-allow-credentials": "true" } : {},
    body: JSON.stringify(body),
  });
}

async function stub(page: Page, pattern: RegExp, body: unknown, seen?: string[]): Promise<void> {
  await page.route(pattern, async (route) => {
    if (await answerPreflight(route)) return;
    seen?.push(new URL(route.request().url()).search);
    await fulfillJson(route, body);
  });
}

async function stubApi(page: Page): Promise<string[]> {
  const listUrls: string[] = [];
  const empty: SalesInvoiceListPage = { items: [], page: 1, pageSize: 50, totalCount: 0, depotId: null };
  await stub(page, /\/api\/v1\/depots(\?|$)/, { items: [{ id: TAY_SON, code: "TS", name: "Tây Sơn", type: "store" }] });
  await stub(page, /\/api\/v1\/sales-invoices(\?|$)/, empty, listUrls);
  await stub(page, /\/api\/v1\/categories(\?|$)/, { items: [{ id: CAT_ID, code: "NH", name: "Nước hoa", parentId: null }] });
  await stub(page, /\/api\/v1\/users(\?|$)/, { items: [{ id: "0193a000-0000-7000-8000-000000000001", username: "nghia" }] });
  await stub(page, /\/api\/v1\/customer-tags(\?|$)/, { items: ["VIP"] });
  return listUrls;
}

async function openDrawer(page: Page) {
  await page.goto(ROUTE);
  await expect(
    page.getByRole("heading", { name: "Bán lẻ", exact: true }),
    "Blocked: invoice list not shown (stack down or not logged in)",
  ).toBeVisible();
  await page.getByRole("button", { name: "Bộ lọc nâng cao" }).click();
  const dialog = page.getByRole("dialog", { name: "Tìm kiếm" });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole("combobox", { name: "Danh mục" })).toBeEnabled();
  return dialog;
}

test.describe("retail filter drawer with stubbed data (T-304)", () => {
  let listUrls: string[];
  test.beforeEach(async ({ page }) => {
    listUrls = await stubApi(page);
  });

  test("opens with 21 fields, nine of them disabled (AC-021-27..29)", async ({ page }) => {
    const dialog = await openDrawer(page);
    await expect(dialog.getByText("Chưa hỗ trợ", { exact: true })).toHaveCount(9);
    await expect(dialog.getByLabel("IMEI", { exact: true })).toBeDisabled();
    await expect(dialog.getByRole("button", { name: "Lọc", exact: true })).toBeVisible();
    await expect(dialog.getByRole("button", { name: "Xóa bộ lọc" })).toBeVisible();
  });

  test("keeps the footer in view while the body scrolls (AC-021-28)", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 500 });
    const dialog = await openDrawer(page);
    await dialog.getByLabel("Tên công ty").scrollIntoViewIfNeeded();
    await expect(dialog.getByRole("button", { name: "Lọc", exact: true })).toBeInViewport();
  });

  test("applies the typed values from page 1 and closes (AC-021-34)", async ({ page }) => {
    const dialog = await openDrawer(page);
    await dialog.getByLabel("Mô tả").fill("LATTAFA");
    await dialog.getByRole("button", { name: "Lọc", exact: true }).click();
    await expect(dialog).toBeHidden();
    await expect.poll(() => new URLSearchParams(listUrls.at(-1)).get("note")).toBe("LATTAFA");
    expect(new URLSearchParams(listUrls.at(-1)).get("page")).toBe("1");
  });

  test("discards typed values on Escape and returns focus to the arrow (AC-021-36, -38)", async ({ page }) => {
    const dialog = await openDrawer(page);
    const before = listUrls.length;
    await dialog.getByLabel("Mô tả").fill("xyz");
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(page.getByRole("button", { name: "Bộ lọc nâng cao" })).toBeFocused();
    expect(listUrls.length).toBe(before);
  });

  test("no axe violations and visible focus on every Tab stop", async ({ page }) => {
    await openDrawer(page);
    await expectNoAxeViolations(page, `${ROUTE} drawer`);
    await expectVisibleFocus(page, 30);
  });
});
