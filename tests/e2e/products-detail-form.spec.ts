import { expect, test, type Locator, type Page, type Route } from "@playwright/test";
import { expectNoAxeViolations } from "./support/axe";
import { expectVisibleFocus } from "./support/focus";
import { SCROLL_CHECK_WIDTHS, expectNoHorizontalScroll } from "./support/layout";
import { expectNoMotion, withReducedMotion } from "./support/motion";
import type { DepotListResponse } from "../../src/features/depot-filter/depots-api";
import type { ProductDetail } from "../../src/features/product-form/types";
import type {
  CategoryListResponse,
  ProductListItem,
  ProductListPage,
  ReferenceListResponse,
} from "../../src/features/products/types";

/**
 * Product detail and product form browser checks (T-262, REQ-007 v3 AC-007-15..19, -22..24, -26..28).
 * Routes: "/products" (the detail modal opens over it), "/products/{id}" (SCR-027), "/products/{id}/edit"
 * and "/products/new" (SCR-026), plus the brand quick-add dialog opened from the form.
 *
 * Two kinds of test, as in products-list.spec.ts:
 *  - real stack: whatever data the test stack holds (F-169 flagged no detail or form route);
 *  - stubbed: EP-008 (detail), EP-007 (list, also the parent search), EP-009, EP-010, EP-011 and the
 *    depot list answered from the typed data below, so the screen always shows a fully populated
 *    product: a long name, 20 labels, an image, mixed stock over several stores and a parent.
 */
const STOCK_LABEL = "Tồn kho theo cửa hàng";
const MODAL_NAME = "Chi tiết sản phẩm";
const BRAND_DIALOG = "Thêm thương hiệu";

// ---------------------------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------------------------

/** Waits for the running enter and exit animations of the page (the dialog fades in); skips endless ones. */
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

/**
 * Scroll containers inside `root` that scroll sideways, apart from named regions (the stock table
 * scrolls inside its own region by design). A long name that widens a card shows up here when the
 * page itself does not scroll because a modal body clips it.
 */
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

const tab = (scope: Page | Locator, name: string): Locator => scope.getByRole("tab", { name, exact: true });
const stockRegion = (scope: Page | Locator): Locator => scope.getByRole("region", { name: STOCK_LABEL, exact: true });

/** The detail page or modal has left its loading state (the tab strip is there). */
async function detailLoaded(scope: Page | Locator): Promise<void> {
  await expect(tab(scope, "Thông tin"), "detail still loading or not shown").toBeVisible();
}

async function formLoaded(page: Page): Promise<void> {
  await expect(
    page.getByRole("textbox", { name: "Tên sản phẩm", exact: true }),
    "Blocked: product form not shown (stack down or not logged in)",
  ).toBeVisible();
}

// ---------------------------------------------------------------------------------------------
// Real stack
// ---------------------------------------------------------------------------------------------

/** The id of the first product the stack lists, or null when it holds none. */
async function firstProductId(page: Page): Promise<string | null> {
  await page.goto("/products");
  await expect(
    page.getByRole("heading", { name: "Sản phẩm", exact: true }),
    "Blocked: product list not shown (stack down or not logged in)",
  ).toBeVisible();
  await expect(page.getByRole("region", { name: "Danh sách sản phẩm (đang tải)", exact: true })).toHaveCount(0);
  const links = page.getByRole("table").getByRole("link");
  if ((await links.count()) === 0) return null;
  const href = (await links.first().getAttribute("href")) ?? "";
  const match = /^\/products\/([0-9a-f-]{36})$/i.exec(href);
  return match ? match[1] : null;
}

test.describe("product detail and form on the real stack (T-262)", () => {
  test("detail page /products/{id}: no axe violations and no page overflow on every tab, visible focus", async ({ page }) => {
    const id = await firstProductId(page);
    test.skip(id === null, "the stack holds no product; the stubbed tests below measure the detail route");
    await page.goto(`/products/${id}`);
    await detailLoaded(page);
    await expectAccessibleAndFitting(page, `/products/${id} (Thông tin)`);
    await tab(page, "Tồn kho").click();
    await expectAccessibleAndFitting(page, `/products/${id} (Tồn kho)`);
    await tab(page, "Ảnh").click();
    await expectAccessibleAndFitting(page, `/products/${id} (Ảnh)`);
    await page.setViewportSize({ width: 1280, height: 800 });
    await expectVisibleFocus(page, 60);
  });

  test("edit page /products/{id}/edit: no axe violations, no page overflow, visible focus", async ({ page }) => {
    const id = await firstProductId(page);
    test.skip(id === null, "the stack holds no product; the stubbed tests below measure the edit route");
    await page.goto(`/products/${id}/edit`);
    await formLoaded(page);
    await expectAccessibleAndFitting(page, `/products/${id}/edit`);
    await page.setViewportSize({ width: 1280, height: 800 });
    await expectVisibleFocus(page, 120);
  });

  test("create page /products/new: no axe violations, no page overflow, visible focus", async ({ page }) => {
    await page.goto("/products/new");
    await formLoaded(page);
    await expectAccessibleAndFitting(page, "/products/new");
    await page.setViewportSize({ width: 1280, height: 800 });
    await expectVisibleFocus(page, 120);
  });

  test("create page with errors shown: no axe violations and no page overflow", async ({ page }) => {
    await page.goto("/products/new");
    await formLoaded(page);
    await page.getByRole("button", { name: "Lưu", exact: true }).click();
    await expect(page.getByText("Vui lòng nhập tên sản phẩm.", { exact: true })).toBeVisible();
    await expectAccessibleAndFitting(page, "/products/new with errors");
  });

  test("an unknown product id shows the not-found alert: no axe violations, no overflow", async ({ page }) => {
    await page.goto("/products/0194c000-0000-7000-8000-0000000000ff");
    await expect(page.getByText("Không tìm thấy sản phẩm", { exact: true })).toBeVisible();
    await expectAccessibleAndFitting(page, "/products/{unknown id}");
  });
});

// ---------------------------------------------------------------------------------------------
// Stubbed data (EP-008, EP-007, EP-009, EP-010, EP-011, depots)
// ---------------------------------------------------------------------------------------------

const ID = "0194c000-0000-7000-8000-0000000000a1";
const PARENT_ID = "0194c000-0000-7000-8000-0000000000a0";
const GIF = "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";
const UNBROKEN = "X".repeat(60);
const NAME =
  `Nước hoa nữ cao cấp phiên bản giới hạn dành cho các dịp lễ đặc biệt dung tích lớn kèm hộp quà tặng và túi giấy sang trọng ${UNBROKEN}`;
const LONG_TAG = `nhan-${"z".repeat(70)}`;
const TAGS = [...Array.from({ length: 19 }, (_, i) => `Nhãn ${i + 1}`), LONG_TAG];
const AT = "2026-12-18T10:05:00Z";

const DEPOTS: DepotListResponse = {
  items: Array.from({ length: 8 }, (_, i) => ({
    id: `0193b8a4-0000-7000-8000-00000000000${i + 1}`,
    code: `CH${i + 1}`,
    name: i === 2 ? "Cửa hàng có tên rất dài ở khu vực trung tâm thương mại thành phố" : `Cửa hàng ${i + 1}`,
    type: "store",
  })),
};

const ORPHAN_DEPOT = { id: "0193b8a4-0000-7000-8000-0000000000ff", name: "Kho đã ngừng sử dụng" };

/** Quantities in the column order of the stock tab: Tồn, Lỗi, Đang giao hàng, Tạm giữ, Có thể bán. */
const stockOf = (depot: { id: string; name: string }, n: [number, number, number, number, number]) => ({
  depotId: depot.id,
  depotName: depot.name,
  qtyOnHand: n[0],
  qtyDefective: n[1],
  qtyInTransit: n[2],
  qtyReserved: n[3],
  qtyAvailable: n[4],
  qtySoldUnconfirmed: 0,
  qtyConfirmed: 0,
  updatedAt: AT,
});

/** Stock in six of the eight stores (zero, negative and large figures) and in one the list no longer offers. */
const STOCK = [
  stockOf(DEPOTS.items[0], [120, 2, 5, 10, 103]),
  stockOf(DEPOTS.items[1], [0, 0, 0, 0, 0]),
  stockOf(DEPOTS.items[2], [-3, 0, 0, 0, -3]),
  stockOf(DEPOTS.items[3], [999999, 12, 340, 1200, 998000]),
  stockOf(DEPOTS.items[4], [7, 0, 0, 0, 7]),
  stockOf(DEPOTS.items[5], [45, 1, 3, 0, 41]),
  stockOf(ORPHAN_DEPOT, [4, 0, 0, 0, 4]),
];

const DETAIL: ProductDetail = {
  id: ID,
  code: "SKU-FULL-001",
  barcode: "8935000000017",
  name: NAME,
  imageUrl: GIF,
  unit: "Bộ",
  costPrice: "9007199254740993", // 2^53 + 1
  sellPrice: "999999999999999999",
  isActive: true,
  productType: "standard",
  categoryId: "cat-1",
  categoryName: "Nước hoa",
  brandId: "brand-1",
  brandName: "Gucci",
  supplierId: "sup-1",
  supplierName: "Công ty Thùy Ngân",
  parentId: PARENT_ID,
  weight: 0.25,
  apiId: null,
  tags: TAGS,
  attributes: {},
  totals: {
    qtyOnHand: 1000172,
    qtyDefective: 15,
    qtyInTransit: 348,
    qtyReserved: 1210,
    qtyAvailable: 998000,
    qtySoldUnconfirmed: 0,
    qtyConfirmed: 0,
  },
  stockByDepot: STOCK,
  variants: [],
  createdAt: AT,
  updatedAt: AT,
  status: "selling",
  parentCode: "PARENT-001",
  parentName: "Dòng sản phẩm cha",
  purchasePrice: 1930000,
  wholesalePrice: 2480000,
  sellMarginPercent: 37.14,
  wholesaleMarginPercent: 11.29,
  purchasePriceIncludesVat: true,
  salePriceIncludesVat: false,
  purchaseVatRate: 8,
  saleVatRate: 10,
  lengthCm: 12.5,
  widthCm: 8,
  heightCm: 20,
  weightGrams: 250,
  imageFileId: null,
  createdByName: "Nguyễn Văn Quản Trị Viên",
};

const asListItem = (d: ProductDetail): ProductListItem => ({
  id: d.id,
  code: d.code,
  barcode: d.barcode,
  name: d.name,
  imageUrl: d.imageUrl,
  imageFileId: d.imageFileId,
  unit: d.unit,
  costPrice: d.costPrice,
  sellPrice: d.sellPrice,
  isActive: d.isActive,
  productType: d.productType,
  categoryId: d.categoryId,
  brandId: d.brandId,
  brandName: d.brandName,
  supplierId: d.supplierId,
  parentId: d.parentId,
  qtyOnHand: d.totals.qtyOnHand,
  qtyDefective: d.totals.qtyDefective,
  qtyInTransit: d.totals.qtyInTransit,
  qtyReserved: d.totals.qtyReserved,
  qtyAvailable: d.totals.qtyAvailable,
  qtySoldUnconfirmed: 0,
  qtyConfirmed: 0,
  createdAt: d.createdAt,
  updatedAt: d.updatedAt,
});

const CATEGORIES: CategoryListResponse = {
  items: [
    { id: "cat-1", code: "NH", name: "Nước hoa", parentId: null },
    { id: "cat-2", code: "MP", name: "Mỹ phẩm", parentId: null },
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

function corsHeaders(route: Route): Record<string, string> {
  const origin = route.request().headers()["origin"];
  return origin ? { "access-control-allow-origin": origin, "access-control-allow-credentials": "true" } : {};
}

async function fulfillJson(route: Route, body: unknown): Promise<void> {
  // The server sends 64-bit amounts as bare integers; the app reads them without losing digits.
  const text = JSON.stringify(body).replace(/"(\d{16,})"/g, "$1");
  await route.fulfill({ status: 200, contentType: "application/json", headers: corsHeaders(route), body: text });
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
  /** The EP-008 answer: a product, or the status of an error answer. Default: the fully populated product. */
  detail?: ProductDetail | number;
}

async function stubApi(page: Page, options: StubOptions = {}): Promise<void> {
  const detail = options.detail ?? DETAIL;
  const list: ProductListPage = {
    items: [asListItem(DETAIL)],
    page: 1,
    pageSize: 20,
    totalCount: 1,
    depotId: null,
  };
  // EP-007: the list and the parent search. The pattern needs `(\?|$)`: it must not match `/products/{id}`.
  await page.route(/\/api\/v1\/products(\?|$)/, async (route) => {
    if (await answerPreflight(route)) return;
    await fulfillJson(route, list);
  });
  await page.route(new RegExp(`/api/v1/products/${ID}(\\?|$)`), async (route) => {
    if (await answerPreflight(route)) return;
    if (typeof detail === "number") await fulfillProblem(route, detail);
    else await fulfillJson(route, detail);
  });
  const lists: Array<[RegExp, unknown]> = [
    [/\/api\/v1\/depots(\?|$)/, DEPOTS],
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

/** Opens the product list and the detail modal over it. */
async function openModal(page: Page): Promise<{ dialog: Locator; opener: Locator }> {
  await page.goto("/products");
  await expect(
    page.getByRole("heading", { name: "Sản phẩm", exact: true }),
    "Blocked: product list not shown (stack down or not logged in)",
  ).toBeVisible();
  const opener = page.getByRole("table").locator(`a[href="/products/${ID}"]`);
  await expect(opener, "the stubbed product is not listed").toBeVisible();
  await opener.click();
  const dialog = page.getByRole("dialog", { name: MODAL_NAME, exact: true });
  await expect(dialog, "detail modal did not open").toBeVisible();
  await detailLoaded(dialog);
  await settled(page);
  return { dialog, opener };
}

test.describe("product detail with stubbed data (T-262)", () => {
  test.beforeEach(async ({ page }) => {
    await stubApi(page);
  });

  test("detail page shows the populated product and fits, with no axe violations, on every tab", async ({ page }) => {
    await page.goto(`/products/${ID}`);
    await detailLoaded(page);
    const panel = page.getByRole("tabpanel");
    await expect(panel).toContainText(UNBROKEN);
    await expect(panel).toContainText("SKU-FULL-001");
    await expect(panel).toContainText("(Lãi: 37,14%)");
    await expect(page.getByRole("region", { name: "Nhãn", exact: true }).getByRole("listitem")).toHaveCount(TAGS.length);
    await expect(page.getByRole("region", { name: "Nhãn", exact: true })).toContainText(LONG_TAG);
    await expectAccessibleAndFitting(page, `/products/${ID} (Thông tin)`);

    await tab(page, "Tồn kho").click();
    const region = stockRegion(page);
    await expect(region).toBeVisible();
    // Eight stores plus the one the list no longer offers.
    await expect(region.locator("tbody tr")).toHaveCount(DEPOTS.items.length + 1);
    await expect(region).toContainText("999.999");
    await expect(region).toContainText("-3");
    await expect(region).toContainText(ORPHAN_DEPOT.name);
    await expectAccessibleAndFitting(page, `/products/${ID} (Tồn kho)`);

    await tab(page, "Ảnh").click();
    await expect(page.getByRole("img", { name: `Ảnh của ${NAME}`, exact: true })).toBeVisible();
    await expectAccessibleAndFitting(page, `/products/${ID} (Ảnh)`);
  });

  test("at 360 the stock table scrolls inside its own region, and Tab reaches the region with a focus indicator", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto(`/products/${ID}`);
    await detailLoaded(page);
    await tab(page, "Tồn kho").click();
    const region = stockRegion(page);
    await expect(region, "named stock region").toBeAttached();
    await expect(region).toHaveAttribute("tabindex", "0");
    const overflow = await region.evaluate((el) => ({
      inner: el.scrollWidth - el.clientWidth,
      page: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    }));
    expect(overflow.inner, "the table is wider than its region, so the region scrolls").toBeGreaterThan(0);
    expect(overflow.page, "the page itself does not scroll sideways").toBeLessThanOrEqual(0);
    await tabTo(page, region, 120, `the region "${STOCK_LABEL}"`);
    await expectFocusIndicator(region, `the region "${STOCK_LABEL}"`);
  });

  test("every Tab stop of the detail page shows a visible focus indicator", async ({ page }) => {
    await page.goto(`/products/${ID}`);
    await detailLoaded(page);
    await tab(page, "Tồn kho").click();
    await expectVisibleFocus(page, 80);
  });

  test("the modal over the list: no axe violations, fits at 360, 768 and 1280, three tabs, header controls", async ({ page }) => {
    const { dialog } = await openModal(page);
    await expect(dialog.getByRole("heading", { level: 2 })).toContainText(UNBROKEN);
    const link = dialog.getByRole("link", { name: /\(mở trang mới\)/ });
    await expect(link).toHaveAttribute("href", `/products/${ID}`);
    await expect(link).toHaveAttribute("target", "_blank");
    await expect(dialog.getByRole("button", { name: "Phóng to", exact: true })).toBeVisible();
    await expect(dialog.getByRole("button", { name: "Đóng", exact: true })).toBeVisible();

    await expectAxeAtAllWidths(page, "/products with the detail modal (Thông tin)");
    await expectDialogFits(page, dialog, "modal (Thông tin)");
    await expectNoHorizontalScroll(page);

    await tab(dialog, "Tồn kho").click();
    await expect(stockRegion(dialog)).toBeVisible();
    await expectAxeAtAllWidths(page, "/products with the detail modal (Tồn kho)");
    await expectDialogFits(page, dialog, "modal (Tồn kho)");

    await tab(dialog, "Ảnh").click();
    await expect(dialog.getByRole("img", { name: `Ảnh của ${NAME}`, exact: true })).toBeVisible();
    await expectAxeAtAllWidths(page, "/products with the detail modal (Ảnh)");
    await expectDialogFits(page, dialog, "modal (Ảnh)");
  });

  test("in the modal at 360 the stock region scrolls inside and Tab reaches it; every Tab stop shows a focus indicator", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    const { dialog } = await openModal(page);
    await tab(dialog, "Tồn kho").click();
    const region = stockRegion(dialog);
    await expect(region).toBeVisible();
    const inner = await region.evaluate((el) => el.scrollWidth - el.clientWidth);
    expect(inner, "the table is wider than its region, so the region scrolls").toBeGreaterThan(0);
    await tabTo(page, region, 20, `the region "${STOCK_LABEL}" in the modal`);
    await expectFocusIndicator(region, `the region "${STOCK_LABEL}"`);
    // The modal keeps Tab inside, so a few stops cover every control of the modal.
    await expectVisibleFocus(page, 16);
    expect(
      await dialog.evaluate((el) => el.contains(document.activeElement)),
      "focus stays in the modal after 16 Tab stops",
    ).toBe(true);
  });

  test("fullscreen fills the viewport and fits, the shared title is read but not shown, Escape returns focus to the link", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    const { dialog, opener } = await openModal(page);

    // The shared title is visually hidden (1 x 1 px); the header row shows the name as a link.
    const title = dialog.locator('[data-slot="dialog-title"]');
    await expect(title).toHaveText(MODAL_NAME);
    const titleBox = await title.boundingBox();
    expect(titleBox && titleBox.width <= 1 && titleBox.height <= 1, "the shared title is sr-only").toBe(true);

    await dialog.getByRole("button", { name: "Phóng to", exact: true }).click();
    await settled(page);
    await expect(dialog.getByRole("button", { name: "Thu nhỏ", exact: true })).toBeVisible();
    for (const width of SCROLL_CHECK_WIDTHS) {
      await page.setViewportSize({ width, height: 800 });
      // Largest gap (px) between the modal's box and the viewport; 2 px allows for rounding.
      await expect
        .poll(
          async () => {
            const box = await dialog.boundingBox();
            return box
              ? Math.max(Math.abs(box.x), Math.abs(box.y), Math.abs(box.width - width), Math.abs(box.height - 800))
              : Infinity;
          },
          { message: `fullscreen modal fills the viewport at ${width}` },
        )
        .toBeLessThanOrEqual(2);
    }
    await expectAxeAtAllWidths(page, "/products with the detail modal fullscreen");
    await expectDialogFits(page, dialog, "modal fullscreen");

    await dialog.getByRole("button", { name: "Thu nhỏ", exact: true }).click();
    await expect(dialog.getByRole("button", { name: "Phóng to", exact: true })).toBeVisible();

    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(opener, "focus returns to the link that opened the modal").toBeFocused();
  });

  test("a service shows the 'no stock' and 'no image' states with no axe violations", async ({ page }) => {
    await page.unrouteAll({ behavior: "ignoreErrors" });
    await stubApi(page, { detail: { ...DETAIL, productType: "service", stockByDepot: [], imageUrl: null, tags: [] } });
    await page.goto(`/products/${ID}`);
    await detailLoaded(page);
    await tab(page, "Tồn kho").click();
    await expect(page.getByText("Không quản lý tồn kho", { exact: true })).toBeVisible();
    await expectAccessibleAndFitting(page, "service: Tồn kho");
    await tab(page, "Ảnh").click();
    await expect(page.getByText("Chưa có ảnh", { exact: true })).toBeVisible();
    await expectAccessibleAndFitting(page, "service: Ảnh");
  });

  for (const status of [404, 500]) {
    test(`a ${status} answer shows the alert on the page and in the modal, with no axe violations`, async ({ page }) => {
      await page.unrouteAll({ behavior: "ignoreErrors" });
      await stubApi(page, { detail: status });
      await page.goto(`/products/${ID}`);
      const message = status === 404 ? "Không tìm thấy sản phẩm" : "Không tải được thông tin sản phẩm.";
      await expect(page.getByRole("alert").filter({ hasText: message })).toBeVisible();
      await expectAccessibleAndFitting(page, `/products/${ID} (${status})`);

      // The same answer inside the modal: the alert sits in the modal body.
      await page.goto("/products");
      const opener = page.getByRole("table").locator(`a[href="/products/${ID}"]`);
      await expect(opener).toBeVisible();
      await opener.click();
      const dialog = page.getByRole("dialog", { name: MODAL_NAME, exact: true });
      await expect(dialog.getByRole("alert")).toBeVisible();
      await settled(page);
      await expectAxeAtAllWidths(page, `modal (${status})`);
      await expectDialogFits(page, dialog, `modal (${status})`);
    });
  }
});

test.describe("product form with stubbed data (T-262)", () => {
  test.beforeEach(async ({ page }) => {
    await stubApi(page);
  });

  test("edit form: values, 20 labels and image shown; no axe violations; no overflow; every Tab stop has a focus indicator", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto(`/products/${ID}/edit`);
    await formLoaded(page);
    await expect(page.getByRole("textbox", { name: "Tên sản phẩm", exact: true })).toHaveValue(NAME);
    await expect(page.getByRole("list", { name: "Nhãn đã nhập", exact: true }).getByRole("listitem")).toHaveCount(TAGS.length);
    await expect(page.getByRole("img", { name: "Ảnh sản phẩm đã chọn", exact: true })).toBeVisible();
    await expect(page.getByRole("combobox", { name: "Nhà cung cấp", exact: true })).toHaveValue("Công ty Thùy Ngân");

    // Layout (unchanged): the information and price cards share a row from 1024 px and stack below it.
    const cards = async () => ({
      info: await page.getByRole("region", { name: "Thông tin sản phẩm", exact: true }).boundingBox(),
      price: await page.getByRole("region", { name: "Giá sản phẩm", exact: true }).boundingBox(),
    });
    const wide = await cards();
    expect(wide.info && wide.price && Math.abs(wide.info.y - wide.price.y) < 2, "at 1280 the two cards share a row").toBe(true);
    expect(wide.info && wide.price && wide.price.x > wide.info.x, "at 1280 the price card is right of the information card").toBe(true);
    await page.setViewportSize({ width: 768, height: 800 });
    await expect
      .poll(async () => {
        const c = await cards();
        return c.info && c.price ? c.price.y > c.info.y + c.info.height - 2 : false;
      }, { message: "at 768 the price card is below the information card" })
      .toBe(true);

    await expectAccessibleAndFitting(page, `/products/${ID}/edit (stubbed data)`);
    await page.setViewportSize({ width: 1280, height: 800 });
    await expectVisibleFocus(page, 160);
  });

  test("create form: empty submit shows the field error and the summary; no axe violations; no overflow", async ({ page }) => {
    await page.goto("/products/new");
    await formLoaded(page);
    await expectAccessibleAndFitting(page, "/products/new (stubbed data)");

    await page.getByRole("button", { name: "Lưu", exact: true }).click();
    const field = page.getByText("Vui lòng nhập tên sản phẩm.", { exact: true });
    await expect(field).toBeVisible();
    await expect(page.getByText("Vui lòng kiểm tra các trường được đánh dấu.", { exact: true })).toBeVisible();
    await expect(page.getByRole("textbox", { name: "Tên sản phẩm", exact: true })).toHaveAttribute("aria-invalid", "true");
    await expectAccessibleAndFitting(page, "/products/new with errors (stubbed data)");
  });

  test("create form: a long label wraps in its chip and the 20 labels fit at 360, 768 and 1280", async ({ page }) => {
    await page.goto("/products/new");
    await formLoaded(page);
    const input = page.getByRole("textbox", { name: "Nhãn", exact: true });
    for (const tag of TAGS) {
      await input.fill(tag);
      await input.press("Enter");
    }
    const list = page.getByRole("list", { name: "Nhãn đã nhập", exact: true });
    await expect(list.getByRole("listitem")).toHaveCount(TAGS.length);
    await expect(list.getByRole("button", { name: `Xóa nhãn ${LONG_TAG}`, exact: true })).toBeVisible();
    const remove = await list.getByRole("button", { name: "Xóa nhãn Nhãn 1", exact: true }).boundingBox();
    expect(remove && remove.width >= 24 && remove.height >= 24, "the chip remove button is at least 24 x 24 (WCAG 2.5.8)").toBe(true);
    await expectAccessibleAndFitting(page, "/products/new with 20 labels");
  });

  test("brand quick-add dialog: no axe violations, fits, Escape closes it and returns focus to the '+' button", async ({ page }) => {
    await page.goto("/products/new");
    await formLoaded(page);
    const opener = page.getByRole("button", { name: BRAND_DIALOG, exact: true });
    await opener.click();
    const dialog = page.getByRole("dialog", { name: BRAND_DIALOG, exact: true });
    await expect(dialog, "brand dialog did not open").toBeVisible();
    await settled(page);
    await expectAxeAtAllWidths(page, "/products/new with the brand dialog");
    await expectNoHorizontalScroll(page);
    await expectDialogFits(page, dialog, "brand dialog");

    // The error state of the dialog.
    await dialog.getByRole("button", { name: "Thêm", exact: true }).click();
    await expect(dialog.getByText("Vui lòng nhập tên thương hiệu (tối đa 100 ký tự).", { exact: true })).toBeVisible();
    await expectAxeAtAllWidths(page, "/products/new with the brand dialog and its error");
    await expectDialogFits(page, dialog, "brand dialog with error");

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(opener, "focus returns to the button that opened the dialog").toBeFocused();
  });
});

test.describe("product detail and form under reduced motion (T-262)", () => {
  test("no animation or transition in the modal, its overlay, the form and the brand dialog", async ({ page }) => {
    await withReducedMotion(page);
    await stubApi(page);
    const { dialog } = await openModal(page);
    await expectNoMotion(dialog, "detail modal");
    await expectNoMotion(page.locator('[data-slot="dialog-overlay"]'), "modal overlay");
    await tab(dialog, "Tồn kho").click();
    await expectNoMotion(dialog, "detail modal (Tồn kho)");
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();

    await page.goto("/products/new");
    await formLoaded(page);
    await expectNoMotion(page.locator("form").first(), "product form");
    await page.getByRole("button", { name: BRAND_DIALOG, exact: true }).click();
    const brand = page.getByRole("dialog", { name: BRAND_DIALOG, exact: true });
    await expect(brand).toBeVisible();
    await expectNoMotion(brand, "brand dialog");
    await expectNoMotion(page.locator('[data-slot="dialog-overlay"]'), "brand dialog overlay");
  });
});
