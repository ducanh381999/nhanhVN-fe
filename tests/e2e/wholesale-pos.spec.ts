import { expect, test, type Page, type Route } from "@playwright/test";
import type { SalesInvoice } from "../../src/features/sales-documents/types";

/**
 * Wholesale create screen SCR-033 (T-351, REQ-022 W2; AC-022-33..35, -52, -62, -69..72, -75, -76, -79).
 * Route "/sales/stores/wholesale/new". EP-012, EP-057, EP-058, EP-059, EP-060 and the customer calls
 * are answered from typed data below. Run it when the stack is up; without a logged-in session the
 * heading check fails with "Blocked".
 */
const LIST = "/sales/stores/wholesale";
const ROUTE = `${LIST}/new`;
const TAY_SON = "0193b8a4-0000-7000-8000-000000000001";
const WATCH = "0193d000-0000-7000-8000-000000000011";
const BLANK = "0193d000-0000-7000-8000-000000000012";
const ME = "0193a000-0000-7000-8000-000000000001";
const CUSTOMER_ID = "0193c1a0-7c1e-7a2b-9f00-1c2d3e4f5a6b";
const PHONE = "0981615863";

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

function listed(n: number): SalesInvoice {
  return {
    id: `0194a0c0-0000-7000-8000-${String(n).padStart(12, "0")}`,
    number: n,
    channel: "wholesale",
    status: "completed",
    depotId: TAY_SON,
    depotName: "Tây Sơn",
    createdAt: "2026-12-25T10:27:00.000Z",
    createdBy: { id: ME, username: "nghia" },
    salesperson: { id: ME, username: "nghia" },
    customer: { id: CUSTOMER_ID, name: "Nguyễn Thị Lan", phone: PHONE },
    labels: [],
    stockIssued: true,
    goodsAmount: 2480000,
    lineDiscountTotal: 0,
    invoiceDiscountAmount: 0,
    discountTotal: 0,
    discountPercent: null,
    totalAmount: 2480000,
    paymentMethod: "cash",
    paidAmount: 0,
    note: null,
    balanceAmount: 2480000,
    contractNumber: null,
    contractDate: null,
    cancelledAt: null,
    lines: [
      {
        lineNo: 1,
        productId: WATCH,
        productCode: "SP00011",
        productName: `Hàng sỉ ${n}`,
        imageFileId: null,
        imageUrl: null,
        unitPrice: 2480000,
        vatRate: null,
        quantity: 1,
        goodsAmount: 2480000,
        lineDiscountAmount: 0,
        lineAmount: 2480000,
        allocatedDiscountAmount: 0,
        payAmount: 2480000,
        stockTracked: true,
      },
    ],
  };
}

interface Stub {
  posted: Record<string, unknown>[];
  listUrls: string[];
}

async function stubApi(page: Page): Promise<Stub> {
  const stub: Stub = { posted: [], listUrls: [] };
  await page.route(/\/api\/v1\/depots(\?|$)/, (route) =>
    reply(route, 200, { items: [{ id: TAY_SON, code: "TS", name: "Tây Sơn", type: "store" }] }),
  );
  await page.route(/\/api\/v1\/sales\/products(\?|$)/, (route) =>
    reply(route, 200, {
      depotId: TAY_SON,
      items: [WATCH, BLANK].map((id, i) => ({
        id,
        code: i === 0 ? "SP00011" : "SP00012",
        barcode: null,
        name: i === 0 ? "Valentino Uomo Born in Roma" : "Valentino chưa có giá sỉ",
        imageFileId: null,
        imageUrl: null,
        productType: "standard",
        sellable: true,
        unsupportedReason: null,
        sellPrice: 2700000,
        wholesalePrice: i === 0 ? 2480000 : null,
        saleVatRate: null,
        stockTracked: true,
        qtyAvailable: 10,
      })),
    }),
  );
  await page.route(/\/api\/v1\/sales\/stock-availability(\?|$)/, (route) => {
    const q = new URL(route.request().url()).searchParams;
    return reply(route, 200, {
      depotId: TAY_SON,
      items: q.getAll("productId").map((productId) => ({ productId, stockTracked: true, qtyAvailable: 10 })),
    });
  });
  await page.route(/\/api\/v1\/users\/me(\?|$)/, (route) => reply(route, 200, { id: ME, username: "nghia", role: "admin" }));
  await page.route(/\/api\/v1\/users(\?|$)/, (route) => reply(route, 200, { items: [{ id: ME, username: "nghia" }] }));
  await page.route(/\/api\/v1\/customer-groups(\?|$)/, (route) => reply(route, 200, { items: [] }));
  await page.route(/\/api\/v1\/customers(\/|\?|$)/, (route) => {
    const url = new URL(route.request().url());
    if (url.pathname.endsWith(CUSTOMER_ID)) {
      return reply(route, 200, {
        id: CUSTOMER_ID, code: "KH00001", name: "Nguyễn Thị Lan", phone: PHONE, type: "wholesale", level: "Bạc",
        groupId: null, groupName: null, cardCode: null, email: null, dateOfBirth: null, gender: null,
        province3: null, district3: null, ward3: null, address: null, facebook: null, note: null, tags: [],
      });
    }
    return reply(route, 200, {
      items: [{ id: CUSTOMER_ID, code: "KH00001", name: "Nguyễn Thị Lan", phone: url.searchParams.get("phone") }],
      page: 1, pageSize: 5, totalCount: 1,
    });
  });
  await page.route(/\/api\/v1\/sales-invoices(\?|$)/, async (route) => {
    const req = route.request();
    if (req.method() === "POST") {
      stub.posted.push(req.postDataJSON() as Record<string, unknown>);
      return reply(route, 201, { ...listed(2610), id: "0194a0c0-0000-7000-8000-000000002610" });
    }
    if (req.method() === "GET") stub.listUrls.push(new URL(req.url()).search);
    return reply(route, 200, { items: [listed(2614)], page: 1, pageSize: 50, totalCount: 1, depotId: null });
  });
  return stub;
}

async function openNew(page: Page): Promise<void> {
  await page.goto(ROUTE);
  await expect(
    page.getByRole("heading", { name: "Bán sỉ", exact: true }),
    "Blocked: SCR-033 not shown (stack down or not logged in)",
  ).toBeVisible();
  await page.getByLabel("Cửa hàng bán", { exact: true }).selectOption({ label: "Tây Sơn" });
}

async function pick(page: Page, text: string): Promise<void> {
  await page.getByRole("combobox", { name: "(F3) Tìm sản phẩm" }).fill("val");
  await page.getByRole("option", { name: new RegExp(text) }).click();
}

/**
 * The menu is two-level: hovering the group "Kênh bán" opens a dropdown (Cửa hàng, Shopee...),
 * and "Bán sỉ" sits in a flyout that opens on hover of the "Cửa hàng" row.
 */
async function clickMenuLink(page: Page, name: string): Promise<void> {
  const nav = page.getByRole("navigation", { name: "Điều hướng chính" });
  await nav.getByRole("button", { name: "Kênh bán" }).hover();
  await nav.getByRole("link", { name: "Cửa hàng", exact: true }).hover();
  await nav.getByRole("link", { name, exact: true }).click();
}

const last = (stub: Stub) => new URLSearchParams(stub.listUrls.at(-1));

test.describe("wholesale create screen with stubbed data (T-351)", () => {
  let stub: Stub;
  test.beforeEach(async ({ page }) => {
    stub = await stubApi(page);
  });

  test("opens the same screen from each of the three tabs (AC-022-33, -34)", async ({ page }) => {
    for (const tab of ["Hóa đơn bán sỉ", "Có chiết khấu", "Có công nợ"]) {
      await page.goto(LIST);
      await expect(page.getByRole("heading", { name: "Bán sỉ", exact: true })).toBeVisible();
      await page.getByRole("tab", { name: tab }).click();
      await page.getByRole("link", { name: "Thêm mới", exact: true }).click();
      await expect(page).toHaveURL(new RegExp(`${ROUTE}$`));
      await expect(page.getByRole("tab", { name: "Khách hàng" })).toBeVisible();
      await expect(page.getByRole("tab", { name: "Xuất hóa đơn" })).toBeDisabled();
      await expect(page.getByRole("tab", { name: "Ca làm việc" })).toHaveCount(0);
      await expect(page.getByRole("button", { name: "Tiếp tục thêm" })).toBeDisabled();
    }
  });

  test("uses the wholesale price, and a blank price blocks the save (AC-022-37, -38)", async ({ page }) => {
    await openNew(page);
    await pick(page, "Uomo");
    await expect(page.getByRole("row", { name: /SP00011/ })).toContainText("2.480.000");
    await pick(page, "chưa có giá sỉ");
    await page.getByRole("button", { name: "Lưu (F9)" }).click();
    await expect(page.getByText("Nhập giá bán cho sản phẩm này.")).toBeVisible();
    expect(stub.posted).toHaveLength(0);
  });

  test("partial payment: refused without a customer, saved as a debt with one (AC-022-47, -48, -56)", async ({ page }) => {
    await openNew(page);
    await pick(page, "Uomo");
    await page.getByRole("button", { name: "Lưu (F9)" }).click();
    await expect(page.getByText("Chọn khách hàng khi còn công nợ")).toBeVisible();
    expect(stub.posted).toHaveLength(0);
    await page.getByLabel("Số điện thoại (F4)").fill(PHONE);
    await expect(page.getByText("Nguyễn Thị Lan")).toBeVisible();
    await page.getByRole("button", { name: "Lưu (F9)" }).click();
    await expect(page.getByText("Đã lưu hóa đơn số 2610.")).toBeVisible();
    expect(stub.posted[0]).toMatchObject({ channel: "wholesale", customerId: CUSTOMER_ID, customerPaid: 0 });
  });

  test("saves with contract fields and opens a new empty invoice (AC-022-71, -72, -75)", async ({ page }) => {
    await openNew(page);
    await pick(page, "Uomo");
    await page.getByRole("button", { name: "Điền đủ Tổng thanh toán" }).click();
    await page.getByLabel("Số PO - Hợp đồng").fill("PO-2026/17");
    await page.getByLabel("Ngày ký hợp đồng").fill("2020-01-01");
    await page.keyboard.press("F9");
    await expect(page.getByText("Đã lưu hóa đơn số 2610.")).toBeVisible();
    await expect(page.getByText("Chưa có sản phẩm")).toBeVisible();
    expect(stub.posted[0]).toMatchObject({ contractNumber: "PO-2026/17", contractDate: "2020-01-01", customerPaid: 2480000 });
  });

  test("a date typed then deleted with the keyboard saves as no date (AC-022-50, F-255)", async ({ page }) => {
    await openNew(page);
    await pick(page, "Uomo");
    await page.getByRole("button", { name: "Điền đủ Tổng thanh toán" }).click();
    const date = page.getByLabel("Ngày ký hợp đồng");
    await date.fill("2020-01-01"); // a complete date
    // Clear every segment from the first one. Clearing the first fires input with "";
    // clearing the other two leaves the value "" and fires nothing more.
    await date.focus();
    await page.keyboard.press("Backspace");
    await page.keyboard.press("Tab");
    await page.keyboard.press("Backspace");
    await page.keyboard.press("Tab");
    await page.keyboard.press("Backspace");
    await expect(date).toHaveValue("");
    expect(await date.evaluate((el) => (el as HTMLInputElement).validity.badInput)).toBe(false);
    await page.getByRole("button", { name: "Lưu (F9)" }).click();
    await expect(page.getByText("Đã lưu hóa đơn số 2610.")).toBeVisible();
    await expect(page.getByText("Ngày ký hợp đồng không hợp lệ.")).toHaveCount(0);
    expect(stub.posted[0]).toMatchObject({ contractDate: null });
  });

  test("a half-typed date is refused and nothing is saved (AC-022-50)", async ({ page }) => {
    await openNew(page);
    await pick(page, "Uomo");
    await page.getByRole("button", { name: "Điền đủ Tổng thanh toán" }).click();
    const date = page.getByLabel("Ngày ký hợp đồng");
    await date.focus();
    await page.keyboard.type("12"); // first segment only: empty value, badInput
    expect(await date.evaluate((el) => (el as HTMLInputElement).validity.badInput)).toBe(true);
    await page.getByRole("button", { name: "Lưu (F9)" }).click();
    await expect(page.getByText("Ngày ký hợp đồng không hợp lệ.")).toBeVisible();
    expect(stub.posted).toHaveLength(0);
  });

  test("warns before leaving an invoice with lines (AC-022-79)", async ({ page }) => {
    await openNew(page);
    await pick(page, "Uomo");
    await clickMenuLink(page, "Bán sỉ");
    await expect(page.getByRole("dialog")).toContainText("Rời khỏi hóa đơn?");
    await expect(page).toHaveURL(new RegExp(`${ROUTE}$`));
  });

  test("returns to Có công nợ with the ID filter 2614 kept (AC-022-35)", async ({ page }) => {
    await page.goto(LIST);
    await expect(page.getByRole("heading", { name: "Bán sỉ", exact: true })).toBeVisible();
    await page.getByRole("tab", { name: "Có công nợ" }).click();
    await page.getByLabel("ID Hóa đơn", { exact: true }).fill("2614");
    await page.getByRole("button", { name: "Lọc", exact: true }).click();
    await expect.poll(() => last(stub).get("number")).toBe("2614");
    await page.getByRole("link", { name: "Thêm mới", exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`${ROUTE}$`));
    // The invoice is empty, so no warning is asked. The menu link is used (client navigation keeps memory).
    await clickMenuLink(page, "Bán sỉ");
    await expect(page).toHaveURL(new RegExp(`${LIST}$`));
    await expect(page.getByRole("tab", { name: "Có công nợ" })).toHaveAttribute("aria-selected", "true");
    await expect(page.getByLabel("ID Hóa đơn", { exact: true })).toHaveValue("2614");
    await expect.poll(() => last(stub).get("characteristic")).toBe("debt");
    expect(last(stub).get("number")).toBe("2614");
  });
});
