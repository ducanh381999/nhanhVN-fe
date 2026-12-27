import { expect, test, type Locator, type Page, type Route } from "@playwright/test";
import { expectNoAxeViolations } from "./support/axe";
import { expectVisibleFocus } from "./support/focus";
import { SCROLL_CHECK_WIDTHS, expectNoHorizontalScroll } from "./support/layout";
import { expectNoMotion, withReducedMotion } from "./support/motion";
import type {
  CategoryBlockedItem,
  CategoryDetail,
  CategoryListItem,
  CategoryListPage,
  CategoryOption,
} from "../../src/features/categories/types";

/**
 * Category screens browser checks (T-271, REQ-007 v3 AC-007-15..20, -22..24, -26..28): SCR-024 the
 * category list "/products/categories" and SCR-025 the create and edit pages "/products/categories/new"
 * and "/products/categories/{id}/edit".
 *
 * Two kinds of test, as in suppliers.spec.ts:
 *  - real stack: whatever data the test stack holds;
 *  - stubbed: EP-040..EP-051 answered from the typed data below, so the screens always show a full
 *    page (50 rows, long names, both statuses, empty and long codes, thumbnails) and every message of
 *    VM-01..VM-27 can be shown.
 *
 * Closes in the browser: the drawn ring of the menu items and of the editor, the BUG-022 mechanism on
 * the table region (the hidden "Thao tác" header), and BUG-027 (a name of 60 unbroken characters in the
 * confirmation dialog).
 */
const CATEGORY_LIST = "Danh sách danh mục";
const CATEGORIES = "/products/categories";
const CATEGORY_NEW = "/products/categories/new";

// ---------------------------------------------------------------------------------------------
// Helpers (copied from suppliers.spec.ts: the shared support folder is not ours to edit)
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

/** The sentence lies inside the dialog box, at 360, 768 and 1280 (the check of BUG-027). */
async function expectSentenceInsideDialog(page: Page, sentence: Locator, dialog: Locator, label: string): Promise<void> {
  for (const width of SCROLL_CHECK_WIDTHS) {
    await page.setViewportSize({ width, height: 800 });
    await expect
      .poll(
        async () => {
          const [s, d] = await Promise.all([sentence.boundingBox(), dialog.boundingBox()]);
          return s && d ? s.x >= d.x - 0.5 && s.x + s.width <= d.x + d.width + 0.5 : false;
        },
        { message: `${label}: the sentence lies inside the dialog at ${width}` },
      )
      .toBe(true);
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
 * Sets the value past what a typed entry allows (what a paste or an autofill can do) and tells the
 * page by an `input` event, so the length messages and the tag limit of the form can be shown.
 */
async function setValue(target: Locator, value: string): Promise<void> {
  await target.evaluate((el, v) => {
    const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
    Object.getOwnPropertyDescriptor(proto, "value")?.set?.call(el, v);
    el.dispatchEvent(new Event("input", { bubbles: true }));
  }, value);
}

/** The ring is drawn (a 2 px box-shadow, as `focus-visible:ring-2` makes it) on the element that has keyboard focus now. */
async function expectDrawnRing(target: Locator, label: string): Promise<void> {
  const read = () => target.evaluate((el) => getComputedStyle(el).boxShadow);
  await expect.poll(read, { message: `${label}: no ring is drawn on the focused element` }).not.toBe("none");
  await expect.poll(read, { message: `${label}: the drawn ring is not 2 px wide` }).toContain("2px");
}

// ---------------------------------------------------------------------------------------------
// Locators and page-state helpers
// ---------------------------------------------------------------------------------------------

const categoryRegion = (page: Page): Locator => page.getByRole("region", { name: CATEGORY_LIST, exact: true });
const listRow = (page: Page, index: number): Locator => categoryRegion(page).locator("tbody tr").nth(index);
const rowTrigger = (page: Page, index: number): Locator =>
  listRow(page, index).getByRole("button", { name: /^Thao tác / });
const bulkTrigger = (page: Page): Locator => page.getByRole("button", { name: "Thao tác", exact: true });
const alertWith = (scope: Page | Locator, text: string): Locator => scope.getByRole("alert").filter({ hasText: text });
const editor = (page: Page): Locator => page.getByRole("textbox", { name: "Mô tả chi tiết", exact: true });

/** The category list has left its loading state: the filter bar is there and the loading table is gone. */
async function categoryListLoaded(page: Page): Promise<void> {
  await expect(
    page.getByRole("search", { name: "Bộ lọc danh mục", exact: true }),
    "Blocked: category list not shown (stack down or not logged in)",
  ).toBeVisible();
  await expect(page.getByRole("region", { name: `${CATEGORY_LIST} (đang tải)`, exact: true })).toHaveCount(0);
}

/** The category form is there, with its editor (the editor is client-only and loads after the fields). */
async function categoryFormLoaded(page: Page): Promise<void> {
  await expect(page.locator("#cat-name"), "Blocked: category form not shown (stack down or not logged in)").toBeVisible();
  await expect(editor(page)).toBeVisible();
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
 * Radix menu keeps the place it opened at when the viewport changes, so a menu measured after a resize would not
 * show that width. The menu is closed again, with focus back on the trigger, at the end of each width.
 *
 * Focus stays on the menu button from one width to the next, and focusing an element that already has focus does
 * not scroll it into view, so the button is blurred and focused again here, and the test requires that the browser
 * revealed it. Playwright must not do that scrolling (no `scrollIntoViewIfNeeded`, `hover` or manual `scrollLeft`):
 * the test would then pass even if the browser did not reveal the button.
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

test.describe("category screens on the real stack (T-271)", () => {
  test("category list: no axe violations, no page overflow, visible focus", async ({ page }) => {
    await page.goto(CATEGORIES);
    await categoryListLoaded(page);
    await expectAccessibleAndFitting(page, CATEGORIES);
    await page.setViewportSize({ width: 1280, height: 800 });
    await expectVisibleFocus(page, 120);
  });

  test("create page: no axe violations, no page overflow, visible focus", async ({ page }) => {
    test.slow();
    await page.goto(CATEGORY_NEW);
    await categoryFormLoaded(page);
    await expectAccessibleAndFitting(page, CATEGORY_NEW);
    await page.setViewportSize({ width: 1280, height: 800 });
    await expectVisibleFocus(page, 120);
  });

  test("create page with errors shown: no axe violations and no page overflow", async ({ page }) => {
    await page.goto(CATEGORY_NEW);
    await categoryFormLoaded(page);
    await page.getByRole("button", { name: "Lưu", exact: true }).click();
    await expect(page.getByText("Tên danh mục là bắt buộc (1-200 ký tự).", { exact: true })).toBeVisible();
    await expect(page.getByText("Mã danh mục là bắt buộc (1-50 ký tự).", { exact: true })).toBeVisible();
    await expectAccessibleAndFitting(page, `${CATEGORY_NEW} with errors`);
  });

  test("edit page of the first category: no axe violations, no page overflow, visible focus", async ({ page }) => {
    test.slow();
    await page.goto(CATEGORIES);
    await categoryListLoaded(page);
    const nameLink = listRow(page, 0).getByRole("link").first();
    test.skip((await nameLink.count()) === 0, "the stack holds no category; the stubbed tests below measure the edit route");
    await nameLink.click();
    await expect(page).toHaveURL(/\/products\/categories\/[^/]+\/edit$/);
    await categoryFormLoaded(page);
    await expectAccessibleAndFitting(page, `${CATEGORIES}/{id}/edit`);
    await page.setViewportSize({ width: 1280, height: 800 });
    await expectVisibleFocus(page, 150);
  });
});

// ---------------------------------------------------------------------------------------------
// Stubbed data (EP-040..EP-051)
// ---------------------------------------------------------------------------------------------

const categoryId = (n: number): string => `0194c400-0000-7000-8000-${String(n).padStart(12, "0")}`;
const CATEGORY_ID = categoryId(1);
const FILE_ID = "0194c500-0000-7000-8000-000000000001";
const AT = "2026-12-18T10:05:00Z";
const UNBROKEN = "X".repeat(60);
/** A long name with an unbroken token: the table cell must wrap it. */
const LONG_NAME = `Nước hoa nam cao cấp nhập khẩu chính hãng ${UNBROKEN}`;
/** A long name made of words: the confirmation sentence of a dialog wraps at the spaces. */
const LONG_WORDS =
  "Nước hoa nam nữ cao cấp nhập khẩu chính hãng từ Pháp và Ý dành cho mùa hè miền Nam dung tích lớn số 3";
const TOTAL_COUNT = 137;
/** A code of 40 characters with no space: the code cell must wrap it. */
const LONG_CODE = `DM${"9".repeat(40)}`;
/** What a server problem carries as its title, which the screens show for an error without a message of its own. */
const SERVER_TITLE = "Không thể thực hiện thao tác. Vui lòng thử lại.";
/** A 1 x 1 PNG: the bytes EP-051 answers for a thumbnail. */
const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  "base64",
);

/** 50 rows, as a full page: odd rows are active, even rows inactive; some codes, orders and thumbnails are missing. */
const CATEGORY_ITEMS: CategoryListItem[] = Array.from({ length: 50 }, (_, i) => {
  const n = i + 1;
  return {
    id: categoryId(n),
    code: n === 1 ? LONG_CODE : n % 5 === 0 ? null : `DM${String(n).padStart(5, "0")}`,
    name: n === 1 ? LONG_NAME : n === 3 ? LONG_WORDS : `Danh mục số ${n}`,
    parentId: null,
    status: n % 2 ? "active" : "inactive",
    displayOrder: n % 4 === 0 ? null : n,
    imageFileId: n % 3 === 0 ? FILE_ID : null,
    iconFileId: n % 6 === 0 ? FILE_ID : null,
    productCount: n === 1 ? 2405 : n % 7 === 0 ? 0 : n * 3,
  };
});
const CATEGORY_PAGE: CategoryListPage = { items: CATEGORY_ITEMS, page: 1, pageSize: 50, totalCount: TOTAL_COUNT };
/** A short page, so that one Tab walk covers the whole screen. */
const CATEGORY_SMALL: CategoryListPage = { items: CATEGORY_ITEMS.slice(0, 6), page: 1, pageSize: 50, totalCount: 6 };

const TAGS = Array.from({ length: 20 }, (_, i) => (i === 0 ? "T".repeat(50) : `Tag số ${i}`));
const CONTENT_HTML =
  `<h1>Tiêu đề lớn ${UNBROKEN}</h1><h2>Tiêu đề vừa</h2><h3>Tiêu đề nhỏ</h3>` +
  `<p>Đoạn văn có <strong>chữ đậm</strong>, <em>chữ nghiêng</em> và <a href="https://example.vn/trang">một liên kết</a> ${UNBROKEN}</p>` +
  "<ul><li>Mục một</li><li>Mục hai</li></ul><ol><li>Bước một</li><li>Bước hai</li></ol>" +
  `<table><tbody><tr><td>Ô A1</td><td>Ô B1</td></tr><tr><td>Ô A2</td><td>Ô B2 ${UNBROKEN}</td></tr></tbody></table>`;

/** Every field set, long values included, so every field of the form shows a long value. */
const DETAIL: CategoryDetail = {
  id: CATEGORY_ID,
  code: LONG_CODE,
  name: LONG_NAME,
  parentId: categoryId(2),
  status: "active",
  displayOrder: 7,
  imageFileId: FILE_ID,
  iconFileId: FILE_ID,
  parentName: "Danh mục cha",
  parentStatus: "inactive",
  showOnHome: true,
  description: `${"Mô tả dòng dài. ".repeat(30)}${UNBROKEN}`.slice(0, 490),
  tags: TAGS,
  metaTitle: `Tiêu đề trang ${UNBROKEN}`,
  metaDescription: `${"Mô tả trang dòng dài. ".repeat(20)}${UNBROKEN}`.slice(0, 490),
  metaKeywords: `từ khóa, ${UNBROKEN}`,
  contentHtml: CONTENT_HTML,
  createdAt: AT,
  updatedAt: AT,
};

/** The parent options (EP-049): one with a name of words and one with an unbroken token. */
const PARENT_OPTIONS: CategoryOption[] = [
  { id: categoryId(2), code: "DM00002", name: "Danh mục cha", parentId: null },
  { id: categoryId(3), code: "DM00003", name: LONG_WORDS, parentId: null },
  { id: categoryId(4), code: "DM00004", name: `Danh mục ${UNBROKEN}`, parentId: null },
  { id: categoryId(5), code: null, name: "Danh mục không mã", parentId: null },
];

/** The blocked categories of a refused delete (EP-047, EP-048 409): long names and big counts. */
const BLOCKED: CategoryBlockedItem[] = [
  { id: categoryId(1), name: LONG_NAME, code: LONG_CODE, productCount: 2405, childCount: 3 },
  { id: categoryId(2), name: UNBROKEN, code: null, productCount: 0, childCount: 12 },
];

interface Problem {
  status: number;
  title?: string;
  errors?: Record<string, string[]>;
  detail?: string;
  blocked?: CategoryBlockedItem[];
}

/** What the stub answers; a test changes a field to change the next answer (the handlers read it on each request). */
interface StubState {
  /** The list answers (EP-040) wait for this promise: a list that is still loading. */
  gate?: Promise<void>;
  categories: CategoryListPage | number;
  detail: CategoryDetail | number;
  /** EP-042 and EP-043: null answers success. */
  write: Problem | null;
  /** EP-044. */
  order: Problem | null;
  /** EP-045 and EP-046. */
  status: Problem | null;
  /** EP-047 and EP-048. */
  remove: Problem | null;
  /** EP-050. */
  upload: Problem | null;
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
      title: problem.title ?? "Error",
      status: problem.status,
      traceId: "e2e-trace",
      ...(problem.errors ? { errors: problem.errors } : {}),
      ...(problem.detail ? { detail: problem.detail } : {}),
      ...(problem.blocked ? { blocked: problem.blocked } : {}),
    }),
  });
}

/** The success body, or the problem the test asked for. */
async function answer(route: Route, problem: Problem | null, body: unknown, status = 200): Promise<void> {
  if (problem) await fulfillProblem(route, problem);
  else await fulfillJson(route, body, status);
}

/** The success answer of an endpoint with no body (204), or the problem the test asked for. */
async function answerEmpty(route: Route, problem: Problem | null): Promise<void> {
  if (problem) await fulfillProblem(route, problem);
  else await route.fulfill({ status: 204, headers: corsHeaders(route) });
}

async function stubApi(page: Page, overrides: Partial<StubState> = {}): Promise<StubState> {
  const state: StubState = {
    categories: CATEGORY_PAGE,
    detail: DETAIL,
    write: null,
    order: null,
    status: null,
    remove: null,
    upload: null,
    ...overrides,
  };

  // EP-040.
  await page.route(/\/api\/v1\/categories\/search(\?|$)/, async (route) => {
    if (await answerPreflight(route)) return;
    if (state.gate) await state.gate;
    if (typeof state.categories === "number") await fulfillProblem(route, { status: state.categories });
    else await fulfillJson(route, state.categories);
  });
  // EP-049.
  await page.route(/\/api\/v1\/categories\/parent-options(\?|$)/, async (route) => {
    if (await answerPreflight(route)) return;
    await fulfillJson(route, { items: PARENT_OPTIONS });
  });
  // EP-046.
  await page.route(/\/api\/v1\/categories\/bulk-status(\?|$)/, async (route) => {
    if (await answerPreflight(route)) return;
    await answer(route, state.status, { updatedCount: 2 });
  });
  // EP-048.
  await page.route(/\/api\/v1\/categories\/bulk-delete(\?|$)/, async (route) => {
    if (await answerPreflight(route)) return;
    await answer(route, state.remove, { deletedCount: 2 });
  });
  // EP-044.
  await page.route(/\/api\/v1\/categories\/[^/?]+\/display-order(\?|$)/, async (route) => {
    if (await answerPreflight(route)) return;
    await answerEmpty(route, state.order);
  });
  // EP-045.
  await page.route(/\/api\/v1\/categories\/[^/?]+\/status(\?|$)/, async (route) => {
    if (await answerPreflight(route)) return;
    await answerEmpty(route, state.status);
  });
  // EP-041 (GET), EP-043 (PUT) and EP-047 (DELETE): the pattern must not match the fixed paths above.
  await page.route(/\/api\/v1\/categories\/(?!search|parent-options|bulk-)[^/?]+(\?|$)/, async (route) => {
    if (await answerPreflight(route)) return;
    const method = route.request().method();
    if (method === "PUT") {
      await answer(route, state.write, typeof state.detail === "number" ? DETAIL : state.detail);
    } else if (method === "DELETE") {
      await answerEmpty(route, state.remove);
    } else if (typeof state.detail === "number") {
      await fulfillProblem(route, { status: state.detail });
    } else {
      await fulfillJson(route, state.detail);
    }
  });
  // EP-042.
  await page.route(/\/api\/v1\/categories(\?|$)/, async (route) => {
    if (await answerPreflight(route)) return;
    await answer(route, state.write, DETAIL, 201);
  });
  // EP-050.
  await page.route(/\/api\/v1\/category-files(\?|$)/, async (route) => {
    if (await answerPreflight(route)) return;
    await answer(route, state.upload, { id: FILE_ID, kind: "image", contentType: "image/png", sizeBytes: PNG.length }, 201);
  });
  // EP-051.
  await page.route(/\/api\/v1\/category-files\/[^/?]+(\?|$)/, async (route) => {
    if (await answerPreflight(route)) return;
    await route.fulfill({ status: 200, contentType: "image/png", headers: corsHeaders(route), body: PNG });
  });
  return state;
}

// ---------------------------------------------------------------------------------------------
// Category list (SCR-024)
// ---------------------------------------------------------------------------------------------

test.describe("category list with stubbed data (T-271)", () => {
  let state: StubState;
  test.beforeEach(async ({ page }) => {
    state = await stubApi(page);
  });

  test("the full page: 50 rows, ten columns, the long name and code wrap; statuses and thumbnails drawn; no axe violations, no page overflow", async ({
    page,
  }) => {
    await page.goto(CATEGORIES);
    await categoryListLoaded(page);
    await expect(categoryRegion(page).locator("tbody tr")).toHaveCount(50);
    await expect(categoryRegion(page).getByRole("columnheader")).toHaveCount(10);
    await expect(categoryRegion(page)).toContainText(UNBROKEN);
    await expect(page.getByText(`1 - 50 / ${TOTAL_COUNT}`, { exact: true })).toBeVisible();
    // Both statuses are drawn, each with its name (the glyphs differ in shape, not only in colour).
    await expect(categoryRegion(page).getByRole("img", { name: "Hoạt động", exact: true })).toHaveCount(25);
    await expect(categoryRegion(page).getByRole("img", { name: "Ngừng hoạt động", exact: true })).toHaveCount(25);
    // Thumbnails: 16 images (every third row) and 8 icons (every sixth row), each with a hairline border.
    await expect(categoryRegion(page).getByRole("img", { name: /^Ảnh / })).toHaveCount(16);
    await expect(categoryRegion(page).getByRole("img", { name: /^Icon / })).toHaveCount(8);
    expect(
      await categoryRegion(page)
        .getByRole("img", { name: /^Ảnh / })
        .first()
        .evaluate((el) => getComputedStyle(el).borderTopWidth),
      "a thumbnail has a 1 px border",
    ).toBe("1px");
    await expectAccessibleAndFitting(page, `${CATEGORIES} (stubbed data)`);
  });

  test("BUG-022 mechanism: at 360 the table scrolls inside its own region, the page does not scroll sideways, and the hidden header text stays in the region", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto(CATEGORIES);
    await categoryListLoaded(page);
    const region = categoryRegion(page);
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
    expect(measured.headers, "all ten columns stay").toBe(10);
    expect(measured.inner, "the table is wider than its region, so the region scrolls").toBeGreaterThan(0);
    expect(measured.page, "the page itself does not scroll sideways").toBeLessThanOrEqual(0);
    await expectNoHorizontalScroll(page);
  });

  test("Tab reaches the table region with a focus indicator", async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto(CATEGORIES);
    await categoryListLoaded(page);
    const region = categoryRegion(page);
    await tabTo(page, region, 140, `the region "${CATEGORY_LIST}"`);
    await expectFocusIndicator(region, `the region "${CATEGORY_LIST}"`);
  });

  test("every Tab stop of a short list shows a visible focus indicator", async ({ page }) => {
    state.categories = CATEGORY_SMALL;
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto(CATEGORIES);
    await categoryListLoaded(page);
    await expect(categoryRegion(page).locator("tbody tr")).toHaveCount(6);
    await expectVisibleFocus(page, 110);
  });

  test("every Tab stop of the full list shows a visible focus indicator", async ({ page }) => {
    test.slow();
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto(CATEGORIES);
    await categoryListLoaded(page);
    await expectVisibleFocus(page, 300);
  });

  test("each filter control is named by its visible label; clicking a label focuses its field", async ({ page }) => {
    await page.goto(CATEGORIES);
    await categoryListLoaded(page);
    for (const [label, id] of [
      ["Tên", "cf-name"],
      ["Mã", "cf-code"],
    ] as const) {
      const visibleLabel = page.locator(`label[for="${id}"]`);
      await expect(visibleLabel, `the visible label of #${id}`).toBeVisible();
      await expect(visibleLabel).toHaveText(label);
      await visibleLabel.click();
      await expect(page.locator(`#${id}`)).toBeFocused();
    }
  });

  test("the row menu opens from the keyboard, moves with the arrow keys, draws the ring on each item and stays in the viewport", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto(CATEGORIES);
    await categoryListLoaded(page);
    const trigger = rowTrigger(page, 0);
    await expectFocusIndicatorAfterFocus(trigger, "the row menu button");
    const menu = await openMenuByKeyboard(page, trigger);
    const items = menu.getByRole("menuitem");
    await expect(items).toHaveCount(3);
    await expect(items.nth(0)).toHaveText("Sửa");
    await expect(items.nth(1)).toHaveText("Ngừng hoạt động");
    await expect(items.nth(2)).toHaveText("Xóa");

    await expectDrawnRing(items.nth(0), "menu item Sửa");
    await page.keyboard.press("ArrowDown");
    await expect(items.nth(1)).toBeFocused();
    await expectDrawnRing(items.nth(1), "menu item Ngừng hoạt động");
    await page.keyboard.press("ArrowDown");
    await expect(items.nth(2)).toBeFocused();
    await expectDrawnRing(items.nth(2), "menu item Xóa");
    await page.keyboard.press("ArrowUp");
    await expect(items.nth(1)).toBeFocused();
    await page.keyboard.press("End");
    await expect(items.nth(2)).toBeFocused();
    await page.keyboard.press("Home");
    await expect(items.nth(0)).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(menu).toBeHidden();
    await expect(trigger, "focus returns to the menu button").toBeFocused();

    // Each width is set first and the menu is opened from the keyboard at that width, then measured and
    // checked with axe while it is open (a menu that was open during a resize would stay where it opened).
    await checkMenuAtAllWidths(page, trigger, async (opened, width) => {
      await expect(opened.getByRole("menuitem")).toHaveCount(3);
      await expectMenuInViewport(opened, width);
      await expectNoAxeViolations(page, `${CATEGORIES} with the row menu open at ${width}px`);
    });
  });

  test("an inactive row offers 'Kích hoạt'; a failure shows as an Alert with an icon and its words; no axe violations, no overflow", async ({
    page,
  }) => {
    state.status = { status: 500, title: SERVER_TITLE };
    await page.goto(CATEGORIES);
    await categoryListLoaded(page);
    const menu = await openMenuByKeyboard(page, rowTrigger(page, 1));
    await expect(menu.getByRole("menuitem")).toHaveText(["Sửa", "Kích hoạt", "Xóa"]);
    const activate = menu.getByRole("menuitem", { name: "Kích hoạt", exact: true });
    await activate.focus();
    await page.keyboard.press("Enter");
    const failure = alertWith(page, SERVER_TITLE);
    await expect(failure).toBeVisible();
    await expect(failure.locator("svg")).toHaveCount(1);
    await expectAccessibleAndFitting(page, `${CATEGORIES} with an activation failure`);
  });

  test("the bulk menu: disabled with its hint, then opens from the keyboard with the ring on each item and stays in the viewport", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto(CATEGORIES);
    await categoryListLoaded(page);
    const bulk = bulkTrigger(page);
    await expect(bulk).toBeDisabled();
    await expect(page.getByText("Chọn ít nhất một danh mục để thao tác.", { exact: true })).toBeVisible();
    await expect(bulk).toHaveAccessibleDescription("Chọn ít nhất một danh mục để thao tác.");
    await expectAccessibleAndFitting(page, `${CATEGORIES} with the bulk menu disabled`);

    await listRow(page, 0).getByRole("checkbox").check();
    await listRow(page, 1).getByRole("checkbox").check();
    await expect(bulk).toBeEnabled();
    await expect(page.getByText("Chọn ít nhất một danh mục để thao tác.", { exact: true })).toHaveCount(0);

    await page.setViewportSize({ width: 1280, height: 800 });
    const menu = await openMenuByKeyboard(page, bulk);
    const items = menu.getByRole("menuitem");
    await expect(items).toHaveText(["Kích hoạt", "Ngừng hoạt động", "Xóa"]);
    await expectDrawnRing(items.nth(0), "bulk menu item Kích hoạt");
    await page.keyboard.press("ArrowDown");
    await expect(items.nth(1)).toBeFocused();
    await expectDrawnRing(items.nth(1), "bulk menu item Ngừng hoạt động");
    await page.keyboard.press("ArrowDown");
    await expect(items.nth(2)).toBeFocused();
    await expectDrawnRing(items.nth(2), "bulk menu item Xóa");
    await page.keyboard.press("Escape");
    await expect(menu).toBeHidden();
    await expect(bulk, "focus returns to the bulk menu button").toBeFocused();

    await checkMenuAtAllWidths(page, bulk, async (opened, width) => {
      await expect(opened.getByRole("menuitem")).toHaveCount(3);
      await expectMenuInViewport(opened, width);
      await expectNoAxeViolations(page, `${CATEGORIES} with the bulk menu open at ${width}px`);
    });
  });

  test("a ticked row is tinted and keeps its names; the header tick shows the three states", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto(CATEGORIES);
    await categoryListLoaded(page);
    const header = page.getByRole("checkbox", { name: "Chọn tất cả danh mục trên trang", exact: true });
    await expect(header).not.toBeChecked();
    await listRow(page, 0).getByRole("checkbox", { name: /^Chọn / }).check();
    await expect(listRow(page, 0)).toHaveAttribute("data-selected", "true");
    expect(await header.evaluate((el: HTMLInputElement) => el.indeterminate), "some rows ticked: the header tick is mixed").toBe(true);
    await header.check();
    await expect(categoryRegion(page).locator('tbody tr[data-selected="true"]')).toHaveCount(50);
    expect(await header.evaluate((el: HTMLInputElement) => el.indeterminate)).toBe(false);
    await expectAccessibleAndFitting(page, `${CATEGORIES} with every row ticked`);
  });

  test("the bulk deactivation dialog: the count in its sentence, a failure as its Alert; no axe violations, fits at 360, 768 and 1280", async ({
    page,
  }) => {
    test.slow();
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto(CATEGORIES);
    await categoryListLoaded(page);
    await listRow(page, 0).getByRole("checkbox").check();
    await listRow(page, 2).getByRole("checkbox").check();
    const menu = await openMenuByKeyboard(page, bulkTrigger(page));
    const dialog = await activateItem(page, menu.getByRole("menuitem", { name: "Ngừng hoạt động", exact: true }), "Ngừng hoạt động");
    await expect(dialog.getByText("Bạn có chắc muốn ngừng hoạt động 2 danh mục đã chọn?", { exact: true })).toBeVisible();
    await expectAxeAtAllWidths(page, `${CATEGORIES} with the bulk deactivation dialog`);
    await expectDialogFits(page, dialog, "bulk deactivation dialog");

    state.status = { status: 500, title: SERVER_TITLE };
    await page.setViewportSize({ width: 1280, height: 800 });
    await dialog.getByRole("button", { name: "Ngừng hoạt động", exact: true }).click();
    await expect(alertWith(dialog, SERVER_TITLE)).toBeVisible();
    await expect(dialog, "the dialog stays open on a failure").toBeVisible();
    await expectAxeAtAllWidths(page, `${CATEGORIES} with the bulk deactivation dialog (500)`);
    await expectDialogFits(page, dialog, "bulk deactivation dialog (500)");
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
  });

  test("the delete dialog: a failure shows in its Alert; Tab stays inside and every stop shows a focus indicator", async ({ page }) => {
    test.slow();
    state.remove = { status: 500, title: SERVER_TITLE };
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto(CATEGORIES);
    await categoryListLoaded(page);
    // Row 3 has a long name made of words: the sentence of the dialog wraps at the spaces.
    const trigger = rowTrigger(page, 2);
    const menu = await openMenuByKeyboard(page, trigger);
    const dialog = await activateItem(page, menu.getByRole("menuitem", { name: "Xóa", exact: true }), "Xóa danh mục");
    await expect(dialog.getByText(`Bạn có chắc muốn xóa danh mục "${LONG_WORDS}"?`, { exact: true })).toBeVisible();
    await expect(dialog.getByRole("button", { name: "Huỷ", exact: true })).toBeVisible();
    await expectAxeAtAllWidths(page, `${CATEGORIES} with the delete dialog`);
    await expectDialogFits(page, dialog, "delete dialog");

    await page.setViewportSize({ width: 1280, height: 800 });
    await dialog.getByRole("button", { name: "Xóa", exact: true }).click();
    await expect(alertWith(dialog, SERVER_TITLE)).toBeVisible();
    await expect(dialog, "the dialog stays open on a failure").toBeVisible();
    await expectAxeAtAllWidths(page, `${CATEGORIES} with the delete dialog (500)`);
    await expectDialogFits(page, dialog, "delete dialog (500)");

    await page.setViewportSize({ width: 1280, height: 800 });
    await expectVisibleFocus(page, 6);
    expect(await dialog.evaluate((el) => el.contains(document.activeElement)), "focus stays in the dialog after 6 Tab stops").toBe(true);
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(trigger, "focus returns to the menu button").toBeFocused();
  });

  test("BUG-027 (P-1): a category name of 60 unbroken characters stays inside the delete and the deactivation dialogs at 360, 768 and 1280", async ({
    page,
  }) => {
    test.slow();
    // One category whose whole name is 60 characters with no space: the sentence of the dialog has no break point of its own.
    state.categories = { items: [{ ...CATEGORY_ITEMS[0], name: UNBROKEN }], page: 1, pageSize: 50, totalCount: 1 };
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto(CATEGORIES);
    await categoryListLoaded(page);

    for (const [item, title, sentence] of [
      ["Xóa", "Xóa danh mục", `Bạn có chắc muốn xóa danh mục "${UNBROKEN}"?`],
      ["Ngừng hoạt động", "Ngừng hoạt động", `Bạn có chắc muốn ngừng hoạt động danh mục "${UNBROKEN}"?`],
    ] as const) {
      await page.setViewportSize({ width: 1280, height: 800 });
      const menu = await openMenuByKeyboard(page, rowTrigger(page, 0));
      const dialog = await activateItem(page, menu.getByRole("menuitem", { name: item, exact: true }), title);
      const text = dialog.getByText(sentence, { exact: true });
      await expect(text).toBeVisible();
      await expectDialogFits(page, dialog, `${title} dialog with an unbroken 60-character name`);
      await expectSentenceInsideDialog(page, text, dialog, `${title} dialog`);
      await expectAxeAtAllWidths(page, `${CATEGORIES} with the ${title} dialog and an unbroken 60-character name`);
      await page.setViewportSize({ width: 1280, height: 800 });
      await page.keyboard.press("Escape");
      await expect(dialog).toBeHidden();
    }
  });

  test("a refused delete (409) lists each blocked category with its counts inside one Alert; no axe violations, no overflow", async ({
    page,
  }) => {
    state.remove = { status: 409, title: "Conflict", blocked: BLOCKED };
    await page.goto(CATEGORIES);
    await categoryListLoaded(page);
    const menu = await openMenuByKeyboard(page, rowTrigger(page, 0));
    const dialog = await activateItem(page, menu.getByRole("menuitem", { name: "Xóa", exact: true }), "Xóa danh mục");
    await dialog.getByRole("button", { name: "Xóa", exact: true }).click();
    await expect(dialog).toBeHidden();

    const blocked = alertWith(page, "đang có 2.405 sản phẩm và 3 danh mục con");
    await expect(blocked).toBeVisible();
    await expect(blocked).toContainText(`${LONG_NAME}: đang có 2.405 sản phẩm và 3 danh mục con`);
    await expect(blocked).toContainText(`${UNBROKEN}: đang có 12 danh mục con`);
    await expect(blocked).toContainText('Hãy dùng "Ngừng hoạt động" thay vì xóa.');
    await expect(blocked.locator("li")).toHaveCount(3);
    await expectAccessibleAndFitting(page, `${CATEGORIES} with a refused delete`);
  });

  test("the inline order input: a bad value and a server refusal show their message, a saved value announces 'Đã lưu'; no axe violations, no overflow", async ({
    page,
  }) => {
    await page.goto(CATEGORIES);
    await categoryListLoaded(page);
    const order = categoryRegion(page).getByRole("textbox", { name: "Thứ tự Danh mục số 2", exact: true });
    await expectFocusIndicatorAfterFocus(order, "the inline order input");

    await order.fill("abc");
    await order.press("Enter");
    const message = page.getByText("Thứ tự phải là số nguyên từ 0 đến 9999.", { exact: true });
    await expect(message).toBeVisible();
    await expect(order).toHaveAttribute("aria-invalid", "true");
    await expect(order, "the previous value is restored").toHaveValue("2");
    await expectAccessibleAndFitting(page, `${CATEGORIES} with an order message`);

    state.order = { status: 400, errors: { displayOrder: ["Thứ tự không hợp lệ."] } };
    await order.fill("12");
    await order.press("Enter");
    await expect(page.getByText("Thứ tự không hợp lệ.", { exact: true })).toBeVisible();
    await expectAccessibleAndFitting(page, `${CATEGORIES} with a refused order`);

    state.order = null;
    await order.fill("12");
    await order.press("Enter");
    const saved = page.getByRole("status").filter({ hasText: "Đã lưu" });
    await expect(saved).toBeVisible();
    await expect(saved.locator("svg")).toHaveCount(1);
    // The notice goes after three seconds; the page is checked in whichever state it is by then.
    await expectAccessibleAndFitting(page, `${CATEGORIES} after the order is saved`);
  });

  test("a loading list shows the named loading table with skeleton rows: no axe violations, no overflow", async ({ page }) => {
    let release!: () => void;
    state.gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    await page.goto(CATEGORIES);
    const loading = page.getByRole("region", { name: `${CATEGORY_LIST} (đang tải)`, exact: true });
    await expect(loading).toBeVisible();
    await expect(loading.locator("tbody tr")).toHaveCount(5);
    await expect(loading.getByRole("columnheader")).toHaveCount(10);
    await expectAccessibleAndFitting(page, `${CATEGORIES} loading`);
    release();
    await expect(categoryRegion(page).locator("tbody tr")).toHaveCount(50);
  });

  test("an empty list shows the empty state: no axe violations, no overflow", async ({ page }) => {
    state.categories = { items: [], page: 1, pageSize: 50, totalCount: 0 };
    await page.goto(CATEGORIES);
    await categoryListLoaded(page);
    await expect(page.getByText("Không có dữ liệu", { exact: true })).toBeVisible();
    await expect(page.getByRole("table")).toHaveCount(0);
    await expectAccessibleAndFitting(page, `${CATEGORIES} (empty)`);
  });

  test("a failed load shows the alert with 'Thử lại': no axe violations, no overflow", async ({ page }) => {
    state.categories = 500;
    await page.goto(CATEGORIES);
    const alert = alertWith(page, "Không tải được danh sách danh mục.");
    await expect(alert).toBeVisible();
    await expect(alert.getByRole("button", { name: "Thử lại", exact: true })).toBeVisible();
    await expect(alert).toContainText("Trace: e2e-trace");
    await expectAccessibleAndFitting(page, `${CATEGORIES} (error)`);
  });
});

// ---------------------------------------------------------------------------------------------
// Category form (SCR-025)
// ---------------------------------------------------------------------------------------------

/** The messages of round one, by field id: the name and the code are left empty. */
const ROUND_ONE: [string, string][] = [
  ["cat-name", "Tên danh mục là bắt buộc (1-200 ký tự)."],
  ["cat-code", "Mã danh mục là bắt buộc (1-50 ký tự)."],
  ["cat-displayOrder", "Thứ tự phải là số nguyên từ 0 đến 9999."],
  ["cat-description", "Mô tả không được vượt quá 500 ký tự."],
  ["cat-metaTitle", "Tiêu đề trang không được vượt quá 255 ký tự."],
  ["cat-metaDescription", "Mô tả trang không được vượt quá 500 ký tự."],
  ["cat-metaKeywords", "Từ khóa trang không được vượt quá 255 ký tự."],
];
/** The two messages of round two: the name and the code are now too long instead of empty. */
const ROUND_TWO: [string, string][] = [
  ["cat-name", "Tên không được vượt quá 200 ký tự."],
  ["cat-code", "Mã không được vượt quá 50 ký tự."],
];

async function expectFieldMessages(page: Page, messages: [string, string][]): Promise<void> {
  for (const [id, message] of messages) {
    await expect(page.getByText(message, { exact: true }), `the message of #${id}`).toBeVisible();
    const field = page.locator(`#${id}`);
    await expect(field, `#${id} is invalid`).toHaveAttribute("aria-invalid", "true");
    await expect(field, `#${id} is described by its message`).toHaveAccessibleDescription(message);
  }
}

const saveButton = (page: Page): Locator => page.getByRole("button", { name: "Lưu", exact: true });

test.describe("category form with stubbed data (T-271)", () => {
  let state: StubState;
  test.beforeEach(async ({ page }) => {
    state = await stubApi(page);
  });

  test("create page: two columns from 1024, every field named by its label, no axe violations, no overflow", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto(CATEGORY_NEW);
    await categoryFormLoaded(page);
    // The real label of the select (it was a hidden span) focuses it; the status select is named in its card header.
    await expect(page.getByRole("combobox", { name: "Hiển thị trang chủ", exact: true })).toBeVisible();
    await page.locator('label[for="cat-showOnHome"]').click();
    await expect(page.locator("#cat-showOnHome")).toBeFocused();
    await expect(page.getByRole("combobox", { name: "Trạng thái", exact: true })).toBeVisible();
    for (const [label, id] of [
      ["Tên*", "cat-name"],
      ["Mã*", "cat-code"],
      ["Thứ tự", "cat-displayOrder"],
      ["Mô tả", "cat-description"],
      ["Tiêu đề trang", "cat-metaTitle"],
      ["Mô tả trang", "cat-metaDescription"],
      ["Từ khóa trang", "cat-metaKeywords"],
    ] as const) {
      await expect(page.locator(`label[for="${id}"]`), `the visible label of #${id}`).toHaveText(label);
    }

    const place = async () => ({
      left: await page.locator("#cat-name").boundingBox(),
      right: await page.locator("#cat-metaTitle").boundingBox(),
    });
    const wide = await place();
    expect(wide.left && wide.right && wide.right.x >= wide.left.x + wide.left.width - 1, "at 1280 the meta card is right of the information card").toBe(true);
    await page.setViewportSize({ width: 768, height: 800 });
    await expect
      .poll(
        async () => {
          const p = await place();
          return p.left && p.right ? p.right.y > p.left.y + p.left.height : false;
        },
        { message: "at 768 the meta card is below the information card" },
      )
      .toBe(true);
    await expectAccessibleAndFitting(page, `${CATEGORY_NEW} (stubbed data)`);
  });

  test("create page: every field message of the form shows, linked to its field, in two rounds; no axe violations, no overflow", async ({
    page,
  }) => {
    test.slow();
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto(CATEGORY_NEW);
    await categoryFormLoaded(page);

    await page.locator("#cat-displayOrder").fill("12345");
    await page.locator("#cat-description").fill("d".repeat(501));
    await page.locator("#cat-metaTitle").fill("t".repeat(256));
    await page.locator("#cat-metaDescription").fill("m".repeat(501));
    await page.locator("#cat-metaKeywords").fill("k".repeat(256));
    await saveButton(page).click();
    await expectFieldMessages(page, ROUND_ONE);
    await expectAccessibleAndFitting(page, `${CATEGORY_NEW} with every message (round one)`);

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.locator("#cat-name").fill("N".repeat(201));
    await page.locator("#cat-code").fill("C".repeat(51));
    await saveButton(page).click();
    await expectFieldMessages(page, ROUND_TWO);
    await expectAccessibleAndFitting(page, `${CATEGORY_NEW} with the length messages (round two)`);
  });

  test("create page: tags wrap, and a tag over 50 characters and more than 20 tags show their message under the chips; no axe violations, no overflow", async ({
    page,
  }) => {
    await page.goto(CATEGORY_NEW);
    await categoryFormLoaded(page);
    await page.locator("#cat-name").fill("Danh mục mới");
    await page.locator("#cat-code").fill("MOI");
    const tagBox = page.getByLabel("Tag website", { exact: true });
    // A tag of the longest allowed length, with no space, must wrap inside its chip.
    await tagBox.fill("T".repeat(50));
    await tagBox.press("Enter");
    const list = page.getByRole("list", { name: "Tag website đã nhập", exact: true });
    await expect(list.getByRole("listitem")).toHaveCount(1);
    await expect(page.getByRole("button", { name: `Xóa tag ${"T".repeat(50)}`, exact: true })).toBeVisible();
    await expectAccessibleAndFitting(page, `${CATEGORY_NEW} with a long tag`);

    await setValue(tagBox, "U".repeat(51));
    await tagBox.press("Enter");
    await saveButton(page).click();
    const tooLong = page.getByText("Mỗi tag tối đa 50 ký tự.", { exact: true });
    await expect(tooLong).toBeVisible();
    await expect(tagBox).toHaveAttribute("aria-invalid", "true");
    await expect(tagBox).toHaveAccessibleDescription("Mỗi tag tối đa 50 ký tự.");
    await expectAccessibleAndFitting(page, `${CATEGORY_NEW} with a tag message`);

    // Remove the long tag, then add 21 short ones.
    await page.getByRole("button", { name: `Xóa tag ${"U".repeat(51)}`, exact: true }).click();
    for (let i = 1; i <= 21; i++) {
      await tagBox.fill(`t${i}`);
      await tagBox.press("Enter");
    }
    await saveButton(page).click();
    await expect(page.getByText("Tối đa 20 tag.", { exact: true })).toBeVisible();
    await expectAccessibleAndFitting(page, `${CATEGORY_NEW} with the tag count message`);
  });

  test("create page: the server's messages for the fields and a failure of the save show; no axe violations, no overflow", async ({ page }) => {
    test.slow();
    await page.goto(CATEGORY_NEW);
    await categoryFormLoaded(page);
    await page.locator("#cat-name").fill("Danh mục mới");
    await page.locator("#cat-code").fill("MOI");

    state.write = {
      status: 409,
      errors: {
        code: ["Mã danh mục đã tồn tại."],
        name: ["Tên danh mục đã tồn tại trong cùng danh mục cha."],
      },
    };
    await saveButton(page).click();
    for (const [id, message] of [
      ["cat-code", "Mã danh mục đã tồn tại."],
      ["cat-name", "Tên danh mục đã tồn tại trong cùng danh mục cha."],
    ] as const) {
      await expect(page.getByText(message, { exact: true })).toBeVisible();
      await expect(page.locator(`#${id}`)).toHaveAttribute("aria-invalid", "true");
      await expect(page.locator(`#${id}`)).toHaveAccessibleDescription(message);
    }
    await expectAccessibleAndFitting(page, `${CATEGORY_NEW} with the server's 409 messages`);

    state.write = {
      status: 400,
      errors: {
        parentId: ["Danh mục cha đã ngừng hoạt động."],
        tags: ["Tối đa 20 tag."],
        contentHtml: ["Mô tả chi tiết vượt quá 100.000 ký tự."],
        imageFileId: ["Ảnh không hợp lệ hoặc đã hết hạn, vui lòng chọn lại."],
        iconFileId: ["Icon không hợp lệ hoặc đã hết hạn, vui lòng chọn lại."],
        displayOrder: ["Thứ tự phải là số nguyên từ 0 đến 9999."],
      },
    };
    await page.setViewportSize({ width: 1280, height: 800 });
    await saveButton(page).click();
    for (const message of [
      "Danh mục cha đã ngừng hoạt động.",
      "Tối đa 20 tag.",
      "Mô tả chi tiết vượt quá 100.000 ký tự.",
      "Ảnh không hợp lệ hoặc đã hết hạn, vui lòng chọn lại.",
      "Icon không hợp lệ hoặc đã hết hạn, vui lòng chọn lại.",
      "Thứ tự phải là số nguyên từ 0 đến 9999.",
    ]) {
      await expect(page.getByText(message, { exact: true }), message).toBeVisible();
    }
    await expect(page.locator("#cat-displayOrder")).toHaveAccessibleDescription("Thứ tự phải là số nguyên từ 0 đến 9999.");
    await expectAccessibleAndFitting(page, `${CATEGORY_NEW} with the server's 400 messages`);

    state.write = { status: 500, title: "boom" };
    await page.setViewportSize({ width: 1280, height: 800 });
    await saveButton(page).click();
    await expect(alertWith(page, "Không thể lưu danh mục. Vui lòng thử lại.")).toBeVisible();
    await expect(page.locator("#cat-name"), "the data stays after a failure").toHaveValue("Danh mục mới");
    await expectAccessibleAndFitting(page, `${CATEGORY_NEW} with a failed save`);
  });

  test("create page: the parent picker lists the options inside the viewport, a pick shows 'Xóa danh mục cha', which clears it; no axe violations", async ({
    page,
  }) => {
    for (const width of SCROLL_CHECK_WIDTHS) {
      await page.setViewportSize({ width, height: 800 });
      await page.goto(CATEGORY_NEW);
      await categoryFormLoaded(page);
      const box = page.getByRole("combobox", { name: /Chọn danh mục cha/ });
      await box.click();
      const options = page.getByRole("listbox", { name: "Chọn danh mục cha", exact: true }).getByRole("option");
      await expect(options).toHaveCount(PARENT_OPTIONS.length);
      const list = page.getByRole("listbox", { name: "Chọn danh mục cha", exact: true });
      await expect
        .poll(
          async () => {
            const b = await list.boundingBox();
            return b ? b.x >= -0.5 && b.x + b.width <= width + 0.5 : false;
          },
          { message: `the option list lies inside the viewport at ${width}` },
        )
        .toBe(true);
      await options.nth(2).click();
      const clear = page.getByRole("button", { name: "Xóa danh mục cha", exact: true });
      await expect(clear).toBeVisible();
      await expect(clear, "a 24 px target").toHaveCSS("min-height", "24px");
      await expectNoAxeViolations(page, `${CATEGORY_NEW} with a parent chosen at ${width}px`);
      await clear.click();
      await expect(clear).toHaveCount(0);
      await expect(box).toHaveValue("");
    }
  });

  test("create page: the image and icon fields upload, replace and remove; every refusal shows its message; no axe violations, no overflow", async ({
    page,
  }) => {
    await page.goto(CATEGORY_NEW);
    await categoryFormLoaded(page);
    const choose = page.getByRole("button", { name: "Chọn file Ảnh", exact: true });
    await expectFocusIndicatorAfterFocus(choose, "the 'Chọn file Ảnh' button");

    await page.getByLabel("Tệp Ảnh", { exact: true }).setInputFiles({ name: "a.png", mimeType: "image/png", buffer: PNG });
    const remove = page.getByRole("button", { name: "Xóa Ảnh", exact: true });
    await expect(remove).toBeVisible();
    await expect(page.getByRole("img", { name: "Ảnh", exact: true })).toBeVisible();
    await expectAccessibleAndFitting(page, `${CATEGORY_NEW} with an image`);

    // The type is checked before the upload; the server's refusals show as they come.
    await page
      .getByLabel("Tệp Icon", { exact: true })
      .setInputFiles({ name: "a.gif", mimeType: "image/gif", buffer: Buffer.from("GIF89a") });
    await expect(page.getByText("Chỉ chấp nhận ảnh JPEG, PNG hoặc WebP.", { exact: true })).toBeVisible();
    await expectAccessibleAndFitting(page, `${CATEGORY_NEW} with a type message`);

    state.upload = { status: 413 };
    await page.getByLabel("Tệp Icon", { exact: true }).setInputFiles({ name: "b.png", mimeType: "image/png", buffer: PNG });
    await expect(page.getByText("Tệp quá lớn.", { exact: true })).toBeVisible();
    await expectAccessibleAndFitting(page, `${CATEGORY_NEW} with an upload refusal`);

    state.upload = { status: 400, errors: { file: ["Chỉ chấp nhận ảnh JPEG, PNG hoặc WebP."] } };
    await page.getByLabel("Tệp Ảnh", { exact: true }).setInputFiles({ name: "c.png", mimeType: "image/png", buffer: PNG });
    await expect(page.getByText("Chỉ chấp nhận ảnh JPEG, PNG hoặc WebP.", { exact: true }).first()).toBeVisible();

    await remove.click();
    await expect(remove).toHaveCount(0);
  });

  test("create page: the editor toolbar, the link bar and a table; the editing surface draws its own 2 px ring; no axe violations, no overflow", async ({
    page,
  }) => {
    test.slow();
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto(CATEGORY_NEW);
    await categoryFormLoaded(page);
    const toolbar = page.getByRole("toolbar", { name: "Định dạng mô tả chi tiết", exact: true });
    await expect(toolbar.getByRole("button")).toHaveCount(13);
    await expect(toolbar.getByRole("combobox", { name: "Kiểu khối", exact: true })).toBeVisible();

    // The surface that holds focus is the one that shows the ring (the wrapper no longer does).
    const surface = editor(page);
    await surface.focus();
    await expectDrawnRing(surface, "the editor surface");
    const wrapper = surface.locator("xpath=ancestor::div[contains(@class,'rounded-control')][1]");
    expect(await wrapper.evaluate((el) => getComputedStyle(el).boxShadow), "the wrapper has no ring of its own").toBe("none");

    // Tab walk through the toolbar: every stop shows a ring.
    await toolbar.getByRole("combobox", { name: "Kiểu khối", exact: true }).focus();
    await expectVisibleFocus(page, 22);

    // A table: inserted, then its row and column commands switch on.
    await surface.click();
    await page.getByRole("button", { name: "Chèn bảng 3x3", exact: true }).click();
    await expect(surface.locator("table")).toHaveCount(1);
    await expect(page.getByRole("button", { name: "Thêm hàng", exact: true })).toBeEnabled();
    await expectAccessibleAndFitting(page, `${CATEGORY_NEW} with a table in the editor`);

    // The link bar, and its message for an address that is not http, https or mailto.
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.getByRole("button", { name: "Liên kết", exact: true }).click();
    const address = page.getByLabel("Địa chỉ liên kết", { exact: true });
    await expect(address).toBeVisible();
    await address.fill("javascript:alert(1)");
    await page.getByRole("button", { name: "Áp dụng", exact: true }).click();
    await expect(page.getByText("Chỉ chấp nhận liên kết http, https hoặc mailto.", { exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "Gỡ liên kết", exact: true })).toBeVisible();
    await expectAccessibleAndFitting(page, `${CATEGORY_NEW} with the link bar and its message`);
  });

  test("edit page: values and long values shown, no axe violations, no overflow, every Tab stop has a focus indicator", async ({ page }) => {
    test.slow();
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto(`${CATEGORIES}/${CATEGORY_ID}/edit`);
    await categoryFormLoaded(page);
    await expect(page.locator("#cat-name")).toHaveValue(LONG_NAME);
    await expect(page.locator("#cat-code")).toHaveValue(LONG_CODE);
    await expect(page.locator("#cat-displayOrder")).toHaveValue("7");
    await expect(page.locator("#cat-showOnHome")).toHaveValue("yes");
    await expect(page.getByRole("combobox", { name: "Trạng thái", exact: true })).toHaveValue("active");
    await expect(page.getByRole("combobox", { name: /Chọn danh mục cha/ })).toHaveValue("Danh mục cha (ngừng hoạt động)");
    await expect(page.getByRole("list", { name: "Tag website đã nhập", exact: true }).getByRole("listitem")).toHaveCount(20);
    await expect(editor(page)).toContainText("Tiêu đề lớn");
    await expect(editor(page).locator("table")).toHaveCount(1);
    await expect(page.getByRole("img", { name: `Ảnh ${LONG_NAME}`, exact: true })).toBeVisible();
    await expect(page.getByRole("img", { name: `Icon ${LONG_NAME}`, exact: true })).toBeVisible();
    await expectAccessibleAndFitting(page, `${CATEGORIES}/${CATEGORY_ID}/edit (stubbed data)`);
    await page.setViewportSize({ width: 1280, height: 800 });
    await expectVisibleFocus(page, 170);
  });

  test("edit page: a failed save keeps the long values and shows the Alert; no axe violations, no overflow", async ({ page }) => {
    state.write = { status: 500, title: "boom" };
    await page.goto(`${CATEGORIES}/${CATEGORY_ID}/edit`);
    await categoryFormLoaded(page);
    await saveButton(page).click();
    await expect(alertWith(page, "Không thể lưu danh mục. Vui lòng thử lại.")).toBeVisible();
    await expect(page.locator("#cat-name")).toHaveValue(LONG_NAME);
    await expectAccessibleAndFitting(page, `${CATEGORIES}/${CATEGORY_ID}/edit with a failed save`);
  });

  for (const status of [404, 500]) {
    test(`edit page: a ${status} answer shows the Alert${status === 500 ? " with 'Thử lại'" : " without a retry button"}; no axe violations, no overflow`, async ({
      page,
    }) => {
      state.detail = status;
      await page.goto(`${CATEGORIES}/${CATEGORY_ID}/edit`);
      const text = status === 404 ? "Không tìm thấy danh mục" : "Không tải được thông tin danh mục.";
      const alert = alertWith(page, text);
      await expect(alert).toBeVisible();
      await expect(alert.getByRole("button", { name: "Thử lại", exact: true })).toHaveCount(status === 500 ? 1 : 0);
      await expectAccessibleAndFitting(page, `${CATEGORIES}/${CATEGORY_ID}/edit (${status})`);
    });
  }

  test("edit page: the loading status names the load and its spinner is drawn; no axe violations, no overflow", async ({ page }) => {
    let release!: () => void;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    await page.route(new RegExp(`/api/v1/categories/${CATEGORY_ID}(\\?|$)`), async (route) => {
      if (await answerPreflight(route)) return;
      await gate;
      await fulfillJson(route, DETAIL);
    });
    await page.goto(`${CATEGORIES}/${CATEGORY_ID}/edit`);
    const loading = page.getByRole("status").filter({ hasText: "Đang tải thông tin danh mục..." });
    await expect(loading).toBeVisible();
    await expect(loading.locator("[data-essential-motion]")).toHaveCount(1);
    await expectAccessibleAndFitting(page, `${CATEGORIES}/${CATEGORY_ID}/edit (loading)`);
    release();
    await categoryFormLoaded(page);
  });
});

// ---------------------------------------------------------------------------------------------
// Reduced motion
// ---------------------------------------------------------------------------------------------

test.describe("category screens under reduced motion (T-271)", () => {
  test("no animation or transition in the list, its menus, its dialog and overlay", async ({ page }) => {
    await withReducedMotion(page);
    await stubApi(page);
    await page.goto(CATEGORIES);
    await categoryListLoaded(page);
    await expectNoMotion(categoryRegion(page), "category table");

    const menu = await openMenuByKeyboard(page, rowTrigger(page, 0));
    await expectNoMotion(menu, "row menu");
    const dialog = await activateItem(page, menu.getByRole("menuitem", { name: "Xóa", exact: true }), "Xóa danh mục");
    await expectNoMotion(dialog, "delete dialog");
    await expectNoMotion(page.locator('[data-slot="dialog-overlay"]'), "dialog overlay");
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();

    await listRow(page, 0).getByRole("checkbox").check();
    const bulk = await openMenuByKeyboard(page, bulkTrigger(page));
    await expectNoMotion(bulk, "bulk menu");
    await page.keyboard.press("Escape");
    await expect(bulk).toBeHidden();
  });

  test("no animation or transition in the form and its editor toolbar", async ({ page }) => {
    await withReducedMotion(page);
    await stubApi(page);
    await page.goto(CATEGORY_NEW);
    await categoryFormLoaded(page);
    await expectNoMotion(page.locator("form").filter({ has: page.locator("#cat-name") }), "category form");
  });

  test("no animation or transition in the form of the edit page", async ({ page }) => {
    await withReducedMotion(page);
    await stubApi(page);
    await page.goto(`${CATEGORIES}/${CATEGORY_ID}/edit`);
    await categoryFormLoaded(page);
    await expectNoMotion(page.locator("form").filter({ has: page.locator("#cat-name") }), "category edit form");
  });
});
