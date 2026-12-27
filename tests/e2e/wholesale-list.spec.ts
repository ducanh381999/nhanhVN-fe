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
    await expect(page.getByRole("link", { name: "Thêm mới", exact: true })).toHaveAttribute("href", ROUTE + "/new");
    await expect(page.getByRole("button", { name: "Thêm mới (Chưa hỗ trợ)" })).toBeDisabled();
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
    // The drawer stays open after the reset and is modal: the page behind it is hidden from the
    // accessibility tree, so close it before looking for the tab.
    await dialog.getByRole("button", { name: "Đóng bộ lọc" }).click();
    await expect(dialog).toHaveCount(0);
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

/** Row cancel (T-351, CHG-005, AC-022-84..90). EP-057 and EP-063 are answered from typed data; later routes win. */
test.describe("wholesale row cancel with stubbed data (T-351)", () => {
  const PAID = 2_000_000;
  let items: SalesInvoice[];
  let cancelUrls: string[];
  let cancelMode: "ok" | "alreadyCancelled" | "conflict" | "error";

  const cancelled = (inv: SalesInvoice): SalesInvoice => ({
    ...inv,
    status: "cancelled",
    stockIssued: false,
    cancelledAt: "2026-12-27T05:00:00.000Z",
  });

  test.beforeEach(async ({ page }) => {
    await stubApi(page);
    const unpaid = { ...invoice(1), paidAmount: PAID, balanceAmount: 3_000_000, totalAmount: 5_000_000 };
    items = [unpaid];
    cancelUrls = [];
    cancelMode = "ok";
    await page.route(/\/api\/v1\/sales-invoices(\?|$)/, async (route) => {
      if (await answerPreflight(route)) return;
      const q = new URL(route.request().url()).searchParams;
      const rows = q.get("characteristic") === "debt" ? items.filter((i) => i.status === "completed") : items;
      await fulfillJson(route, { items: rows, page: 1, pageSize: PAGE_SIZE, totalCount: rows.length, depotId: null });
    });
    await page.route(/\/api\/v1\/users\/me(\?|$)/, (route) =>
      fulfillJson(route, { id: USER.id, username: USER.username, role: "admin" }),
    );
    await page.route(/\/api\/v1\/sales-invoices\/[^/]+\/cancel(\?.*)?$/, async (route) => {
      const req = route.request();
      if (req.method() === "OPTIONS") {
        const h = req.headers();
        await route.fulfill({
          status: 204,
          headers: {
            "access-control-allow-origin": h["origin"] ?? "*",
            "access-control-allow-credentials": "true",
            "access-control-allow-headers": h["access-control-request-headers"] ?? "authorization, content-type",
            "access-control-allow-methods": "GET, POST, OPTIONS",
          },
        });
        return;
      }
      cancelUrls.push(req.url());
      if (cancelMode === "ok") {
        items = items.map(cancelled);
        await fulfillJson(route, items[0]);
        return;
      }
      const code = cancelMode === "error" ? undefined : cancelMode;
      const status = cancelMode === "error" ? 500 : 409;
      const failure = { title: "problem", status, ...(code ? { code } : {}), traceId: "00-t-00" };
      cancelMode = "ok"; // a second confirm in the same dialog succeeds
      await fulfillJson(route, failure, status);
    });
  });

  async function openMenu(page: Page): Promise<void> {
    await openList(page);
    await page.getByRole("button", { name: "Thao tác hóa đơn 2999" }).click();
  }

  test("confirms with the notice, sends channel=wholesale and marks Đã hủy; Thanh toán keeps the amount (AC-022-84..88)", async ({ page }) => {
    await openMenu(page);
    await expect(page.getByRole("menuitem")).toHaveText(["Hủy hóa đơn"]);
    await page.getByRole("menuitem", { name: "Hủy hóa đơn" }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toContainText("hủy hóa đơn 2999");
    await expect(dialog).toContainText("Số tiền đã thu 2.000.000 đ sẽ không được hệ thống hoàn lại.");
    await dialog.getByRole("button", { name: "Huỷ" }).click();
    expect(cancelUrls).toHaveLength(0);
    await page.getByRole("button", { name: "Thao tác hóa đơn 2999" }).click();
    await page.getByRole("menuitem", { name: "Hủy hóa đơn" }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Hủy hóa đơn" }).click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    expect(new URL(cancelUrls[0]).searchParams.get("channel")).toBe("wholesale");
    const row = page.getByRole("row", { name: /Hàng sỉ 1/ });
    await expect(row.getByText("Đã hủy")).toBeVisible();
    await expect(row).toContainText("2.000.000");
    await expect(page.getByRole("button", { name: "Thao tác hóa đơn 2999" })).toHaveCount(0);
  });

  test("on Có công nợ the cancelled row leaves the list (AC-022-87)", async ({ page }) => {
    await openList(page);
    await page.getByRole("tab", { name: "Có công nợ" }).click();
    await page.getByRole("button", { name: "Thao tác hóa đơn 2999" }).click();
    await page.getByRole("menuitem", { name: "Hủy hóa đơn" }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Hủy hóa đơn" }).click();
    await expect(page.getByText("Hàng sỉ 1", { exact: true })).toHaveCount(0);
    await page.getByRole("tab", { name: "Hóa đơn bán sỉ" }).click();
    await expect(page.getByRole("row", { name: /Hàng sỉ 1/ }).getByText("Đã hủy")).toBeVisible();
  });

  for (const [mode, message] of [
    ["alreadyCancelled", "Hóa đơn đã được hủy."],
    ["conflict", "Hệ thống đang bận, vui lòng thử lại."],
    ["error", "Không thể hủy hóa đơn. Vui lòng thử lại."],
  ] as const) {
    test(`shows the message for ${mode} (AC-022-89, -90)`, async ({ page }) => {
      cancelMode = mode;
      await openMenu(page);
      await page.getByRole("menuitem", { name: "Hủy hóa đơn" }).click();
      const dialog = page.getByRole("dialog");
      await dialog.getByRole("button", { name: "Hủy hóa đơn" }).click();
      await expect(dialog).toContainText(message);
      await expect(page.getByText("Đã hủy")).toHaveCount(0);
      if (mode !== "alreadyCancelled") {
        await dialog.getByRole("button", { name: "Hủy hóa đơn" }).click();
        await expect(dialog).toHaveCount(0);
        expect(cancelUrls).toHaveLength(2);
      }
    });
  }
});

test.describe("wholesale list without a session", () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test("redirects to /login (AC-022-1)", async ({ page }) => {
    await page.goto(ROUTE);
    await expect(page).toHaveURL(/\/login/);
  });
});
