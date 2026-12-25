import { expect, test, type Locator, type Page, type Route } from "@playwright/test";
import { expectNoAxeViolations } from "./support/axe";
import { expectVisibleFocus } from "./support/focus";
import { SCROLL_CHECK_WIDTHS, expectNoHorizontalScroll } from "./support/layout";
import { expectNoMotion, withReducedMotion } from "./support/motion";
import type {
  CategoryListResponse,
  ProductListItem,
  ProductListPage,
  ReferenceListResponse,
} from "../../src/features/products/types";

/**
 * Product list browser checks (T-261, REQ-007 v3 AC-007-15..18, -22..24, -26..28).
 * Route "/products" (SCR-005) and its filter drawer (SCR-028).
 *
 * Two kinds of test:
 *  - real stack: whatever data the test stack holds, so axe and page overflow are measured on the
 *    real screen (F-169 found 4 color-contrast nodes here at 1280);
 *  - stubbed: EP-007, EP-009, EP-010 and EP-011 answered from the typed data below, so the table
 *    always holds more than a page of rows with mixed stock, mixed prices and awkward names.
 *    The list item has no tags field, so "many tags" cannot be shown on this screen.
 */
const ROUTE = "/products";
const LOADING_REGION = "Danh sách sản phẩm (đang tải)";
const TABLE_NAME = "Danh sách sản phẩm";
const COLUMNS = ["Mã", "Tên", "Thương hiệu", "Tồn", "Giá vốn", "Giá bán", "Trạng thái"];
const DRAWER_NAME = "Bộ lọc sản phẩm";
const PAGE_SIZE = 20;

/** Opens the list and waits until the table has left its loading state (empty and error count as settled). */
async function openList(page: Page): Promise<void> {
  await page.goto(ROUTE);
  await expect(
    page.getByRole("heading", { name: "Sản phẩm", exact: true }),
    "Blocked: product list not shown (stack down or not logged in)",
  ).toBeVisible();
  await expect(
    page.getByRole("region", { name: LOADING_REGION, exact: true }),
    "list still loading",
  ).toHaveCount(0);
}

/** Waits for the running enter and exit animations of the page (the drawer slides in); skips endless ones. */
async function settled(page: Page): Promise<void> {
  await page.evaluate(() =>
    Promise.all(
      document
        .getAnimations()
        .filter((a) => a.effect?.getComputedTiming().iterations !== Infinity)
        .map((a) => a.finished.catch(() => undefined)),
    ).then(() => undefined),
  );
}

const openerButton = (page: Page): Locator => page.getByRole("button", { name: "Lọc", exact: true });

async function openDrawer(page: Page): Promise<Locator> {
  await openerButton(page).click();
  const dialog = page.getByRole("dialog", { name: DRAWER_NAME });
  await expect(dialog, "filter drawer did not open").toBeVisible();
  await settled(page);
  return dialog;
}

/** The drawer itself must not scroll sideways at any of the three widths (a clipped field shows up here). */
async function expectDrawerFits(page: Page, dialog: Locator): Promise<void> {
  for (const width of SCROLL_CHECK_WIDTHS) {
    await page.setViewportSize({ width, height: 800 });
    await expect
      .poll(() => dialog.evaluate((el) => el.scrollWidth - el.clientWidth), {
        message: `drawer horizontal overflow (px) at width ${width}`,
      })
      .toBeLessThanOrEqual(0);
  }
}

async function expectAxeAtAllWidths(page: Page, label: string): Promise<void> {
  for (const width of SCROLL_CHECK_WIDTHS) {
    await page.setViewportSize({ width, height: 800 });
    await expectNoAxeViolations(page, `${label} at ${width}px`);
  }
}

// ---------------------------------------------------------------------------------------------
// Real stack
// ---------------------------------------------------------------------------------------------

test.describe("product list on the real stack (T-261)", () => {
  test("no axe violations (WCAG 2.2 AA) at 360, 768 and 1280", async ({ page }) => {
    await openList(page);
    await expectAxeAtAllWidths(page, ROUTE);
  });

  test("no horizontal page scroll at 360, 768 and 1280", async ({ page }) => {
    await openList(page);
    await expectNoHorizontalScroll(page);
  });

  test("every Tab stop shows a visible focus indicator", async ({ page }) => {
    await openList(page);
    await expectVisibleFocus(page, 60);
  });

  test("the filter drawer: no axe violations, no overflow, Escape returns focus to Lọc", async ({ page }) => {
    await openList(page);
    const dialog = await openDrawer(page);
    await expectAxeAtAllWidths(page, `${ROUTE} with the filter drawer open`);
    await expectNoHorizontalScroll(page);
    await expectDrawerFits(page, dialog);
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(openerButton(page), "focus returns to the control that opened the drawer").toBeFocused();
  });
});

// ---------------------------------------------------------------------------------------------
// Stubbed data (EP-007, EP-009, EP-010, EP-011)
// ---------------------------------------------------------------------------------------------

const TOTAL = 45;
const GIF = "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";
const LONG_NAME =
  "Nước hoa nữ cao cấp phiên bản giới hạn dành cho các dịp lễ đặc biệt dung tích lớn kèm hộp quà tặng và túi giấy sang trọng";
const UNBROKEN_NAME = "X".repeat(90);
const LARGE_COST = "9007199254740993"; // 2^53 + 1
const LARGE_SELL = "999999999999999999";

/** Product number `n` (1 to 45). The mix is fixed so a failing row can be named. */
function product(n: number): ProductListItem {
  const qty = n % 7 === 0 ? 0 : n % 11 === 0 ? -3 : 5 + n;
  const large = n === 4;
  return {
    id: `0194c000-0000-7000-8000-${String(n).padStart(12, "0")}`,
    code: `SKU-${String(n).padStart(3, "0")}`,
    barcode: n % 3 === 0 ? null : `89350${String(n).padStart(8, "0")}`,
    name: n === 2 ? LONG_NAME : n === 3 ? UNBROKEN_NAME : `Sản phẩm mẫu ${n}`,
    imageUrl: n % 15 === 1 ? GIF : null,
    imageFileId: null,
    unit: "cái",
    costPrice: large ? LARGE_COST : 100_000 + n * 1_000,
    sellPrice: large ? LARGE_SELL : 250_000 + n * 12_500,
    isActive: n % 5 !== 0,
    productType: "standard",
    categoryId: null,
    brandId: null,
    brandName: n % 4 === 0 ? null : n % 2 === 0 ? "Gucci" : "Chanel",
    supplierId: null,
    parentId: null,
    qtyOnHand: qty,
    qtyDefective: 0,
    qtyInTransit: 0,
    qtyReserved: 0,
    qtyAvailable: qty,
    qtySoldUnconfirmed: 0,
    qtyConfirmed: 0,
    createdAt: "2026-12-18T10:05:00Z",
    updatedAt: "2026-12-18T10:05:00Z",
  };
}

const PRODUCTS: ProductListItem[] = Array.from({ length: TOTAL }, (_, i) => product(i + 1));
const CATEGORIES: CategoryListResponse = {
  items: [
    { id: "cat-1", code: "NH", name: "Nước hoa", parentId: null },
    { id: "cat-2", code: "MP", name: "Mỹ phẩm", parentId: null },
    { id: "cat-3", code: "PK", name: "Phụ kiện", parentId: null },
  ],
};
const BRANDS: ReferenceListResponse = {
  items: [
    { id: "brand-1", code: "GU", name: "Gucci" },
    { id: "brand-2", code: "CH", name: "Chanel" },
  ],
};
const SUPPLIERS: ReferenceListResponse = {
  items: [
    { id: "sup-1", code: "S1", name: "Công ty Thùy Ngân" },
    { id: "sup-2", code: "S2", name: "Công ty Hoàng Long" },
  ],
};

/** Answers the CORS preflight; returns true when the request was one. The API may sit on another origin. */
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
  // The server sends 64-bit amounts as bare integers; the app reads them without losing digits.
  const text = JSON.stringify(body).replace(/"(\d{16,})"/g, "$1");
  await route.fulfill({
    status: 200,
    contentType: "application/json",
    headers: origin ? { "access-control-allow-origin": origin, "access-control-allow-credentials": "true" } : {},
    body: text,
  });
}

async function stubProductApi(page: Page): Promise<void> {
  await page.route(/\/api\/v1\/products(\?|$)/, async (route) => {
    if (await answerPreflight(route)) return;
    const url = new URL(route.request().url());
    const current = Number(url.searchParams.get("page") ?? 1);
    const size = Number(url.searchParams.get("pageSize") ?? PAGE_SIZE);
    const body: ProductListPage = {
      items: PRODUCTS.slice((current - 1) * size, current * size),
      page: current,
      pageSize: size,
      totalCount: TOTAL,
      depotId: null,
    };
    await fulfillJson(route, body);
  });
  const lists: Array<[RegExp, unknown]> = [
    [/\/api\/v1\/categories(\?|$)/, CATEGORIES],
    [/\/api\/v1\/brands(\?|$)/, BRANDS],
    [/\/api\/v1\/suppliers(\?|$)/, SUPPLIERS],
  ];
  for (const [pattern, body] of lists) {
    await page.route(pattern, async (route) => {
      if (await answerPreflight(route)) return;
      await fulfillJson(route, body);
    });
  }
}

const table = (page: Page): Locator => page.getByRole("table", { name: TABLE_NAME, exact: true });
const region = (page: Page): Locator => page.getByRole("region", { name: TABLE_NAME, exact: true });
const rowOf = (page: Page, code: string): Locator =>
  table(page).getByRole("row").filter({ hasText: code });

test.describe("product list with stubbed data (T-261)", () => {
  test.beforeEach(async ({ page }) => {
    await stubProductApi(page);
  });

  test("shows 20 rows a page, the seven columns and the figures as stored", async ({ page }) => {
    await openList(page);
    await expect(table(page).getByRole("row"), "header row plus one page of rows").toHaveCount(PAGE_SIZE + 1);
    for (const name of COLUMNS) {
      await expect(table(page).getByRole("columnheader", { name, exact: true }), `column "${name}"`).toBeVisible();
    }
    await expect(page.getByText("1 - 20 / 45", { exact: true })).toBeVisible();

    // Stock: zero and negative show the out-of-stock badge with its spoken prefix.
    await expect(rowOf(page, "SKU-007").getByRole("cell").nth(3)).toContainText("Hết hàng: 0");
    await expect(rowOf(page, "SKU-011").getByRole("cell").nth(3)).toContainText("Hết hàng: -3");
    await expect(rowOf(page, "SKU-001").getByRole("cell").nth(3)).not.toContainText("Hết hàng");
    // No brand shows a dash; inactive shows "Ngừng bán".
    await expect(rowOf(page, "SKU-004").getByRole("cell").nth(2)).toHaveText("—");
    await expect(rowOf(page, "SKU-005").getByRole("cell").nth(6)).toContainText("Ngừng bán");
    await expect(rowOf(page, "SKU-001").getByRole("cell").nth(6)).toContainText("Đang bán");
    // Amounts above 2^53 keep every digit.
    await expect(rowOf(page, "SKU-004").getByRole("cell").nth(4)).toContainText("9.007.199.254.740.993");
    await expect(rowOf(page, "SKU-004").getByRole("cell").nth(5)).toContainText("999.999.999.999.999.999");

    // The header action keeps its label and link and takes the accent (teal, #0f766e).
    const add = page.getByRole("link", { name: "Thêm mới", exact: true });
    await expect(add).toHaveAttribute("href", "/products/new");
    await expect(add).toHaveCSS("background-color", "rgb(15, 118, 110)");
  });

  test("no axe violations at 360, 768 and 1280 and no horizontal page scroll", async ({ page }) => {
    await openList(page);
    await expectAxeAtAllWidths(page, `${ROUTE} (stubbed data)`);
    await expectNoHorizontalScroll(page);
  });

  test("at 360 the table scrolls inside its own region and Tab reaches it with a focus indicator (F-193)", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await openList(page);
    const wrapper = region(page);
    await expect(wrapper, "named table region").toBeAttached();
    await expect(wrapper).toHaveAttribute("tabindex", "0");
    const overflow = await wrapper.evaluate((el) => ({
      inner: el.scrollWidth - el.clientWidth,
      page: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    }));
    expect(overflow.inner, "the table is wider than its region, so the region scrolls").toBeGreaterThan(0);
    expect(overflow.page, "the page itself does not scroll sideways").toBeLessThanOrEqual(0);

    await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
    let reached = false;
    for (let stop = 0; stop < 120 && !reached; stop++) {
      await page.keyboard.press("Tab");
      reached = await wrapper.evaluate((el) => el === document.activeElement);
    }
    expect(reached, `Tab did not reach the region "${TABLE_NAME}" within 120 stops`).toBe(true);
    const ring = await wrapper.evaluate((el) => {
      const s = getComputedStyle(el);
      return { outline: s.outlineStyle !== "none" && parseFloat(s.outlineWidth) > 0, shadow: s.boxShadow !== "none" };
    });
    expect(ring.outline || ring.shadow, "the region has no visible focus indicator (outline or box-shadow)").toBe(true);
  });

  test("paging moves 20 rows at a time", async ({ page }) => {
    await openList(page);
    const next = page.getByRole("button", { name: "Trang sau" });
    await next.click();
    await expect(page.getByText("21 - 40 / 45", { exact: true })).toBeVisible();
    await expect(table(page).getByRole("row")).toHaveCount(PAGE_SIZE + 1);
    await expect(rowOf(page, "SKU-021")).toBeVisible();
    await next.click();
    await expect(page.getByText("41 - 45 / 45", { exact: true })).toBeVisible();
    await expect(table(page).getByRole("row"), "header row plus the last 5").toHaveCount(6);
    await expect(next).toBeDisabled();
  });

  test("every Tab stop shows a visible focus indicator, row links and scroll region included", async ({ page }) => {
    await openList(page);
    await expectVisibleFocus(page, 120);
  });

  test("the filter drawer keeps its field order in three, two and one columns, fits at 360, 768 and 1280 and closes on Escape", async ({
    page,
  }) => {
    // Measured at 1280 px (the Desktop Chrome default, set here so the test says so).
    await page.setViewportSize({ width: 1280, height: 800 });
    await openList(page);
    const dialog = await openDrawer(page);
    await expect(
      dialog.getByRole("textbox", { name: "Tên, mã sản phẩm", exact: true }),
      "first field takes focus",
    ).toBeFocused();

    // Field order (VL-15): Cửa hàng, ID, Tên mã sản phẩm, Danh mục. The grid flows left to right,
    // so the first row of three has Cửa hàng | ID | Tên mã sản phẩm and Danh mục starts the second row.
    const box = async (loc: Locator) => {
      const b = await loc.boundingBox();
      if (!b) throw new Error("field has no box");
      return b;
    };
    const fields = async () => ({
      depot: await box(dialog.getByRole("combobox", { name: "Cửa hàng", exact: true })),
      id: await box(dialog.getByRole("textbox", { name: "ID", exact: true })),
      name: await box(dialog.getByRole("textbox", { name: "Tên, mã sản phẩm", exact: true })),
      category: await box(dialog.getByRole("combobox", { name: "Danh mục", exact: true })),
    });
    const sameRow = (a: { y: number }, b: { y: number }) => Math.abs(a.y - b.y) < 2;
    const sameColumn = (a: { x: number }, b: { x: number }) => Math.abs(a.x - b.x) < 2;

    // 1280 px: three columns.
    const wide = await fields();
    expect(wide.depot.x, "at 1280, ID is right of Cửa hàng").toBeLessThan(wide.id.x);
    expect(wide.id.x, "at 1280, Tên, mã sản phẩm is right of ID").toBeLessThan(wide.name.x);
    expect(
      sameRow(wide.depot, wide.id) && sameRow(wide.id, wide.name),
      "at 1280, the first three fields share a row",
    ).toBe(true);
    expect(sameColumn(wide.category, wide.depot), "at 1280, Danh mục starts the second row").toBe(true);
    expect(wide.category.y, "at 1280, Danh mục is below Cửa hàng").toBeGreaterThan(wide.depot.y);

    // 768 px: two columns, so Tên, mã sản phẩm drops to the second row under Cửa hàng.
    await page.setViewportSize({ width: 768, height: 800 });
    await expect
      .poll(async () => {
        const f = await fields();
        return sameColumn(f.name, f.depot);
      }, { message: "at 768 the grid reflows to two columns" })
      .toBe(true);
    const medium = await fields();
    expect(sameRow(medium.depot, medium.id), "at 768, Cửa hàng and ID share a row").toBe(true);
    expect(medium.id.x, "at 768, ID is right of Cửa hàng").toBeGreaterThan(medium.depot.x);
    expect(medium.name.y, "at 768, Tên, mã sản phẩm is on the second row").toBeGreaterThan(medium.depot.y);

    // 360 px: one column.
    await page.setViewportSize({ width: 360, height: 800 });
    await expect
      .poll(async () => {
        const f = await fields();
        return sameColumn(f.id, f.depot);
      }, { message: "at 360 the grid reflows to one column" })
      .toBe(true);
    const narrow = await fields();
    expect(narrow.id.y, "at 360, ID is below Cửa hàng").toBeGreaterThan(narrow.depot.y);
    expect(narrow.name.y, "at 360, Tên, mã sản phẩm is below ID").toBeGreaterThan(narrow.id.y);

    await expectAxeAtAllWidths(page, `${ROUTE} with the filter drawer open (stubbed data)`);
    await expectNoHorizontalScroll(page);
    await expectDrawerFits(page, dialog);

    // Every tab stop inside the drawer shows a focus indicator (the focus trap keeps Tab inside).
    await page.setViewportSize({ width: 1280, height: 800 });
    await expectVisibleFocus(page, 40);

    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(openerButton(page), "focus returns to the control that opened the drawer").toBeFocused();
  });
});

test.describe("product list under reduced motion (T-261)", () => {
  test("no animation or transition in the list, the drawer and its overlay", async ({ page }) => {
    await withReducedMotion(page);
    await stubProductApi(page);
    await openList(page);
    await expectNoMotion(region(page), "table region");
    const dialog = await openDrawer(page);
    await expectNoMotion(dialog, "filter drawer");
    await expectNoMotion(page.locator('[data-slot="dialog-overlay"]'), "drawer overlay");
  });
});
