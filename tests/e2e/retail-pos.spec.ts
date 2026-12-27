import { expect, test, type Page, type Route } from "@playwright/test";
import { expectNoAxeViolations } from "./support/axe";
import { expectNoHorizontalScroll } from "./support/layout";

/**
 * POS screen SCR-031 browser checks (T-308, REQ-021 AC-021-40..47, -85, -86, -95). Route
 * "/sales/stores/retail/new". EP-012, EP-059 and EP-060 are answered from typed data below, with the
 * Số tồn of the product 10 in Tây Sơn and 4 in Cầu Giấy. Run it when the stack is up; without a
 * logged-in session the heading check fails with "Blocked". T-309 (amounts, save, F8/F9; EP-006,
 * EP-058 and EP-061 stubbed) and T-310 add their own tests to this file. The save test needs the
 * channel value in the retail setting file (see the T-309 report).
 */
const ROUTE = "/sales/stores/retail/new";
const TAY_SON = "0193b8a4-0000-7000-8000-000000000001";
const CAU_GIAY = "0193b8a4-0000-7000-8000-000000000002";
const WATCH = "0193d000-0000-7000-8000-000000000011";
const STOCK: Record<string, number> = { [TAY_SON]: 10, [CAU_GIAY]: 4 };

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

async function stubApi(page: Page): Promise<void> {
  await page.route(/\/api\/v1\/depots(\?|$)/, async (route) => {
    if (await answerPreflight(route)) return;
    await fulfillJson(route, {
      items: [
        { id: TAY_SON, code: "TS", name: "Tây Sơn", type: "store" },
        { id: CAU_GIAY, code: "CG", name: "Cầu Giấy", type: "store" },
      ],
    });
  });
  await page.route(/\/api\/v1\/sales\/products(\?|$)/, async (route) => {
    if (await answerPreflight(route)) return;
    const depotId = new URL(route.request().url()).searchParams.get("depotId") ?? "";
    await fulfillJson(route, {
      depotId,
      items: [
        {
          id: WATCH,
          code: "SP00011",
          barcode: null,
          name: "Valentino Uomo Born in Roma",
          imageFileId: null,
          imageUrl: null,
          productType: "standard",
          sellable: true,
          unsupportedReason: null,
          sellPrice: 750000,
          saleVatRate: null,
          stockTracked: true,
          qtyAvailable: STOCK[depotId] ?? 0,
        },
        {
          id: "0193d000-0000-7000-8000-000000000013",
          code: "SP00013",
          barcode: null,
          name: "Valentino có serial",
          imageFileId: null,
          imageUrl: null,
          productType: "serial",
          sellable: false,
          unsupportedReason: "Chưa hỗ trợ",
          sellPrice: 900000,
          saleVatRate: null,
          stockTracked: true,
          qtyAvailable: 1,
        },
      ],
    });
  });
  await page.route(/\/api\/v1\/sales\/stock-availability(\?|$)/, async (route) => {
    if (await answerPreflight(route)) return;
    const q = new URL(route.request().url()).searchParams;
    const depotId = q.get("depotId") ?? "";
    await fulfillJson(route, {
      depotId,
      items: q.getAll("productId").map((productId) => ({
        productId,
        stockTracked: true,
        qtyAvailable: STOCK[depotId] ?? 0,
      })),
    });
  });
}

async function openPos(page: Page): Promise<void> {
  await page.goto(ROUTE);
  await expect(
    page.getByRole("heading", { name: "Bán lẻ", exact: true }),
    "Blocked: SCR-031 not shown (stack down or not logged in)",
  ).toBeVisible();
}

async function pickWatch(page: Page): Promise<void> {
  await page.getByRole("combobox", { name: "(F3) Tìm sản phẩm" }).fill("val");
  await page.getByRole("option", { name: /Valentino Uomo/ }).click();
}

const ME = "0193a000-0000-7000-8000-000000000001";

/** EP-006, EP-061 and EP-058 for the save test (T-309); the posted body is kept for the checks. */
async function stubSaveApi(page: Page, posted: Record<string, unknown>[]): Promise<void> {
  await page.route(/\/api\/v1\/users\/me(\?|$)/, async (route) => {
    if (await answerPreflight(route)) return;
    await fulfillJson(route, { id: ME, username: "nghia", role: "admin" });
  });
  await page.route(/\/api\/v1\/users(\?|$)/, async (route) => {
    if (await answerPreflight(route)) return;
    await fulfillJson(route, { items: [{ id: ME, username: "nghia" }] });
  });
  await page.route(/\/api\/v1\/sales-invoices(\?|$)/, async (route) => {
    const request = route.request();
    const origin = request.headers()["origin"];
    const cors: Record<string, string> = origin ? { "access-control-allow-origin": origin, "access-control-allow-credentials": "true" } : {};
    if (request.method() === "OPTIONS") {
      await route.fulfill({
        status: 204,
        headers: {
          ...cors,
          "access-control-allow-headers": request.headers()["access-control-request-headers"] ?? "authorization, content-type",
          "access-control-allow-methods": "GET, POST, OPTIONS",
        },
      });
      return;
    }
    posted.push(request.postDataJSON() as Record<string, unknown>);
    await route.fulfill({
      status: 201,
      contentType: "application/json",
      headers: cors,
      body: JSON.stringify({
        id: "0194a0c0-0000-7000-8000-000000002609",
        number: 2610,
        channel: "retail",
        status: "completed",
        depotId: TAY_SON,
        depotName: "Tây Sơn",
        createdAt: "2026-12-26T03:00:00.000Z",
        createdBy: { id: ME, username: "nghia" },
        salesperson: { id: ME, username: "nghia" },
        customer: null,
        labels: [],
        stockIssued: true,
        goodsAmount: 675000,
        lineDiscountTotal: 75000,
        invoiceDiscountAmount: 0,
        discountTotal: 75000,
        discountPercent: 10,
        totalAmount: 675000,
        paymentMethod: "cash",
        paidAmount: 675000,
        note: null,
        cancelledAt: null,
        lines: [],
      }),
    });
  });
}

test.describe("retail POS amounts and save with stubbed data (T-309)", () => {
  test("edits a line, saves with F9 and opens a new empty invoice (AC-021-48..-61, -76, -78, -82)", async ({ page }) => {
    const posted: Record<string, unknown>[] = [];
    await stubApi(page);
    await stubSaveApi(page, posted);
    await openPos(page);
    await page.getByLabel("Cửa hàng bán", { exact: true }).selectOption({ label: "Tây Sơn" });
    await pickWatch(page);

    // 10% line discount: 750.000 less 75.000.
    await page.getByRole("button", { name: /^Chiết khấu dòng SP00011/ }).click();
    await page.getByRole("combobox", { name: "Loại chiết khấu SP00011" }).selectOption({ label: "%" });
    await page.getByRole("textbox", { name: "Chiết khấu dòng SP00011" }).fill("10");
    await page.keyboard.press("Enter");
    const row = page.getByRole("row", { name: /SP00011/ });
    await expect(row.getByRole("cell").nth(7)).toContainText("675.000");
    await expect(page.getByText("Tổng thanh toán", { exact: true }).locator("xpath=following-sibling::dd")).toContainText("675.000");

    // F8 fills Khách thanh toán with the total and focuses it; F9 saves.
    await page.keyboard.press("F8");
    await expect(page.getByLabel("Khách thanh toán (F8)")).toHaveValue("675.000");
    await page.keyboard.press("F9");
    await expect(page.getByText("Đã lưu hóa đơn số 2610.")).toBeVisible();
    await expect(page.getByText("Chưa có sản phẩm")).toBeVisible();

    expect(posted).toHaveLength(1);
    expect(posted[0]).toMatchObject({
      channel: "retail",
      depotId: TAY_SON,
      salespersonUserId: ME,
      paymentMethod: "cash",
      customerPaid: 675000,
      expectedTotalAmount: 675000,
    });
    expect(String(posted[0].requestId)).toMatch(/^[0-9a-f-]{36}$/);
  });
});

const CUSTOMER_ID = "0193c1a0-7c1e-7a2b-9f00-1c2d3e4f5a6b";

/** EP-019 (phone filter), EP-021, EP-023 for the customer tab (T-310). */
async function stubCustomerApi(page: Page): Promise<void> {
  await page.route(/\/api\/v1\/customer-groups(\?|$)/, async (route) => {
    if (await answerPreflight(route)) return;
    await fulfillJson(route, { items: [] });
  });
  await page.route(/\/api\/v1\/customers(\/|\?|$)/, async (route) => {
    if (await answerPreflight(route)) return;
    const url = new URL(route.request().url());
    if (url.pathname.endsWith(CUSTOMER_ID)) {
      await fulfillJson(route, {
        id: CUSTOMER_ID,
        code: "KH00001",
        name: "Nguyễn Thị Lan",
        phone: "0981615863",
        type: "retail",
        level: "Bạc",
        groupId: null,
        groupName: null,
        cardCode: null,
        email: null,
        address: null,
        facebook: null,
        note: null,
        tags: [],
      });
      return;
    }
    await fulfillJson(route, {
      items: [{ id: CUSTOMER_ID, code: "KH00001", name: "Nguyễn Thị Lan", phone: url.searchParams.get("phone") }],
      page: 1,
      pageSize: 5,
      totalCount: 1,
    });
  });
}

test.describe("retail POS customer tab with stubbed data (T-310)", () => {
  test("loads a customer by phone, links the invoice, and blocks Lưu for unsaved data (AC-021-67..-73)", async ({ page }) => {
    const posted: Record<string, unknown>[] = [];
    await stubApi(page);
    await stubSaveApi(page, posted);
    await stubCustomerApi(page);
    await openPos(page);
    await page.getByLabel("Cửa hàng bán", { exact: true }).selectOption({ label: "Tây Sơn" });
    await pickWatch(page);
    await page.keyboard.press("F8");

    // F4 focuses the phone; an invalid phone shows an error on blur.
    await page.keyboard.press("F4");
    await expect(page.getByLabel("Số điện thoại (F4)")).toBeFocused();
    await page.keyboard.type("12345");
    await page.keyboard.press("Tab");
    await expect(page.getByText("Số điện thoại phải là 10 chữ số bắt đầu bằng 0.")).toBeVisible();

    // Typed data that is not saved blocks Lưu.
    await page.getByLabel("Họ và tên").fill("Nam");
    await page.keyboard.press("F9");
    await expect(page.getByText("Hãy lưu khách hàng hoặc xóa thông tin khách hàng")).toBeVisible();
    expect(posted).toHaveLength(0);

    // A known phone loads the customer; the invoice then carries its id.
    await page.getByLabel("Số điện thoại (F4)").fill("0981615863");
    await expect(page.getByText("Nguyễn Thị Lan")).toBeVisible();
    await expect(page.getByLabel("Nguồn khách hàng")).toBeDisabled();
    await page.keyboard.press("F9");
    await expect(page.getByText("Đã lưu hóa đơn số 2610.")).toBeVisible();
    expect(posted[0]).toMatchObject({ customerId: CUSTOMER_ID });
  });
});

test.describe("retail POS invoice tabs with stubbed data (T-313)", () => {
  test("opens Hóa đơn 2, keeps each tab's lines and asks before closing a tab with content (AC-021-106, -107)", async ({ page }) => {
    await stubApi(page);
    await openPos(page);
    await page.getByLabel("Cửa hàng bán", { exact: true }).selectOption({ label: "Tây Sơn" });
    await pickWatch(page);

    await page.getByRole("button", { name: "Thêm hóa đơn" }).click();
    await expect(page.getByRole("tab", { name: "Hóa đơn 2" })).toHaveAttribute("aria-selected", "true");
    await expect(page.getByText("Chưa có sản phẩm")).toBeVisible();

    await page.getByRole("tab", { name: "Hóa đơn 1" }).click();
    await expect(page.getByRole("row", { name: /SP00011/ })).toHaveCount(1);

    // The "x" is aria-hidden (pointer only), so it is located by its label attribute, not by role.
    await page.locator('button[aria-label="Đóng Hóa đơn 1"]').click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.getByRole("button", { name: "Đóng hóa đơn" }).click();
    await expect(page.getByRole("tab", { name: "Hóa đơn 1" })).toHaveCount(0);
    await expect(page.getByRole("tab", { name: "Hóa đơn 2" })).toHaveAttribute("aria-selected", "true");
  });
});

test.describe("retail POS shell with stubbed data (T-308)", () => {
  test.beforeEach(async ({ page }) => {
    await stubApi(page);
  });

  test("asks for a store first, then opens the empty invoice (AC-021-40, -41)", async ({ page }) => {
    await openPos(page);
    await expect(page.getByText("Chọn cửa hàng bán", { exact: true })).toBeVisible();
    await expect(page.getByRole("combobox", { name: "(F3) Tìm sản phẩm" })).toBeDisabled();
    await page.getByLabel("Cửa hàng bán", { exact: true }).selectOption({ label: "Tây Sơn" });
    await expect(page.getByRole("combobox", { name: "(F3) Tìm sản phẩm" })).toBeEnabled();
    await expect(page.getByRole("tab", { name: "Hóa đơn 1" })).toHaveAttribute("aria-selected", "true");
    await expect(page.getByText("Chưa có sản phẩm")).toBeVisible();
    await expect(page.getByRole("tab", { name: "Xuất hóa đơn" })).toBeDisabled();
  });

  test("adds a line, merges a repeat and shows the Số tồn of the store (AC-021-43, -44, -85)", async ({ page }) => {
    await openPos(page);
    await page.getByLabel("Cửa hàng bán", { exact: true }).selectOption({ label: "Tây Sơn" });
    await pickWatch(page);
    const row = page.getByRole("row", { name: /SP00011/ });
    await expect(row).toHaveCount(1);
    await expect(row.getByRole("cell").nth(5)).toContainText("10");
    await pickWatch(page);
    await expect(page.getByRole("row", { name: /SP00011/ })).toHaveCount(1);
    await expect(row.getByRole("cell").nth(4)).toContainText("2");
  });

  test("lists a serial product disabled (AC-021-46)", async ({ page }) => {
    await openPos(page);
    await page.getByLabel("Cửa hàng bán", { exact: true }).selectOption({ label: "Tây Sơn" });
    await page.getByRole("combobox", { name: "(F3) Tìm sản phẩm" }).fill("val");
    const option = page.getByRole("option", { name: /có serial/ });
    await expect(option).toHaveAttribute("aria-disabled", "true");
    await expect(option).toContainText("Chưa hỗ trợ");
  });

  test("re-marks the lines when the store changes (AC-021-86)", async ({ page }) => {
    await openPos(page);
    await page.getByLabel("Cửa hàng bán", { exact: true }).selectOption({ label: "Tây Sơn" });
    for (let i = 0; i < 5; i++) await pickWatch(page);
    const row = page.getByRole("row", { name: /SP00011/ });
    await expect(row.getByText("Vượt tồn kho")).toHaveCount(0);
    await page.getByLabel("Cửa hàng bán", { exact: true }).selectOption({ label: "Cầu Giấy" });
    await expect(row.getByRole("cell").nth(5)).toContainText("4");
    await expect(row.getByText("Vượt tồn kho")).toBeVisible();
  });

  test("F3 focuses the search and the screen has no axe violation or horizontal scroll", async ({ page }) => {
    await openPos(page);
    await page.getByLabel("Cửa hàng bán", { exact: true }).selectOption({ label: "Tây Sơn" });
    await page.keyboard.press("F3");
    await expect(page.getByRole("combobox", { name: "(F3) Tìm sản phẩm" })).toBeFocused();
    await pickWatch(page);
    await expectNoAxeViolations(page);
    await expectNoHorizontalScroll(page);
  });
});
