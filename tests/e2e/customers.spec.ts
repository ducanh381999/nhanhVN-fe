import { expect, test, type Locator, type Page, type Route } from "@playwright/test";
import { expectNoAxeViolations } from "./support/axe";
import { expectVisibleFocus } from "./support/focus";
import { SCROLL_CHECK_WIDTHS, expectNoHorizontalScroll } from "./support/layout";
import { expectNoMotion, withReducedMotion } from "./support/motion";
import type {
  CustomerDetail,
  CustomerGroupsResponse,
  CustomerListItem,
  CustomerListPage,
} from "../../src/features/customers/types";

/**
 * Customer list, detail panel and customer form browser checks (T-265, REQ-007 v3 AC-007-15..20,
 * -22..24, -26..28). Routes: "/customers" (the detail panel opens over it), "/customers/new" and
 * "/customers/{id}/edit".
 *
 * Two kinds of test, as in products-detail-form.spec.ts:
 *  - real stack: whatever data the test stack holds;
 *  - stubbed: EP-019 (list, also the referrer search), EP-021 (detail) and EP-023 (groups) answered
 *    from the typed data below, so the screens always show a full page: 20 rows with a long name and
 *    an unbroken token, a detail with every field set, 20 labels and a long group name.
 */
const PANEL_NAME = "Chi tiết khách hàng";
const LIST_LABEL = "Danh sách khách hàng";
const REFERRER_LIST = "Kết quả tìm kiếm khách giới thiệu";

// ---------------------------------------------------------------------------------------------
// Helpers (copied from products-detail-form.spec.ts: the shared support folder is not ours to edit)
// ---------------------------------------------------------------------------------------------

/** Waits for the running enter and exit animations of the page (the panel slides in); skips endless ones. */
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

async function expectAxeAtAllWidths(page: Page, label: string): Promise<void> {
  for (const width of SCROLL_CHECK_WIDTHS) {
    await page.setViewportSize({ width, height: 800 });
    await expectNoAxeViolations(page, `${label} at ${width}px`);
  }
}

/** The axe and page-overflow checks of one state, at 360, 768 and 1280. */
async function expectAccessibleAndFitting(page: Page, label: string): Promise<void> {
  await expectAxeAtAllWidths(page, label);
  await expectNoHorizontalScroll(page);
}

/** Scroll containers inside `root` that scroll sideways, apart from named regions (the table scrolls inside its own region by design). */
async function sidewaysScrollers(root: Locator): Promise<string[]> {
  return root.evaluate((el) =>
    [el, ...Array.from(el.querySelectorAll<HTMLElement>("*"))]
      .filter((n) => {
        const s = getComputedStyle(n);
        return (
          (s.overflowX === "auto" || s.overflowX === "scroll") &&
          n.scrollWidth - n.clientWidth > 0 &&
          n.getAttribute("role") !== "region"
        );
      })
      .map((n) => `${n.tagName.toLowerCase()}[${String(n.className).slice(0, 80)}]`),
  );
}

/** The panel stays inside the viewport and nothing inside it scrolls sideways, at 360, 768 and 1280. */
async function expectDialogFits(page: Page, dialog: Locator, label: string): Promise<void> {
  for (const width of SCROLL_CHECK_WIDTHS) {
    await page.setViewportSize({ width, height: 800 });
    await expect
      .poll(() => dialog.evaluate((el) => el.scrollWidth - el.clientWidth), {
        message: `${label}: horizontal overflow (px) of the panel at ${width}`,
      })
      .toBeLessThanOrEqual(0);
    const box = await dialog.boundingBox();
    if (!box) throw new Error(`${label}: panel has no box at ${width}`);
    expect(box.x, `${label}: panel starts inside the viewport at ${width}`).toBeGreaterThanOrEqual(-0.5);
    expect(box.x + box.width, `${label}: panel ends inside the viewport at ${width}`).toBeLessThanOrEqual(width + 0.5);
    expect(box.y + box.height, `${label}: panel ends inside the viewport height at ${width}`).toBeLessThanOrEqual(800.5);
    expect(await sidewaysScrollers(dialog), `${label}: scroll containers that scroll sideways at ${width}`).toEqual([]);
  }
}

/** Presses Tab from the page start until `target` is focused. */
async function tabTo(page: Page, target: Locator, maxStops: number, label: string): Promise<void> {
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  let reached = false;
  for (let stop = 0; stop < maxStops && !reached; stop++) {
    await page.keyboard.press("Tab");
    reached = await target.evaluate((el) => el === document.activeElement);
  }
  expect(reached, `Tab did not reach ${label} within ${maxStops} stops`).toBe(true);
}

async function expectFocusIndicator(target: Locator, label: string): Promise<void> {
  const ring = await target.evaluate((el) => {
    const s = getComputedStyle(el);
    return { outline: s.outlineStyle !== "none" && parseFloat(s.outlineWidth) > 0, shadow: s.boxShadow !== "none" };
  });
  expect(ring.outline || ring.shadow, `${label} has no visible focus indicator (outline or box-shadow)`).toBe(true);
}

const listRegion = (page: Page): Locator => page.getByRole("region", { name: LIST_LABEL, exact: true });
const panelOf = (page: Page): Locator => page.getByRole("dialog", { name: PANEL_NAME, exact: true });
const tab = (scope: Page | Locator, name: string): Locator => scope.getByRole("tab", { name, exact: true });
const firstRowOpener = (page: Page): Locator => listRegion(page).locator("tbody tr").first().getByRole("button");

/** The list has left its loading state: the tab strip is there and the loading table is gone. */
async function listLoaded(page: Page): Promise<void> {
  await expect(
    page.getByRole("tablist", { name: "Phân đoạn khách hàng", exact: true }),
    "Blocked: customer list not shown (stack down or not logged in)",
  ).toBeVisible();
  await expect(page.getByRole("region", { name: `${LIST_LABEL} (đang tải)`, exact: true })).toHaveCount(0);
}

async function formLoaded(page: Page): Promise<void> {
  await expect(
    page.getByRole("textbox", { name: /^Họ và tên/ }),
    "Blocked: customer form not shown (stack down or not logged in)",
  ).toBeVisible();
}

/** Opens the list and the panel of its first customer; returns the panel and the control that opened it. */
async function openPanel(page: Page): Promise<{ dialog: Locator; opener: Locator }> {
  await page.goto("/customers");
  await listLoaded(page);
  const opener = firstRowOpener(page);
  await expect(opener, "the list shows no customer to open").toBeVisible();
  await opener.click();
  const dialog = panelOf(page);
  await expect(dialog, "detail panel did not open").toBeVisible();
  await expect(dialog.getByRole("heading", { level: 2 }), "detail still loading").toBeVisible();
  await settled(page);
  return { dialog, opener };
}

// ---------------------------------------------------------------------------------------------
// Real stack
// ---------------------------------------------------------------------------------------------

test.describe("customers on the real stack (T-265)", () => {
  test("list /customers: no axe violations, no page overflow, visible focus", async ({ page }) => {
    await page.goto("/customers");
    await listLoaded(page);
    await expectAccessibleAndFitting(page, "/customers");
    await page.setViewportSize({ width: 1280, height: 800 });
    await expectVisibleFocus(page, 60);
  });

  test("detail panel of the first customer: no axe violations, fits at 360, 768 and 1280", async ({ page }) => {
    await page.goto("/customers");
    await listLoaded(page);
    test.skip((await firstRowOpener(page).count()) === 0, "the stack holds no customer; the stubbed tests below measure the panel");
    const { dialog } = await openPanel(page);
    await expectAxeAtAllWidths(page, "/customers with the detail panel");
    await expectDialogFits(page, dialog, "detail panel");
    await expectNoHorizontalScroll(page);
  });

  test("create page /customers/new: no axe violations, no page overflow, visible focus", async ({ page }) => {
    await page.goto("/customers/new");
    await formLoaded(page);
    await expectAccessibleAndFitting(page, "/customers/new");
    await page.setViewportSize({ width: 1280, height: 800 });
    await expectVisibleFocus(page, 100);
  });

  test("create page with errors shown: no axe violations and no page overflow", async ({ page }) => {
    await page.goto("/customers/new");
    await formLoaded(page);
    await page.getByRole("button", { name: "Lưu", exact: true }).click();
    await expect(page.getByText("Họ và tên là bắt buộc (1-200 ký tự).", { exact: true })).toBeVisible();
    await expectAccessibleAndFitting(page, "/customers/new with errors");
  });

  test("edit page of the first customer: no axe violations, no page overflow, visible focus", async ({ page }) => {
    await page.goto("/customers");
    await listLoaded(page);
    test.skip((await firstRowOpener(page).count()) === 0, "the stack holds no customer; the stubbed tests below measure the edit route");
    const { dialog } = await openPanel(page);
    await dialog.getByRole("button", { name: "Thao tác", exact: true }).click();
    await page.getByRole("menuitem", { name: "Sửa", exact: true }).click();
    await expect(page).toHaveURL(/\/customers\/[^/]+\/edit$/);
    await formLoaded(page);
    await expectAccessibleAndFitting(page, "/customers/{id}/edit");
    await page.setViewportSize({ width: 1280, height: 800 });
    await expectVisibleFocus(page, 120);
  });
});

// ---------------------------------------------------------------------------------------------
// Stubbed data (EP-019, EP-021, EP-023)
// ---------------------------------------------------------------------------------------------

const customerId = (n: number): string => `0194c000-0000-7000-8000-${String(n).padStart(12, "0")}`;
const ID = customerId(1);
const AT = "2026-12-18T10:05:00Z";
const UNBROKEN = "X".repeat(60);
const LONG_NAME = `Nguyễn Thị Lan Hương Giang Anh Thư ${UNBROKEN}`;
const LONG_TAG = `nhan-${"z".repeat(45)}`;
const TAGS = [...Array.from({ length: 19 }, (_, i) => `Nhãn ${i + 1}`), LONG_TAG];
const LONG_GROUP = "Nhóm khách hàng thân thiết khu vực phía Nam";
const TOTAL_COUNT = 137;

const GROUPS: CustomerGroupsResponse = {
  items: [
    { id: "grp-1", name: "KHÁCH LẺ", sourceNote: null },
    { id: "grp-2", name: LONG_GROUP, sourceNote: null },
  ],
};

/** 20 rows, as a full page: odd rows are filled, even rows hold every optional column empty. */
const ITEMS: CustomerListItem[] = Array.from({ length: 20 }, (_, i) => {
  const n = i + 1;
  return {
    id: customerId(n),
    code: `KH${String(n).padStart(5, "0")}`,
    name: n === 1 ? LONG_NAME : `Khách hàng số ${n}`,
    phone: n % 2 ? `09${String(10000000 + n)}` : null,
    type: n % 3 ? "retail" : "wholesale",
    level: n % 4 === 0 ? "Bạc" : null,
    groupId: n % 2 ? GROUPS.items[1].id : null,
    groupName: n % 2 ? LONG_GROUP : null,
    cardCode: null,
    totalAmount: n % 2 ? 1500000 * n : null,
    points: n % 2 ? 12 * n : null,
    purchaseCount: n % 2 ? n : null,
    totalQuantity: null,
    purchaseCycleDays: null,
    createdAt: AT,
  };
});

/** Every field set, long values included, so every group of the "Thông tin" tab is shown. */
const DETAIL: CustomerDetail = {
  id: ID,
  code: "KH00001",
  name: LONG_NAME,
  phone: "0912345678",
  type: "wholesale",
  level: "Bạc",
  groupId: GROUPS.items[1].id,
  groupName: LONG_GROUP,
  cardCode: "THE-0001",
  email: `khach.hang.${"a".repeat(40)}@example.com`,
  dateOfBirth: "1990-05-20",
  gender: "female",
  province3: "Thành phố Hồ Chí Minh",
  district3: "Quận 1",
  ward3: "Phường Bến Nghé",
  province2: "Thành phố Hồ Chí Minh",
  ward2: "Phường Sài Gòn",
  address: `12 Đường ${UNBROKEN}, khu phố 3`,
  facebook: `https://facebook.com/${"f".repeat(60)}`,
  referrerId: customerId(2),
  referrerCode: "KH00002",
  referrerName: "Khách hàng số 2",
  salespersonId: null,
  salespersonName: "Phạm Minh Tuấn",
  companyName: `Công ty trách nhiệm hữu hạn ${UNBROKEN}`,
  taxCode: "0312345678",
  companyAddress: "1 Lê Lợi, Quận 1, Thành phố Hồ Chí Minh",
  idCard: "038095123456",
  note: `Gọi trước 9 giờ sáng.\nKhông giao hàng sau 18 giờ. ${UNBROKEN}`,
  tags: TAGS,
  stats: {
    invoiceCount: 12,
    points: 340,
    purchaseDays: 9,
    totalAmount: "4500000",
    totalProducts: 31,
    firstPurchaseDate: "2025-01-05",
    lastPurchaseDate: "2026-11-30",
  },
  createdAt: AT,
  updatedAt: AT,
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

function corsHeaders(route: Route): Record<string, string> {
  const origin = route.request().headers()["origin"];
  return origin ? { "access-control-allow-origin": origin, "access-control-allow-credentials": "true" } : {};
}

async function fulfillJson(route: Route, body: unknown): Promise<void> {
  await route.fulfill({
    status: 200,
    contentType: "application/json",
    headers: corsHeaders(route),
    body: JSON.stringify(body),
  });
}

async function fulfillProblem(route: Route, status: number): Promise<void> {
  await route.fulfill({
    status,
    contentType: "application/problem+json",
    headers: corsHeaders(route),
    body: JSON.stringify({ type: "", title: "Error", status, traceId: "e2e-trace" }),
  });
}

interface StubOptions {
  /** The EP-021 answer: a customer, or the status of an error answer. Default: the fully populated customer. */
  detail?: CustomerDetail | number;
  /** The EP-019 answer: a page of rows, or the status of an error answer. Default: 20 rows of 137. */
  list?: CustomerListPage | number;
  /** The EP-019 answer waits for this promise (a list that is still loading). */
  gate?: Promise<void>;
}

async function stubApi(page: Page, options: StubOptions = {}): Promise<void> {
  const detail = options.detail ?? DETAIL;
  const list = options.list ?? { items: ITEMS, page: 1, pageSize: 20, totalCount: TOTAL_COUNT };
  // EP-019: the list and the referrer search. The pattern needs `(\?|$)`: it must not match `/customers/{id}`.
  await page.route(/\/api\/v1\/customers(\?|$)/, async (route) => {
    if (await answerPreflight(route)) return;
    if (options.gate) await options.gate;
    if (typeof list === "number") await fulfillProblem(route, list);
    else await fulfillJson(route, list);
  });
  await page.route(new RegExp(`/api/v1/customers/${ID}(\\?|$)`), async (route) => {
    if (await answerPreflight(route)) return;
    if (typeof detail === "number") await fulfillProblem(route, detail);
    else await fulfillJson(route, detail);
  });
  await page.route(/\/api\/v1\/customer-groups(\?|$)/, async (route) => {
    if (await answerPreflight(route)) return;
    await fulfillJson(route, GROUPS);
  });
}

test.describe("customer list with stubbed data (T-265)", () => {
  test.beforeEach(async ({ page }) => {
    await stubApi(page);
  });

  test("the full page: 20 rows, the long name wraps, the pager shows, no axe violations, no page overflow", async ({ page }) => {
    await page.goto("/customers");
    await listLoaded(page);
    await expect(listRegion(page).locator("tbody tr")).toHaveCount(20);
    await expect(listRegion(page)).toContainText(UNBROKEN);
    await expect(page.getByRole("columnheader")).toHaveCount(9);
    await expect(page.getByText(`Trang 1 / ${Math.ceil(TOTAL_COUNT / 20)}`, { exact: true })).toBeVisible();
    await expect(page.getByRole("combobox", { name: "Nhóm khách hàng", exact: true })).toBeVisible();
    await expectAccessibleAndFitting(page, "/customers (stubbed data)");
  });

  test("at 360 the table scrolls inside its own region, and Tab reaches the region with a focus indicator", async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto("/customers");
    await listLoaded(page);
    const region = listRegion(page);
    await expect(region, "named list region").toBeAttached();
    await expect(region).toHaveAttribute("tabindex", "0");
    const overflow = await region.evaluate((el) => ({
      inner: el.scrollWidth - el.clientWidth,
      page: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    }));
    expect(overflow.inner, "the table is wider than its region, so the region scrolls").toBeGreaterThan(0);
    expect(overflow.page, "the page itself does not scroll sideways").toBeLessThanOrEqual(0);
    await tabTo(page, region, 80, `the region "${LIST_LABEL}"`);
    await expectFocusIndicator(region, `the region "${LIST_LABEL}"`);
  });

  test("every Tab stop of the list shows a visible focus indicator", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/customers");
    await listLoaded(page);
    await expectVisibleFocus(page, 90);
  });

  test("the two disabled tabs stay disabled; the open tab is selected; each filter control is named by its label", async ({ page }) => {
    await page.goto("/customers");
    await listLoaded(page);
    await expect(tab(page, "Tất cả")).toHaveAttribute("aria-selected", "true");
    await expect(tab(page, "Khách VIP")).toBeDisabled();
    await expect(tab(page, "Khác")).toBeDisabled();
    // The hidden labels name the controls by `for` (the label text is 1 x 1 px, so it is not clicked here).
    await expect(page.getByLabel("Tìm theo tên, mã khách hàng", { exact: true })).toBeVisible();
    await expect(page.getByLabel("Loại khách", { exact: true })).toBeVisible();
    await expect(page.getByLabel("Nhóm khách hàng", { exact: true })).toBeVisible();
    await tab(page, "Khách buôn").click();
    await expect(tab(page, "Khách buôn")).toHaveAttribute("aria-selected", "true");
    await expect(page.getByRole("combobox", { name: "Loại khách", exact: true })).toHaveCount(0);
  });

  test("a loading list shows the named loading table with skeleton rows: no axe violations, no overflow", async ({ page }) => {
    await page.unrouteAll({ behavior: "ignoreErrors" });
    let release!: () => void;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    await stubApi(page, { gate });
    await page.goto("/customers");
    const loading = page.getByRole("region", { name: `${LIST_LABEL} (đang tải)`, exact: true });
    await expect(loading).toBeVisible();
    await expect(loading.locator("tbody tr")).toHaveCount(5);
    await expectAccessibleAndFitting(page, "/customers loading");
    release();
    await expect(listRegion(page).locator("tbody tr")).toHaveCount(20);
  });

  test("an empty list shows the empty state: no axe violations, no overflow", async ({ page }) => {
    await page.unrouteAll({ behavior: "ignoreErrors" });
    await stubApi(page, { list: { items: [], page: 1, pageSize: 20, totalCount: 0 } });
    await page.goto("/customers");
    await listLoaded(page);
    await expect(page.getByText("Không tìm thấy khách hàng", { exact: true })).toBeVisible();
    await expect(page.getByRole("table")).toHaveCount(0);
    await expectAccessibleAndFitting(page, "/customers (empty)");
  });

  test("a failed load shows the alert with 'Thử lại': no axe violations, no overflow", async ({ page }) => {
    await page.unrouteAll({ behavior: "ignoreErrors" });
    await stubApi(page, { list: 500 });
    await page.goto("/customers");
    const alert = page.getByRole("alert").filter({ hasText: "Không tải được danh sách khách hàng." });
    await expect(alert).toBeVisible();
    await expect(alert.getByRole("button", { name: "Thử lại", exact: true })).toBeVisible();
    await expectAccessibleAndFitting(page, "/customers (error)");
  });
});

test.describe("customer detail panel with stubbed data (T-265)", () => {
  test.beforeEach(async ({ page }) => {
    await stubApi(page);
  });

  test("the panel is a dialog over the list: page behind hidden, title read but not shown, no axe violations, fits at 360, 768 and 1280", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    const { dialog } = await openPanel(page);
    await expect(dialog.getByRole("heading", { level: 2 })).toContainText(UNBROKEN);

    // The page behind is inert for assistive technology while the panel is open.
    await expect(page.getByRole("button", { name: "Thêm mới", exact: true })).toHaveCount(0);

    // The shared title is visually hidden (1 x 1 px); the header shows the customer name and code.
    const title = dialog.locator('[data-slot="dialog-title"]');
    await expect(title).toHaveText(PANEL_NAME);
    const titleBox = await title.boundingBox();
    expect(titleBox && titleBox.width <= 1 && titleBox.height <= 1, "the shared title is sr-only").toBe(true);
    await expect(dialog.getByText("KH00001", { exact: true }).first()).toBeVisible();

    await expectAxeAtAllWidths(page, "/customers with the detail panel (Thông tin)");
    await expectDialogFits(page, dialog, "panel (Thông tin)");
    await expectNoHorizontalScroll(page);
  });

  test("the information tab shows every group, the 20 labels and the long values without overflow", async ({ page }) => {
    const { dialog } = await openPanel(page);
    const panel = dialog.getByRole("tabpanel");
    for (const title of [
      "Thông tin chính",
      "Liên hệ",
      "Địa chỉ",
      "Giới thiệu và bán hàng",
      "Công ty",
      "Ghi chú",
      "Nhãn",
      "Lịch sử giao dịch",
    ]) {
      await expect(panel.getByRole("heading", { level: 3, name: title, exact: true })).toBeVisible();
    }
    await expect(panel.getByRole("region", { name: "Nhãn", exact: true }).getByText(/^Nhãn \d+$|^nhan-/)).toHaveCount(TAGS.length);
    await expect(panel).toContainText(LONG_TAG);
    await expect(panel.getByRole("link", { name: DETAIL.facebook ?? "" })).toHaveAttribute("target", "_blank");
    await expectDialogFits(page, dialog, "panel (long values)");
  });

  test("every tab of the panel passes axe and fits at 360, 768 and 1280", async ({ page }) => {
    const { dialog } = await openPanel(page);
    for (const name of ["Lịch sử mua hàng", "Lịch sử chăm sóc", "Bảo hành", "Lịch sử sửa"]) {
      await tab(dialog, name).click();
      await expect(tab(dialog, name)).toHaveAttribute("aria-selected", "true");
      await expect(dialog.getByText("Chức năng đang phát triển", { exact: true })).toBeVisible();
      await expectAxeAtAllWidths(page, `/customers with the detail panel (${name})`);
      await expectDialogFits(page, dialog, `panel (${name})`);
    }
  });

  test("the 'Thao tác' menu opens from the keyboard, moves with the arrow keys, stays in the viewport, and Escape closes it before the panel", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    const { dialog, opener } = await openPanel(page);
    const trigger = dialog.getByRole("button", { name: "Thao tác", exact: true });
    await trigger.focus();
    await page.keyboard.press("Enter");
    const menu = page.getByRole("menu");
    await expect(menu).toBeVisible();
    const edit = menu.getByRole("menuitem", { name: "Sửa", exact: true });
    const remove = menu.getByRole("menuitem", { name: "Xóa", exact: true });
    await expect(edit, "opening with the keyboard focuses the first item").toBeFocused();
    await page.keyboard.press("ArrowDown");
    await expect(remove).toBeFocused();
    await page.keyboard.press("ArrowUp");
    await expect(edit).toBeFocused();
    await page.keyboard.press("End");
    await expect(remove).toBeFocused();
    await page.keyboard.press("Home");
    await expect(edit).toBeFocused();

    // AC-007-20: the menu stays inside the viewport at every width.
    for (const width of SCROLL_CHECK_WIDTHS) {
      await page.setViewportSize({ width, height: 800 });
      await expect
        .poll(
          async () => {
            const box = await menu.boundingBox();
            return box
              ? box.x >= -0.5 && box.x + box.width <= width + 0.5 && box.y >= -0.5 && box.y + box.height <= 800.5
              : false;
          },
          { message: `the menu is inside the viewport at ${width}` },
        )
        .toBe(true);
    }
    await expectAxeAtAllWidths(page, "/customers with the detail panel and its menu");

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.keyboard.press("Escape");
    await expect(menu).toBeHidden();
    await expect(trigger, "focus returns to the menu button").toBeFocused();
    await expect(dialog, "the first Escape closes the menu only").toBeVisible();
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(opener, "focus returns to the customer name that opened the panel").toBeFocused();
  });

  test("'Sửa' opens the edit form of this customer", async ({ page }) => {
    const { dialog } = await openPanel(page);
    await dialog.getByRole("button", { name: "Thao tác", exact: true }).click();
    await page.getByRole("menuitem", { name: "Sửa", exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`/customers/${ID}/edit$`));
    await formLoaded(page);
  });

  test("the delete confirmation shows in the panel: no axe violations, fits", async ({ page }) => {
    const { dialog } = await openPanel(page);
    await dialog.getByRole("button", { name: "Thao tác", exact: true }).click();
    await page.getByRole("menuitem", { name: "Xóa", exact: true }).click();
    const confirm = dialog.getByRole("alertdialog", { name: "Xác nhận xóa", exact: true });
    await expect(confirm).toBeVisible();
    await expect(confirm.getByRole("button", { name: "Xóa", exact: true })).toBeVisible();
    await expect(confirm.getByRole("button", { name: "Huỷ", exact: true })).toBeVisible();
    await expectAxeAtAllWidths(page, "/customers with the delete confirmation");
    await expectDialogFits(page, dialog, "panel (delete confirmation)");
    await confirm.getByRole("button", { name: "Huỷ", exact: true }).click();
    await expect(confirm).toHaveCount(0);
  });

  test("a click on the backdrop closes the panel and focus returns to the customer name", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    const { dialog, opener } = await openPanel(page);
    // The panel is at most 32 rem (512 px) wide from the right edge, so x = 10 is the backdrop.
    await page.mouse.click(10, 400);
    await expect(dialog).toBeHidden();
    await expect(opener).toBeFocused();
  });

  test("Tab stays inside the panel and every stop shows a focus indicator", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    const { dialog } = await openPanel(page);
    await expectVisibleFocus(page, 16);
    expect(
      await dialog.evaluate((el) => el.contains(document.activeElement)),
      "focus stays in the panel after 16 Tab stops",
    ).toBe(true);
  });

  for (const status of [404, 500]) {
    test(`a ${status} answer shows the alert in the panel: no axe violations, fits`, async ({ page }) => {
      await page.unrouteAll({ behavior: "ignoreErrors" });
      await stubApi(page, { detail: status });
      await page.goto("/customers");
      await listLoaded(page);
      await firstRowOpener(page).click();
      const dialog = panelOf(page);
      await expect(dialog.getByRole("alert").filter({ hasText: "Không tải được thông tin khách hàng." })).toBeVisible();
      await settled(page);
      await expectAxeAtAllWidths(page, `panel (${status})`);
      await expectDialogFits(page, dialog, `panel (${status})`);
    });
  }
});

test.describe("customer form with stubbed data (T-265)", () => {
  test.beforeEach(async ({ page }) => {
    await stubApi(page);
  });

  test("edit form: values and 20 labels shown, cards side by side from 1024, no axe violations, no overflow, every Tab stop has a focus indicator", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto(`/customers/${ID}/edit`);
    await formLoaded(page);
    await expect(page.getByRole("textbox", { name: /^Họ và tên/ })).toHaveValue(LONG_NAME);
    await expect(page.getByRole("textbox", { name: "Mã khách hàng", exact: true })).toHaveAttribute("readonly", "");
    await expect(page.getByRole("button", { name: /^Xóa nhãn / })).toHaveCount(TAGS.length);
    await expect(page.getByLabel("Nhóm khách hàng", { exact: true })).toHaveValue(GROUPS.items[1].id);

    // Layout (unchanged): the two panels share a row from 1024 px and stack below it.
    const place = async () => ({
      left: await page.getByRole("textbox", { name: /^Họ và tên/ }).boundingBox(),
      right: await page.getByRole("textbox", { name: "Tên công ty", exact: true }).boundingBox(),
    });
    const wide = await place();
    expect(
      wide.left && wide.right && wide.right.x >= wide.left.x + wide.left.width - 1,
      "at 1280 the company panel is right of the main panel",
    ).toBe(true);
    await page.setViewportSize({ width: 768, height: 800 });
    await expect
      .poll(
        async () => {
          const p = await place();
          return p.left && p.right ? p.right.y > p.left.y + p.left.height : false;
        },
        { message: "at 768 the company panel is below the main panel" },
      )
      .toBe(true);

    await expectAccessibleAndFitting(page, `/customers/${ID}/edit (stubbed data)`);
    await page.setViewportSize({ width: 1280, height: 800 });
    await expectVisibleFocus(page, 160);
  });

  test("create form: an empty submit shows the field error linked to the field; no axe violations; no overflow", async ({ page }) => {
    await page.goto("/customers/new");
    await formLoaded(page);
    await expectAccessibleAndFitting(page, "/customers/new (stubbed data)");

    await page.getByRole("button", { name: "Lưu", exact: true }).click();
    const error = page.getByText("Họ và tên là bắt buộc (1-200 ký tự).", { exact: true });
    await expect(error).toBeVisible();
    const name = page.getByRole("textbox", { name: /^Họ và tên/ });
    await expect(name).toHaveAttribute("aria-invalid", "true");
    await expect(name).toHaveAccessibleDescription("Họ và tên là bắt buộc (1-200 ký tự).");
    await expectAccessibleAndFitting(page, "/customers/new with errors (stubbed data)");
  });

  test("create form: the date of birth keeps a focus indicator on every Tab stop, and a future date shows its error", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/customers/new");
    await formLoaded(page);
    const dob = page.getByLabel("Ngày sinh", { exact: true });
    await dob.fill("2999-01-01");
    await page.getByRole("button", { name: "Lưu", exact: true }).click();
    await expect(page.getByText("Ngày sinh không được ở tương lai.", { exact: true })).toBeVisible();
    await expect(dob).toHaveAttribute("aria-invalid", "true");
    await expectAccessibleAndFitting(page, "/customers/new with a date error");
    await page.setViewportSize({ width: 1280, height: 800 });
    await dob.focus();
    await expectVisibleFocus(page, 8);
  });

  test("create form: the referrer results open as a list of buttons that fits and passes axe; picking one fills the field", async ({
    page,
  }) => {
    await page.goto("/customers/new");
    await formLoaded(page);
    const input = page.getByRole("textbox", { name: "Khách giới thiệu", exact: true });
    await input.fill("Khách");
    const list = page.getByRole("list", { name: REFERRER_LIST, exact: true });
    await expect(list).toBeVisible();
    await expect(page.getByRole("listbox")).toHaveCount(0);
    await expect(input).toHaveAttribute("aria-controls", (await list.getAttribute("id")) ?? "");
    await expect(list.getByRole("button")).not.toHaveCount(0);
    await expectAxeAtAllWidths(page, "/customers/new with the referrer results");
    for (const width of SCROLL_CHECK_WIDTHS) {
      await page.setViewportSize({ width, height: 800 });
      const box = await list.boundingBox();
      expect(box && box.x >= -0.5 && box.x + box.width <= width + 0.5, `the result list is inside the viewport at ${width}`).toBe(true);
    }
    await expectNoHorizontalScroll(page);

    await list.getByRole("button").nth(1).click();
    await expect(input).toHaveValue(/^KH\d{5} — /);
    await expect(list).toHaveCount(0);
  });

  test("create form: a long label wraps in its chip and the 20 labels fit at 360, 768 and 1280", async ({ page }) => {
    await page.goto("/customers/new");
    await formLoaded(page);
    const input = page.getByRole("textbox", { name: "Thêm nhãn", exact: true });
    for (const tag of TAGS) {
      await input.fill(tag);
      await input.press("Enter");
    }
    await expect(page.getByRole("button", { name: /^Xóa nhãn / })).toHaveCount(TAGS.length);
    await expect(page.getByRole("button", { name: `Xóa nhãn ${LONG_TAG}`, exact: true })).toBeVisible();
    const remove = await page.getByRole("button", { name: "Xóa nhãn Nhãn 1", exact: true }).boundingBox();
    expect(remove && remove.width >= 24 && remove.height >= 24, "the chip remove button is at least 24 x 24 (WCAG 2.5.8)").toBe(true);
    await expectAccessibleAndFitting(page, "/customers/new with 20 labels");
  });

  test("the edit page shows the alert with 'Thử lại' when the customer does not load: no axe violations, no overflow", async ({ page }) => {
    await page.unrouteAll({ behavior: "ignoreErrors" });
    await stubApi(page, { detail: 500 });
    await page.goto(`/customers/${ID}/edit`);
    const alert = page.getByRole("alert").filter({ hasText: "Không tải được thông tin khách hàng." });
    await expect(alert).toBeVisible();
    await expect(alert.getByRole("button", { name: "Thử lại", exact: true })).toBeVisible();
    await expectAccessibleAndFitting(page, `/customers/${ID}/edit (error)`);
  });
});

test.describe("customers under reduced motion (T-265)", () => {
  test("no animation or transition in the list, the panel, its overlay and the form", async ({ page }) => {
    await withReducedMotion(page);
    await stubApi(page);
    const { dialog } = await openPanel(page);
    await expectNoMotion(dialog, "detail panel");
    await expectNoMotion(page.locator('[data-slot="dialog-overlay"]'), "panel overlay");
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expectNoMotion(listRegion(page), "customer table");

    await page.goto("/customers/new");
    await formLoaded(page);
    await expectNoMotion(page.locator("form").first(), "customer form");
  });
});
