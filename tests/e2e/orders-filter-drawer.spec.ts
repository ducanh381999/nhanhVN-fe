import { expect, test, type Locator, type Page, type Route } from "@playwright/test";
import { expectNoAxeViolations } from "./support/axe";
import { expectVisibleFocus } from "./support/focus";
import { SCROLL_CHECK_WIDTHS } from "./support/layout";
import type { OrderListItem, OrderListPage, OrderStatusItem, OrderTabCounts } from "../../src/features/orders/types";

/**
 * Advanced filter drawer SCR-035 browser checks (T-367, REQ-023 phase O1; AC-023-25..31, 44..53, 77).
 * Route "/orders". EP-025, EP-027, EP-012, EP-009, EP-062, EP-028 and the favorites EP-064..EP-066 are
 * answered from typed data below; the favorites keep their state for the length of one test, as the
 * server does. Run it when the stack is up; without a logged-in session the heading check fails with
 * "Blocked". The page itself (tabs, table, quick bar) is checked in orders-list.spec.ts (T-366).
 */
const ROUTE = "/orders";
const TABLE_NAME = "Danh sách đơn hàng";
const DRAWER_NAME = "Bộ lọc nâng cao";
const TAY_SON = "0193b8a4-0000-7000-8000-000000000001";
const CATEGORY_ID = "0193c000-0000-7000-8000-000000000001";
const INITIAL_FAVORITES = ["status", "label", "salesChannel", "orderSource"];
const STAR = "Đánh dấu bộ lọc hay dùng: ";

const STATUSES: OrderStatusItem[] = (
  [
    [54, "Mới", "processing", "Đang xử lý"],
    [60, "Thành công", "completed", "Kết thúc"],
    [68, "Hết hàng", "stockPending", "Chờ xử lý tồn"],
    [59, "Đang chuyển", "shipping", "Vận chuyển"],
  ] as const
).map(([code, name, group, groupName]) => ({ code, name, group, groupName }));

const TAB_COUNTS: OrderTabCounts = { processing: 0, warehouse: 0, shipping: 0, stockPending: 0 };

function order(n: number): OrderListItem {
  return {
    id: `0194a0c0-0000-7000-8000-${String(n).padStart(12, "0")}`,
    number: 3000 - n,
    createdAt: "2026-12-29T10:36:00.000Z",
    depotId: TAY_SON,
    depotName: "Tây Sơn",
    channelId: "0194a000-0000-7000-8000-000000000001",
    channelName: "Bán lẻ",
    status: 60,
    statusName: "Thành công",
    statusGroup: "completed",
    customer: { name: "Khánh Linh", phone: "0981615863" },
    stockIssued: true,
    orderDiscountAmount: 0,
    totalAmount: 2_650_000,
    balanceAmount: 0,
    paymentMethod: "cash",
    note: null,
    lines: [
      {
        lineNo: 1,
        productId: `0193d000-0000-7000-8000-${String(n).padStart(12, "0")}`,
        productCode: `SP${String(n).padStart(5, "0")}`,
        productName: `Sản phẩm mẫu ${n}`,
        imageFileId: null,
        imageUrl: null,
        unitPrice: 2_650_000,
        quantity: 1,
        allocatedDiscountAmount: 0,
      },
    ],
    nextStatuses: [{ status: 63, statusName: "Khách hủy", stockEffect: "restore" }],
  };
}

const ORDERS = [order(1), order(2), order(3)];

async function answerPreflight(route: Route): Promise<boolean> {
  if (route.request().method() !== "OPTIONS") return false;
  const headers = route.request().headers();
  await route.fulfill({
    status: 204,
    headers: {
      "access-control-allow-origin": headers["origin"] ?? "*",
      "access-control-allow-credentials": "true",
      "access-control-allow-headers": headers["access-control-request-headers"] ?? "authorization, content-type",
      "access-control-allow-methods": "GET, PUT, DELETE, OPTIONS",
    },
  });
  return true;
}

async function fulfillJson(route: Route, body: unknown, status = 200): Promise<void> {
  const origin = route.request().headers()["origin"];
  await route.fulfill({
    status,
    contentType: "application/json",
    headers: origin ? { "access-control-allow-origin": origin, "access-control-allow-credentials": "true" } : {},
    body: JSON.stringify(body),
  });
}

interface Stub {
  /** The query string of every EP-025 request, in order. */
  listUrls: string[];
  /** The marked filters the "server" holds. */
  favorites: string[];
  /** Every EP-065 and EP-066 request, in order. */
  writes: { method: string; key: string }[];
  /** The next write of this key is refused with 500. */
  failNextWrite: (key: string) => void;
}

async function stubApi(page: Page): Promise<Stub> {
  const failing = new Set<string>();
  const stub: Stub = { listUrls: [], favorites: [...INITIAL_FAVORITES], writes: [], failNextWrite: (key) => failing.add(key) };
  await page.route(/\/api\/v1\/depots(\?|$)/, async (route) => {
    if (await answerPreflight(route)) return;
    await fulfillJson(route, { items: [{ id: TAY_SON, code: "TS", name: "Tây Sơn", type: "store" }] });
  });
  await page.route(/\/api\/v1\/order-statuses(\?|$)/, async (route) => {
    if (await answerPreflight(route)) return;
    await fulfillJson(route, { items: STATUSES });
  });
  await page.route(/\/api\/v1\/categories(\?|$)/, async (route) => {
    if (await answerPreflight(route)) return;
    await fulfillJson(route, { items: [{ id: CATEGORY_ID, code: "NH", name: "Nước hoa", parentId: null }] });
  });
  await page.route(/\/api\/v1\/customer-tags(\?|$)/, async (route) => {
    if (await answerPreflight(route)) return;
    await fulfillJson(route, { items: ["VIP", "Sỉ"] });
  });
  await page.route(/\/api\/v1\/sales-channels(\?|$)/, async (route) => {
    if (await answerPreflight(route)) return;
    await fulfillJson(route, {
      items: [
        { id: "0194a000-0000-7000-8000-000000000001", code: "RETAIL", name: "Bán lẻ" },
        { id: "0194a000-0000-7000-8000-000000000002", code: "WHOLESALE", name: "Bán sỉ" },
      ],
    });
  });
  await page.route(/\/api\/v1\/orders\/filter-favorites(\/[^?]*)?(\?|$)/, async (route) => {
    if (await answerPreflight(route)) return;
    const request = route.request();
    const key = decodeURIComponent(new URL(request.url()).pathname.split("/filter-favorites/")[1] ?? "");
    if (request.method() === "GET") {
      await fulfillJson(route, { items: stub.favorites });
      return;
    }
    stub.writes.push({ method: request.method(), key });
    if (failing.delete(key)) {
      await fulfillJson(route, { type: "", title: "Server error", status: 500, traceId: "00-e2e-00" }, 500);
      return;
    }
    if (request.method() === "PUT" && !stub.favorites.includes(key)) stub.favorites.push(key);
    if (request.method() === "DELETE") stub.favorites = stub.favorites.filter((k) => k !== key);
    await fulfillJson(route, { items: stub.favorites });
  });
  await page.route(/\/api\/v1\/orders(\?|$)/, async (route) => {
    if (await answerPreflight(route)) return;
    const url = new URL(route.request().url());
    stub.listUrls.push(url.search);
    const body: OrderListPage = {
      items: ORDERS,
      page: 1,
      pageSize: 50,
      totalCount: ORDERS.length,
      depotId: url.searchParams.get("depotId"),
      tabCounts: TAB_COUNTS,
    };
    await fulfillJson(route, body);
  });
  return stub;
}

const query = (search: string | undefined) => new URLSearchParams(search);

/** Opens the list, presses the chevron of "Lọc" and waits until the lists of the fields and the stars are ready. */
async function openDrawer(page: Page): Promise<Locator> {
  await page.goto(ROUTE);
  await expect(
    page.getByRole("heading", { name: TABLE_NAME, exact: true }),
    "Blocked: order list not shown (stack down or not logged in)",
  ).toBeVisible();
  await expect(page.getByRole("region", { name: `${TABLE_NAME} (đang tải)` }), "list still loading").toHaveCount(0);
  await page.getByRole("button", { name: DRAWER_NAME, exact: true }).click();
  const dialog = page.getByRole("dialog", { name: DRAWER_NAME, exact: true });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByLabel("Kênh bán", { exact: true })).toBeEnabled();
  await expect(dialog.locator('[data-field="category"] input')).toBeEnabled();
  await expect(star(dialog, "Ghi chú")).toBeEnabled();
  return dialog;
}

const star = (dialog: Locator, label: string) => dialog.getByRole("button", { name: `${STAR}${label}`, exact: true });
const apply = (dialog: Locator) => dialog.getByRole("button", { name: "Lọc", exact: true }).click();
/** The keys of the rows on the tab in view, in document order. */
const shownFields = async (dialog: Locator) =>
  dialog.locator("[data-field]").evaluateAll((rows) => rows.map((row) => row.getAttribute("data-field")));

test.describe("order filter drawer with stubbed data (T-367)", () => {
  let stub: Stub;
  test.beforeEach(async ({ page }) => {
    stub = await stubApi(page);
  });

  test("opens from the chevron with two tabs and 49 fields in four columns of 13, 12, 12 and 12 (AC-023-25, -27)", async ({ page }) => {
    const dialog = await openDrawer(page);
    await expect(dialog.getByRole("tab")).toHaveText(["Tất cả bộ lọc", "Bộ lọc hay dùng"]);
    await expect(dialog.getByRole("tab", { name: "Tất cả bộ lọc", exact: true })).toHaveAttribute("aria-selected", "true");
    await expect(dialog.getByRole("button", { name: "Lọc", exact: true })).toBeVisible();
    await expect(dialog.getByRole("button", { name: "Xóa bộ lọc", exact: true })).toBeVisible();
    await expect(dialog.getByRole("button", { name: "Đóng bộ lọc", exact: true })).toBeVisible();
    await expect(dialog.locator("ul[data-column]")).toHaveCount(4);
    for (const [index, count] of [13, 12, 12, 12].entries()) {
      await expect(dialog.locator(`ul[data-column="${index + 1}"] > li[data-field]`)).toHaveCount(count);
    }
  });

  test("shows 25 fields disabled with Chưa hỗ trợ, ID từ API greyed, and 24 fields working (AC-023-28, -43)", async ({ page }) => {
    const dialog = await openDrawer(page);
    await expect(dialog.getByText("Chưa hỗ trợ", { exact: true })).toHaveCount(25);
    await expect(dialog.getByLabel("Mã vận đơn", { exact: true })).toBeDisabled();
    await expect(dialog.getByLabel("Hãng vận chuyển", { exact: true })).toBeDisabled();
    await expect(dialog.getByLabel("ID từ API", { exact: true })).toBeDisabled();
    await expect(dialog.getByLabel("Tổng thu hộ: so sánh", { exact: true })).toBeDisabled();
    for (const label of ["Khách hàng", "Ghi chú", "Sản phẩm", "Trạng thái", "Kênh bán", "Số lượng SP: từ", "Ngày xác nhận: từ ngày", "Ngày giao hàng: từ ngày"]) {
      await expect(dialog.getByLabel(label, { exact: true }), label).toBeEnabled();
    }
  });

  test("applies the typed values from page 1, closes, and shows them in the quick bar (AC-023-29)", async ({ page }) => {
    const dialog = await openDrawer(page);
    // Read after the page has loaded: before openDrawer() goes to the route, the address is "about:blank".
    const address = page.url();
    await dialog.getByLabel("Khách hàng", { exact: true }).fill("Khánh Linh 0981615863");
    await dialog.getByLabel("Ghi chú", { exact: true }).fill("gói quà");
    await dialog.getByLabel("Số lượng SP: từ", { exact: true }).fill("2");
    await dialog.getByLabel("Số lượng SP: đến", { exact: true }).fill("10");
    await dialog.getByLabel("Trạng thái", { exact: true }).selectOption({ label: "Hết hàng" });
    await dialog.getByLabel("Thanh toán", { exact: true }).selectOption({ label: "Chuyển khoản" });
    await dialog.getByLabel("Xuất kho", { exact: true }).selectOption({ label: "Chưa xuất kho" });
    await dialog.getByLabel("Ngày giao hàng: từ ngày", { exact: true }).fill("2026-11-05");
    await apply(dialog);
    await expect(dialog).toBeHidden();
    await expect.poll(() => query(stub.listUrls.at(-1)).get("note")).toBe("gói quà");
    const q = query(stub.listUrls.at(-1));
    expect(q.get("customer")).toBe("Khánh Linh 0981615863");
    expect(q.get("totalQuantityFrom")).toBe("2");
    expect(q.get("totalQuantityTo")).toBe("10");
    expect(q.get("status")).toBe("68");
    expect(q.get("paymentMethod")).toBe("bankTransfer");
    expect(q.get("stockIssued")).toBe("false");
    expect(q.get("completedFrom")).toBe("2026-11-05");
    expect(q.get("page")).toBe("1");
    expect(page.url(), "no filter value reaches the address").toBe(address);
    const bar = page.getByRole("search", { name: "Bộ lọc nhanh" });
    await expect(bar.getByLabel("Khách hàng", { exact: true })).toHaveValue("Khánh Linh 0981615863");
    await expect(bar.getByRole("combobox", { name: "Trạng thái", exact: true })).toHaveValue("68");
  });

  test("never sends a disabled field (AC-023-28)", async ({ page }) => {
    const dialog = await openDrawer(page);
    await dialog.getByLabel("Ghi chú", { exact: true }).fill("abc");
    await apply(dialog);
    await expect.poll(() => query(stub.listUrls.at(-1)).get("note")).toBe("abc");
    const names = [...query(stub.listUrls.at(-1)).keys()];
    for (const name of names) {
      expect(["page", "pageSize", "sort", "from", "to", "note"], name).toContain(name);
    }
  });

  test("drops the typed values on Escape, sends nothing and returns the focus to the chevron (AC-023-26)", async ({ page }) => {
    const dialog = await openDrawer(page);
    const before = stub.listUrls.length;
    await dialog.getByLabel("Ghi chú", { exact: true }).fill("xyz");
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(page.getByRole("button", { name: DRAWER_NAME, exact: true })).toBeFocused();
    expect(stub.listUrls.length).toBe(before);
    await page.getByRole("button", { name: DRAWER_NAME, exact: true }).click();
    await expect(page.getByRole("dialog", { name: DRAWER_NAME, exact: true }).getByLabel("Ghi chú", { exact: true })).toHaveValue("");
  });

  test("keeps Tab inside the drawer, forward and backward (AC-023-26)", async ({ page }) => {
    const dialog = await openDrawer(page);
    const close = dialog.getByRole("button", { name: "Đóng bộ lọc", exact: true });
    const clear = dialog.getByRole("button", { name: "Xóa bộ lọc", exact: true });
    await clear.focus();
    await page.keyboard.press("Tab");
    await expect(close).toBeFocused();
    await page.keyboard.press("Shift+Tab");
    await expect(clear).toBeFocused();
  });

  test("blocks a range with Từ after Đến and keeps the drawer open (AC-023-31)", async ({ page }) => {
    const dialog = await openDrawer(page);
    const before = stub.listUrls.length;
    await dialog.getByLabel("Số lượng SP: từ", { exact: true }).fill("5");
    await dialog.getByLabel("Số lượng SP: đến", { exact: true }).fill("2");
    await apply(dialog);
    await expect(dialog.getByRole("alert").filter({ hasText: "Từ không được lớn hơn Đến." })).toBeVisible();
    await expect(dialog).toBeVisible();
    expect(stub.listUrls.length).toBe(before);
  });

  test("clears the fields and applies at once, and the drawer stays open (AC-023-30)", async ({ page }) => {
    const dialog = await openDrawer(page);
    await dialog.getByLabel("Ghi chú", { exact: true }).fill("abc");
    await apply(dialog);
    await expect.poll(() => query(stub.listUrls.at(-1)).get("note")).toBe("abc");
    await page.getByRole("button", { name: DRAWER_NAME, exact: true }).click();
    await expect(dialog.getByLabel("Ghi chú", { exact: true })).toHaveValue("abc");
    await dialog.getByRole("button", { name: "Xóa bộ lọc", exact: true }).click();
    await expect.poll(() => query(stub.listUrls.at(-1)).has("note")).toBe(false);
    await expect(dialog).toBeVisible();
    await expect(dialog.getByLabel("Ghi chú", { exact: true })).toHaveValue("");
    expect(query(stub.listUrls.at(-1)).get("page")).toBe("1");
  });

  test("shows the four starred fields first, and each star by its own name (AC-023-44, -45, -52)", async ({ page }) => {
    const dialog = await openDrawer(page);
    for (const label of ["Trạng thái", "Kênh bán", "Nhãn", "Nguồn đơn hàng"]) {
      await expect(star(dialog, label), label).toHaveAttribute("aria-pressed", "true");
    }
    await expect(star(dialog, "Ghi chú")).toHaveAttribute("aria-pressed", "false");
    await dialog.getByRole("tab", { name: "Bộ lọc hay dùng", exact: true }).click();
    await expect(dialog.locator("[data-field]")).toHaveCount(4);
    expect(await shownFields(dialog)).toEqual(INITIAL_FAVORITES);
  });

  test("marks and unmarks a star by keyboard, saves each change once, and shows the new field last (AC-023-46, -52)", async ({ page }) => {
    const dialog = await openDrawer(page);
    await star(dialog, "Danh mục").focus();
    await page.keyboard.press("Enter");
    await expect(star(dialog, "Danh mục")).toHaveAttribute("aria-pressed", "true");
    await expect.poll(() => stub.writes).toEqual([{ method: "PUT", key: "category" }]);
    await star(dialog, "Kênh bán").focus();
    await page.keyboard.press("Space");
    await expect(star(dialog, "Kênh bán")).toHaveAttribute("aria-pressed", "false");
    await expect.poll(() => stub.writes.at(-1)).toEqual({ method: "DELETE", key: "salesChannel" });
    await dialog.getByRole("tab", { name: "Bộ lọc hay dùng", exact: true }).click();
    await expect(dialog.locator("[data-field]")).toHaveCount(4);
    expect(await shownFields(dialog)).toEqual(["status", "label", "orderSource", "category"]);
  });

  test("does nothing for a disabled field that is not starred (AC-023-48)", async ({ page }) => {
    const dialog = await openDrawer(page);
    const fanpage = star(dialog, "Fanpage");
    // The star is aria-disabled, not disabled: Playwright's click() waits for an enabled control, so press it
    // as a keyboard user does. This also proves it stays in the tab order (focusable).
    await expect(fanpage).toHaveAttribute("aria-disabled", "true");
    await fanpage.focus();
    await expect(fanpage).toBeFocused();
    await page.keyboard.press("Enter");
    await page.keyboard.press("Space");
    await expect(fanpage).toHaveAttribute("aria-pressed", "false");
    expect(stub.writes).toEqual([]);
  });

  test("puts a star back and offers a retry when saving fails (AC-023-53)", async ({ page }) => {
    const dialog = await openDrawer(page);
    stub.failNextWrite("note");
    await star(dialog, "Ghi chú").click();
    await expect(dialog.getByText("Không đánh dấu được bộ lọc hay dùng: Ghi chú.")).toBeVisible();
    await expect(star(dialog, "Ghi chú")).toHaveAttribute("aria-pressed", "false");
    await expect(star(dialog, "Trạng thái")).toHaveAttribute("aria-pressed", "true");
    await dialog.getByRole("button", { name: "Thử lại: Ghi chú", exact: true }).click();
    await expect(star(dialog, "Ghi chú")).toHaveAttribute("aria-pressed", "true");
    await expect(dialog.getByText("Không đánh dấu được bộ lọc hay dùng: Ghi chú.")).toBeHidden();
    expect(stub.favorites).toContain("note");
  });

  test("keeps the footer in view while the body scrolls", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 500 });
    const dialog = await openDrawer(page);
    await dialog.getByLabel("Mã số thuế công ty", { exact: true }).scrollIntoViewIfNeeded();
    await expect(dialog.getByRole("button", { name: "Lọc", exact: true })).toBeInViewport();
  });

  test("does not scroll sideways at 360, 768 and 1280", async ({ page }) => {
    const dialog = await openDrawer(page);
    for (const width of SCROLL_CHECK_WIDTHS) {
      await page.setViewportSize({ width, height: 800 });
      await expect
        .poll(() => dialog.evaluate((el) => el.scrollWidth - el.clientWidth), { message: `dialog overflow (px) at ${width}` })
        .toBeLessThanOrEqual(0);
      await expect
        .poll(() => dialog.locator(".overflow-y-auto").first().evaluate((el) => el.scrollWidth - el.clientWidth), { message: `body overflow (px) at ${width}` })
        .toBeLessThanOrEqual(0);
    }
  });

  test("no axe violations (WCAG 2.2 AA) with the drawer open, on both tabs and at 360 and 1280 (AC-023-77)", async ({ page }) => {
    const dialog = await openDrawer(page);
    for (const width of [360, 1280]) {
      await page.setViewportSize({ width, height: 800 });
      await expectNoAxeViolations(page, `${ROUTE} drawer, all filters, ${width}px`);
    }
    await dialog.getByRole("tab", { name: "Bộ lọc hay dùng", exact: true }).click();
    await expectNoAxeViolations(page, `${ROUTE} drawer, favorites, 1280px`);
  });

  test("every Tab stop of the drawer shows a visible focus indicator (AC-023-77)", async ({ page }) => {
    test.setTimeout(180_000);
    await openDrawer(page);
    await expectVisibleFocus(page, 200);
  });
});
