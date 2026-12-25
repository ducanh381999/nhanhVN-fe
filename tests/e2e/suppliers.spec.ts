import { expect, test, type Locator, type Page, type Route } from "@playwright/test";
import { expectNoAxeViolations } from "./support/axe";
import { expectVisibleFocus } from "./support/focus";
import { SCROLL_CHECK_WIDTHS, expectNoHorizontalScroll } from "./support/layout";
import { expectNoMotion, withReducedMotion } from "./support/motion";
import type { SupplierDetail, SupplierListItem, SupplierListPage } from "../../src/features/suppliers/types";
import type {
  SelectableProduct,
  SupplierProductListItem,
  SupplierProductListPage,
} from "../../src/features/supplier-products/types";

/**
 * Supplier screens browser checks (T-268, REQ-007 v3 AC-007-15..20, -22..24, -26..28): SCR-020 the
 * supplier list "/products/suppliers", SCR-021 the create and edit pages "/products/suppliers/new" and
 * "/products/suppliers/{id}/edit", SCR-022 the supplier-product list "/products/supplier-products" and
 * SCR-023 the add page "/products/supplier-products/new".
 *
 * Two kinds of test, as in customers.spec.ts:
 *  - real stack: whatever data the test stack holds;
 *  - stubbed: EP-029..EP-039 answered from the typed data below, so the screens always show a full
 *    page (50 rows, long names, both statuses, empty and long notes, a selected-products table with
 *    several rows) and every message of VS-17 and VS-33 can be shown.
 *
 * Closes in the browser: BUG-017 (the supplier list widened the page at 360 px), BUG-018 (no focus ring
 * on the last Tab stop of the two date inputs) and the drawn ring of the menu items (O-39).
 */
const SUPPLIER_LIST = "Danh sách nhà cung cấp";
const LINK_LIST = "Danh sách sản phẩm nhà cung cấp";
const SELECTED = "Sản phẩm đã chọn";
const SUPPLIERS = "/products/suppliers";
const SUPPLIER_NEW = "/products/suppliers/new";
const LINKS = "/products/supplier-products";
const LINK_NEW = "/products/supplier-products/new";

// ---------------------------------------------------------------------------------------------
// Helpers (copied from customers.spec.ts: the shared support folder is not ours to edit)
// ---------------------------------------------------------------------------------------------

/** Waits for the running enter and exit animations of the page (a dialog fades in); skips endless ones. */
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

/** Scroll containers inside `root` that scroll sideways, apart from named regions (a table scrolls inside its own region by design). */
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

/** The dialog stays inside the viewport and nothing inside it scrolls sideways, at 360, 768 and 1280. */
async function expectDialogFits(page: Page, dialog: Locator, label: string): Promise<void> {
  for (const width of SCROLL_CHECK_WIDTHS) {
    await page.setViewportSize({ width, height: 800 });
    await expect
      .poll(() => dialog.evaluate((el) => el.scrollWidth - el.clientWidth), {
        message: `${label}: horizontal overflow (px) of the dialog at ${width}`,
      })
      .toBeLessThanOrEqual(0);
    const box = await dialog.boundingBox();
    if (!box) throw new Error(`${label}: dialog has no box at ${width}`);
    expect(box.x, `${label}: dialog starts inside the viewport at ${width}`).toBeGreaterThanOrEqual(-0.5);
    expect(box.x + box.width, `${label}: dialog ends inside the viewport at ${width}`).toBeLessThanOrEqual(width + 0.5);
    expect(box.y + box.height, `${label}: dialog ends inside the viewport height at ${width}`).toBeLessThanOrEqual(800.5);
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

/** Focuses `target` and requires a drawn indicator on it. */
async function expectFocusIndicatorAfterFocus(target: Locator, label: string): Promise<void> {
  await target.focus();
  await expectFocusIndicator(target, label);
}

/**
 * Sets the value past the browser's `maxlength` (what a paste or an autofill can do) and tells the
 * page by an `input` event, so the length messages of the form can be shown.
 */
async function setValue(page: Page, selector: string, value: string): Promise<void> {
  await page.locator(selector).evaluate((el, v) => {
    const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
    Object.getOwnPropertyDescriptor(proto, "value")?.set?.call(el, v);
    el.dispatchEvent(new Event("input", { bubbles: true }));
  }, value);
}

/** The ring is drawn (a 2 px box-shadow, as `focus-visible:ring-2` makes it) on the element that has keyboard focus now. */
async function expectDrawnRing(target: Locator, label: string): Promise<void> {
  const shadow = await target.evaluate((el) => getComputedStyle(el).boxShadow);
  expect(shadow, `${label}: no ring is drawn on the focused element`).not.toBe("none");
  expect(shadow, `${label}: the drawn ring is not 2 px wide`).toContain("2px");
}

// ---------------------------------------------------------------------------------------------
// Locators and page-state helpers
// ---------------------------------------------------------------------------------------------

const supplierRegion = (page: Page): Locator => page.getByRole("region", { name: SUPPLIER_LIST, exact: true });
const linkRegion = (page: Page): Locator => page.getByRole("region", { name: LINK_LIST, exact: true });
const selectedRegion = (page: Page): Locator => page.getByRole("region", { name: SELECTED, exact: true });
const selectedTable = (page: Page): Locator => page.getByRole("table", { name: SELECTED, exact: true });
const supplierRowTrigger = (page: Page, index: number): Locator =>
  supplierRegion(page).locator("tbody tr").nth(index).getByRole("button");
const linkRowTrigger = (page: Page, index: number): Locator =>
  linkRegion(page).locator("tbody tr").nth(index).getByRole("button", { name: /^Thao tác / });
const alertWith = (scope: Page | Locator, text: string): Locator => scope.getByRole("alert").filter({ hasText: text });

/** The supplier list has left its loading state: the filter bar is there and the loading table is gone. */
async function supplierListLoaded(page: Page): Promise<void> {
  await expect(
    page.getByRole("search", { name: "Bộ lọc nhà cung cấp", exact: true }),
    "Blocked: supplier list not shown (stack down or not logged in)",
  ).toBeVisible();
  await expect(page.getByRole("region", { name: `${SUPPLIER_LIST} (đang tải)`, exact: true })).toHaveCount(0);
}

async function linkListLoaded(page: Page): Promise<void> {
  await expect(
    page.getByRole("search", { name: "Bộ lọc sản phẩm nhà cung cấp", exact: true }),
    "Blocked: supplier-product list not shown (stack down or not logged in)",
  ).toBeVisible();
  await expect(page.getByRole("region", { name: `${LINK_LIST} (đang tải)`, exact: true })).toHaveCount(0);
}

async function supplierFormLoaded(page: Page): Promise<void> {
  await expect(
    page.locator("#sup-name"),
    "Blocked: supplier form not shown (stack down or not logged in)",
  ).toBeVisible();
}

async function linkFormLoaded(page: Page): Promise<void> {
  await expect(
    page.getByRole("combobox", { name: /^Nhà cung cấp/ }),
    "Blocked: supplier-product form not shown (stack down or not logged in)",
  ).toBeVisible();
}

/**
 * The options of one picker of the add page: the listbox its combobox controls (`aria-controls`; the list is
 * named by the same label as the combobox). The page holds other options that are not these: the native
 * `<option>`s of the shell's store select in the top bar count as role "option" too, and the first of them
 * is hidden, so an unscoped `getByRole("option")` never clicks.
 */
function pickerOptions(page: Page, label: "Nhà cung cấp" | "Sản phẩm"): Locator {
  return page.getByRole("listbox", { name: label, exact: true }).getByRole("option");
}

/** Opens the add page's supplier picker and takes the first option. */
async function chooseSupplier(page: Page): Promise<void> {
  const box = page.getByRole("combobox", { name: /^Nhà cung cấp/ });
  await box.click();
  await pickerOptions(page, "Nhà cung cấp").first().click();
  await expect(box, "the chosen supplier is shown in the picker").not.toHaveValue("");
}

/** Adds `count` products, each time taking the first option of the product picker. */
async function chooseProducts(page: Page, count: number): Promise<void> {
  const box = page.getByRole("combobox", { name: /^Sản phẩm/ });
  await expect(box).toBeEnabled();
  for (let i = 0; i < count; i++) {
    await box.click();
    await pickerOptions(page, "Sản phẩm").first().click();
    // Each chosen product adds a "Bỏ chọn" button (the empty row of the table would also count as a row).
    await expect(page.getByRole("button", { name: /^Bỏ chọn / })).toHaveCount(i + 1);
  }
}

/** Opens a menu from its trigger with the keyboard; returns the menu. The first item has focus. */
async function openMenuByKeyboard(page: Page, trigger: Locator): Promise<Locator> {
  await trigger.focus();
  await page.keyboard.press("Enter");
  const menu = page.getByRole("menu");
  await expect(menu).toBeVisible();
  await expect(menu.getByRole("menuitem").first(), "opening with the keyboard focuses the first item").toBeFocused();
  return menu;
}

/** The menu box lies inside the viewport of `width` x 800. */
async function expectMenuInViewport(menu: Locator, width: number): Promise<void> {
  await expect
    .poll(
      async () => {
        const box = await menu.boundingBox();
        return box ? box.x >= -0.5 && box.x + box.width <= width + 0.5 && box.y >= -0.5 && box.y + box.height <= 800.5 : false;
      },
      { message: `the menu is inside the viewport at ${width}` },
    )
    .toBe(true);
}

/**
 * Runs `check` on the menu of `trigger` at 360, 768 and 1280. Each width is set BEFORE the menu opens: an open
 * Radix menu keeps the place it opened at when the viewport changes (after a resize from 1280 to 360 it stays at
 * x 505 until it is reopened), so a menu measured after a resize would not show that width. The menu is closed
 * again, with focus back on the trigger, at the end of each width; the viewport stays at the last width.
 *
 * Focus stays on the menu button from one width to the next, and focusing an element that already has focus does
 * not scroll it into view. After the resize the button can lie outside the visible part of the table region (at 360
 * it sat at x 902 with `scrollLeft` 0), and Radix would then keep the menu attached to an off-screen button. A user
 * who tabs to the button gets it scrolled into view first, so the button is blurred and focused again here, and the
 * test requires that the browser revealed it. Playwright must not do that scrolling (no `scrollIntoViewIfNeeded`,
 * `hover` or manual `scrollLeft`): the test would then pass even if the browser did not reveal the button.
 */
async function checkMenuAtAllWidths(
  page: Page,
  trigger: Locator,
  check: (menu: Locator, width: number) => Promise<void>,
): Promise<void> {
  for (const width of SCROLL_CHECK_WIDTHS) {
    await page.setViewportSize({ width, height: 800 });
    await trigger.evaluate((el) => el.blur());
    await expect(trigger, `the menu button has lost focus at ${width}`).not.toBeFocused();
    await trigger.focus();
    await expect(trigger, `focus scrolls the menu button into view at ${width}`).toBeInViewport({ ratio: 0.99 });
    const menu = await openMenuByKeyboard(page, trigger);
    await check(menu, width);
    await page.keyboard.press("Escape");
    await expect(menu).toBeHidden();
    await expect(trigger, `focus returns to the menu button at ${width}`).toBeFocused();
  }
}

/** Activates a menu item with the keyboard; the dialog it opens is returned. */
async function activateItem(page: Page, item: Locator, dialogName: string): Promise<Locator> {
  await expect(item).toBeVisible();
  await expect(item).toBeEnabled();
  await item.focus();
  await expect(item).toBeFocused();
  await page.keyboard.press("Enter");
  const dialog = page.getByRole("dialog", { name: dialogName, exact: true });
  await expect(dialog).toBeVisible();
  await settled(page);
  return dialog;
}

// ---------------------------------------------------------------------------------------------
// Real stack
// ---------------------------------------------------------------------------------------------

test.describe("supplier screens on the real stack (T-268)", () => {
  test("supplier list: no axe violations, no page overflow, visible focus", async ({ page }) => {
    await page.goto(SUPPLIERS);
    await supplierListLoaded(page);
    await expectAccessibleAndFitting(page, SUPPLIERS);
    await page.setViewportSize({ width: 1280, height: 800 });
    await expectVisibleFocus(page, 120);
  });

  test("create page: no axe violations, no page overflow, visible focus", async ({ page }) => {
    await page.goto(SUPPLIER_NEW);
    await supplierFormLoaded(page);
    await expectAccessibleAndFitting(page, SUPPLIER_NEW);
    await page.setViewportSize({ width: 1280, height: 800 });
    await expectVisibleFocus(page, 100);
  });

  test("create page with an error shown: no axe violations and no page overflow", async ({ page }) => {
    await page.goto(SUPPLIER_NEW);
    await supplierFormLoaded(page);
    await page.getByRole("button", { name: "Lưu", exact: true }).click();
    await expect(page.getByText("Tên nhà cung cấp là bắt buộc (1-255 ký tự).", { exact: true })).toBeVisible();
    await expectAccessibleAndFitting(page, `${SUPPLIER_NEW} with an error`);
  });

  test("edit page of the first supplier: no axe violations, no page overflow, visible focus", async ({ page }) => {
    await page.goto(SUPPLIERS);
    await supplierListLoaded(page);
    const nameLink = supplierRegion(page).locator("tbody tr").first().getByRole("link");
    test.skip((await nameLink.count()) === 0, "the stack holds no supplier; the stubbed tests below measure the edit route");
    await nameLink.click();
    await expect(page).toHaveURL(/\/products\/suppliers\/[^/]+\/edit$/);
    await supplierFormLoaded(page);
    await expectAccessibleAndFitting(page, `${SUPPLIERS}/{id}/edit`);
    await page.setViewportSize({ width: 1280, height: 800 });
    await expectVisibleFocus(page, 120);
  });

  test("supplier-product list: no axe violations, no page overflow, visible focus", async ({ page }) => {
    await page.goto(LINKS);
    await linkListLoaded(page);
    await expectAccessibleAndFitting(page, LINKS);
    await page.setViewportSize({ width: 1280, height: 800 });
    await expectVisibleFocus(page, 120);
  });

  test("supplier-product add page: no axe violations, no page overflow, visible focus", async ({ page }) => {
    await page.goto(LINK_NEW);
    await linkFormLoaded(page);
    await expectAccessibleAndFitting(page, LINK_NEW);
    await page.setViewportSize({ width: 1280, height: 800 });
    await expectVisibleFocus(page, 100);
  });

  test("supplier-product add page with its errors shown: no axe violations and no page overflow", async ({ page }) => {
    await page.goto(LINK_NEW);
    await linkFormLoaded(page);
    await page.getByRole("button", { name: "Lưu", exact: true }).click();
    await expect(page.getByText("Vui lòng chọn nhà cung cấp.", { exact: true })).toBeVisible();
    await expect(page.getByText("Vui lòng chọn ít nhất một sản phẩm.", { exact: true })).toBeVisible();
    await expectAccessibleAndFitting(page, `${LINK_NEW} with its errors`);
  });
});

// ---------------------------------------------------------------------------------------------
// Stubbed data (EP-029..EP-039)
// ---------------------------------------------------------------------------------------------

const supplierId = (n: number): string => `0194c100-0000-7000-8000-${String(n).padStart(12, "0")}`;
const productId = (n: number): string => `0194c200-0000-7000-8000-${String(n).padStart(12, "0")}`;
const linkId = (n: number): string => `0194c300-0000-7000-8000-${String(n).padStart(12, "0")}`;
const SUPPLIER_ID = supplierId(1);
const AT = "2026-12-18T10:05:00Z";
const UNBROKEN = "X".repeat(60);
/** A long name with an unbroken token: the table cell must wrap it. */
const LONG_NAME = `Công ty trách nhiệm hữu hạn thương mại dịch vụ ${UNBROKEN}`;
/** A long name made of words: the confirmation sentence of a dialog wraps at the spaces. */
const LONG_WORDS =
  "Công ty trách nhiệm hữu hạn thương mại và dịch vụ vận tải quốc tế Bắc Nam Đông Tây Trung chi nhánh khu vực miền Nam số 3";
const LONG_CREATOR = "Nguyễn Thị Quản Trị Viên Hệ Thống Có Tên Rất Dài";
const LONG_NOTE = `Ghi chú dài ${"nội dung ghi chú rất dài ".repeat(20)}${UNBROKEN}`;
const TOTAL_COUNT = 137;

/** 50 rows, as a full page: odd rows are active, even rows inactive; some code, phone and note cells are empty. */
const SUPPLIER_ITEMS: SupplierListItem[] = Array.from({ length: 50 }, (_, i) => {
  const n = i + 1;
  return {
    id: supplierId(n),
    code: n % 5 === 0 ? null : `NCC${String(n).padStart(5, "0")}`,
    name: n === 1 ? LONG_NAME : n === 3 ? LONG_WORDS : `Nhà cung cấp số ${n}`,
    type: n % 2 ? "business" : "individual",
    phone: n % 3 === 0 ? null : `09${String(10000000 + n)}`,
    status: n % 2 ? "active" : "inactive",
    createdByName: n === 1 ? LONG_CREATOR : n % 4 ? "admin" : null,
    note: n === 1 ? LONG_NOTE : n % 4 === 0 ? "" : n % 2 ? `Ghi chú ${n}` : null,
    createdAt: AT,
  };
});
const SUPPLIER_PAGE: SupplierListPage = { items: SUPPLIER_ITEMS, page: 1, pageSize: 50, totalCount: TOTAL_COUNT };
/** A short page, so that one Tab walk covers the whole screen. */
const SUPPLIER_SMALL: SupplierListPage = { items: SUPPLIER_ITEMS.slice(0, 6), page: 1, pageSize: 50, totalCount: 6 };
/** The supplier picker (EP-029 with pageSize 20): the active suppliers only. */
const PICKER_PAGE: SupplierListPage = {
  items: SUPPLIER_ITEMS.filter((s) => s.status === "active").slice(0, 6),
  page: 1,
  pageSize: 20,
  totalCount: 6,
};

const NOTE_FULL = `${"Ghi chú dòng dài. ".repeat(100)}${UNBROKEN}`;
/** Every field set, long values included, so every field of the form shows a long value. */
const DETAIL: SupplierDetail = {
  id: SUPPLIER_ID,
  code: "NCC00001",
  name: LONG_NAME,
  type: "business",
  phone: "0912345678",
  status: "active",
  createdByName: LONG_CREATOR,
  note: NOTE_FULL.slice(0, 1990),
  createdAt: AT,
  updatedAt: AT,
  email: `nha.cung.cap.${"a".repeat(60)}@example.com`,
  address: `12 Đường ${UNBROKEN}, khu phố 3, ${"phường rất dài ".repeat(10)}`.slice(0, 250),
  taxNumber: "0312345678",
  idCardNumber: "038095123456",
  bankName: `Ngân hàng thương mại cổ phần ${UNBROKEN}`,
  bankBranch: `Chi nhánh ${UNBROKEN} khu vực phía Nam`,
  bankAccountNumber: "1".repeat(40),
  bankAccountHolder: LONG_NAME,
};

/** 50 supplier-product rows: a long supplier name and product name with an unbroken token on the first, empty optional cells on others. */
const LINK_ITEMS: SupplierProductListItem[] = Array.from({ length: 50 }, (_, i) => {
  const n = i + 1;
  return {
    id: linkId(n),
    supplierId: supplierId(1 + (n % 3)),
    supplierName: n === 1 ? LONG_NAME : n === 3 ? LONG_WORDS : `Nhà cung cấp số ${n}`,
    supplierCode: n % 4 ? `NCC${String(n).padStart(5, "0")}` : null,
    productId: productId(n),
    productCode: n === 1 ? `SP${"9".repeat(30)}` : `SP${String(n).padStart(6, "0")}`,
    productBarcode: n % 3 ? `89360${String(10000000 + n)}` : null,
    productName: n === 1 ? `Nước hoa ${UNBROKEN} dung tích lớn` : `Sản phẩm số ${n}`,
    createdAt: AT,
  };
});
const LINK_PAGE: SupplierProductListPage = { items: LINK_ITEMS, page: 1, pageSize: 50, totalCount: TOTAL_COUNT };
const LINK_SMALL: SupplierProductListPage = { items: LINK_ITEMS.slice(0, 6), page: 1, pageSize: 50, totalCount: 6 };

/** The products the add page can offer (EP-036): a long name with an unbroken token, some without a barcode. */
const SELECTABLE: SelectableProduct[] = Array.from({ length: 8 }, (_, i) => {
  const n = i + 1;
  return {
    id: productId(100 + n),
    code: n === 1 ? `SP${"8".repeat(30)}` : `SP${String(100 + n).padStart(6, "0")}`,
    barcode: n % 2 ? `89360${String(20000000 + n)}` : null,
    name: n === 1 ? `Nước hoa ${UNBROKEN} dung tích lớn` : `Sản phẩm có thể chọn số ${n}`,
  };
});

interface Problem {
  status: number;
  errors?: Record<string, string[]>;
  detail?: string;
}

/** What the stub answers; a test changes a field to change the next answer (the handlers read it on each request). */
interface StubState {
  /** The list answers (EP-029 list, EP-035) wait for this promise: a list that is still loading. */
  gate?: Promise<void>;
  suppliers: SupplierListPage | number;
  detail: SupplierDetail | number;
  /** EP-030 and EP-032: null answers success. */
  write: Problem | null;
  /** EP-033. */
  patch: Problem | null;
  /** EP-034: "empty" is a 204, "file" a CSV, a problem is its error. */
  exportAnswer: "empty" | "file" | Problem;
  links: SupplierProductListPage | number;
  /** EP-037. */
  createLinks: Problem | null;
  /** EP-038. */
  deleteLink: Problem | null;
  /** EP-039. */
  bulkDelete: Problem | null;
}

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
      "access-control-allow-methods": "GET, POST, PUT, PATCH, DELETE, OPTIONS",
    },
  });
  return true;
}

function corsHeaders(route: Route): Record<string, string> {
  const origin = route.request().headers()["origin"];
  return origin ? { "access-control-allow-origin": origin, "access-control-allow-credentials": "true" } : {};
}

async function fulfillJson(route: Route, body: unknown, status = 200): Promise<void> {
  await route.fulfill({ status, contentType: "application/json", headers: corsHeaders(route), body: JSON.stringify(body) });
}

async function fulfillProblem(route: Route, problem: Problem): Promise<void> {
  await route.fulfill({
    status: problem.status,
    contentType: "application/problem+json",
    headers: corsHeaders(route),
    body: JSON.stringify({
      type: "",
      title: "Error",
      status: problem.status,
      traceId: "e2e-trace",
      ...(problem.errors ? { errors: problem.errors } : {}),
      ...(problem.detail ? { detail: problem.detail } : {}),
    }),
  });
}

/** The success body, or the problem the test asked for. */
async function answer(route: Route, problem: Problem | null, body: unknown, status = 200): Promise<void> {
  if (problem) await fulfillProblem(route, problem);
  else await fulfillJson(route, body, status);
}

async function stubApi(page: Page, overrides: Partial<StubState> = {}): Promise<StubState> {
  const state: StubState = {
    suppliers: SUPPLIER_PAGE,
    detail: DETAIL,
    write: null,
    patch: null,
    exportAnswer: "empty",
    links: LINK_PAGE,
    createLinks: null,
    deleteLink: null,
    bulkDelete: null,
    ...overrides,
  };

  // EP-029: the list (pageSize 50) and the supplier picker (pageSize 20).
  await page.route(/\/api\/v1\/suppliers\/search(\?|$)/, async (route) => {
    if (await answerPreflight(route)) return;
    if (new URL(route.request().url()).searchParams.get("pageSize") === "20") {
      await fulfillJson(route, PICKER_PAGE);
      return;
    }
    if (state.gate) await state.gate;
    if (typeof state.suppliers === "number") await fulfillProblem(route, { status: state.suppliers });
    else await fulfillJson(route, state.suppliers);
  });
  // EP-034.
  await page.route(/\/api\/v1\/suppliers\/export(\?|$)/, async (route) => {
    if (await answerPreflight(route)) return;
    const a = state.exportAnswer;
    if (a === "empty") await route.fulfill({ status: 204, headers: corsHeaders(route) });
    else if (a === "file") await route.fulfill({ status: 200, contentType: "text/csv", headers: corsHeaders(route), body: "Mã,Tên\n" });
    else await fulfillProblem(route, a);
  });
  // EP-031 (GET) and EP-032 (PUT).
  await page.route(new RegExp(`/api/v1/suppliers/${SUPPLIER_ID}(\\?|$)`), async (route) => {
    if (await answerPreflight(route)) return;
    if (route.request().method() === "PUT") {
      await answer(route, state.write, typeof state.detail === "number" ? DETAIL : state.detail);
    } else if (typeof state.detail === "number") {
      await fulfillProblem(route, { status: state.detail });
    } else {
      await fulfillJson(route, state.detail);
    }
  });
  // EP-033.
  await page.route(/\/api\/v1\/suppliers\/[^/?]+\/status(\?|$)/, async (route) => {
    if (await answerPreflight(route)) return;
    await answer(route, state.patch, { ...DETAIL, status: "inactive" });
  });
  // EP-036.
  await page.route(/\/api\/v1\/suppliers\/[^/?]+\/selectable-products(\?|$)/, async (route) => {
    if (await answerPreflight(route)) return;
    await fulfillJson(route, { items: SELECTABLE });
  });
  // EP-030.
  await page.route(/\/api\/v1\/suppliers(\?|$)/, async (route) => {
    if (await answerPreflight(route)) return;
    await answer(route, state.write, DETAIL, 201);
  });
  // EP-035 (GET) and EP-037 (POST).
  await page.route(/\/api\/v1\/supplier-products(\?|$)/, async (route) => {
    if (await answerPreflight(route)) return;
    if (route.request().method() === "POST") {
      await answer(route, state.createLinks, { items: LINK_ITEMS.slice(0, 5) }, 201);
      return;
    }
    if (state.gate) await state.gate;
    if (typeof state.links === "number") await fulfillProblem(route, { status: state.links });
    else await fulfillJson(route, state.links);
  });
  // EP-039.
  await page.route(/\/api\/v1\/supplier-products\/bulk-delete(\?|$)/, async (route) => {
    if (await answerPreflight(route)) return;
    await answer(route, state.bulkDelete, { deletedCount: 50 });
  });
  // EP-038: the pattern must not match `/bulk-delete`.
  await page.route(/\/api\/v1\/supplier-products\/(?!bulk-delete)[^/?]+(\?|$)/, async (route) => {
    if (await answerPreflight(route)) return;
    if (state.deleteLink) await fulfillProblem(route, state.deleteLink);
    else await route.fulfill({ status: 204, headers: corsHeaders(route) });
  });
  return state;
}

// ---------------------------------------------------------------------------------------------
// Supplier list (SCR-020)
// ---------------------------------------------------------------------------------------------

test.describe("supplier list with stubbed data (T-268)", () => {
  let state: StubState;
  test.beforeEach(async ({ page }) => {
    state = await stubApi(page);
  });

  test("the full page: 50 rows, eight columns, the long name and note wrap or truncate; no axe violations, no page overflow", async ({ page }) => {
    await page.goto(SUPPLIERS);
    await supplierListLoaded(page);
    await expect(supplierRegion(page).locator("tbody tr")).toHaveCount(50);
    await expect(supplierRegion(page).getByRole("columnheader")).toHaveCount(8);
    await expect(supplierRegion(page)).toContainText(UNBROKEN);
    await expect(page.getByText(`1 - 50 / ${TOTAL_COUNT}`, { exact: true })).toBeVisible();
    // Both statuses are drawn, each with its name (the glyphs differ in shape, not only in colour).
    await expect(supplierRegion(page).getByRole("img", { name: "Đang giao dịch", exact: true })).toHaveCount(25);
    await expect(supplierRegion(page).getByRole("img", { name: "Ngừng giao dịch", exact: true })).toHaveCount(25);
    await expectAccessibleAndFitting(page, `${SUPPLIERS} (stubbed data)`);
  });

  test("BUG-017: at 360 the table scrolls inside its own region, the page does not scroll sideways, and the hidden header text stays in the region", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto(SUPPLIERS);
    await supplierListLoaded(page);
    const region = supplierRegion(page);
    await expect(region, "named list region").toBeAttached();
    await expect(region).toHaveAttribute("tabindex", "0");
    const measured = await region.evaluate((el) => {
      const hidden = el.querySelector<HTMLElement>("thead th:last-child .sr-only");
      const table = el.querySelector("table");
      return {
        inner: el.scrollWidth - el.clientWidth,
        page: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        position: getComputedStyle(el).position,
        hiddenFound: hidden !== null,
        hiddenContainer: hidden ? hidden.offsetParent === el : false,
        tableHidden: table ? table.classList.contains("sr-only") : true,
        headers: el.querySelectorAll("thead th").length,
      };
    });
    expect(measured.position, "the region is the containing block of the hidden header text").toBe("relative");
    expect(measured.hiddenFound, "the last header holds the hidden text 'Thao tác'").toBe(true);
    expect(measured.hiddenContainer, "the hidden header text is positioned against the region, so the region clips it").toBe(true);
    expect(measured.tableHidden, "the table itself is not sr-only").toBe(false);
    expect(measured.headers, "all eight columns stay").toBe(8);
    expect(measured.inner, "the table is wider than its region, so the region scrolls").toBeGreaterThan(0);
    expect(measured.page, "the page itself does not scroll sideways").toBeLessThanOrEqual(0);
    await expectNoHorizontalScroll(page);
  });

  test("Tab reaches the table region with a focus indicator", async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto(SUPPLIERS);
    await supplierListLoaded(page);
    const region = supplierRegion(page);
    await tabTo(page, region, 140, `the region "${SUPPLIER_LIST}"`);
    await expectFocusIndicator(region, `the region "${SUPPLIER_LIST}"`);
  });

  test("every Tab stop of a short list shows a visible focus indicator", async ({ page }) => {
    state.suppliers = SUPPLIER_SMALL;
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto(SUPPLIERS);
    await supplierListLoaded(page);
    await expect(supplierRegion(page).locator("tbody tr")).toHaveCount(6);
    await expectVisibleFocus(page, 100);
  });

  test("every Tab stop of the full list shows a visible focus indicator", async ({ page }) => {
    test.slow();
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto(SUPPLIERS);
    await supplierListLoaded(page);
    await expectVisibleFocus(page, 130);
  });

  test("BUG-018: every Tab stop of the two date inputs shows the ring, the calendar-icon stop included", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto(SUPPLIERS);
    await supplierListLoaded(page);

    /** Runs in the page: whether the date input is the focused element, how it matches, and how it looks. */
    type DateRead = { active: boolean; focus: boolean; within: boolean; look: string };
    const read = (): { from: DateRead; to: DateRead; activeId: string } => {
      const one = (id: string): DateRead => {
        const el = document.getElementById(id) as HTMLInputElement;
        // A CSS transition would still show the other state at the moment of the read.
        for (const animation of el.getAnimations()) {
          if (animation instanceof CSSTransition) animation.finish();
        }
        const s = getComputedStyle(el);
        return {
          active: document.activeElement === el,
          focus: el.matches(":focus"),
          within: el.matches(":focus-within"),
          look: [
            s.outlineStyle === "none" || parseFloat(s.outlineWidth) === 0 ? "none" : `${s.outlineColor} ${s.outlineWidth}`,
            s.boxShadow,
            s.borderTopColor,
          ].join(" | "),
        };
      };
      return { from: one("sf-from"), to: one("sf-to"), activeId: document.activeElement?.id ?? "" };
    };

    const stops: Record<"from" | "to", DateRead[]> = { from: [], to: [] };
    const blurred: Partial<Record<"from" | "to", DateRead>> = {};
    await page.locator("#sf-name").focus();
    for (let press = 0; press < 16; press++) {
      await page.keyboard.press("Tab");
      const now = await page.evaluate(read);
      for (const key of ["from", "to"] as const) {
        if (now[key].active) stops[key].push(now[key]);
        else if (stops[key].length > 0 && !blurred[key]) blurred[key] = now[key];
      }
      if (now.activeId === "sf-phone") break;
    }

    for (const [key, id] of [
      ["from", "sf-from"],
      ["to", "sf-to"],
    ] as const) {
      const own = blurred[key];
      expect(own, `Tab left #${id}`).toBeDefined();
      expect(stops[key].length, `#${id} has at least two Tab stops (its segments)`).toBeGreaterThanOrEqual(2);
      stops[key].forEach((stop, i) => {
        expect(stop.look, `#${id}: the look of Tab stop ${i + 1} differs from the blurred look (a ring is drawn)`).not.toBe(own!.look);
      });
      expect(
        stops[key].some((stop) => stop.within && !stop.focus),
        `#${id}: one Tab stop (the calendar icon) is matched by :focus-within but not by :focus, and still shows the ring`,
      ).toBe(true);
    }
  });

  test("each filter control is named by its visible label; clicking the label focuses a select", async ({ page }) => {
    await page.goto(SUPPLIERS);
    await supplierListLoaded(page);
    for (const [label, id] of [
      ["ID", "sf-code"],
      ["Nhà cung cấp", "sf-name"],
      ["Ngày từ", "sf-from"],
      ["Ngày đến", "sf-to"],
      ["Số điện thoại", "sf-phone"],
      ["Người tạo", "sf-by"],
      ["Loại", "sf-type"],
      ["Trạng thái", "sf-status"],
    ] as const) {
      const visibleLabel = page.locator(`label[for="${id}"]`);
      await expect(visibleLabel, `the visible label of #${id}`).toBeVisible();
      await expect(visibleLabel).toHaveText(label);
    }
    for (const [label, id] of [
      ["Loại", "sf-type"],
      ["Trạng thái", "sf-status"],
    ] as const) {
      await expect(page.getByRole("combobox", { name: label, exact: true })).toBeVisible();
      await page.locator(`label[for="${id}"]`).click();
      await expect(page.locator(`#${id}`)).toBeFocused();
    }
  });

  test("the row menu opens from the keyboard, moves with the arrow keys, draws the ring on each item and stays in the viewport", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto(SUPPLIERS);
    await supplierListLoaded(page);
    const trigger = supplierRowTrigger(page, 0);
    await expectFocusIndicatorAfterFocus(trigger, "the row menu button");
    const menu = await openMenuByKeyboard(page, trigger);
    const items = menu.getByRole("menuitem");
    await expect(items).toHaveCount(2);
    await expect(items.nth(0)).toHaveText("Sửa");
    await expect(items.nth(1)).toHaveText("Ngừng giao dịch");

    await expectDrawnRing(items.nth(0), "menu item Sửa");
    await page.keyboard.press("ArrowDown");
    await expect(items.nth(1)).toBeFocused();
    await expectDrawnRing(items.nth(1), "menu item Ngừng giao dịch");
    await page.keyboard.press("ArrowUp");
    await expect(items.nth(0)).toBeFocused();
    await page.keyboard.press("End");
    await expect(items.nth(1)).toBeFocused();
    await page.keyboard.press("Home");
    await expect(items.nth(0)).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(menu).toBeHidden();
    await expect(trigger, "focus returns to the menu button").toBeFocused();

    // Each width is set first and the menu is opened from the keyboard at that width, then measured and
    // checked with axe while it is open (a menu that was open during a resize would stay where it opened).
    await checkMenuAtAllWidths(page, trigger, async (opened, width) => {
      await expect(opened.getByRole("menuitem")).toHaveCount(2);
      await expectMenuInViewport(opened, width);
      await expectNoAxeViolations(page, `${SUPPLIERS} with the row menu open at ${width}px`);
    });
  });

  test("an inactive row offers 'Kích hoạt lại'; a failure shows under the menu button with an icon and words; no axe violations, no overflow", async ({
    page,
  }) => {
    state.patch = { status: 500 };
    await page.goto(SUPPLIERS);
    await supplierListLoaded(page);
    const trigger = supplierRowTrigger(page, 1);
    const menu = await openMenuByKeyboard(page, trigger);
    const reactivate = menu.getByRole("menuitem", { name: "Kích hoạt lại", exact: true });
    await expect(reactivate).toBeVisible();
    await reactivate.focus();
    await page.keyboard.press("Enter");
    const failure = alertWith(supplierRegion(page), "Không thể kích hoạt lại. Vui lòng thử lại.");
    await expect(failure).toBeVisible();
    await expect(failure.locator("svg")).toHaveCount(1);
    await expectAccessibleAndFitting(page, `${SUPPLIERS} with a reactivation failure`);
  });

  test("the deactivation dialog: opens from the keyboard, every failure sentence shows in its Alert; no axe violations, fits at 360, 768 and 1280", async ({
    page,
  }) => {
    test.slow();
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto(SUPPLIERS);
    await supplierListLoaded(page);
    // Row 3 has a long name made of words: the sentence of the dialog wraps at the spaces.
    const trigger = supplierRowTrigger(page, 2);
    const menu = await openMenuByKeyboard(page, trigger);
    const dialog = await activateItem(page, menu.getByRole("menuitem", { name: "Ngừng giao dịch", exact: true }), "Ngừng giao dịch");
    await expect(dialog.getByText(`Bạn có chắc muốn ngừng giao dịch với nhà cung cấp "${LONG_WORDS}"?`, { exact: true })).toBeVisible();
    await expect(dialog.getByRole("button", { name: "Huỷ", exact: true })).toBeVisible();
    await expectAxeAtAllWidths(page, `${SUPPLIERS} with the deactivation dialog`);
    await expectDialogFits(page, dialog, "deactivation dialog");

    for (const [status, message] of [
      [403, "Bạn không có quyền thực hiện thao tác này."],
      [404, "Nhà cung cấp không còn tồn tại. Vui lòng tải lại danh sách."],
      [500, "Không thể ngừng giao dịch. Vui lòng thử lại."],
    ] as const) {
      state.patch = { status };
      await page.setViewportSize({ width: 1280, height: 800 });
      await dialog.getByRole("button", { name: "Ngừng giao dịch", exact: true }).click();
      await expect(alertWith(dialog, message), `the ${status} answer shows its sentence`).toBeVisible();
      await expect(dialog, "the dialog stays open on a failure").toBeVisible();
      await expectAxeAtAllWidths(page, `${SUPPLIERS} with the deactivation dialog (${status})`);
      await expectDialogFits(page, dialog, `deactivation dialog (${status})`);
    }

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(trigger, "focus returns to the menu button").toBeFocused();
  });

  test("Tab stays inside the deactivation dialog and every stop shows a focus indicator", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto(SUPPLIERS);
    await supplierListLoaded(page);
    const menu = await openMenuByKeyboard(page, supplierRowTrigger(page, 0));
    const dialog = await activateItem(page, menu.getByRole("menuitem", { name: "Ngừng giao dịch", exact: true }), "Ngừng giao dịch");
    await expectVisibleFocus(page, 6);
    expect(await dialog.evaluate((el) => el.contains(document.activeElement)), "focus stays in the dialog after 6 Tab stops").toBe(true);
  });

  test("BUG-027 (P-1): a supplier name of 60 unbroken characters stays inside the deactivation dialog at 360, 768 and 1280", async ({
    page,
  }) => {
    test.slow();
    // One supplier whose whole name is 60 characters with no space: the sentence of the dialog has no break point of its own.
    state.suppliers = { items: [{ ...SUPPLIER_ITEMS[0], name: UNBROKEN }], page: 1, pageSize: 50, totalCount: 1 };
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto(SUPPLIERS);
    await supplierListLoaded(page);
    const menu = await openMenuByKeyboard(page, supplierRowTrigger(page, 0));
    const dialog = await activateItem(page, menu.getByRole("menuitem", { name: "Ngừng giao dịch", exact: true }), "Ngừng giao dịch");
    const sentence = dialog.getByText(`Bạn có chắc muốn ngừng giao dịch với nhà cung cấp "${UNBROKEN}"?`, { exact: true });
    await expect(sentence).toBeVisible();
    await expectDialogFits(page, dialog, "deactivation dialog with an unbroken 60-character name");
    for (const width of SCROLL_CHECK_WIDTHS) {
      await page.setViewportSize({ width, height: 800 });
      await expect
        .poll(
          async () => {
            const [s, d] = await Promise.all([sentence.boundingBox(), dialog.boundingBox()]);
            return s && d ? s.x >= d.x - 0.5 && s.x + s.width <= d.x + d.width + 0.5 : false;
          },
          { message: `the sentence lies inside the dialog at ${width}` },
        )
        .toBe(true);
    }
    await expectAxeAtAllWidths(page, `${SUPPLIERS} with the deactivation dialog and an unbroken 60-character name`);
  });

  test("the export answers: nothing to export is a status line, an error is an Alert, the limit sentence is shown; no axe violations, no overflow", async ({
    page,
  }) => {
    await page.goto(SUPPLIERS);
    await supplierListLoaded(page);
    const exportButton = page.getByRole("button", { name: "Xuất dữ liệu", exact: true });

    await exportButton.click();
    const info = page.getByRole("status").filter({ hasText: "Không có dữ liệu để xuất" });
    await expect(info).toBeVisible();
    await expectAccessibleAndFitting(page, `${SUPPLIERS} with the export status`);

    state.exportAnswer = { status: 500 };
    await exportButton.click();
    await expect(alertWith(page, "Không thể xuất dữ liệu. Vui lòng thử lại.")).toBeVisible();
    await expectAccessibleAndFitting(page, `${SUPPLIERS} with the export error`);

    const limit = "Số dòng cần xuất (6120) vượt quá giới hạn 5.000. Vui lòng lọc bớt.";
    state.exportAnswer = { status: 422, detail: limit };
    await exportButton.click();
    await expect(alertWith(page, limit)).toBeVisible();
    await expectAccessibleAndFitting(page, `${SUPPLIERS} with the export limit`);
  });

  test("a loading list shows the named loading table with skeleton rows: no axe violations, no overflow", async ({ page }) => {
    let release!: () => void;
    state.gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    await page.goto(SUPPLIERS);
    const loading = page.getByRole("region", { name: `${SUPPLIER_LIST} (đang tải)`, exact: true });
    await expect(loading).toBeVisible();
    await expect(loading.locator("tbody tr")).toHaveCount(5);
    await expect(loading.getByRole("columnheader")).toHaveCount(8);
    await expectAccessibleAndFitting(page, `${SUPPLIERS} loading`);
    release();
    await expect(supplierRegion(page).locator("tbody tr")).toHaveCount(50);
  });

  test("an empty list shows the empty state: no axe violations, no overflow", async ({ page }) => {
    state.suppliers = { items: [], page: 1, pageSize: 50, totalCount: 0 };
    await page.goto(SUPPLIERS);
    await supplierListLoaded(page);
    await expect(page.getByText("Không tìm thấy nhà cung cấp", { exact: true })).toBeVisible();
    await expect(page.getByRole("table")).toHaveCount(0);
    await expectAccessibleAndFitting(page, `${SUPPLIERS} (empty)`);
  });

  test("a failed load shows the alert with 'Thử lại': no axe violations, no overflow", async ({ page }) => {
    state.suppliers = 500;
    await page.goto(SUPPLIERS);
    const alert = alertWith(page, "Không tải được danh sách nhà cung cấp.");
    await expect(alert).toBeVisible();
    await expect(alert.getByRole("button", { name: "Thử lại", exact: true })).toBeVisible();
    await expect(alert).toContainText("Trace: e2e-trace");
    await expectAccessibleAndFitting(page, `${SUPPLIERS} (error)`);
  });
});

// ---------------------------------------------------------------------------------------------
// Supplier form (SCR-021)
// ---------------------------------------------------------------------------------------------

/** The messages of round one (VS-17), by field id; the name is left empty. */
const ROUND_ONE: [string, string][] = [
  ["sup-name", "Tên nhà cung cấp là bắt buộc (1-255 ký tự)."],
  ["sup-code", "Mã chỉ gồm chữ, số, dấu chấm, gạch dưới, gạch ngang (tối đa 50 ký tự)."],
  ["sup-phone", "Số điện thoại phải gồm 10 chữ số, bắt đầu bằng 0."],
  ["sup-email", "Email không hợp lệ."],
  ["sup-address", "Địa chỉ không được vượt quá 255 ký tự."],
  ["sup-taxNumber", "Mã số thuế phải gồm 10 hoặc 13 chữ số."],
  ["sup-idCardNumber", "CMND/CCCD phải gồm 9 hoặc 12 chữ số."],
  ["sup-bankName", "Ngân hàng không được vượt quá 255 ký tự."],
  ["sup-bankBranch", "Chi nhánh không được vượt quá 255 ký tự."],
  ["sup-bankAccountNumber", "Số tài khoản chỉ gồm chữ số (tối đa 255 ký tự)."],
  ["sup-bankAccountHolder", "Chủ tài khoản không được vượt quá 255 ký tự."],
  ["sup-note", "Ghi chú không được vượt quá 2000 ký tự."],
];
/** The two messages of round two: the name and the email are now too long instead of empty or malformed. */
const ROUND_TWO: [string, string][] = [
  ["sup-name", "Tên không được vượt quá 255 ký tự."],
  ["sup-email", "Email không được vượt quá 255 ký tự."],
];

async function expectFieldMessages(page: Page, messages: [string, string][]): Promise<void> {
  for (const [id, message] of messages) {
    await expect(page.getByText(message, { exact: true }), `the message of #${id}`).toBeVisible();
    const field = page.locator(`#${id}`);
    await expect(field, `#${id} is invalid`).toHaveAttribute("aria-invalid", "true");
    await expect(field, `#${id} is described by its message`).toHaveAccessibleDescription(message);
  }
}

test.describe("supplier form with stubbed data (T-268)", () => {
  let state: StubState;
  test.beforeEach(async ({ page }) => {
    state = await stubApi(page);
  });

  test("create page: two cards side by side from 1024, every field named by its label, no axe violations, no overflow", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto(SUPPLIER_NEW);
    await supplierFormLoaded(page);
    for (const [label, id] of [
      ["Trạng thái", "sup-status"],
      ["Loại", "sup-type"],
    ] as const) {
      await expect(page.getByRole("combobox", { name: label, exact: true })).toBeVisible();
      await page.locator(`label[for="${id}"]`).click();
      await expect(page.locator(`#${id}`)).toBeFocused();
    }
    await expect(page.getByRole("textbox", { name: "Ghi chú", exact: true })).toBeVisible();

    const place = async () => ({
      left: await page.locator("#sup-name").boundingBox(),
      right: await page.locator("#sup-bankName").boundingBox(),
    });
    const wide = await place();
    expect(wide.left && wide.right && wide.right.x >= wide.left.x + wide.left.width - 1, "at 1280 the payment card is right of the information card").toBe(true);
    await page.setViewportSize({ width: 768, height: 800 });
    await expect
      .poll(
        async () => {
          const p = await place();
          return p.left && p.right ? p.right.y > p.left.y + p.left.height : false;
        },
        { message: "at 768 the payment card is below the information card" },
      )
      .toBe(true);
    await expectAccessibleAndFitting(page, `${SUPPLIER_NEW} (stubbed data)`);
  });

  test("create page: every field message of the form shows, linked to its field, in two rounds; no axe violations, no overflow", async ({ page }) => {
    test.slow();
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto(SUPPLIER_NEW);
    await supplierFormLoaded(page);

    // The short wrong values are typed; the long ones are set past the browser's maxlength.
    await page.locator("#sup-code").fill("a b");
    await page.locator("#sup-phone").fill("123");
    await page.locator("#sup-email").fill("user@");
    await setValue(page, "#sup-address", "a".repeat(256));
    await page.locator("#sup-taxNumber").fill("12345");
    await page.locator("#sup-idCardNumber").fill("1234");
    await setValue(page, "#sup-bankName", "b".repeat(256));
    await setValue(page, "#sup-bankBranch", "c".repeat(256));
    await page.locator("#sup-bankAccountNumber").fill("12ab");
    await setValue(page, "#sup-bankAccountHolder", "h".repeat(256));
    await setValue(page, "#sup-note", "n".repeat(2001));
    await page.getByRole("button", { name: "Lưu", exact: true }).click();
    await expectFieldMessages(page, ROUND_ONE);
    await expectAccessibleAndFitting(page, `${SUPPLIER_NEW} with every message (round one)`);

    await page.setViewportSize({ width: 1280, height: 800 });
    await setValue(page, "#sup-name", "N".repeat(256));
    await setValue(page, "#sup-email", `${"e".repeat(250)}@example.com`);
    await page.getByRole("button", { name: "Lưu", exact: true }).click();
    await expectFieldMessages(page, ROUND_TWO);
    await expectAccessibleAndFitting(page, `${SUPPLIER_NEW} with the length messages (round two)`);
  });

  test("create page: the server's messages for the two selects and a failure of the save show; no axe violations, no overflow", async ({ page }) => {
    await page.goto(SUPPLIER_NEW);
    await supplierFormLoaded(page);
    await page.locator("#sup-name").fill("Nhà cung cấp mới");

    state.write = { status: 400, errors: { status: ["Trạng thái không hợp lệ."], type: ["Loại không hợp lệ."] } };
    await page.getByRole("button", { name: "Lưu", exact: true }).click();
    for (const [id, message] of [
      ["sup-status", "Trạng thái không hợp lệ."],
      ["sup-type", "Loại không hợp lệ."],
    ] as const) {
      await expect(page.getByText(message, { exact: true })).toBeVisible();
      await expect(page.locator(`#${id}`)).toHaveAttribute("aria-invalid", "true");
      await expect(page.locator(`#${id}`)).toHaveAccessibleDescription(message);
    }
    await expectAccessibleAndFitting(page, `${SUPPLIER_NEW} with the server's select messages`);

    state.write = { status: 500 };
    await page.getByRole("button", { name: "Lưu", exact: true }).click();
    await expect(alertWith(page, "Không thể lưu nhà cung cấp. Vui lòng thử lại.")).toBeVisible();
    await expect(page.locator("#sup-name"), "the data stays after a failure").toHaveValue("Nhà cung cấp mới");
    await expectAccessibleAndFitting(page, `${SUPPLIER_NEW} with a failed save`);
  });

  test("edit page: values and long values shown, no axe violations, no overflow, every Tab stop has a focus indicator", async ({ page }) => {
    test.slow();
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto(`${SUPPLIERS}/${SUPPLIER_ID}/edit`);
    await supplierFormLoaded(page);
    await expect(page.locator("#sup-name")).toHaveValue(LONG_NAME);
    await expect(page.locator("#sup-note")).toHaveValue(DETAIL.note ?? "");
    await expect(page.locator("#sup-status")).toHaveValue("active");
    await expect(page.locator("#sup-type")).toHaveValue("business");
    await expectAccessibleAndFitting(page, `${SUPPLIERS}/${SUPPLIER_ID}/edit (stubbed data)`);
    await page.setViewportSize({ width: 1280, height: 800 });
    await expectVisibleFocus(page, 150);
  });

  test("edit page: a failed save keeps the long values and shows the Alert; no axe violations, no overflow", async ({ page }) => {
    state.write = { status: 500 };
    await page.goto(`${SUPPLIERS}/${SUPPLIER_ID}/edit`);
    await supplierFormLoaded(page);
    await page.getByRole("button", { name: "Lưu", exact: true }).click();
    await expect(alertWith(page, "Không thể lưu nhà cung cấp. Vui lòng thử lại.")).toBeVisible();
    await expect(page.locator("#sup-name")).toHaveValue(LONG_NAME);
    await expectAccessibleAndFitting(page, `${SUPPLIERS}/${SUPPLIER_ID}/edit with a failed save`);
  });

  for (const status of [404, 500]) {
    test(`edit page: a ${status} answer shows the Alert${status === 500 ? " with 'Thử lại'" : " without a retry button"}; no axe violations, no overflow`, async ({
      page,
    }) => {
      state.detail = status;
      await page.goto(`${SUPPLIERS}/${SUPPLIER_ID}/edit`);
      const text = status === 404 ? "Không tìm thấy nhà cung cấp." : "Không tải được thông tin nhà cung cấp.";
      const alert = alertWith(page, text);
      await expect(alert).toBeVisible();
      await expect(alert.getByRole("button", { name: "Thử lại", exact: true })).toHaveCount(status === 500 ? 1 : 0);
      await expectAccessibleAndFitting(page, `${SUPPLIERS}/${SUPPLIER_ID}/edit (${status})`);
    });
  }
});

// ---------------------------------------------------------------------------------------------
// Supplier-product list (SCR-022)
// ---------------------------------------------------------------------------------------------

test.describe("supplier-product list with stubbed data (T-268)", () => {
  let state: StubState;
  test.beforeEach(async ({ page }) => {
    state = await stubApi(page);
  });

  test("the full page: 50 rows, nine header cells, long names wrap; no axe violations, no page overflow", async ({ page }) => {
    await page.goto(LINKS);
    await linkListLoaded(page);
    await expect(linkRegion(page).locator("tbody tr")).toHaveCount(50);
    await expect(linkRegion(page).getByRole("columnheader")).toHaveCount(9);
    await expect(linkRegion(page)).toContainText(UNBROKEN);
    await expect(page.getByText(`1 - 50 / ${TOTAL_COUNT}`, { exact: true })).toBeVisible();
    await expect(page.getByRole("checkbox", { name: "Lặp", exact: true })).toBeVisible();
    await expect(page.getByRole("checkbox", { name: "SP Cha", exact: true })).toBeVisible();
    await expectAccessibleAndFitting(page, `${LINKS} (stubbed data)`);
  });

  test("at 360 the table scrolls inside its own region, the page does not, and Tab reaches the region with a focus indicator", async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto(LINKS);
    await linkListLoaded(page);
    const region = linkRegion(page);
    await expect(region).toHaveAttribute("tabindex", "0");
    const measured = await region.evaluate((el) => ({
      inner: el.scrollWidth - el.clientWidth,
      page: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      position: getComputedStyle(el).position,
    }));
    expect(measured.position).toBe("relative");
    expect(measured.inner, "the table is wider than its region, so the region scrolls").toBeGreaterThan(0);
    expect(measured.page, "the page itself does not scroll sideways").toBeLessThanOrEqual(0);
    await tabTo(page, region, 140, `the region "${LINK_LIST}"`);
    await expectFocusIndicator(region, `the region "${LINK_LIST}"`);
  });

  test("every Tab stop of a short list shows a visible focus indicator", async ({ page }) => {
    state.links = LINK_SMALL;
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto(LINKS);
    await linkListLoaded(page);
    await expect(linkRegion(page).locator("tbody tr")).toHaveCount(6);
    await expectVisibleFocus(page, 100);
  });

  test("every Tab stop of the full list shows a visible focus indicator", async ({ page }) => {
    test.slow();
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto(LINKS);
    await linkListLoaded(page);
    await expectVisibleFocus(page, 130);
  });

  test("a ticked row is tinted and named; the row menu opens from the keyboard and draws the ring; 'Xóa' opens the dialog with its failure sentences", async ({
    page,
  }) => {
    test.slow();
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto(LINKS);
    await linkListLoaded(page);

    const row = linkRegion(page).locator("tbody tr").nth(2);
    const tick = row.getByRole("checkbox");
    await tick.check();
    await expect(row).toHaveAttribute("data-selected", "true");
    await tick.uncheck();
    await expect(row).not.toHaveAttribute("data-selected", "true");

    const trigger = linkRowTrigger(page, 2);
    const menu = await openMenuByKeyboard(page, trigger);
    const remove = menu.getByRole("menuitem", { name: "Xóa", exact: true });
    await expect(remove).toBeFocused();
    await expectDrawnRing(remove, "menu item Xóa");
    await page.keyboard.press("Escape");
    await expect(menu).toBeHidden();
    // Each width is set first and the menu opened at that width (see checkMenuAtAllWidths), then axe runs on it.
    await checkMenuAtAllWidths(page, trigger, async (opened, width) => {
      await expectMenuInViewport(opened, width);
      await expectNoAxeViolations(page, `${LINKS} with the row menu open at ${width}px`);
    });
    await page.setViewportSize({ width: 1280, height: 800 });
    await openMenuByKeyboard(page, trigger);

    const dialog = await activateItem(page, remove, "Xóa sản phẩm nhà cung cấp");
    const code = LINK_ITEMS[2].productCode;
    await expect(
      dialog.getByText(`Bạn có chắc muốn xóa sản phẩm "${code}" khỏi nhà cung cấp "${LONG_WORDS}"?`, { exact: true }),
    ).toBeVisible();
    await expectAxeAtAllWidths(page, `${LINKS} with the delete dialog`);
    await expectDialogFits(page, dialog, "delete dialog");

    for (const [status, message] of [
      [404, "Dòng này không còn tồn tại. Vui lòng tải lại danh sách."],
      [500, "Không thể xóa. Vui lòng thử lại."],
    ] as const) {
      state.deleteLink = { status };
      await page.setViewportSize({ width: 1280, height: 800 });
      await dialog.getByRole("button", { name: "Xóa", exact: true }).click();
      await expect(alertWith(dialog, message), `the ${status} answer shows its sentence`).toBeVisible();
      await expectAxeAtAllWidths(page, `${LINKS} with the delete dialog (${status})`);
      await expectDialogFits(page, dialog, `delete dialog (${status})`);
    }

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(trigger, "focus returns to the menu button").toBeFocused();
  });

  test("the bulk menu: disabled with nothing ticked, then the count in the dialog and its failure sentence; no axe violations, fits", async ({ page }) => {
    test.slow();
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto(LINKS);
    await linkListLoaded(page);

    const bulk = page.getByRole("button", { name: "Thao tác", exact: true });
    await bulk.focus();
    await page.keyboard.press("Enter");
    const disabledItem = page.getByRole("menuitem", { name: "Xóa các dòng đã chọn", exact: true });
    await expect(disabledItem).toBeVisible();
    await expect(disabledItem).toBeDisabled();
    await page.keyboard.press("Escape");
    await expect(disabledItem).toBeHidden();

    await page.getByRole("checkbox", { name: "Chọn tất cả", exact: true }).check();
    await expect(linkRegion(page).locator('tbody tr[data-selected="true"]')).toHaveCount(50);
    await expectAccessibleAndFitting(page, `${LINKS} with every row ticked`);

    await page.setViewportSize({ width: 1280, height: 800 });
    await bulk.focus();
    await page.keyboard.press("Enter");
    const dialog = await activateItem(page, page.getByRole("menuitem", { name: "Xóa các dòng đã chọn", exact: true }), "Xóa các dòng đã chọn");
    await expect(dialog.getByText("Bạn có chắc muốn xóa 50 dòng đã chọn?", { exact: true })).toBeVisible();
    await expectAxeAtAllWidths(page, `${LINKS} with the bulk delete dialog`);
    await expectDialogFits(page, dialog, "bulk delete dialog");

    state.bulkDelete = { status: 500 };
    await page.setViewportSize({ width: 1280, height: 800 });
    await dialog.getByRole("button", { name: "Xóa", exact: true }).click();
    await expect(alertWith(dialog, "Không thể xóa. Vui lòng thử lại.")).toBeVisible();
    await expectAxeAtAllWidths(page, `${LINKS} with the bulk delete failure`);
    await expectDialogFits(page, dialog, "bulk delete dialog (failure)");
  });

  test("a loading list shows the named loading table with skeleton rows: no axe violations, no overflow", async ({ page }) => {
    let release!: () => void;
    state.gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    await page.goto(LINKS);
    const loading = page.getByRole("region", { name: `${LINK_LIST} (đang tải)`, exact: true });
    await expect(loading).toBeVisible();
    await expect(loading.locator("tbody tr")).toHaveCount(5);
    await expect(loading.getByRole("columnheader")).toHaveCount(9);
    await expectAccessibleAndFitting(page, `${LINKS} loading`);
    release();
    await expect(linkRegion(page).locator("tbody tr")).toHaveCount(50);
  });

  test("an empty list shows the empty state: no axe violations, no overflow", async ({ page }) => {
    state.links = { items: [], page: 1, pageSize: 50, totalCount: 0 };
    await page.goto(LINKS);
    await linkListLoaded(page);
    await expect(page.getByText("Không tìm thấy sản phẩm nhà cung cấp", { exact: true })).toBeVisible();
    await expect(page.getByRole("table")).toHaveCount(0);
    await expectAccessibleAndFitting(page, `${LINKS} (empty)`);
  });

  test("a failed load shows the alert with 'Thử lại': no axe violations, no overflow", async ({ page }) => {
    state.links = 500;
    await page.goto(LINKS);
    const alert = alertWith(page, "Không tải được danh sách sản phẩm nhà cung cấp.");
    await expect(alert).toBeVisible();
    await expect(alert.getByRole("button", { name: "Thử lại", exact: true })).toBeVisible();
    await expect(alert).toContainText("Trace: e2e-trace");
    await expectAccessibleAndFitting(page, `${LINKS} (error)`);
  });
});

// ---------------------------------------------------------------------------------------------
// Supplier-product add page (SCR-023)
// ---------------------------------------------------------------------------------------------

test.describe("supplier-product add page with stubbed data (T-268)", () => {
  let state: StubState;
  test.beforeEach(async ({ page }) => {
    state = await stubApi(page);
  });

  test("the empty page: the named, focusable selected-products region with its empty row; no axe violations, no overflow", async ({ page }) => {
    await page.goto(LINK_NEW);
    await linkFormLoaded(page);
    const region = selectedRegion(page);
    await expect(region).toHaveAttribute("tabindex", "0");
    await expect(region).toContainText("Chưa chọn sản phẩm nào");
    await expect(region.getByRole("columnheader")).toHaveCount(3);
    await expect(page.getByRole("combobox", { name: /^Sản phẩm/ })).toBeDisabled();
    await expect(page.getByRole("radio", { name: "Tiếp tục thêm", exact: true })).toBeChecked();
    await expectAccessibleAndFitting(page, `${LINK_NEW} (empty)`);
  });

  test("an empty submit shows both messages, the product one as the table's description; no axe violations, no overflow", async ({ page }) => {
    await page.goto(LINK_NEW);
    await linkFormLoaded(page);
    await page.getByRole("button", { name: "Lưu", exact: true }).click();
    await expect(page.getByText("Vui lòng chọn nhà cung cấp.", { exact: true })).toBeVisible();
    await expect(page.getByText("Vui lòng chọn ít nhất một sản phẩm.", { exact: true })).toBeVisible();
    await expect(page.getByRole("combobox", { name: /^Nhà cung cấp/ })).toHaveAttribute("aria-invalid", "true");
    await expect(selectedTable(page)).toHaveAccessibleDescription("Vui lòng chọn ít nhất một sản phẩm.");
    await expectAccessibleAndFitting(page, `${LINK_NEW} with its errors`);
  });

  test("with a supplier and five products: rows wrap, each has a named remove button; no axe violations, no overflow; Tab reaches the region", async ({
    page,
  }) => {
    test.slow();
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto(LINK_NEW);
    await linkFormLoaded(page);
    await chooseSupplier(page);
    await chooseProducts(page, 5);
    await expect(selectedTable(page).locator("tbody tr")).toHaveCount(5);
    await expect(selectedRegion(page)).toContainText(UNBROKEN);
    await expect(page.getByRole("button", { name: /^Bỏ chọn /, })).toHaveCount(5);
    const remove = await page.getByRole("button", { name: `Bỏ chọn ${SELECTABLE[1].code}`, exact: true }).boundingBox();
    expect(remove && remove.width >= 24 && remove.height >= 24, "the remove button is at least 24 x 24 (WCAG 2.5.8)").toBe(true);
    await expectAccessibleAndFitting(page, `${LINK_NEW} with five products`);

    await page.setViewportSize({ width: 360, height: 800 });
    await tabTo(page, selectedRegion(page), 140, `the region "${SELECTED}"`);
    await expectFocusIndicator(selectedRegion(page), `the region "${SELECTED}"`);

    await page.setViewportSize({ width: 1280, height: 800 });
    await expectVisibleFocus(page, 110);
  });

  test("a conflict (409) tints the row and shows the sentence as the table's description; a 400 shows next to the supplier; a 500 shows the Alert; no axe violations, no overflow", async ({
    page,
  }) => {
    test.slow();
    await page.goto(LINK_NEW);
    await linkFormLoaded(page);
    await chooseSupplier(page);
    await chooseProducts(page, 3);

    const first = SELECTABLE[0].code;
    const conflict = `Sản phẩm ${first} đã được liên kết với nhà cung cấp này.`;
    state.createLinks = { status: 409, errors: { productIds: [conflict] } };
    await page.getByRole("button", { name: "Lưu", exact: true }).click();
    await expect(page.getByText(conflict, { exact: true })).toBeVisible();
    await expect(selectedTable(page)).toHaveAccessibleDescription(conflict);
    await expect(selectedTable(page).locator("tbody tr").first()).toHaveAttribute("data-conflict", "true");
    await expect(selectedTable(page).locator("tbody tr").nth(1)).not.toHaveAttribute("data-conflict", "true");
    await expectAccessibleAndFitting(page, `${LINK_NEW} with a conflict`);

    state.createLinks = { status: 400, errors: { supplierId: ["Nhà cung cấp đã ngừng giao dịch."] } };
    await page.getByRole("button", { name: "Lưu", exact: true }).click();
    await expect(page.getByText("Nhà cung cấp đã ngừng giao dịch.", { exact: true })).toBeVisible();
    await expectAccessibleAndFitting(page, `${LINK_NEW} with a supplier message`);

    state.createLinks = { status: 500 };
    await page.getByRole("button", { name: "Lưu", exact: true }).click();
    await expect(alertWith(page, "Không thể lưu. Vui lòng thử lại.")).toBeVisible();
    await expect(selectedTable(page).locator("tbody tr")).toHaveCount(3);
    await expectAccessibleAndFitting(page, `${LINK_NEW} with a failed save`);
  });

  test("a save ('Tiếp tục thêm') shows the success Alert with the long supplier name wrapped and empties the table; no axe violations, no overflow", async ({
    page,
  }) => {
    await page.goto(LINK_NEW);
    await linkFormLoaded(page);
    await chooseSupplier(page);
    await chooseProducts(page, 5);
    await page.getByRole("button", { name: "Lưu", exact: true }).click();
    const success = page.getByRole("status").filter({ hasText: "Đã lưu 5 sản phẩm cho nhà cung cấp" });
    await expect(success).toBeVisible();
    await expect(success).toContainText(UNBROKEN);
    await expect(selectedRegion(page)).toContainText("Chưa chọn sản phẩm nào");
    await expectAccessibleAndFitting(page, `${LINK_NEW} after a save`);
  });

  test("changing the supplier asks first in the shared dialog: no axe violations, fits at 360, 768 and 1280", async ({ page }) => {
    test.slow();
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto(LINK_NEW);
    await linkFormLoaded(page);
    await chooseSupplier(page);
    await chooseProducts(page, 2);

    const box = page.getByRole("combobox", { name: /^Nhà cung cấp/ });
    await box.click();
    await pickerOptions(page, "Nhà cung cấp").nth(1).click();
    const dialog = page.getByRole("dialog", { name: "Đổi nhà cung cấp", exact: true });
    await expect(dialog).toBeVisible();
    await settled(page);
    await expect(dialog.getByText("Đổi nhà cung cấp sẽ xóa danh sách sản phẩm đã chọn. Bạn có muốn tiếp tục?", { exact: true })).toBeVisible();
    await expectAxeAtAllWidths(page, `${LINK_NEW} with the supplier-change dialog`);
    await expectDialogFits(page, dialog, "supplier-change dialog");
    await page.setViewportSize({ width: 1280, height: 800 });
    await dialog.getByRole("button", { name: "Huỷ", exact: true }).click();
    await expect(dialog).toBeHidden();
    await expect(selectedTable(page).locator("tbody tr")).toHaveCount(2);
  });
});

// ---------------------------------------------------------------------------------------------
// Reduced motion
// ---------------------------------------------------------------------------------------------

test.describe("supplier screens under reduced motion (T-268)", () => {
  test("no animation or transition in the list, its menu, its dialog and overlay", async ({ page }) => {
    await withReducedMotion(page);
    await stubApi(page);
    await page.goto(SUPPLIERS);
    await supplierListLoaded(page);
    await expectNoMotion(supplierRegion(page), "supplier table");

    const trigger = supplierRowTrigger(page, 0);
    const menu = await openMenuByKeyboard(page, trigger);
    await expectNoMotion(menu, "row menu");
    const dialog = await activateItem(page, menu.getByRole("menuitem", { name: "Ngừng giao dịch", exact: true }), "Ngừng giao dịch");
    await expectNoMotion(dialog, "deactivation dialog");
    await expectNoMotion(page.locator('[data-slot="dialog-overlay"]'), "dialog overlay");
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
  });

  test("no animation or transition in the supplier-product list, its menus and dialog", async ({ page }) => {
    await withReducedMotion(page);
    await stubApi(page);
    await page.goto(LINKS);
    await linkListLoaded(page);
    await expectNoMotion(linkRegion(page), "supplier-product table");

    const menu = await openMenuByKeyboard(page, linkRowTrigger(page, 0));
    await expectNoMotion(menu, "row menu");
    const dialog = await activateItem(page, menu.getByRole("menuitem", { name: "Xóa", exact: true }), "Xóa sản phẩm nhà cung cấp");
    await expectNoMotion(dialog, "delete dialog");
    await expectNoMotion(page.locator('[data-slot="dialog-overlay"]'), "dialog overlay");
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
  });

  test("no animation or transition in the forms and the selected-products table", async ({ page }) => {
    await withReducedMotion(page);
    await stubApi(page);
    await page.goto(SUPPLIER_NEW);
    await supplierFormLoaded(page);
    await expectNoMotion(page.locator("form").filter({ has: page.locator("#sup-name") }), "supplier form");

    await page.goto(LINK_NEW);
    await linkFormLoaded(page);
    await chooseSupplier(page);
    await chooseProducts(page, 2);
    await expectNoMotion(page.locator("form").filter({ has: selectedRegion(page) }), "supplier-product form");
    await expectNoMotion(selectedRegion(page), "selected-products table");
  });
});
