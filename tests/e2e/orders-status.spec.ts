import { expect, test, type Page, type Route } from "@playwright/test";
import { expectNoAxeViolations } from "./support/axe";
import { SCROLL_CHECK_WIDTHS, expectNoHorizontalScroll } from "./support/layout";
import type {
  OrderListItem,
  OrderListPage,
  OrderStatusChangeRequest,
  OrderStatusChangeResult,
} from "../../src/features/orders/types";

/**
 * Status menu and confirmation of the order list SCR-034, in a browser (T-373, REQ-023 phase O2;
 * AC-023-14, 77, 78, 81, 82, 97). Route "/orders". Every answer, EP-067 included, is stubbed from typed
 * data, so no order is changed. Run it when the stack is up; without a logged-in session the heading
 * check fails with "Blocked".
 */
const ROUTE = "/orders";
const TITLE = "Danh sách đơn hàng";
const DIALOG = "Đổi trạng thái đơn hàng";
const CHEVRON = "Đổi trạng thái đơn hàng 2614";
const TAY_SON = "0193b8a4-0000-7000-8000-000000000001";
const CAU_GIAY = "0193b8a4-0000-7000-8000-000000000002";
const ORDER_ID = "0194a0c0-0000-7000-8000-000000002614";

const BEFORE: OrderListItem = {
  id: ORDER_ID,
  number: 2614,
  createdAt: "2026-12-29T10:36:00.000Z",
  depotId: TAY_SON,
  depotName: "Tây Sơn",
  channelId: "0194a000-0000-7000-8000-000000000001",
  channelName: "Bán lẻ",
  status: 56,
  statusName: "Đã xác nhận",
  statusGroup: "processing",
  customer: { name: "Khánh Linh", phone: "0981615863" },
  stockIssued: false,
  orderDiscountAmount: 0,
  totalAmount: 2_650_000,
  balanceAmount: 0,
  paymentMethod: "cash",
  note: null,
  lines: [
    {
      lineNo: 1,
      productId: "0193d000-0000-7000-8000-000000000011",
      productCode: "SP00011",
      productName: "Sản phẩm mẫu",
      imageFileId: null,
      imageUrl: null,
      unitPrice: 2_650_000,
      quantity: 1,
      allocatedDiscountAmount: 0,
    },
  ],
  nextStatuses: [
    { status: 42, statusName: "Đang đóng gói", stockEffect: "none" },
    { status: 68, statusName: "Hết hàng", stockEffect: "release" },
    { status: 73, statusName: "Đổi kho hàng", stockEffect: "transfer" },
    { status: 63, statusName: "Khách hủy", stockEffect: "release" },
  ],
};

const AFTER: OrderListItem = {
  ...BEFORE,
  depotId: CAU_GIAY,
  depotName: "Cầu Giấy",
  status: 73,
  statusName: "Đổi kho hàng",
  statusGroup: "stockPending",
  nextStatuses: [{ status: 63, statusName: "Khách hủy", stockEffect: "release" }],
};

interface Stub {
  changes: OrderStatusChangeRequest[];
  listRequests: number;
}

async function answerPreflight(route: Route): Promise<boolean> {
  if (route.request().method() !== "OPTIONS") return false;
  const headers = route.request().headers();
  await route.fulfill({
    status: 204,
    headers: {
      "access-control-allow-origin": headers["origin"] ?? "*",
      "access-control-allow-credentials": "true",
      "access-control-allow-headers": headers["access-control-request-headers"] ?? "authorization, content-type",
      "access-control-allow-methods": "GET, POST, OPTIONS",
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

async function stubApi(page: Page): Promise<Stub> {
  const stub: Stub = { changes: [], listRequests: 0 };
  await page.route(/\/api\/v1\/depots(\?|$)/, async (route) => {
    if (await answerPreflight(route)) return;
    await fulfillJson(route, {
      items: [
        { id: TAY_SON, code: "TS", name: "Tây Sơn", type: "store" },
        { id: CAU_GIAY, code: "CG", name: "Cầu Giấy", type: "store" },
      ],
    });
  });
  await page.route(/\/api\/v1\/order-statuses(\?|$)/, async (route) => {
    if (await answerPreflight(route)) return;
    await fulfillJson(route, { items: [] });
  });
  await page.route(/\/api\/v1\/orders(\?|$)/, async (route) => {
    if (await answerPreflight(route)) return;
    stub.listRequests += 1;
    const changed = stub.changes.length > 0;
    const body: OrderListPage = {
      items: [changed ? AFTER : BEFORE],
      page: 1,
      pageSize: 50,
      totalCount: 1,
      depotId: null,
      tabCounts: { processing: changed ? 0 : 1, warehouse: 0, shipping: 0, stockPending: changed ? 1 : 0 },
    };
    await fulfillJson(route, body);
  });
  await page.route(/\/api\/v1\/orders\/[^/]+\/status-changes$/, async (route) => {
    if (await answerPreflight(route)) return;
    stub.changes.push(route.request().postDataJSON() as OrderStatusChangeRequest);
    const body: OrderStatusChangeResult = {
      id: ORDER_ID,
      number: 2614,
      status: 73,
      statusName: "Đổi kho hàng",
      statusGroup: "stockPending",
      depotId: CAU_GIAY,
      depotName: "Cầu Giấy",
      stockIssued: false,
      statusChangedAt: "2026-12-31T03:00:00.000Z",
    };
    await fulfillJson(route, body);
  });
  return stub;
}

async function openList(page: Page): Promise<void> {
  await page.goto(ROUTE);
  await expect(
    page.getByRole("heading", { name: TITLE, exact: true }),
    "Blocked: order list not shown (stack down or not logged in)",
  ).toBeVisible();
  await expect(page.getByRole("region", { name: `${TITLE} (đang tải)` }), "list still loading").toHaveCount(0);
}

test.describe("order status change with stubbed data (T-373)", () => {
  let stub: Stub;
  test.beforeEach(async ({ page }) => {
    stub = await stubApi(page);
  });

  test("offers the next statuses, returns the focus on Esc and sends nothing (AC-023-77, -78, -81)", async ({ page }) => {
    await openList(page);
    const chevron = page.getByRole("button", { name: CHEVRON, exact: true });
    await chevron.focus();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("menuitem")).toHaveText(["Đang đóng gói", "Hết hàng", "Đổi kho hàng", "Khách hủy"]);
    await expect(page.getByRole("menuitem", { name: "Đang đóng gói" })).toBeFocused();
    await page.keyboard.press("ArrowDown");
    // The menu moves the focus on a timer after the key: Enter before it arrives would press the first item.
    await expect(page.getByRole("menuitem", { name: "Hết hàng" })).toBeFocused();
    await page.keyboard.press("Enter");
    const dialog = page.getByRole("dialog", { name: DIALOG, exact: true });
    await expect(dialog).toContainText('Chuyển đơn hàng 2614 sang trạng thái "Hết hàng"?');
    await expect(dialog).toContainText("Hệ thống sẽ trả tồn");
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(chevron).toBeFocused();
    expect(stub.changes).toEqual([]);
  });

  for (const name of ["Đang đóng gói", "Đổi kho hàng"]) {
    for (const way of ["Escape", "Huỷ"]) {
      test(`returns the focus to the chevron when "${name}" is closed with ${way} (AC-023-77)`, async ({ page }) => {
        await openList(page);
        const chevron = page.getByRole("button", { name: CHEVRON, exact: true });
        await chevron.click();
        await page.getByRole("menuitem", { name }).click();
        const dialog = page.getByRole("dialog", { name: DIALOG, exact: true });
        await expect(dialog).toBeVisible();
        if (way === "Escape") await page.keyboard.press("Escape");
        else await dialog.getByRole("button", { name: way, exact: true }).click();
        await expect(dialog).toBeHidden();
        // After the menu has finished closing too: the focus must still be on the chevron then.
        await expect(page.getByRole("menu")).toHaveCount(0);
        await expect(chevron).toBeFocused();
        expect(stub.changes).toEqual([]);
      });
    }
  }

  test("changes the store after one is chosen, and reloads the row and the badges (AC-023-14, -82, -97)", async ({ page }) => {
    await openList(page);
    await page.getByRole("button", { name: CHEVRON, exact: true }).click();
    await page.getByRole("menuitem", { name: "Đổi kho hàng" }).click();
    const dialog = page.getByRole("dialog", { name: DIALOG, exact: true });
    const confirm = dialog.getByRole("button", { name: "Xác nhận", exact: true });
    await expect(confirm).toBeDisabled();
    await dialog.getByLabel("Cửa hàng mới", { exact: true }).selectOption({ label: "Cầu Giấy" });
    await confirm.click();
    await expect(dialog).toBeHidden();
    await expect(page.getByRole("tab", { name: "Cần xử lý 1 đơn", exact: true })).toBeVisible();
    await expect(page.getByRole("table")).toContainText("Đổi kho hàng");
    await expect(page.getByRole("table")).toContainText("Cầu Giấy");
    expect(stub.listRequests).toBeGreaterThanOrEqual(2);
    expect(stub.changes).toHaveLength(1);
    expect(stub.changes[0]).toMatchObject({
      expectedStatus: 56,
      targetStatus: 73,
      expectedDepotId: TAY_SON,
      targetDepotId: CAU_GIAY,
    });
  });

  test("has no axe violation and no horizontal scroll with the dialog open (AC-023-77)", async ({ page }) => {
    await openList(page);
    await page.getByRole("button", { name: CHEVRON, exact: true }).click();
    await page.getByRole("menuitem", { name: "Đổi kho hàng" }).click();
    await expect(page.getByRole("dialog", { name: DIALOG, exact: true })).toBeVisible();
    for (const width of SCROLL_CHECK_WIDTHS) {
      await page.setViewportSize({ width, height: 800 });
      await expectNoAxeViolations(page, `${ROUTE} status dialog at ${width}px`);
    }
    await expectNoHorizontalScroll(page);
  });
});
