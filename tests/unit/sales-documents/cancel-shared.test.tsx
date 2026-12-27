/**
 * Shared part of the row cancel (T-350, design §25.14 D17-2..D17-4; AC-022-85..91, AC-021-100..105):
 * the channel is always sent, the "not refunded" sentence comes from the setting, and an emptied page
 * above 1 goes to the last page. `fetch` is stubbed in this file only (ADR-030 D-7).
 */
import React from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import userEvent from "@testing-library/user-event";
import { screen, waitFor, within } from "@testing-library/react";
import { renderWithProviders } from "../test-utils/render";
import { SalesInvoiceListScreen } from "@/features/sales-documents/SalesInvoiceListScreen";
import { RETAIL_CHANNEL } from "@/features/retail-sales/retail-channel";
import type { SalesInvoice } from "@/features/sales-documents/types";

const TAY_SON = "0193b8a4-0000-7000-8000-000000000001";
const USER = { id: "0193a000-0000-7000-8000-000000000001", username: "nghia" };
const NOTICE = "Số tiền đã thu {amount} đ sẽ không được hệ thống hoàn lại.";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

function makeInvoice(number: number, extra: Partial<SalesInvoice> = {}): SalesInvoice {
  return {
    id: `0194a0c0-0000-7000-8000-${String(number).padStart(12, "0")}`,
    number,
    channel: "retail",
    status: "completed",
    depotId: TAY_SON,
    depotName: "Tây Sơn",
    createdAt: "2026-12-25T10:27:00.000Z",
    createdBy: USER,
    salesperson: USER,
    customer: null,
    labels: [],
    stockIssued: true,
    goodsAmount: 1000,
    lineDiscountTotal: 0,
    invoiceDiscountAmount: 0,
    discountTotal: 0,
    discountPercent: null,
    totalAmount: 5000000,
    paymentMethod: "cash",
    paidAmount: 2000000,
    note: null,
    balanceAmount: 3000000,
    contractNumber: null,
    contractDate: null,
    cancelledAt: null,
    lines: [
      {
        lineNo: 1,
        productId: "0193d000-0000-7000-8000-000000000011",
        productCode: "SP00011",
        productName: `Sản phẩm ${number}`,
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
    ...extra,
  };
}

let invoices: SalesInvoice[];
let fetchMock: ReturnType<typeof vi.fn>;

const cancelCalls = () =>
  fetchMock.mock.calls.filter(
    ([u, init]) => new URL(String(u), "http://x").pathname.endsWith("/cancel") && (init as RequestInit)?.method === "POST",
  );
const listCalls = () =>
  fetchMock.mock.calls.filter(([u]) => new URL(String(u), "http://x").pathname === "/api/v1/sales-invoices");

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-26T05:00:00Z"));
  invoices = [makeInvoice(2609)];
  fetchMock = vi.fn(async (input: unknown, init?: RequestInit) => {
    const url = new URL(String(input), "http://x");
    if (url.pathname === "/api/v1/depots") return json({ items: [] });
    if (url.pathname === "/api/v1/sales-invoices") {
      const page = Number(url.searchParams.get("page") ?? "1");
      const items = invoices.slice((page - 1) * 50, page * 50);
      return json({ items, page, pageSize: 50, totalCount: invoices.length, depotId: null });
    }
    const m = /\/api\/v1\/sales-invoices\/([^/]+)\/cancel$/.exec(url.pathname);
    if (m && init?.method === "POST") {
      invoices = invoices.filter((i) => i.id !== m[1]);
      return json(makeInvoice(2609, { status: "cancelled" }));
    }
    return json({ title: "not found", status: 404 }, 404);
  });
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

async function openDialog(config: typeof RETAIL_CHANNEL, number: number) {
  renderWithProviders(<SalesInvoiceListScreen config={config} />);
  await screen.findByText(`Sản phẩm ${number}`);
  await userEvent.click(screen.getByRole("button", { name: `Thao tác hóa đơn ${number}` }));
  await userEvent.click(await screen.findByRole("menuitem", { name: "Hủy hóa đơn" }));
  return screen.findByRole("dialog");
}

describe("channel of the cancel request (D17-2)", () => {
  it("retail sends ?channel=retail", async () => {
    const dialog = await openDialog(RETAIL_CHANNEL, 2609);
    await userEvent.click(within(dialog).getByRole("button", { name: "Hủy hóa đơn" }));
    await waitFor(() => expect(cancelCalls()).toHaveLength(1));
    const url = new URL(String(cancelCalls()[0][0]), "http://x");
    expect(url.pathname).toBe("/api/v1/sales-invoices/0194a0c0-0000-7000-8000-000000002609/cancel");
    expect(url.searchParams.get("channel")).toBe("retail");
  });

  it("another setting sends its own channel, not retail", async () => {
    const dialog = await openDialog({ ...RETAIL_CHANNEL, channel: "wholesale" }, 2609);
    await userEvent.click(within(dialog).getByRole("button", { name: "Hủy hóa đơn" }));
    await waitFor(() => expect(cancelCalls()).toHaveLength(1));
    expect(new URL(String(cancelCalls()[0][0]), "http://x").searchParams.get("channel")).toBe("wholesale");
  });
});

describe("not-refunded sentence (D17-3, AC-022-88)", () => {
  const withNotice = { ...RETAIL_CHANNEL, labels: { ...RETAIL_CHANNEL.labels, cancelPaidNotice: NOTICE } };

  it("without the setting the confirmation is today's text exactly", async () => {
    const dialog = await openDialog(RETAIL_CHANNEL, 2609);
    expect(dialog).toHaveTextContent(
      "Bạn có chắc muốn hủy hóa đơn 2609? Hàng sẽ được trả lại kho của cửa hàng bán.",
    );
    expect(dialog.textContent).not.toMatch(/hoàn lại/);
  });

  it("with the setting and money received, adds the sentence after today's text with the amount as in the list", async () => {
    const dialog = await openDialog(withNotice, 2609);
    expect(dialog.textContent).toContain(
      "Bạn có chắc muốn hủy hóa đơn 2609? Hàng sẽ được trả lại kho của cửa hàng bán. Số tiền đã thu 2.000.000 đ sẽ không được hệ thống hoàn lại.",
    );
  });

  it("with the setting and nothing received (paid 0), the sentence is absent", async () => {
    invoices = [makeInvoice(2609, { paidAmount: 0, balanceAmount: 5000000 })];
    const dialog = await openDialog(withNotice, 2609);
    expect(dialog.textContent).not.toMatch(/hoàn lại/);
  });
});

describe("page emptied by a cancel (D17-4)", () => {
  it("goes to the last page when page 2 is empty and invoices remain", async () => {
    invoices = Array.from({ length: 51 }, (_, i) => makeInvoice(3000 + i));
    renderWithProviders(<SalesInvoiceListScreen config={RETAIL_CHANNEL} />);
    await screen.findByText("Sản phẩm 3000");
    await userEvent.click(screen.getByRole("button", { name: "Trang sau" }));
    await screen.findByText("Sản phẩm 3050");
    await userEvent.click(screen.getByRole("button", { name: "Thao tác hóa đơn 3050" }));
    await userEvent.click(await screen.findByRole("menuitem", { name: "Hủy hóa đơn" }));
    const dialog = await screen.findByRole("dialog");
    await userEvent.click(within(dialog).getByRole("button", { name: "Hủy hóa đơn" }));
    // 50 invoices remain: page 1 is shown, not "Không tìm thấy dữ liệu".
    await screen.findByText("Sản phẩm 3000");
    expect(screen.queryByText("Không tìm thấy hóa đơn")).toBeNull();
    const pages = listCalls().map(([u]) => new URL(String(u), "http://x").searchParams.get("page"));
    expect(pages[pages.length - 1]).toBe("1");
  });

  it("stays on page 1 with the empty result when nothing is left at all", async () => {
    invoices = [makeInvoice(2609)];
    const dialog = await openDialog(RETAIL_CHANNEL, 2609);
    await userEvent.click(within(dialog).getByRole("button", { name: "Hủy hóa đơn" }));
    await screen.findByText("Không tìm thấy hóa đơn");
  });
});
