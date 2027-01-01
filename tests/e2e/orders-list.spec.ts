import { expect, test, type Page, type Route } from "@playwright/test";
import { expectNoAxeViolations } from "./support/axe";
import { expectVisibleFocus } from "./support/focus";
import { SCROLL_CHECK_WIDTHS, expectNoHorizontalScroll } from "./support/layout";
import type { OrderListItem, OrderListPage, OrderStatusItem, OrderTabCounts } from "../../src/features/orders/types";

/**
 * Order list SCR-034 browser checks (T-366, REQ-023 phase O1; AC-023-1, 5..13, 15..18, 24, 55..57, 72, 73, 77).
 * Route "/orders". EP-025, EP-027 and EP-012 are answered from typed data below, so the table always
 * holds 51 orders (one page of 50 and one more) at several statuses, with one and two lines, a long
 * note, a discount and a balance. Run it when the stack is up; without a logged-in session the heading
 * check fails with "Blocked". The specs of the drawer and the stars are in orders-filter-drawer.spec.ts (T-367).
 */
const ROUTE = "/orders";
const TABLE_NAME = "Danh sách đơn hàng";
const TOTAL = 51;
const PAGE_SIZE = 50;
const TAY_SON = "0193b8a4-0000-7000-8000-000000000001";
const LONG_NOTE = `${"Giao hàng buổi sáng, gọi trước khi đến. ".repeat(6)}\nDòng hai của ghi chú`;

const STATUSES: OrderStatusItem[] = (
  [
    [54, "Mới", "processing", "Đang xử lý"],
    [57, "Chờ xác nhận", "processing", "Đang xử lý"],
    [55, "Đang xác nhận", "processing", "Đang xử lý"],
    [56, "Đã xác nhận", "processing", "Đang xử lý"],
    [68, "Hết hàng", "stockPending", "Chờ xử lý tồn"],
    [73, "Đổi kho hàng", "stockPending", "Chờ xử lý tồn"],
    [42, "Đang đóng gói", "warehouse", "Kho"],
    [40, "Đã đóng gói", "warehouse", "Kho"],
    [43, "Chờ thu gom", "shipping", "Vận chuyển"],
    [59, "Đang chuyển", "shipping", "Vận chuyển"],
    [60, "Thành công", "completed", "Kết thúc"],
    [61, "Thất bại", "completed", "Kết thúc"],
    [63, "Khách hủy", "cancelled", "Hủy"],
    [64, "Hệ thống hủy", "cancelled", "Hủy"],
    [58, "HVC hủy", "cancelled", "Hủy"],
    [71, "Đang hoàn", "returned", "Hoàn"],
    [74, "Xác nhận hoàn", "returned", "Hoàn"],
    [72, "Đã hoàn", "returned", "Hoàn"],
  ] as const
).map(([code, name, group, groupName]) => ({ code, name, group, groupName }));

/** Badges of the reference list: blue on three tabs, red on Cần xử lý, none on In & đóng gói. */
const TAB_COUNTS: OrderTabCounts = { processing: 2, warehouse: 0, shipping: 1, stockPending: 3 };

function order(n: number): OrderListItem {
  const two = n % 2 === 0;
  const prices = two ? [3_700_000, 3_750_000] : [2_650_000];
  const shares = two ? [58_107, 58_893] : [15_000];
  const status = STATUSES[n % STATUSES.length];
  const lines = prices.map((price, i) => ({
    lineNo: i + 1,
    productId: `0193d000-0000-7000-8000-${String(n * 10 + i).padStart(12, "0")}`,
    productCode: `SP${String(n).padStart(5, "0")}`,
    productName: `Sản phẩm mẫu ${n}-${i + 1}`,
    imageFileId: null,
    imageUrl: null,
    unitPrice: price,
    quantity: 1,
    allocatedDiscountAmount: shares[i],
  }));
  const goods = prices.reduce((s, p) => s + p, 0);
  const discount = shares.reduce((s, p) => s + p, 0);
  return {
    id: `0194a0c0-0000-7000-8000-${String(n).padStart(12, "0")}`,
    number: 3000 - n,
    createdAt: "2026-12-29T10:36:00.000Z",
    depotId: TAY_SON,
    depotName: "Tây Sơn",
    channelId: "0194a000-0000-7000-8000-000000000001",
    channelName: "Bán lẻ",
    status: Number(status.code),
    statusName: status.name,
    statusGroup: status.group as OrderListItem["statusGroup"],
    customer: n % 3 === 0 ? null : { name: "Khánh Linh", phone: "0981615863" },
    stockIssued: status.code === 60,
    orderDiscountAmount: discount,
    totalAmount: goods - discount,
    balanceAmount: n % 5 === 0 ? 3_000_000 : 0,
    paymentMethod: (["cash", "bankTransfer", "card", "other"] as const)[n % 4],
    note: n % 7 === 0 ? LONG_NOTE : null,
    lines,
    // The four statuses with no exit have no entry; the menu itself is checked in orders-status.spec.ts.
    nextStatuses: [63, 64, 58, 72].includes(Number(status.code)) ? [] : [{ status: 63, statusName: "Khách hủy", stockEffect: "none" }],
  };
}

const ORDERS = Array.from({ length: TOTAL }, (_, i) => order(i + 1));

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

/** What EP-025 would answer for these parameters, as far as the checks below need it. */
function answerList(url: URL): OrderListPage {
  let rows = ORDERS;
  const group = url.searchParams.get("statusGroup");
  if (group) rows = rows.filter((o) => o.statusGroup === group);
  const status = url.searchParams.get("status");
  if (status) rows = rows.filter((o) => String(o.status) === status);
  const sort = url.searchParams.get("sort");
  if (sort === "number") rows = [...rows].sort((a, b) => Number(a.number) - Number(b.number));
  if (sort === "-number") rows = [...rows].sort((a, b) => Number(b.number) - Number(a.number));
  const current = Number(url.searchParams.get("page") ?? 1);
  return {
    items: rows.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE),
    page: current,
    pageSize: PAGE_SIZE,
    totalCount: rows.length,
    depotId: url.searchParams.get("depotId"),
    tabCounts: TAB_COUNTS,
  };
}

async function stubApi(page: Page): Promise<string[]> {
  const listUrls: string[] = [];
  await page.route(/\/api\/v1\/depots(\?|$)/, async (route) => {
    if (await answerPreflight(route)) return;
    await fulfillJson(route, { items: [{ id: TAY_SON, code: "TS", name: "Tây Sơn", type: "store" }] });
  });
  await page.route(/\/api\/v1\/order-statuses(\?|$)/, async (route) => {
    if (await answerPreflight(route)) return;
    await fulfillJson(route, { items: STATUSES });
  });
  await page.route(/\/api\/v1\/orders(\?|$)/, async (route) => {
    if (await answerPreflight(route)) return;
    const url = new URL(route.request().url());
    listUrls.push(url.search);
    await fulfillJson(route, answerList(url));
  });
  return listUrls;
}

async function openList(page: Page, address = ROUTE): Promise<void> {
  await page.goto(address);
  await expect(
    page.getByRole("heading", { name: TABLE_NAME, exact: true }),
    "Blocked: order list not shown (stack down or not logged in)",
  ).toBeVisible();
  await expect(page.getByRole("region", { name: `${TABLE_NAME} (đang tải)` }), "list still loading").toHaveCount(0);
}

const query = (search: string | undefined) => new URLSearchParams(search);

test.describe("order list with stubbed data (T-366)", () => {
  let listUrls: string[];
  test.beforeEach(async ({ page }) => {
    listUrls = await stubApi(page);
  });

  test("opens with the breadcrumb, the channel strip, the tabs and the quick filters (AC-023-1, -5, -6, -15)", async ({ page }) => {
    await openList(page);
    const crumbs = page.getByRole("navigation", { name: "Breadcrumb" });
    await expect(crumbs).toContainText("Đơn hàng");
    await expect(crumbs).toContainText("Danh sách đơn hàng");
    await expect(page.getByRole("button", { name: "Đơn ngoại sàn", exact: true })).toHaveAttribute("aria-pressed", "true");
    for (const name of ["Shopee", "Tiktok", "Lazada", "Tiki"]) {
      await expect(page.getByRole("button", { name, exact: true })).toBeDisabled();
    }
    await expect(page.getByRole("tab", { name: "Tất cả", exact: true })).toHaveAttribute("aria-selected", "true");
    for (const name of ["Xác nhận thanh toán", "Thanh toán", "Khiếu nại", "GH1P"]) {
      await expect(page.getByRole("tab", { name, exact: true })).toBeDisabled();
    }
    for (const name of ["ID", "Khách hàng", "Sản phẩm"]) {
      await expect(page.getByLabel(name, { exact: true })).toBeVisible();
    }
    await expect(page.getByRole("combobox", { name: "Cửa hàng", exact: true })).toBeVisible();
    await expect(page.getByRole("combobox", { name: "Trạng thái", exact: true })).toBeVisible();
    await expect(page.getByLabel("Hãng vận chuyển", { exact: true })).toBeDisabled();
    await expect(page.getByLabel("Mã vận đơn", { exact: true })).toBeDisabled();
    // T-367: the chevron of "Lọc" opens the drawer (checked in orders-filter-drawer.spec.ts).
    await expect(page.getByRole("button", { name: "Bộ lọc nâng cao", exact: true })).toBeEnabled();
    for (const name of ["Thêm mới", "Chỉnh sửa", "Thao tác", "In đơn", "Lưu chế độ xem", "Cài đặt cột"]) {
      await expect(page.getByRole("button", { name, exact: true })).toBeDisabled();
    }
    const url = query(listUrls[0]);
    expect(url.get("pageSize")).toBe("50");
    expect(url.get("sort")).toBe("-createdAt");
    const from = url.get("from")!;
    const to = url.get("to")!;
    expect((Date.parse(to) - Date.parse(from)) / 86_400_000, "default range is 60 days back").toBe(60);
  });

  test("shows the badges: red on Cần xử lý, blue on the others, none at 0 (AC-023-11, -13)", async ({ page }) => {
    await openList(page);
    await expect(page.getByRole("tab", { name: "Cần xử lý 3 đơn", exact: true })).toBeVisible();
    await expect(page.getByRole("tab", { name: "Xác nhận 2 đơn", exact: true })).toBeVisible();
    await expect(page.getByRole("tab", { name: "Đang chuyển 1 đơn", exact: true })).toBeVisible();
    await expect(page.getByRole("tab", { name: "In & đóng gói", exact: true })).toBeVisible();
    const red = await page.getByRole("tab", { name: "Cần xử lý 3 đơn" }).getByText("3").evaluate((el) => getComputedStyle(el).backgroundColor);
    const blue = await page.getByRole("tab", { name: "Xác nhận 2 đơn" }).getByText("2").evaluate((el) => getComputedStyle(el).backgroundColor);
    expect(red, "red and blue badges differ").not.toBe(blue);
  });

  test("a tab sends its group, keeps the applied ID and shows page 1 (AC-023-7, -9)", async ({ page }) => {
    await openList(page);
    await page.getByLabel("ID", { exact: true }).fill("2614");
    await page.getByRole("button", { name: "Lọc", exact: true }).click();
    await expect.poll(() => query(listUrls.at(-1)).get("number")).toBe("2614");
    await page.getByRole("button", { name: "Trang sau" }).click();
    await expect.poll(() => query(listUrls.at(-1)).get("page")).toBe("2");
    await page.getByRole("tab", { name: "Cần xử lý 3 đơn", exact: true }).click();
    await expect.poll(() => query(listUrls.at(-1)).get("statusGroup")).toBe("stockPending");
    const q = query(listUrls.at(-1));
    expect(q.get("page")).toBe("1");
    expect(q.get("number")).toBe("2614");
    await expect(page.getByLabel("ID", { exact: true })).toHaveValue("2614");
  });

  test("groups the lines of an order and pages 50 orders (AC-023-56, -57, -58)", async ({ page }) => {
    await openList(page);
    const table = page.getByRole("table", { name: TABLE_NAME, exact: true });
    await expect(page.getByText("1 - 50 / 51", { exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "Trang đầu" })).toBeDisabled();
    await expect(page.getByRole("button", { name: "Trang trước" })).toBeDisabled();
    // Order n = 2 has two lines and the number 2998; its ID cell spans both.
    const idCell = table.getByRole("cell", { name: "2998", exact: false }).first();
    await expect(idCell).toHaveAttribute("rowspan", "2");
    await expect(table.getByText("Sản phẩm mẫu 2-1")).toBeVisible();
    await expect(table.getByText("Sản phẩm mẫu 2-2")).toBeVisible();
    await page.getByRole("button", { name: "Trang sau" }).click();
    await expect(page.getByText("51 - 51 / 51", { exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "Trang sau" })).toBeDisabled();
    await expect(page.getByRole("button", { name: "Trang cuối" })).toBeDisabled();
    expect(query(listUrls.at(-1)).get("page")).toBe("2");
  });

  test("sorts by ID ascending, then descending, and keeps the sort while paging (AC-023-55)", async ({ page }) => {
    await openList(page);
    const header = page.getByRole("columnheader", { name: "ID", exact: true });
    await expect(header).toHaveAttribute("aria-sort", "none");
    await page.getByRole("button", { name: "ID", exact: true }).click();
    await expect.poll(() => query(listUrls.at(-1)).get("sort")).toBe("number");
    await expect(header).toHaveAttribute("aria-sort", "ascending");
    await page.getByRole("button", { name: "Trang sau" }).click();
    await expect.poll(() => query(listUrls.at(-1)).get("page")).toBe("2");
    expect(query(listUrls.at(-1)).get("sort")).toBe("number");
    await page.getByRole("button", { name: "ID", exact: true }).click();
    await expect.poll(() => query(listUrls.at(-1)).get("sort")).toBe("-number");
    expect(query(listUrls.at(-1)).get("page")).toBe("1");
    await expect(header).toHaveAttribute("aria-sort", "descending");
  });

  test("blocks a range with Từ after Đến without a new request (AC-023-17)", async ({ page }) => {
    await openList(page);
    const before = listUrls.length;
    await page.getByLabel("Ngày tạo: từ ngày").fill("2099-01-01");
    await page.getByRole("button", { name: "Lọc", exact: true }).click();
    await expect(page.getByRole("alert").filter({ hasText: "Ngày bắt đầu không được sau ngày kết thúc." })).toBeVisible();
    expect(listUrls.length).toBe(before);
  });

  test("sends the typed filters on Lọc, and puts none of them in the address (AC-023-18, -22)", async ({ page }) => {
    await openList(page);
    const address = page.url();
    await page.getByLabel("ID", { exact: true }).fill("2614");
    await page.getByLabel("Khách hàng", { exact: true }).fill("Khánh Linh 0981615863");
    await page.getByLabel("Sản phẩm", { exact: true }).fill("valentino");
    await page.getByRole("combobox", { name: "Trạng thái", exact: true }).selectOption({ label: "Hết hàng" });
    await page.getByRole("button", { name: "Lọc", exact: true }).click();
    await expect.poll(() => query(listUrls.at(-1)).get("number")).toBe("2614");
    const q = query(listUrls.at(-1));
    expect(q.get("customer")).toBe("Khánh Linh 0981615863");
    expect(q.get("product")).toBe("valentino");
    expect(q.get("status")).toBe("68");
    expect(q.get("page")).toBe("1");
    expect(page.url(), "no filter value reaches the address").toBe(address);
  });

  test("opens from the dashboard link with the status and the store (AC-023-24)", async ({ page }) => {
    await openList(page, `${ROUTE}?status=55&depotId=${TAY_SON}`);
    await expect(page.getByRole("combobox", { name: "Trạng thái", exact: true })).toHaveValue("55");
    await expect(page.getByRole("combobox", { name: "Cửa hàng", exact: true })).toHaveValue(TAY_SON);
    expect(listUrls.length, "the first request already carries the store").toBeGreaterThan(0);
    for (const search of listUrls) {
      const q = query(search);
      expect(q.get("depotId")).toBe(TAY_SON);
      expect(q.get("status")).toBe("55");
    }
  });

  test("ignores a status outside the 18 codes and a store that is not a uuid in the link", async ({ page }) => {
    await openList(page, `${ROUTE}?status=99&depotId=tay-son`);
    const q = query(listUrls[0]);
    expect(q.has("status")).toBe(false);
    expect(q.has("depotId")).toBe(false);
  });

  test("no axe violations (WCAG 2.2 AA) at 360, 768 and 1280", async ({ page }) => {
    await openList(page);
    for (const width of SCROLL_CHECK_WIDTHS) {
      await page.setViewportSize({ width, height: 800 });
      await expectNoAxeViolations(page, `${ROUTE} at ${width}px`);
    }
  });

  test("no horizontal page scroll at 360, 768 and 1280", async ({ page }) => {
    await openList(page);
    await expectNoHorizontalScroll(page);
  });

  test("every Tab stop shows a visible focus indicator", async ({ page }) => {
    await openList(page);
    await expectVisibleFocus(page, 40);
  });
});
