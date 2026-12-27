/**
 * Cancel action and "Đã hủy" marker on SCR-029: EP-063 (AC-021-100, -101, -103, -104, -105).
 * `fetch` is stubbed in this file only (ADR-030 D-7).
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
    totalAmount: 1000,
    paymentMethod: "cash",
    paidAmount: 1000,
    note: null,
    balanceAmount: 0,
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

const cancelledOf = (n: number) =>
  makeInvoice(n, { status: "cancelled", stockIssued: false, cancelledAt: "2026-12-26T05:00:00.000Z" });

let invoices: SalesInvoice[];
let cancelHandler: (id: string) => Response;
let fetchMock: ReturnType<typeof vi.fn>;

const cancelCalls = () =>
  fetchMock.mock.calls.filter(([u, init]) => new URL(String(u), "http://x").pathname.endsWith("/cancel") && (init as RequestInit)?.method === "POST");
const listCalls = () =>
  fetchMock.mock.calls.filter(([u]) => new URL(String(u), "http://x").pathname === "/api/v1/sales-invoices");

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-26T05:00:00Z"));
  invoices = [makeInvoice(2609), makeInvoice(2610)];
  cancelHandler = (id) => {
    invoices = invoices.map((i) => (i.id === id ? cancelledOf(Number(i.number)) : i));
    return json(invoices.find((i) => i.id === id));
  };
  fetchMock = vi.fn(async (input: unknown, init?: RequestInit) => {
    const url = new URL(String(input), "http://x");
    if (url.pathname === "/api/v1/depots") return json({ items: [] });
    if (url.pathname === "/api/v1/sales-invoices") {
      return json({ items: invoices, page: 1, pageSize: 50, totalCount: invoices.length, depotId: null });
    }
    const m = /\/api\/v1\/sales-invoices\/([^/]+)\/cancel$/.exec(url.pathname);
    if (m && init?.method === "POST") return cancelHandler(m[1]);
    return json({ title: "not found", status: 404 }, 404);
  });
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

async function openCancelDialog(number: number) {
  renderWithProviders(<SalesInvoiceListScreen config={RETAIL_CHANNEL} />);
  await screen.findByText(`Sản phẩm ${number}`);
  await userEvent.click(screen.getByRole("button", { name: `Thao tác hóa đơn ${number}` }));
  await userEvent.click(await screen.findByRole("menuitem", { name: "Hủy hóa đơn" }));
  return screen.findByRole("dialog");
}

describe("cancelling an invoice (AC-021-100, -103)", () => {
  it("offers only Hủy hóa đơn in the row menu, with no edit or return action (AC-021-104, -105)", async () => {
    renderWithProviders(<SalesInvoiceListScreen config={RETAIL_CHANNEL} />);
    await screen.findByText("Sản phẩm 2609");
    await userEvent.click(screen.getByRole("button", { name: "Thao tác hóa đơn 2609" }));
    const items = await screen.findAllByRole("menuitem");
    expect(items.map((i) => i.textContent)).toEqual(["Hủy hóa đơn"]);
    expect(screen.queryByText(/sửa|trả hàng|trả lại/i)).toBeNull();
  });

  it("asks for confirmation first and sends nothing until it is given", async () => {
    const dialog = await openCancelDialog(2609);
    expect(within(dialog).getByText(/hủy hóa đơn 2609/)).toBeInTheDocument();
    expect(cancelCalls()).toHaveLength(0);
    await userEvent.click(within(dialog).getByRole("button", { name: "Huỷ" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(cancelCalls()).toHaveLength(0);
    expect(screen.queryByText("Đã hủy")).toBeNull();
  });

  it("calls EP-063 once, reloads the list and shows Đã hủy instead of ĐÃ XUẤT TỒN", async () => {
    const dialog = await openCancelDialog(2609);
    const listsBefore = listCalls().length;
    await userEvent.click(within(dialog).getByRole("button", { name: "Hủy hóa đơn" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(cancelCalls()).toHaveLength(1);
    expect(String(cancelCalls()[0][0])).toContain("/api/v1/sales-invoices/0194a0c0-0000-7000-8000-000000002609/cancel");
    await waitFor(() => expect(listCalls().length).toBeGreaterThan(listsBefore));
    await screen.findByText("Đã hủy");
    // Only invoice 2610 is still marked as issued.
    expect(screen.getAllByText("ĐÃ XUẤT TỒN")).toHaveLength(1);
  });

  it("has no row action on a cancelled invoice (AC-021-104, -105)", async () => {
    invoices = [cancelledOf(2609), makeInvoice(2610)];
    renderWithProviders(<SalesInvoiceListScreen config={RETAIL_CHANNEL} />);
    await screen.findByText("Sản phẩm 2609");
    expect(screen.getByText("Đã hủy")).toBeInTheDocument();
    expect(screen.queryByText("ĐÃ XUẤT TỒN", { selector: "span" })).toBeInTheDocument(); // 2610 only
    expect(screen.queryByRole("button", { name: "Thao tác hóa đơn 2609" })).toBeNull();
    expect(screen.getByRole("button", { name: "Thao tác hóa đơn 2610" })).toBeEnabled();
  });
});

describe("cancel errors (AC-021-101)", () => {
  it("shows the 409 message, keeps the dialog, and reloads the list when it is closed", async () => {
    cancelHandler = () =>
      json({ title: "Conflict", status: 409, detail: "Hóa đơn đã được hủy.", code: "alreadyCancelled" }, 409);
    const dialog = await openCancelDialog(2609);
    await userEvent.click(within(dialog).getByRole("button", { name: "Hủy hóa đơn" }));
    expect(await within(dialog).findByText("Hóa đơn đã được hủy.")).toBeInTheDocument();
    expect(cancelCalls()).toHaveLength(1);
    const listsBefore = listCalls().length;
    await userEvent.click(within(dialog).getByRole("button", { name: "Huỷ" }));
    await waitFor(() => expect(listCalls().length).toBeGreaterThan(listsBefore));
  });

  it("409 conflict says the system is busy, does not reload on close and lets the user confirm again", async () => {
    let calls = 0;
    cancelHandler = (id) => {
      calls++;
      if (calls === 1) {
        return json({ title: "Conflict", status: 409, detail: "Hệ thống đang bận, vui lòng thử lại.", code: "conflict" }, 409);
      }
      invoices = invoices.map((i) => (i.id === id ? cancelledOf(Number(i.number)) : i));
      return json(invoices.find((i) => i.id === id));
    };
    const dialog = await openCancelDialog(2609);
    await userEvent.click(within(dialog).getByRole("button", { name: "Hủy hóa đơn" }));
    expect(await within(dialog).findByText("Hệ thống đang bận, vui lòng thử lại.")).toBeInTheDocument();
    expect(within(dialog).queryByText("Hóa đơn đã được hủy.")).toBeNull();
    expect(within(dialog).getByRole("button", { name: "Hủy hóa đơn" })).toBeEnabled();

    // Retry from the same open dialog: EP-063 is called again and succeeds.
    await userEvent.click(within(dialog).getByRole("button", { name: "Hủy hóa đơn" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(cancelCalls()).toHaveLength(2);
    await screen.findByText("Đã hủy");
  });

  it("409 conflict: closing the dialog does not reload the list", async () => {
    cancelHandler = () => json({ title: "Conflict", status: 409, code: "conflict" }, 409);
    const dialog = await openCancelDialog(2609);
    await userEvent.click(within(dialog).getByRole("button", { name: "Hủy hóa đơn" }));
    await within(dialog).findByText("Hệ thống đang bận, vui lòng thử lại.");
    const listsBefore = listCalls().length;
    await userEvent.click(within(dialog).getByRole("button", { name: "Huỷ" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(listCalls()).toHaveLength(listsBefore);
  });

  it("409 without a code shows the generic message with the trace id and reloads on close", async () => {
    cancelHandler = () => json({ title: "Conflict", status: 409, traceId: "00-def-00" }, 409);
    const dialog = await openCancelDialog(2609);
    await userEvent.click(within(dialog).getByRole("button", { name: "Hủy hóa đơn" }));
    expect(await within(dialog).findByText(/Không thể hủy hóa đơn\. Vui lòng thử lại\..*00-def-00/)).toBeInTheDocument();
    expect(within(dialog).queryByText("Hóa đơn đã được hủy.")).toBeNull();
    const listsBefore = listCalls().length;
    await userEvent.click(within(dialog).getByRole("button", { name: "Huỷ" }));
    await waitFor(() => expect(listCalls().length).toBeGreaterThan(listsBefore));
  });

  it("shows a message for 404 and a retryable message with the trace id for 500", async () => {
    cancelHandler = () => json({ title: "Not found", status: 404 }, 404);
    let dialog = await openCancelDialog(2609);
    await userEvent.click(within(dialog).getByRole("button", { name: "Hủy hóa đơn" }));
    expect(await within(dialog).findByText("Hóa đơn không còn tồn tại.")).toBeInTheDocument();
    await userEvent.click(within(dialog).getByRole("button", { name: "Huỷ" }));
    await screen.findByText("Sản phẩm 2610");

    cancelHandler = () => json({ title: "Server error", status: 500, traceId: "00-abc-00" }, 500);
    await userEvent.click(screen.getByRole("button", { name: "Thao tác hóa đơn 2610" }));
    await userEvent.click(await screen.findByRole("menuitem", { name: "Hủy hóa đơn" }));
    dialog = await screen.findByRole("dialog");
    await userEvent.click(within(dialog).getByRole("button", { name: "Hủy hóa đơn" }));
    expect(await within(dialog).findByText(/Không thể hủy hóa đơn\. Vui lòng thử lại\..*00-abc-00/)).toBeInTheDocument();
    expect(within(dialog).getByRole("button", { name: "Hủy hóa đơn" })).toBeEnabled();
  });
});
