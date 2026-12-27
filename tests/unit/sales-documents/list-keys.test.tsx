/**
 * Optional list keys of the channel setting (technical-design §25.6, T-340; AC-022-2, -11, -19,
 * -20..22, -24..27, -31 and ADR-033 D-4): each key on and off, driven by a neutral test setting that
 * names no real channel. `fetch` is stubbed in this file only.
 */
import React from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import userEvent from "@testing-library/user-event";
import { screen, waitFor, within } from "@testing-library/react";
import { renderWithProviders } from "../test-utils/render";
import { SalesInvoiceListScreen } from "@/features/sales-documents/SalesInvoiceListScreen";
import { SalesInvoiceTable } from "@/features/sales-documents/SalesInvoiceTable";
import { dropKeptListState } from "@/features/sales-documents/list-state-memory";
import { toListQuery, defaultFilterState } from "@/features/sales-documents/filter-state";
import type { SalesChannelConfig } from "@/features/sales-documents/channel";
import { RETAIL_CHANNEL } from "@/features/retail-sales/retail-channel";
import type { SalesInvoice } from "@/features/sales-documents/types";

const TAY_SON = "0193b8a4-0000-7000-8000-000000000001";
const USER = { id: "0193a000-0000-7000-8000-000000000001", username: "nghia" };
const OTHER_USER = { id: "0193a000-0000-7000-8000-000000000002", username: "khac", role: "admin" };

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

/** A neutral second setting: other tabs, other words, every optional key switched away from its default. */
const NEUTRAL: SalesChannelConfig = {
  ...RETAIL_CHANNEL,
  channel: "second",
  routeBase: "/sales/stores/second",
  customerType: "second",
  tabs: [
    { key: "a", label: "Thẻ A" },
    { key: "b", label: "Thẻ B", characteristic: "alpha" },
    { key: "c", label: "Thẻ C", characteristic: "beta" },
    { key: "d", label: "Thẻ D", disabled: true },
  ],
  labels: { ...RETAIL_CHANNEL.labels, characteristic: "Đặc điểm", emptyTitle: "Không tìm thấy dữ liệu" },
  characteristicOptions: { alpha: "Giá trị alpha", beta: "Giá trị beta" },
  showProductQuickFilter: false,
  emptyResult: "banner",
  createEnabled: false,
  createMenu: true,
  rowCancelEnabled: false,
  keepListState: true,
};

function makeInvoice(number: number, extra: Partial<SalesInvoice> = {}): SalesInvoice {
  return {
    id: `0194a0c0-0000-7000-8000-${String(number).padStart(12, "0")}`,
    number,
    channel: "second",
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
        productName: `Hàng ${number}`,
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

let listHandler: (url: URL) => Response;
let fetchMock: ReturnType<typeof vi.fn>;
let currentUser: { id: string; username: string; role: string };

const pageOf = (items: SalesInvoice[], totalCount: number, page = 1) =>
  json({ items, page, pageSize: 50, totalCount, depotId: null });
const listCalls = () =>
  fetchMock.mock.calls
    .map(([u]) => new URL(String(u), "http://x"))
    .filter((u) => u.pathname === "/api/v1/sales-invoices");
const lastList = () => listCalls().at(-1)!.searchParams;
const userCalls = () =>
  fetchMock.mock.calls.filter(([u]) => new URL(String(u), "http://x").pathname === "/api/v1/users/me");

beforeEach(() => {
  currentUser = { ...USER, role: "admin" };
  listHandler = () => pageOf([makeInvoice(1)], 1);
  fetchMock = vi.fn(async (input: unknown) => {
    const url = new URL(String(input), "http://x");
    if (url.pathname === "/api/v1/depots") {
      return json({ items: [{ id: TAY_SON, code: "TS", name: "Tây Sơn", type: "store" }] });
    }
    if (url.pathname === "/api/v1/users/me") return json(currentUser);
    if (url.pathname === "/api/v1/sales-invoices") return listHandler(url);
    return json({ title: "not found", status: 404 }, 404);
  });
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => {
  dropKeptListState(NEUTRAL.channel);
  dropKeptListState(RETAIL_CHANNEL.channel);
  vi.unstubAllGlobals();
});

/** The neutral setting with the kept state off, so the list opens without waiting for the user. */
const PLAIN: SalesChannelConfig = { ...NEUTRAL, keepListState: false };

describe("tabs and characteristic (AC-022-2, -11, -19)", () => {
  it("draws the tabs of the setting; a disabled tab carries the hint and cannot be opened", async () => {
    renderWithProviders(<SalesInvoiceListScreen config={PLAIN} />);
    await screen.findByText("Hàng 1");
    expect(screen.getByRole("tab", { name: "Thẻ A" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("tab", { name: "Thẻ B" })).toHaveAttribute("aria-selected", "false");
    const disabled = screen.getByRole("tab", { name: "Thẻ D" });
    expect(disabled).toBeDisabled();
    expect(disabled).toHaveAttribute("title", "Chưa hỗ trợ");
    expect(screen.queryByRole("tab", { name: "Tất cả" })).toBeNull();
  });

  it("sends no characteristic and shows no select on a tab without one", async () => {
    renderWithProviders(<SalesInvoiceListScreen config={PLAIN} />);
    await screen.findByText("Hàng 1");
    expect(lastList().has("characteristic")).toBe(false);
    expect(screen.queryByLabelText("Đặc điểm")).toBeNull();
  });

  it("sends the characteristic of the opened tab and shows the one value, which cannot be emptied", async () => {
    renderWithProviders(<SalesInvoiceListScreen config={PLAIN} />);
    await screen.findByText("Hàng 1");
    await userEvent.click(screen.getByRole("tab", { name: "Thẻ B" }));
    await waitFor(() => expect(lastList().get("characteristic")).toBe("alpha"));
    const select = screen.getByLabelText("Đặc điểm");
    expect(select).toHaveValue("alpha");
    expect(within(select).getAllByRole("option").map((o) => o.textContent)).toEqual(["Giá trị alpha"]);
    await userEvent.click(screen.getByRole("tab", { name: "Thẻ C" }));
    await waitFor(() => expect(lastList().get("characteristic")).toBe("beta"));
    expect(screen.getByLabelText("Đặc điểm")).toHaveValue("beta");
    await userEvent.click(screen.getByRole("tab", { name: "Thẻ A" }));
    await waitFor(() => expect(lastList().has("characteristic")).toBe(false));
    expect(screen.queryByLabelText("Đặc điểm")).toBeNull();
  });

  it("keeps the applied quick filters and goes to page 1 when the tab changes", async () => {
    const all = Array.from({ length: 51 }, (_, i) => makeInvoice(3000 - i));
    listHandler = (url) => {
      const page = Number(url.searchParams.get("page"));
      return pageOf(page === 1 ? all.slice(0, 50) : all.slice(50), 51, page);
    };
    renderWithProviders(<SalesInvoiceListScreen config={PLAIN} />);
    await screen.findByText("1 - 50 / 51");
    await userEvent.type(screen.getByLabelText("ID Hóa đơn"), "2614");
    await userEvent.click(screen.getByRole("button", { name: "Lọc" }));
    await waitFor(() => expect(lastList().get("number")).toBe("2614"));
    await screen.findByText("1 - 50 / 51");
    await userEvent.click(screen.getByRole("button", { name: "Trang sau" }));
    await waitFor(() => expect(lastList().get("page")).toBe("2"));
    await userEvent.click(screen.getByRole("tab", { name: "Thẻ B" }));
    await waitFor(() => expect(lastList().get("characteristic")).toBe("alpha"));
    expect(lastList().get("page")).toBe("1");
    expect(lastList().get("number")).toBe("2614");
    expect(screen.getByLabelText("ID Hóa đơn")).toHaveValue("2614");
  });

  it("does not reload when the active tab is pressed again, and ignores a disabled tab", async () => {
    renderWithProviders(<SalesInvoiceListScreen config={PLAIN} />);
    await screen.findByText("Hàng 1");
    const before = listCalls().length;
    await userEvent.click(screen.getByRole("tab", { name: "Thẻ A" }));
    await userEvent.click(screen.getByRole("tab", { name: "Thẻ D" }));
    expect(listCalls()).toHaveLength(before);
  });

  it("builds the query without a characteristic unless one is passed", () => {
    const q = toListQuery(NEUTRAL, defaultFilterState("2026-12-26"), null, 1);
    expect(q.characteristic).toBeUndefined();
    expect(toListQuery(NEUTRAL, defaultFilterState("2026-12-26"), null, 1, "alpha").characteristic).toBe("alpha");
  });

  it("default setting: the two built tabs, no characteristic select", async () => {
    renderWithProviders(<SalesInvoiceListScreen config={RETAIL_CHANNEL} />);
    await screen.findByText("Hàng 1");
    expect(screen.getByRole("tab", { name: "Tất cả" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("tab", { name: "Xác nhận thanh toán" })).toBeDisabled();
    expect(lastList().has("characteristic")).toBe(false);
    expect(screen.queryByLabelText("Đặc điểm")).toBeNull();
  });
});

describe("showProductQuickFilter", () => {
  it("false hides the Sản phẩm quick filter; default shows it", async () => {
    const { unmount } = renderWithProviders(<SalesInvoiceListScreen config={PLAIN} />);
    await screen.findByText("Hàng 1");
    expect(screen.queryByLabelText("Sản phẩm")).toBeNull();
    expect(screen.getByLabelText("Khách hàng")).toBeInTheDocument();
    unmount();
    renderWithProviders(<SalesInvoiceListScreen config={{ ...PLAIN, showProductQuickFilter: undefined }} />);
    await screen.findByText("Hàng 1");
    expect(screen.getByLabelText("Sản phẩm")).toBeInTheDocument();
  });
});

describe("emptyResult (AC-022-27)", () => {
  it("banner: shows the text above a table that keeps its header, and the counter 0 / 0", async () => {
    listHandler = () => pageOf([], 0);
    renderWithProviders(<SalesInvoiceListScreen config={PLAIN} />);
    const banner = await screen.findByRole("status");
    expect(banner).toHaveTextContent("Không tìm thấy dữ liệu");
    const table = screen.getByRole("table");
    expect(within(table).getAllByRole("columnheader").length).toBe(PLAIN.listColumns.length + 1);
    expect(within(table).queryAllByRole("cell")).toHaveLength(0);
    expect(screen.getByText("0 / 0")).toBeInTheDocument();
    // The banner comes before the table in reading order.
    expect(banner.compareDocumentPosition(table) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("banner: not shown when there is a match", async () => {
    renderWithProviders(<SalesInvoiceListScreen config={PLAIN} />);
    await screen.findByText("Hàng 1");
    expect(screen.queryByText("Không tìm thấy dữ liệu")).toBeNull();
  });

  it("banner: loading and error states are the usual ones", async () => {
    let release!: (r: Response) => void;
    const slow = new Promise<Response>((resolve) => (release = resolve));
    fetchMock.mockImplementation(async (input: unknown) => {
      const url = new URL(String(input), "http://x");
      if (url.pathname === "/api/v1/depots") return json({ items: [] });
      if (url.pathname === "/api/v1/sales-invoices") return slow;
      return json({}, 404);
    });
    renderWithProviders(<SalesInvoiceListScreen config={PLAIN} />);
    expect(await screen.findByRole("table", { name: /đang tải/ })).toHaveAttribute("aria-busy", "true");
    expect(screen.queryByText("Không tìm thấy dữ liệu")).toBeNull();
    release(json({ type: "", title: "Server error", status: 500, traceId: "00-trace-00" }, 500));
    await screen.findByText(PLAIN.labels.loadError);
    expect(screen.queryByText("Không tìm thấy dữ liệu")).toBeNull();
    expect(screen.queryByRole("table")).toBeNull();
  });

  it("panel (default): the empty panel replaces the table, no header", async () => {
    listHandler = () => pageOf([], 0);
    renderWithProviders(<SalesInvoiceListScreen config={{ ...PLAIN, emptyResult: undefined }} />);
    await screen.findByText("Không tìm thấy dữ liệu");
    expect(screen.queryByRole("table")).toBeNull();
    expect(screen.queryByRole("status")).toBeNull();
    expect(screen.getByText("0 / 0")).toBeInTheDocument();
  });
});

describe("createEnabled and createMenu (AC-022-24)", () => {
  it("createEnabled false: Thêm mới is a disabled button with the hint, not a link", async () => {
    renderWithProviders(<SalesInvoiceListScreen config={PLAIN} />);
    await screen.findByText("Hàng 1");
    const add = screen.getByRole("button", { name: "Thêm mới" });
    expect(add).toBeDisabled();
    expect(add).toHaveAttribute("title", "Chưa hỗ trợ");
    expect(screen.queryByRole("link", { name: "Thêm mới" })).toBeNull();
  });

  it("createEnabled true or absent: Thêm mới links to the create screen", async () => {
    renderWithProviders(<SalesInvoiceListScreen config={{ ...PLAIN, createEnabled: true }} />);
    expect(await screen.findByRole("link", { name: "Thêm mới" })).toHaveAttribute("href", "/sales/stores/second/new");
  });

  it("createMenu: a chevron beside Thêm mới is always disabled with the hint", async () => {
    renderWithProviders(<SalesInvoiceListScreen config={{ ...PLAIN, createEnabled: true }} />);
    await screen.findByText("Hàng 1");
    const chevron = screen.getByRole("button", { name: /Thêm mới \(Chưa hỗ trợ\)/ });
    expect(chevron).toBeDisabled();
    expect(chevron).toHaveAttribute("title", "Chưa hỗ trợ");
  });

  it("no createMenu: no chevron", async () => {
    renderWithProviders(<SalesInvoiceListScreen config={{ ...PLAIN, createMenu: undefined }} />);
    await screen.findByText("Hàng 1");
    expect(screen.queryByRole("button", { name: /Thêm mới \(/ })).toBeNull();
  });
});

describe("rowCancelEnabled (AC-022-24, -84)", () => {
  const cancel = vi.fn(async () => {});

  it("false: the row action is disabled with the hint and opens nothing", async () => {
    renderWithProviders(
      <SalesInvoiceTable config={NEUTRAL} status="success" items={[makeInvoice(7)]} error={null} onRetry={() => {}} onCancelInvoice={cancel} />,
    );
    const action = screen.getByRole("button", { name: "Thao tác hóa đơn 7" });
    expect(action).toBeDisabled();
    expect(action).toHaveAttribute("title", "Chưa hỗ trợ");
    await userEvent.click(action);
    expect(screen.queryByRole("menuitem")).toBeNull();
  });

  it("true or absent: the row menu offers Hủy hóa đơn as today", async () => {
    renderWithProviders(
      <SalesInvoiceTable
        config={{ ...NEUTRAL, rowCancelEnabled: true }}
        status="success"
        items={[makeInvoice(7)]}
        error={null}
        onRetry={() => {}}
        onCancelInvoice={cancel}
      />,
    );
    await userEvent.click(screen.getByRole("button", { name: "Thao tác hóa đơn 7" }));
    await userEvent.click(await screen.findByRole("menuitem", { name: "Hủy hóa đơn" }));
    expect(await screen.findByRole("dialog")).toHaveTextContent("hóa đơn 7");
  });
});

describe("keepListState (ADR-033 D-4, AC-022-35)", () => {
  /** Leave for the create screen with tab B and a number filter, then open the list again. */
  async function leaveWithState(config: SalesChannelConfig) {
    const first = renderWithProviders(<SalesInvoiceListScreen config={config} />);
    await screen.findByText("Hàng 1");
    await userEvent.type(screen.getByLabelText("ID Hóa đơn"), "2614");
    await userEvent.click(screen.getByRole("button", { name: "Lọc" }));
    await waitFor(() => expect(lastList().get("number")).toBe("2614"));
    await userEvent.click(screen.getByRole("tab", { name: "Thẻ B" }));
    await waitFor(() => expect(lastList().get("characteristic")).toBe("alpha"));
    const link = screen.getByRole("link", { name: "Thêm mới" });
    link.addEventListener("click", (e) => e.preventDefault()); // stay in the test page
    await userEvent.click(link);
    first.unmount();
  }
  const ENABLED: SalesChannelConfig = { ...NEUTRAL, createEnabled: true };

  it("restores tab, applied filters and page once, then starts from the default", async () => {
    await leaveWithState(ENABLED);
    const second = renderWithProviders(<SalesInvoiceListScreen config={ENABLED} />);
    await screen.findByText("Hàng 1");
    await waitFor(() => expect(lastList().get("number")).toBe("2614"));
    expect(lastList().get("characteristic")).toBe("alpha");
    expect(lastList().get("page")).toBe("1");
    expect(screen.getByRole("tab", { name: "Thẻ B" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByLabelText("ID Hóa đơn")).toHaveValue("2614");
    second.unmount();

    renderWithProviders(<SalesInvoiceListScreen config={ENABLED} />);
    await screen.findByText("Hàng 1");
    expect(lastList().has("number")).toBe(false);
    expect(lastList().has("characteristic")).toBe(false);
    expect(screen.getByRole("tab", { name: "Thẻ A" })).toHaveAttribute("aria-selected", "true");
  });

  it("ignores the state of another user", async () => {
    await leaveWithState(ENABLED);
    currentUser = OTHER_USER;
    renderWithProviders(<SalesInvoiceListScreen config={ENABLED} />);
    await screen.findByText("Hàng 1");
    expect(lastList().has("number")).toBe(false);
    expect(lastList().has("characteristic")).toBe(false);
  });

  it("puts nothing in the URL or the browser storage", async () => {
    const href = window.location.href;
    await leaveWithState(ENABLED);
    expect(window.location.href).toBe(href);
    expect(window.localStorage.length).toBe(0);
    expect(window.sessionStorage.length).toBe(0);
  });

  it("off: nothing is kept and the user is not asked for", async () => {
    await leaveWithState({ ...ENABLED, keepListState: false });
    expect(userCalls()).toHaveLength(0);
    renderWithProviders(<SalesInvoiceListScreen config={{ ...ENABLED, keepListState: false }} />);
    await screen.findByText("Hàng 1");
    expect(lastList().has("number")).toBe(false);
    expect(lastList().has("characteristic")).toBe(false);
  });

  it("starts from the default when the user cannot be read", async () => {
    fetchMock.mockImplementation(async (input: unknown) => {
      const url = new URL(String(input), "http://x");
      if (url.pathname === "/api/v1/depots") return json({ items: [] });
      if (url.pathname === "/api/v1/users/me") return json({ title: "Server error", status: 500 }, 500);
      if (url.pathname === "/api/v1/sales-invoices") return listHandler(url);
      return json({}, 404);
    });
    renderWithProviders(<SalesInvoiceListScreen config={ENABLED} />);
    await screen.findByText("Hàng 1");
    expect(lastList().has("characteristic")).toBe(false);
  });
});
