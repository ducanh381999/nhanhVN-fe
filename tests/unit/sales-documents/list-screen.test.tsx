/**
 * SalesInvoiceListScreen end to end in jsdom: EP-057 requests, paging, shared store, range error,
 * loading / empty / error / success (AC-021-1..3, -16, -17, -19, -23..26, -37, -39).
 * `fetch` is stubbed in this file only (ADR-030 D-7).
 */
import React from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import userEvent from "@testing-library/user-event";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { renderWithProviders } from "../test-utils/render";
import { SalesInvoiceListScreen } from "@/features/sales-documents/SalesInvoiceListScreen";
import { RETAIL_CHANNEL } from "@/features/retail-sales/retail-channel";
import { useDepotFilter } from "@/features/depot-filter/useDepotFilter";
import type { SalesInvoice } from "@/features/sales-documents/types";

const TAY_SON = "0193b8a4-0000-7000-8000-000000000001";
const CAU_GIAY = "0193b8a4-0000-7000-8000-000000000002";
const USER = { id: "0193a000-0000-7000-8000-000000000001", username: "nghia" };

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

function makeInvoice(number: number): SalesInvoice {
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
  };
}

let listHandler: (url: URL) => Response | Promise<Response>;
let fetchMock: ReturnType<typeof vi.fn>;

const listCalls = () =>
  fetchMock.mock.calls
    .map(([u]) => new URL(String(u), "http://x"))
    .filter((u) => u.pathname === "/api/v1/sales-invoices");
const lastList = () => listCalls().at(-1)!.searchParams;

const pageOf = (items: SalesInvoice[], totalCount: number, page = 1) =>
  json({ items, page, pageSize: 50, totalCount, depotId: null });

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-26T05:00:00Z")); // 12:00 in Vietnam
  listHandler = () => pageOf([makeInvoice(2609)], 1);
  fetchMock = vi.fn(async (input: unknown) => {
    const url = new URL(String(input), "http://x");
    if (url.pathname === "/api/v1/depots") {
      return json({
        items: [
          { id: TAY_SON, code: "TS", name: "Tây Sơn", type: "store" },
          { id: CAU_GIAY, code: "CG", name: "Cầu Giấy", type: "store" },
        ],
      });
    }
    if (url.pathname === "/api/v1/sales-invoices") return listHandler(url);
    return json({ title: "not found", status: 404 }, 404);
  });
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

function StoreProbe() {
  const { depotId } = useDepotFilter();
  return <output data-testid="header-store">{depotId ?? "all"}</output>;
}

function setup() {
  return renderWithProviders(
    <>
      <StoreProbe />
      <SalesInvoiceListScreen config={RETAIL_CHANNEL} />
    </>,
  );
}

describe("opening the list (AC-021-1, -2, -37, -39)", () => {
  it("shows the title, the tabs, the quick filters and the actions", async () => {
    setup();
    expect(screen.getByRole("heading", { name: "Bán lẻ" })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "Tất cả" })).toHaveAttribute("aria-selected", "true");
    const confirm = screen.getByRole("tab", { name: "Xác nhận thanh toán" });
    expect(confirm).toBeDisabled();
    expect(confirm).toHaveAttribute("title", "Chưa hỗ trợ");
    const actions = screen.getByRole("button", { name: "Thao tác" });
    expect(actions).toBeDisabled();
    expect(actions).toHaveAttribute("title", "Chưa hỗ trợ");
    expect(screen.getByRole("link", { name: "Thêm mới" })).toHaveAttribute("href", "/sales/stores/retail/new");
    expect(screen.getByLabelText("ID Hóa đơn")).toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: "Cửa hàng" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Lọc" })).toBeInTheDocument();
    await screen.findByText("Sản phẩm 2609");
  });

  it("asks EP-057 for the channel, the last 10 days and 50 per page, for all stores", async () => {
    setup();
    await screen.findByText("Sản phẩm 2609");
    const q = lastList();
    expect(q.get("channel")).toBe("retail");
    expect(q.get("from")).toBe("2026-12-16");
    expect(q.get("to")).toBe("2026-12-26");
    expect(q.get("page")).toBe("1");
    expect(q.get("pageSize")).toBe("50");
    expect(q.has("depotId")).toBe(false);
    expect(q.has("number")).toBe(false);
    expect(screen.getByLabelText("Thời gian: từ ngày")).toHaveValue("2026-12-16");
    expect(screen.getByLabelText("Thời gian: đến ngày")).toHaveValue("2026-12-26");
  });

  it("shows the counter of invoices, not lines (AC-021-3, -17)", async () => {
    const three = makeInvoice(7);
    three.lines = [1, 2, 3].map((n) => ({ ...makeInvoice(7).lines[0], lineNo: n, productName: `Dòng ${n}` }));
    listHandler = () => pageOf([three], 1);
    setup();
    await screen.findByText("Dòng 3");
    expect(screen.getByText("1 - 1 / 1")).toBeInTheDocument();
  });

  it("shows no checkbox, column-settings or save-filter control", async () => {
    setup();
    await screen.findByText("Sản phẩm 2609");
    expect(screen.queryAllByRole("checkbox")).toHaveLength(0);
    expect(screen.queryByRole("button", { name: /cột|lưu bộ lọc/i })).toBeNull();
  });
});

describe("paging (AC-021-16)", () => {
  it("shows 1 - 50 / 51 on page 1 and 51 - 51 / 51 on page 2", async () => {
    const all = Array.from({ length: 51 }, (_, i) => makeInvoice(3000 - i));
    listHandler = (url) => {
      const page = Number(url.searchParams.get("page"));
      return pageOf(page === 1 ? all.slice(0, 50) : all.slice(50), 51, page);
    };
    setup();
    await screen.findByText("1 - 50 / 51");
    expect(screen.getAllByRole("rowgroup").length).toBeGreaterThan(50); // thead + 50 invoice groups
    await userEvent.click(screen.getByRole("button", { name: "Trang sau" }));
    await screen.findByText("51 - 51 / 51");
    expect(lastList().get("page")).toBe("2");
    expect(screen.getByText("Sản phẩm 2950")).toBeInTheDocument();
    expect(screen.queryByText("Sản phẩm 3000")).toBeNull();
  });

  it("goes back to page 1 when Lọc is pressed", async () => {
    const all = Array.from({ length: 51 }, (_, i) => makeInvoice(3000 - i));
    listHandler = (url) => {
      const page = Number(url.searchParams.get("page"));
      return pageOf(page === 1 ? all.slice(0, 50) : all.slice(50), 51, page);
    };
    setup();
    await screen.findByText("1 - 50 / 51");
    await userEvent.click(screen.getByRole("button", { name: "Trang sau" }));
    await screen.findByText("51 - 51 / 51");
    await userEvent.click(screen.getByRole("button", { name: "Lọc" }));
    await screen.findByText("1 - 50 / 51");
    expect(lastList().get("page")).toBe("1");
  });
});

describe("filters (AC-021-19..25)", () => {
  it("sends the quick filters together and shows page 1 (AC-021-25)", async () => {
    setup();
    await screen.findByText("Sản phẩm 2609");
    await userEvent.type(screen.getByLabelText("ID Hóa đơn"), "2614");
    await userEvent.type(screen.getByLabelText("Khách hàng"), "linh");
    await userEvent.type(screen.getByLabelText("Sản phẩm"), "valentino");
    await userEvent.click(screen.getByRole("button", { name: "Lọc" }));
    await waitFor(() => expect(lastList().get("number")).toBe("2614"));
    const q = lastList();
    expect(q.get("customer")).toBe("linh");
    expect(q.get("product")).toBe("valentino");
    expect(q.get("page")).toBe("1");
    expect(q.get("channel")).toBe("retail");
  });

  it("does not send the typed text before Lọc is pressed", async () => {
    setup();
    await screen.findByText("Sản phẩm 2609");
    const before = listCalls().length;
    await userEvent.type(screen.getByLabelText("Khách hàng"), "linh");
    expect(listCalls()).toHaveLength(before);
  });

  it("shows a range message and leaves the list unchanged when Từ is after Đến (AC-021-19)", async () => {
    setup();
    await screen.findByText("Sản phẩm 2609");
    const before = listCalls().length;
    fireEvent.change(screen.getByLabelText("Thời gian: từ ngày"), { target: { value: "2026-12-30" } });
    await userEvent.click(screen.getByRole("button", { name: "Lọc" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Ngày bắt đầu không được sau ngày kết thúc.");
    expect(listCalls()).toHaveLength(before);
    expect(screen.getByText("Sản phẩm 2609")).toBeInTheDocument();
  });

  it("reloads when Lọc is pressed again with the same values", async () => {
    setup();
    await screen.findByText("Sản phẩm 2609");
    const before = listCalls().length;
    await userEvent.click(screen.getByRole("button", { name: "Lọc" }));
    await waitFor(() => expect(listCalls().length).toBe(before + 1));
  });
});

describe("shared store (AC-021-23, -24)", () => {
  it("sends depotId after picking a store and shares it with the header state", async () => {
    setup();
    await screen.findByText("Sản phẩm 2609");
    await screen.findByRole("option", { name: "Cầu Giấy" });
    await userEvent.selectOptions(screen.getByRole("combobox", { name: "Cửa hàng" }), CAU_GIAY);
    await waitFor(() => expect(lastList().get("depotId")).toBe(CAU_GIAY));
    expect(screen.getByTestId("header-store")).toHaveTextContent(CAU_GIAY);
    expect(screen.getByRole("combobox", { name: "Cửa hàng" })).toHaveValue(CAU_GIAY);
  });

  it("follows a change made through the header state and drops back to all stores", async () => {
    function HeaderPicker() {
      const { setDepotId } = useDepotFilter();
      return (
        <button type="button" onClick={() => setDepotId(null)}>
          header all
        </button>
      );
    }
    renderWithProviders(
      <>
        <HeaderPicker />
        <SalesInvoiceListScreen config={RETAIL_CHANNEL} />
      </>,
    );
    await screen.findByText("Sản phẩm 2609");
    await screen.findByRole("option", { name: "Tây Sơn" });
    await userEvent.selectOptions(screen.getByRole("combobox", { name: "Cửa hàng" }), TAY_SON);
    await waitFor(() => expect(lastList().get("depotId")).toBe(TAY_SON));
    await userEvent.click(screen.getByRole("button", { name: "header all" }));
    await waitFor(() => expect(lastList().has("depotId")).toBe(false));
    expect(screen.getByRole("combobox", { name: "Cửa hàng" })).toHaveValue("");
  });

  it("goes back to page 1 when the store changes", async () => {
    const all = Array.from({ length: 51 }, (_, i) => makeInvoice(3000 - i));
    listHandler = (url) => {
      const page = Number(url.searchParams.get("page"));
      return pageOf(page === 1 ? all.slice(0, 50) : all.slice(50), 51, page);
    };
    setup();
    await screen.findByText("1 - 50 / 51");
    await userEvent.click(screen.getByRole("button", { name: "Trang sau" }));
    await screen.findByText("51 - 51 / 51");
    await screen.findByRole("option", { name: "Cầu Giấy" });
    await userEvent.selectOptions(screen.getByRole("combobox", { name: "Cửa hàng" }), CAU_GIAY);
    await waitFor(() => expect(lastList().get("depotId")).toBe(CAU_GIAY));
    expect(lastList().get("page")).toBe("1");
  });
});

describe("states (AC-021-25, -26)", () => {
  it("shows a loading table while the request is pending", async () => {
    let release!: (r: Response) => void;
    listHandler = () => new Promise<Response>((resolve) => (release = resolve));
    setup();
    expect(await screen.findByRole("table", { name: /đang tải/ })).toHaveAttribute("aria-busy", "true");
    expect(screen.queryByText("0 / 0")).toBeNull();
    release(pageOf([makeInvoice(1)], 1));
    await screen.findByText("Sản phẩm 1");
    expect(screen.queryByRole("table", { name: /đang tải/ })).toBeNull();
  });

  it("shows the empty state and the counter 0 / 0 when nothing matches", async () => {
    listHandler = () => pageOf([], 0);
    setup();
    await screen.findByText("Không tìm thấy hóa đơn");
    expect(screen.getByText("0 / 0")).toBeInTheDocument();
  });

  it("shows an error with the trace id and no rows, then recovers on retry", async () => {
    listHandler = () => json({ type: "", title: "Server error", status: 500, traceId: "00-trace-00" }, 500);
    setup();
    await screen.findByText("Không tải được danh sách hóa đơn.");
    expect(screen.getByText(/00-trace-00/)).toBeInTheDocument();
    expect(screen.queryByRole("table")).toBeNull();
    expect(screen.queryByText("0 / 0")).toBeNull();
    listHandler = () => pageOf([makeInvoice(2609)], 1);
    await userEvent.click(screen.getByRole("button", { name: "Thử lại" }));
    await screen.findByText("Sản phẩm 2609");
    expect(screen.queryByText("Không tải được danh sách hóa đơn.")).toBeNull();
  });

  it("shows no stale rows while a new filter loads", async () => {
    setup();
    await screen.findByText("Sản phẩm 2609");
    let release!: (r: Response) => void;
    listHandler = () => new Promise<Response>((resolve) => (release = resolve));
    await userEvent.click(screen.getByRole("button", { name: "Lọc" }));
    await screen.findByRole("table", { name: /đang tải/ });
    expect(screen.queryByText("Sản phẩm 2609")).toBeNull();
    release(pageOf([], 0));
    await screen.findByText("Không tìm thấy hóa đơn");
  });

  it("keeps the table in a named, scrollable region", async () => {
    setup();
    await screen.findByText("Sản phẩm 2609");
    const region = screen.getByRole("region", { name: "Danh sách hóa đơn" });
    expect(region).toHaveAttribute("tabindex", "0");
    expect(within(region).getByRole("table")).toBeInTheDocument();
  });
});
