/**
 * Row cancel on the wholesale list SCR-032 (T-351, REQ-022 W2, CHG-005): EP-063 with `channel=wholesale`
 * through the real page and setting. AC-022-84..90. `fetch` is stubbed in this file only (ADR-030 D-7);
 * a stub cannot prove that stock returns (T-348 and T-352 do).
 */
import React from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import userEvent from "@testing-library/user-event";
import { screen, waitFor, within } from "@testing-library/react";
import { renderWithProviders } from "../test-utils/render";
import WholesaleInvoicesPage from "@/app/(protected)/sales/stores/wholesale/page";
import { WHOLESALE_CHANNEL } from "@/features/wholesale-sales/wholesale-channel";
import { dropKeptListState } from "@/features/sales-documents/list-state-memory";
import type { SalesInvoice } from "@/features/sales-documents/types";

const TAY_SON = "0193b8a4-0000-7000-8000-000000000001";
const USER = { id: "0193a000-0000-7000-8000-000000000001", username: "nghia", role: "admin" };

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

function makeInvoice(number: number, extra: Partial<SalesInvoice> = {}): SalesInvoice {
  return {
    id: `0194a0c0-0000-7000-8000-${String(number).padStart(12, "0")}`,
    number,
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
    goodsAmount: 5000000,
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
        productName: `Hàng sỉ ${number}`,
        imageFileId: null,
        imageUrl: null,
        unitPrice: 5000000,
        vatRate: null,
        quantity: 1,
        goodsAmount: 5000000,
        lineDiscountAmount: 0,
        lineAmount: 5000000,
        allocatedDiscountAmount: 0,
        payAmount: 5000000,
        stockTracked: true,
      },
    ],
    ...extra,
  };
}

const cancelledOf = (inv: SalesInvoice): SalesInvoice => ({
  ...inv,
  status: "cancelled",
  stockIssued: false,
  cancelledAt: "2026-12-27T05:00:00.000Z",
});

let invoices: SalesInvoice[];
let cancelHandler: (id: string) => Response;
let fetchMock: ReturnType<typeof vi.fn>;

const cancelCalls = () =>
  fetchMock.mock.calls.filter(
    ([u, init]) => new URL(String(u), "http://x").pathname.endsWith("/cancel") && (init as RequestInit)?.method === "POST",
  );
const listCalls = () =>
  fetchMock.mock.calls.filter(([u]) => new URL(String(u), "http://x").pathname === "/api/v1/sales-invoices");

/** The list answers like the server: "debt" keeps completed invoices with a balance, "discount" those with a discount. */
function listFor(url: URL): SalesInvoice[] {
  const c = url.searchParams.get("characteristic");
  if (c === "debt") return invoices.filter((i) => i.status === "completed" && Number(i.balanceAmount) > 0);
  if (c === "discount") return invoices.filter((i) => i.status === "completed" && Number(i.discountTotal) > 0);
  return invoices;
}

function cancelInStore(id: string): Response {
  invoices = invoices.map((i) => (i.id === id ? cancelledOf(i) : i));
  return json(invoices.find((i) => i.id === id));
}

beforeEach(() => {
  invoices = [makeInvoice(2609), makeInvoice(2610, { paidAmount: 5000000, balanceAmount: 0 })];
  cancelHandler = cancelInStore;
  fetchMock = vi.fn(async (input: unknown, init?: RequestInit) => {
    const url = new URL(String(input), "http://x");
    if (url.pathname === "/api/v1/depots") {
      return json({ items: [{ id: TAY_SON, code: "TS", name: "Tây Sơn", type: "store" }] });
    }
    if (url.pathname === "/api/v1/users/me") return json(USER);
    if (url.pathname === "/api/v1/sales-invoices") {
      const items = listFor(url);
      return json({ items, page: 1, pageSize: 50, totalCount: items.length, depotId: null });
    }
    const m = /\/api\/v1\/sales-invoices\/([^/]+)\/cancel$/.exec(url.pathname);
    if (m && init?.method === "POST") return cancelHandler(m[1]);
    return json({ title: "not found", status: 404 }, 404);
  });
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => {
  dropKeptListState(WHOLESALE_CHANNEL.channel);
  vi.unstubAllGlobals();
});

async function openList() {
  renderWithProviders(<WholesaleInvoicesPage />);
  await screen.findByText("Hàng sỉ 2609");
}

async function openDialog(number: number) {
  await openList();
  await userEvent.click(screen.getByRole("button", { name: `Thao tác hóa đơn ${number}` }));
  await userEvent.click(await screen.findByRole("menuitem", { name: "Hủy hóa đơn" }));
  return screen.findByRole("dialog");
}

const rowOf = (text: string) => screen.getByText(text).closest("tr")!;

describe("the row menu (AC-022-84)", () => {
  it("holds only Hủy hóa đơn on each of the three tabs", async () => {
    invoices = [makeInvoice(2609, { discountTotal: 100000, discountPercent: null })];
    await openList();
    for (const tab of ["Hóa đơn bán sỉ", "Có chiết khấu", "Có công nợ"]) {
      await userEvent.click(screen.getByRole("tab", { name: tab }));
      await screen.findByText("Hàng sỉ 2609");
      await userEvent.click(screen.getByRole("button", { name: "Thao tác hóa đơn 2609" }));
      const items = await screen.findAllByRole("menuitem");
      expect(items.map((i) => i.textContent)).toEqual(["Hủy hóa đơn"]);
      await userEvent.keyboard("{Escape}");
    }
  });

  it("offers no enabled Hủy hóa đơn on a cancelled row", async () => {
    invoices = [cancelledOf(makeInvoice(2609)), makeInvoice(2610)];
    renderWithProviders(<WholesaleInvoicesPage />);
    await screen.findByText("Hàng sỉ 2609");
    expect(within(rowOf("Hàng sỉ 2609")).getByText("Đã hủy")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Thao tác hóa đơn 2609" })).toBeNull();
    expect(screen.getByRole("button", { name: "Thao tác hóa đơn 2610" })).toBeEnabled();
  });
});

describe("the confirmation (AC-022-85)", () => {
  it("names the number and the return to the selling store, and Huỷ sends nothing", async () => {
    const dialog = await openDialog(2609);
    expect(dialog.textContent).toContain("Bạn có chắc muốn hủy hóa đơn 2609? Hàng sẽ được trả lại kho của cửa hàng bán.");
    expect(cancelCalls()).toHaveLength(0);
    await userEvent.click(within(dialog).getByRole("button", { name: "Huỷ" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(cancelCalls()).toHaveLength(0);
    expect(screen.queryByText("Đã hủy")).toBeNull();
  });
});

describe("a successful cancel (AC-022-86, -87)", () => {
  it("sends channel=wholesale, reloads, and shows Đã hủy instead of ĐÃ XUẤT TỒN", async () => {
    const dialog = await openDialog(2609);
    const listsBefore = listCalls().length;
    await userEvent.click(within(dialog).getByRole("button", { name: "Hủy hóa đơn" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(cancelCalls()).toHaveLength(1);
    const url = new URL(String(cancelCalls()[0][0]), "http://x");
    expect(url.pathname).toBe("/api/v1/sales-invoices/0194a0c0-0000-7000-8000-000000002609/cancel");
    expect(url.searchParams.get("channel")).toBe("wholesale");
    await waitFor(() => expect(listCalls().length).toBeGreaterThan(listsBefore));
    await waitFor(() => expect(within(rowOf("Hàng sỉ 2609")).getByText("Đã hủy")).toBeInTheDocument());
    expect(within(rowOf("Hàng sỉ 2609")).queryByText("ĐÃ XUẤT TỒN")).toBeNull();
    expect(within(rowOf("Hàng sỉ 2610")).getByText("ĐÃ XUẤT TỒN")).toBeInTheDocument();
  });

  it("on Có công nợ the row is gone after the reload and is marked Đã hủy on the first tab", async () => {
    await openList();
    await userEvent.click(screen.getByRole("tab", { name: "Có công nợ" }));
    await waitFor(() => expect(screen.queryByText("Hàng sỉ 2610")).toBeNull());
    await userEvent.click(screen.getByRole("button", { name: "Thao tác hóa đơn 2609" }));
    await userEvent.click(await screen.findByRole("menuitem", { name: "Hủy hóa đơn" }));
    const dialog = await screen.findByRole("dialog");
    await userEvent.click(within(dialog).getByRole("button", { name: "Hủy hóa đơn" }));
    await waitFor(() => expect(screen.queryByText("Hàng sỉ 2609")).toBeNull());
    expect(new URL(String(cancelCalls()[0][0]), "http://x").searchParams.get("channel")).toBe("wholesale");

    await userEvent.click(screen.getByRole("tab", { name: "Hóa đơn bán sỉ" }));
    await screen.findByText("Hàng sỉ 2609");
    expect(within(rowOf("Hàng sỉ 2609")).getByText("Đã hủy")).toBeInTheDocument();
  });
});

describe("money already received (AC-022-88)", () => {
  it("shows the notice with 2.000.000 for 2.000.000 paid of 5.000.000, and Thanh toán still shows it after the cancel", async () => {
    const dialog = await openDialog(2609);
    expect(dialog.textContent).toContain("Số tiền đã thu 2.000.000 đ sẽ không được hệ thống hoàn lại.");
    expect(dialog.textContent).not.toMatch(/hoàn trả|được hoàn tiền/);
    await userEvent.click(within(dialog).getByRole("button", { name: "Hủy hóa đơn" }));
    await waitFor(() => expect(within(rowOf("Hàng sỉ 2609")).getByText("Đã hủy")).toBeInTheDocument());
    expect(within(rowOf("Hàng sỉ 2609")).getByText("2.000.000")).toBeInTheDocument();
  });

  it("shows no notice when nothing was received", async () => {
    invoices = [makeInvoice(2609, { paidAmount: 0, balanceAmount: 5000000 })];
    const dialog = await openDialog(2609);
    expect(dialog.textContent).not.toMatch(/hoàn lại/);
    expect(dialog.textContent).toContain("Bạn có chắc muốn hủy hóa đơn 2609?");
  });
});

describe("cancel errors (AC-022-89, -90)", () => {
  it("409 alreadyCancelled: the message, and the list reloads when the dialog closes", async () => {
    cancelHandler = () =>
      json({ title: "Conflict", status: 409, detail: "x", code: "alreadyCancelled" }, 409);
    const dialog = await openDialog(2609);
    await userEvent.click(within(dialog).getByRole("button", { name: "Hủy hóa đơn" }));
    expect(await within(dialog).findByText("Hóa đơn đã được hủy.")).toBeInTheDocument();
    const listsBefore = listCalls().length;
    await userEvent.click(within(dialog).getByRole("button", { name: "Huỷ" }));
    await waitFor(() => expect(listCalls().length).toBeGreaterThan(listsBefore));
  });

  it("409 conflict: the message, the row not marked, and a second confirm in the same dialog succeeds", async () => {
    let calls = 0;
    cancelHandler = (id) => {
      calls++;
      if (calls === 1) return json({ title: "Conflict", status: 409, code: "conflict" }, 409);
      return cancelInStore(id);
    };
    const dialog = await openDialog(2609);
    await userEvent.click(within(dialog).getByRole("button", { name: "Hủy hóa đơn" }));
    expect(await within(dialog).findByText("Hệ thống đang bận, vui lòng thử lại.")).toBeInTheDocument();
    expect(within(rowOf("Hàng sỉ 2609")).queryByText("Đã hủy")).toBeNull();
    await userEvent.click(within(dialog).getByRole("button", { name: "Hủy hóa đơn" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(cancelCalls()).toHaveLength(2);
    await waitFor(() => expect(within(rowOf("Hàng sỉ 2609")).getByText("Đã hủy")).toBeInTheDocument());
  });

  it("500: the message with the trace id, the row not marked, and a second confirm succeeds", async () => {
    let calls = 0;
    cancelHandler = (id) => {
      calls++;
      if (calls === 1) return json({ title: "Server error", status: 500, traceId: "00-abc-00" }, 500);
      return cancelInStore(id);
    };
    const dialog = await openDialog(2609);
    await userEvent.click(within(dialog).getByRole("button", { name: "Hủy hóa đơn" }));
    expect(await within(dialog).findByText(/Không thể hủy hóa đơn\. Vui lòng thử lại\..*00-abc-00/)).toBeInTheDocument();
    expect(within(rowOf("Hàng sỉ 2609")).queryByText("Đã hủy")).toBeNull();
    await userEvent.click(within(dialog).getByRole("button", { name: "Hủy hóa đơn" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(cancelCalls()).toHaveLength(2);
    await waitFor(() => expect(within(rowOf("Hàng sỉ 2609")).getByText("Đã hủy")).toBeInTheDocument());
  });
});
