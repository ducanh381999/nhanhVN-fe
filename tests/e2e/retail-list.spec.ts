import { expect, test, type Page, type Route } from "@playwright/test";
import { expectNoAxeViolations } from "./support/axe";
import { expectVisibleFocus } from "./support/focus";
import { SCROLL_CHECK_WIDTHS, expectNoHorizontalScroll } from "./support/layout";
import type { SalesInvoice, SalesInvoiceListPage } from "../../src/features/sales-documents/types";

/**
 * Invoice list SCR-029 browser checks (T-303, REQ-021 AC-021-1..26, -37). Route "/sales/stores/retail".
 * EP-057 and EP-012 are answered from typed data below, so the table always holds a page of invoices
 * with one and two lines, a long note, a label and a discount. Run it when the stack is up; without a
 * logged-in session the heading check fails with "Blocked".
 */
const ROUTE = "/sales/stores/retail";
const TABLE_NAME = "Danh sách hóa đơn";
const TOTAL = 51;
const PAGE_SIZE = 50;
const TAY_SON = "0193b8a4-0000-7000-8000-000000000001";
const USER = { id: "0193a000-0000-7000-8000-000000000001", username: "nghia" };
const LONG_NOTE = `${"Giao hàng buổi sáng, gọi trước khi đến. ".repeat(6)}\nDòng hai của ghi chú`;

function invoice(n: number): SalesInvoice {
  const two = n % 2 === 0;
  const prices = two ? [3_700_000, 3_750_000] : [3_300_000];
  const shares = two ? [58_107, 58_893] : [0];
  const lines = prices.map((price, i) => ({
    lineNo: i + 1,
    productId: `0193d000-0000-7000-8000-${String(n * 10 + i).padStart(12, "0")}`,
    productCode: `SP${String(n).padStart(5, "0")}`,
    productName: `Sản phẩm mẫu ${n}-${i + 1}`,
    imageFileId: null,
    imageUrl: null,
    unitPrice: price,
    vatRate: null,
    quantity: 1,
    goodsAmount: price,
    lineDiscountAmount: 0,
    lineAmount: price,
    allocatedDiscountAmount: shares[i],
    payAmount: price - shares[i],
    stockTracked: true,
  }));
  const goods = prices.reduce((s, p) => s + p, 0);
  const discount = shares.reduce((s, p) => s + p, 0);
  return {
    id: `0194a0c0-0000-7000-8000-${String(n).padStart(12, "0")}`,
    number: 3000 - n,
    channel: "retail",
    status: "completed",
    depotId: TAY_SON,
    depotName: "Tây Sơn",
    createdAt: "2026-12-25T10:27:00.000Z",
    createdBy: USER,
    salesperson: USER,
    customer: n % 3 === 0 ? null : { id: null, name: "Khánh Linh", phone: "0981615863" },
    labels: n % 5 === 0 ? ["Nghĩa Kho gói"] : [],
    stockIssued: true,
    goodsAmount: goods,
    lineDiscountTotal: 0,
    invoiceDiscountAmount: discount,
    discountTotal: discount,
    discountPercent: discount > 0 ? 1.57 : null,
    totalAmount: goods - discount,
    paymentMethod: ["cash", "bankTransfer", "card", "other"][n % 4],
    paidAmount: goods - discount,
    note: n % 7 === 0 ? LONG_NOTE : null,
    balanceAmount: 0,
    contractNumber: null,
    contractDate: null,
    cancelledAt: null,
    lines,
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

async function fulfillJson(route: Route, body: unknown): Promise<void> {
  const origin = route.request().headers()["origin"];
  await route.fulfill({
    status: 200,
    contentType: "application/json",
    headers: origin ? { "access-control-allow-origin": origin, "access-control-allow-credentials": "true" } : {},
    body: JSON.stringify(body),
  });
}

async function stubApi(page: Page): Promise<string[]> {
  const listUrls: string[] = [];
  await page.route(/\/api\/v1\/depots(\?|$)/, async (route) => {
    if (await answerPreflight(route)) return;
    await fulfillJson(route, { items: [{ id: TAY_SON, code: "TS", name: "Tây Sơn", type: "store" }] });
  });
  await page.route(/\/api\/v1\/sales-invoices(\?|$)/, async (route) => {
    if (await answerPreflight(route)) return;
    const url = new URL(route.request().url());
    listUrls.push(url.search);
    const current = Number(url.searchParams.get("page") ?? 1);
    const body: SalesInvoiceListPage = {
      items: INVOICES.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE),
      page: current,
      pageSize: PAGE_SIZE,
      totalCount: TOTAL,
      depotId: null,
    };
    await fulfillJson(route, body);
  });
  return listUrls;
}

async function openList(page: Page): Promise<void> {
  await page.goto(ROUTE);
  await expect(
    page.getByRole("heading", { name: "Bán lẻ", exact: true }),
    "Blocked: invoice list not shown (stack down or not logged in)",
  ).toBeVisible();
  await expect(page.getByRole("region", { name: `${TABLE_NAME} (đang tải)` }), "list still loading").toHaveCount(0);
}

test.describe("retail invoice list with stubbed data (T-303)", () => {
  let listUrls: string[];
  test.beforeEach(async ({ page }) => {
    listUrls = await stubApi(page);
  });

  test("opens with the tabs, the quick filters and the default range (AC-021-1, -2, -37)", async ({ page }) => {
    await openList(page);
    await expect(page.getByRole("tab", { name: "Tất cả" })).toHaveAttribute("aria-selected", "true");
    await expect(page.getByRole("tab", { name: "Xác nhận thanh toán" })).toBeDisabled();
    await expect(page.getByRole("button", { name: "Thao tác", exact: true })).toBeDisabled();
    await expect(page.getByRole("link", { name: "Thêm mới" })).toHaveAttribute("href", "/sales/stores/retail/new");
    for (const name of ["ID Hóa đơn", "Khách hàng", "Sản phẩm"]) {
      await expect(page.getByLabel(name, { exact: true })).toBeVisible();
    }
    await expect(page.getByRole("combobox", { name: "Cửa hàng", exact: true })).toBeVisible();
    const url = new URLSearchParams(listUrls[0]);
    expect(url.get("channel")).toBe("retail");
    expect(url.get("pageSize")).toBe("50");
    const from = url.get("from")!;
    const to = url.get("to")!;
    expect((Date.parse(to) - Date.parse(from)) / 86_400_000, "default range is 10 days back").toBe(10);
  });

  test("groups the lines of an invoice and pages 50 invoices (AC-021-4, -16)", async ({ page }) => {
    await openList(page);
    const table = page.getByRole("table", { name: TABLE_NAME, exact: true });
    await expect(page.getByText("1 - 50 / 51", { exact: true })).toBeVisible();
    // Invoice n = 2 has two lines; its ID cell spans both.
    const idCell = table.getByRole("cell", { name: "2998", exact: false }).first();
    await expect(idCell).toHaveAttribute("rowspan", "2");
    await expect(table.getByText("Sản phẩm mẫu 2-1")).toBeVisible();
    await expect(table.getByText("Sản phẩm mẫu 2-2")).toBeVisible();
    await page.getByRole("button", { name: "Trang sau" }).click();
    await expect(page.getByText("51 - 51 / 51", { exact: true })).toBeVisible();
    expect(new URLSearchParams(listUrls.at(-1)).get("page")).toBe("2");
  });

  test("shows the discount, its percent and the orange shares (AC-021-6, -8)", async ({ page }) => {
    await openList(page);
    const table = page.getByRole("table", { name: TABLE_NAME, exact: true });
    await expect(table.getByText("(1,57%)").first()).toBeVisible();
    await expect(table.getByText("58.107").first()).toBeVisible();
    await expect(table.getByText("58.893").first()).toBeVisible();
    await expect(table.getByText("7.333.000").first()).toBeVisible();
  });

  test("blocks a range with Từ after Đến without a new request (AC-021-19)", async ({ page }) => {
    await openList(page);
    const before = listUrls.length;
    await page.getByLabel("Thời gian: từ ngày").fill("2099-01-01");
    await page.getByRole("button", { name: "Lọc", exact: true }).click();
    await expect(page.getByRole("alert").filter({ hasText: "Ngày bắt đầu không được sau ngày kết thúc." })).toBeVisible();
    expect(listUrls.length).toBe(before);
  });

  test("sends the typed filters on Lọc (AC-021-20..22, -25)", async ({ page }) => {
    await openList(page);
    await page.getByLabel("ID Hóa đơn", { exact: true }).fill("2614");
    await page.getByLabel("Khách hàng", { exact: true }).fill("linh");
    await page.getByLabel("Sản phẩm", { exact: true }).fill("valentino");
    await page.getByRole("button", { name: "Lọc", exact: true }).click();
    await expect.poll(() => new URLSearchParams(listUrls.at(-1)).get("number")).toBe("2614");
    const q = new URLSearchParams(listUrls.at(-1));
    expect(q.get("customer")).toBe("linh");
    expect(q.get("product")).toBe("valentino");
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
