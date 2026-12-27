import { expect, test, type Page, type Route } from "@playwright/test";
import type { SalesInvoice, SalesInvoiceListPage } from "../../src/features/sales-documents/types";

/**
 * Wholesale invoice list SCR-032 browser checks (T-341, REQ-022 W1). Route "/sales/stores/wholesale".
 * EP-057 and EP-012 are answered from typed data below. Until T-348 no real wholesale invoice exists,
 * so a real environment shows the banner; this spec therefore stubs the list. Run it when the stack is
 * up; without a logged-in session the heading check fails with "Blocked".
 */
const ROUTE = "/sales/stores/wholesale";
const TABLE_NAME = "Danh sách hóa đơn";
const TOTAL = 51;
const PAGE_SIZE = 50;
const TAY_SON = "0193b8a4-0000-7000-8000-000000000001";
const USER = { id: "0193a000-0000-7000-8000-000000000001", username: "nghia" };

function invoice(n: number): SalesInvoice {
  const price = 2_480_000;
  return {
    id: `0194a0c0-0000-7000-8000-${String(n).padStart(12, "0")}`,
    number: 3000 - n,
    channel: "wholesale",
    status: "completed",
    depotId: TAY_SON,
    depotName: "Tây Sơn",
    createdAt: "2026-12-25T10:27:00.000Z",
    createdBy: USER,
    salesperson: USER,
    customer: { id: null, name: "Khánh Linh", phone: "0981615863" },
    labels: [],
    stockIssued: true,
    goodsAmount: price,
    lineDiscountTotal: 0,
    invoiceDiscountAmount: 0,
    discountTotal: 0,
    discountPercent: null,
    totalAmount: price,
    paymentMethod: "cash",
    paidAmount: price,
    note: null,
    balanceAmount: 0,
    contractNumber: null,
    contractDate: null,
    cancelledAt: null,
    lines: [
      {
        lineNo: 1,
        productId: `0193d000-0000-7000-8000-${String(n).padStart(12, "0")}`,
        productCode: `SP${String(n).padStart(5, "0")}`,
        productName: `Hàng sỉ ${n}`,
        imageFileId: null,
        imageUrl: null,
        unitPrice: price,
        vatRate: null,
        quantity: 1,
        goodsAmount: price,
        lineDiscountAmount: 0,
        lineAmount: price,
        allocatedDiscountAmount: 0,
        payAmount: price,
        stockTracked: true,
      },
    ],
  };
}

const INVOICES = Array.from({ length: TOTAL }, (_, i) => invoice(i + 1));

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
  listUrls: string[];
  /** Answer of the list: "ok" (default), "empty" or "error". */
  mode: "ok" | "empty" | "error";
}

async function stubApi(page: Page): Promise<Stub> {
  const stub: Stub = { listUrls: [], mode: "ok" };
  await page.route(/\/api\/v1\/depots(\?|$)/, async (route) => {
    if (await answerPreflight(route)) return;
    await fulfillJson(route, { items: [{ id: TAY_SON, code: "TS", name: "Tây Sơn", type: "store" }] });
  });
  await page.route(/\/api\/v1\/sales-invoices(\?|$)/, async (route) => {
    if (await answerPreflight(route)) return;
    const url = new URL(route.request().url());
    stub.listUrls.push(url.search);
    if (stub.mode === "error") {
      await fulfillJson(route, { type: "", title: "Server error", status: 500, traceId: "00-t-00" }, 500);
      return;
    }
    const current = Number(url.searchParams.get("page") ?? 1);
    const items = stub.mode === "empty" ? [] : INVOICES.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE);
    const body: SalesInvoiceListPage = {
      items,
      page: current,
      pageSize: PAGE_SIZE,
      totalCount: stub.mode === "empty" ? 0 : TOTAL,
      depotId: null,
    };
    await fulfillJson(route, body);
  });
  return stub;
}

async function openList(page: Page): Promise<void> {
  await page.goto(ROUTE);
  await expect(
    page.getByRole("heading", { name: "Bán sỉ", exact: true }),
    "Blocked: wholesale list not shown (stack down or not logged in)",
  ).toBeVisible();
  await expect(page.getByRole("region", { name: `${TABLE_NAME} (đang tải)` }), "list still loading").toHaveCount(0);
}

const last = (stub: Stub) => new URLSearchParams(stub.listUrls.at(-1));

test.describe("wholesale invoice list with stubbed data (T-341)", () => {
  let stub: Stub;
  test.beforeEach(async ({ page }) => {
    stub = await stubApi(page);
  });

  test("opens with three tabs and sends channel wholesale without a characteristic (AC-022-1, -2)", async ({ page }) => {
    await openList(page);
    await expect(page.getByRole("tab", { name: "Hóa đơn bán sỉ" })).toHaveAttribute("aria-selected", "true");
    await expect(page.getByRole("tab", { name: "Có chiết khấu" })).toBeEnabled();
    await expect(page.getByRole("tab", { name: "Có công nợ" })).toBeEnabled();
    await expect(page.getByRole("button", { name: "Thêm mới", exact: true })).toBeDisabled();
    expect(last(stub).get("channel")).toBe("wholesale");
    expect(last(stub).has("characteristic")).toBe(false);
    await expect(page.getByLabel("Đặc điểm", { exact: true })).toHaveCount(0);
  });

  test("sends the characteristic of each tab and keeps the filters (AC-022-11, -19, -28)", async ({ page }) => {
    await openList(page);
    await page.getByLabel("ID Hóa đơn", { exact: true }).fill("2614");
    await page.getByRole("button", { name: "Lọc", exact: true }).click();
    await expect.poll(() => last(stub).get("number")).toBe("2614");

    await page.getByRole("tab", { name: "Có chiết khấu" }).click();
    await expect.poll(() => last(stub).get("characteristic")).toBe("discount");
    expect(last(stub).get("channel")).toBe("wholesale");
    expect(last(stub).get("number")).toBe("2614");
    expect(last(stub).get("page")).toBe("1");
    await expect(page.getByLabel("ID Hóa đơn", { exact: true })).toHaveValue("2614");
    await expect(page.getByLabel("Đặc điểm", { exact: true })).toHaveValue("discount");

    await page.getByRole("tab", { name: "Có công nợ" }).click();
    await expect.poll(() => last(stub).get("characteristic")).toBe("debt");
    await expect(page.getByLabel("Đặc điểm", { exact: true })).toContainText("Còn công nợ");
  });

  test("shows the banner above a table with its header when nothing matches (AC-022-27)", async ({ page }) => {
    stub.mode = "empty";
    await openList(page);
    await expect(page.getByRole("status").filter({ hasText: "Không tìm thấy dữ liệu" })).toBeVisible();
    await expect(page.getByRole("table", { name: TABLE_NAME, exact: true }).getByRole("columnheader").first()).toBeVisible();
    await expect(page.getByText("0 / 0", { exact: true })).toBeVisible();
  });

  test("the drawer Xóa bộ lọc resets the filters but keeps the tab (AC-022-28)", async ({ page }) => {
    await openList(page);
    await page.getByRole("tab", { name: "Có chiết khấu" }).click();
    await expect.poll(() => last(stub).get("characteristic")).toBe("discount");
    await page.getByLabel("ID Hóa đơn", { exact: true }).fill("2614");
    await page.getByRole("button", { name: "Lọc", exact: true }).click();
    await expect.poll(() => last(stub).get("number")).toBe("2614");
    await page.getByRole("button", { name: "Bộ lọc nâng cao" }).click();
    const dialog = page.getByRole("dialog", { name: "Tìm kiếm" });
    await expect(dialog).toBeVisible();
    await dialog.getByRole("button", { name: "Xóa bộ lọc" }).click();
    await expect.poll(() => last(stub).has("number")).toBe(false);
    expect(last(stub).get("characteristic")).toBe("discount");
    await expect(page.getByRole("tab", { name: "Có chiết khấu" })).toHaveAttribute("aria-selected", "true");
  });

  test("groups 51 invoices into pages of 50 (AC-022-20)", async ({ page }) => {
    await openList(page);
    await expect(page.getByText("1 - 50 / 51", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Trang sau" }).click();
    await expect(page.getByText("51 - 51 / 51", { exact: true })).toBeVisible();
    expect(last(stub).get("page")).toBe("2");
    expect(last(stub).get("channel")).toBe("wholesale");
  });

  test("shows the error with Thử lại, and the retry loads the list (AC-022-30)", async ({ page }) => {
    stub.mode = "error";
    await page.goto(ROUTE);
    await expect(page.getByText("Không tải được danh sách hóa đơn.")).toBeVisible();
    stub.mode = "ok";
    await page.getByRole("button", { name: "Thử lại" }).click();
    await expect(page.getByText("1 - 50 / 51", { exact: true })).toBeVisible();
  });
});

test.describe("wholesale list without a session", () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test("redirects to /login (AC-022-1)", async ({ page }) => {
    await page.goto(ROUTE);
    await expect(page).toHaveURL(/\/login/);
  });
});
