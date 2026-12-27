import { expect, test, type Page, type Route } from "@playwright/test";
import { expectNoAxeViolations } from "./support/axe";
import type { SalesInvoice, SalesInvoiceListPage } from "../../src/features/sales-documents/types";

/**
 * Cancel action on SCR-029 (T-312, REQ-021 AC-021-100, -101, -103..105). EP-057, EP-063 and EP-012 are
 * answered from typed data. Run it when the stack is up; without a logged-in session the heading
 * check fails with "Blocked".
 */
const ROUTE = "/sales/stores/retail";
const TAY_SON = "0193b8a4-0000-7000-8000-000000000001";
const USER = { id: "0193a000-0000-7000-8000-000000000001", username: "nghia" };

function invoice(n: number, status: "completed" | "cancelled"): SalesInvoice {
  const done = status === "completed";
  return {
    id: `0194a0c0-0000-7000-8000-${String(n).padStart(12, "0")}`,
    number: n,
    channel: "retail",
    status,
    depotId: TAY_SON,
    depotName: "Tây Sơn",
    createdAt: "2026-12-25T10:27:00.000Z",
    createdBy: USER,
    salesperson: USER,
    customer: null,
    labels: [],
    stockIssued: done,
    goodsAmount: 1000,
    lineDiscountTotal: 0,
    invoiceDiscountAmount: 0,
    discountTotal: 0,
    discountPercent: null,
    totalAmount: 1000,
    paymentMethod: "cash",
    paidAmount: 1000,
    note: null,
    balanceAmount: 0,
    contractNumber: null,
    contractDate: null,
    cancelledAt: done ? null : "2026-12-26T05:00:00.000Z",
    lines: [
      {
        lineNo: 1,
        productId: "0193d000-0000-7000-8000-000000000011",
        productCode: "SP00011",
        productName: `Sản phẩm mẫu ${n}`,
        imageFileId: null,
        imageUrl: null,
        unitPrice: 1000,
        vatRate: null,
        quantity: 1,
        goodsAmount: 1000,
        lineDiscountAmount: 0,
        lineAmount: 1000,
        allocatedDiscountAmount: 0,
        payAmount: 1000,
        stockTracked: true,
      },
    ],
  };
}

async function reply(route: Route, status: number, body: unknown): Promise<void> {
  const req = route.request();
  const origin = req.headers()["origin"];
  const cors: Record<string, string> = origin ? { "access-control-allow-origin": origin, "access-control-allow-credentials": "true" } : {};
  if (req.method() === "OPTIONS") {
    await route.fulfill({
      status: 204,
      headers: {
        ...cors,
        "access-control-allow-headers": req.headers()["access-control-request-headers"] ?? "authorization, content-type",
        "access-control-allow-methods": "GET, POST, OPTIONS",
      },
    });
    return;
  }
  await route.fulfill({ status, contentType: "application/json", headers: cors, body: JSON.stringify(body) });
}

async function stubApi(page: Page, cancelStatus: number, code?: string): Promise<{ cancelled: string[] }> {
  const state = { cancelled: [] as string[] };
  const items = [invoice(2700, "completed"), invoice(2699, "cancelled")];
  await page.route(/\/api\/v1\/depots(\?|$)/, (route) =>
    reply(route, 200, { items: [{ id: TAY_SON, code: "TS", name: "Tây Sơn", type: "store" }] }),
  );
  await page.route(/\/api\/v1\/sales-invoices(\?|$)/, (route) => {
    const body: SalesInvoiceListPage = { items, page: 1, pageSize: 50, totalCount: items.length, depotId: null };
    return reply(route, 200, body);
  });
  await page.route(/\/api\/v1\/sales-invoices\/[^/]+\/cancel(\?.*)?$/, async (route) => {
    if (route.request().method() === "POST") state.cancelled.push(route.request().url());
    if (cancelStatus === 200 && route.request().method() === "POST") items[0] = invoice(2700, "cancelled");
    await reply(route, cancelStatus, cancelStatus === 200 ? items[0] : { title: "Conflict", status: cancelStatus, ...(code ? { code } : {}), detail: "Hóa đơn đã được hủy." });
  });
  return state;
}

async function open(page: Page): Promise<void> {
  await page.goto(ROUTE);
  await expect(
    page.getByRole("heading", { name: "Bán lẻ", exact: true }),
    "Blocked: invoice list not shown (stack down or not logged in)",
  ).toBeVisible();
  await expect(page.getByText("Sản phẩm mẫu 2700")).toBeVisible();
}

test.describe("cancel an invoice with stubbed data (T-312)", () => {
  test("confirms, cancels and shows Đã hủy; a cancelled row has no action", async ({ page }) => {
    const state = await stubApi(page, 200);
    await open(page);
    await expect(page.getByRole("button", { name: "Thao tác hóa đơn 2699" })).toHaveCount(0);
    await page.getByRole("button", { name: "Thao tác hóa đơn 2700" }).click();
    await page.getByRole("menuitem", { name: "Hủy hóa đơn" }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    await expectNoAxeViolations(page, `${ROUTE} cancel dialog`);
    expect(state.cancelled).toHaveLength(0);
    await dialog.getByRole("button", { name: "Hủy hóa đơn" }).click();
    await expect(dialog).toHaveCount(0);
    expect(state.cancelled).toHaveLength(1);
    await expect(page.getByText("Đã hủy")).toHaveCount(2);
    await expect(page.getByRole("button", { name: "Thao tác hóa đơn 2700" })).toHaveCount(0);
  });

  test("shows the 409 message in the dialog", async ({ page }) => {
    await stubApi(page, 409, "alreadyCancelled");
    await open(page);
    await page.getByRole("button", { name: "Thao tác hóa đơn 2700" }).click();
    await page.getByRole("menuitem", { name: "Hủy hóa đơn" }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByRole("button", { name: "Hủy hóa đơn" }).click();
    await expect(dialog.getByText("Hóa đơn đã được hủy.")).toBeVisible();
  });

  test("shows the busy message and keeps the dialog open on a 409 conflict", async ({ page }) => {
    await stubApi(page, 409, "conflict");
    await open(page);
    await page.getByRole("button", { name: "Thao tác hóa đơn 2700" }).click();
    await page.getByRole("menuitem", { name: "Hủy hóa đơn" }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByRole("button", { name: "Hủy hóa đơn" }).click();
    await expect(dialog.getByText("Hệ thống đang bận, vui lòng thử lại.")).toBeVisible();
    await expect(dialog).toBeVisible();
  });
});
