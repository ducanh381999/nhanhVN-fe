/**
 * OrderListScreen end to end in jsdom: the page of SCR-034 with EP-025, EP-027 and EP-012 answered by a
 * typed fetch stub (REQ-023 phase O1, technical-design §26.5 "Page").
 * AC-023-1, 3, 5..13, 15..18, 20..23, 55..57, 72, 73, 77 (page part).
 * The dashboard link, the first request waiting for the link's store and a link opened while the page
 * is open are in `order-list-link.test.tsx`.
 */
import React from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import userEvent from "@testing-library/user-event";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { renderWithProviders } from "../test-utils/render";
import { OrderListScreen, type OrderListScreenProps } from "@/features/orders/OrderListScreen";
import { useDepotFilter } from "@/features/depot-filter/useDepotFilter";
import type { OrderTabCounts } from "@/features/orders/types";
import {
  CAU_GIAY,
  NO_COUNTS,
  TAY_SON,
  makeOrder,
  pageOf,
  problem,
  stubApi,
  type ApiStub,
} from "./order-test-support";

let api: ApiStub;

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-30T05:00:00Z")); // 12:00 on 30/12/2026 in Vietnam
  api = stubApi();
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function StoreProbe() {
  const { depotId, setDepotId } = useDepotFilter();
  return (
    <>
      <span data-testid="header-store">{depotId ?? "all"}</span>
      <button type="button" onClick={() => setDepotId(TAY_SON)}>
        header Tây Sơn
      </button>
      <button type="button" onClick={() => setDepotId(null)}>
        header all
      </button>
    </>
  );
}

function renderScreen(props: OrderListScreenProps = {}) {
  return renderWithProviders(
    <>
      <StoreProbe />
      <OrderListScreen {...props} />
    </>,
  );
}

const loaded = () => screen.findByText("Sản phẩm 2609");
const press = (name: string | RegExp) => userEvent.click(screen.getByRole("button", { name }));
const tab = (name: string) => screen.getByRole("tab", { name });
/** The orders on `count` pages of 50, newest first. */
const manyOrders = (count: number) => Array.from({ length: count }, (_, i) => makeOrder(3000 - i));

function pagedList(all = manyOrders(51)) {
  api.list = (url) => {
    const page = Number(url.searchParams.get("page"));
    return pageOf(all.slice((page - 1) * 50, page * 50), all.length, page);
  };
}

describe("opening the list (AC-023-1)", () => {
  it("shows the heading, the breadcrumb Đơn hàng / Danh sách đơn hàng and the table", async () => {
    renderScreen();
    expect(screen.getByRole("heading", { name: "Danh sách đơn hàng" })).toBeInTheDocument();
    const crumbs = screen.getByRole("navigation", { name: "Breadcrumb" });
    expect(within(crumbs).getAllByRole("listitem").map((li) => li.textContent)).toEqual(["Đơn hàng", "Danh sách đơn hàng"]);
    expect(within(crumbs).getByText("Danh sách đơn hàng")).toHaveAttribute("aria-current", "page");
    await loaded();
    const table = screen.getByRole("table", { name: "Danh sách đơn hàng" });
    const headers = within(table).getAllByRole("columnheader").map((h) => h.textContent);
    expect(headers).toEqual(["ID", "Khách hàng", "Sản phẩm", "Giá", "SL", "Hãng vận chuyển", "Thanh toán", "Ghi chú", "Trạng thái"]);
  });

  it("asks EP-025 once for page 1 of 50, newest first, the last 60 days and every store", async () => {
    renderScreen();
    await loaded();
    expect(api.listCalls()).toHaveLength(1);
    expect(Object.fromEntries(api.lastList())).toEqual({
      page: "1",
      pageSize: "50",
      sort: "-createdAt",
      from: "2026-10-31",
      to: "2026-12-30",
    });
    expect(screen.getByLabelText("Ngày tạo: từ ngày")).toHaveValue("2026-10-31");
    expect(screen.getByLabelText("Ngày tạo: đến ngày")).toHaveValue("2026-12-30");
  });

  it("shows the quick filters, each with its label, in the order of the list", async () => {
    renderScreen();
    await loaded();
    const bar = screen.getByRole("search", { name: "Bộ lọc nhanh" });
    expect(within(bar).getByRole("combobox", { name: "Cửa hàng" })).toBeInTheDocument();
    expect(within(bar).getByRole("combobox", { name: "Trạng thái" })).toBeInTheDocument();
    expect(within(bar).getByRole("textbox", { name: "ID" })).toBeInTheDocument();
    // Document order: Ngày tạo, Cửa hàng, ID, Trạng thái, Khách hàng, Sản phẩm, Hãng vận chuyển, Mã vận đơn.
    const labels = ["Ngày tạo: từ ngày", "Cửa hàng", "ID", "Trạng thái", "Khách hàng", "Sản phẩm", "Hãng vận chuyển", "Mã vận đơn"];
    const positions = labels.map((l) => within(bar).getByLabelText(l));
    for (let i = 1; i < positions.length; i++) {
      expect(positions[i - 1].compareDocumentPosition(positions[i]) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    }
  });

  it("shows Hãng vận chuyển and Mã vận đơn disabled with the hint, and never sends them (AC-023-23)", async () => {
    renderScreen();
    await loaded();
    const carrier = screen.getByLabelText("Hãng vận chuyển");
    const tracking = screen.getByLabelText("Mã vận đơn");
    for (const field of [carrier, tracking]) {
      expect(field).toBeDisabled();
      expect(field).toHaveAttribute("title", "Chưa hỗ trợ");
    }
    await userEvent.type(tracking, "913324967");
    expect(tracking).toHaveValue("");
    await userEvent.type(screen.getByLabelText("ID"), "2614");
    await press("Lọc");
    await waitFor(() => expect(api.lastList().get("number")).toBe("2614"));
    const names = [...api.lastList().keys()];
    expect(names.filter((n) => /carrier|tracking|vận/i.test(n))).toEqual([]);
  });

  it("shows the split button Lọc with its chevron disabled until the drawer exists", async () => {
    renderScreen();
    await loaded();
    expect(screen.getByRole("button", { name: "Lọc" })).toBeEnabled();
    const chevron = screen.getByRole("button", { name: "Bộ lọc nâng cao" });
    expect(chevron).toBeDisabled();
    expect(chevron).toHaveAttribute("title", "Chưa hỗ trợ");
    await userEvent.click(chevron);
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});

describe("channel strip (BR-112, AC-023-5)", () => {
  it("shows Đơn ngoại sàn selected and the four marketplaces disabled with the hint", async () => {
    renderScreen();
    await loaded();
    const strip = screen.getByRole("group", { name: "Sàn thương mại" });
    const buttons = within(strip).getAllByRole("button");
    expect(buttons.map((b) => b.textContent)).toEqual(["Đơn ngoại sàn", "Shopee", "Tiktok", "Lazada", "Tiki"]);
    expect(buttons[0]).toHaveAttribute("aria-pressed", "true");
    expect(buttons[0]).toBeEnabled();
    for (const button of buttons.slice(1)) {
      expect(button).toBeDisabled();
      expect(button).toHaveAttribute("title", "Chưa hỗ trợ");
    }
  });

  it("opens nothing and asks nothing when a button is pressed", async () => {
    renderScreen();
    await loaded();
    const before = api.fetchMock.mock.calls.length;
    for (const name of ["Đơn ngoại sàn", "Shopee", "Tiktok", "Lazada", "Tiki"]) {
      await press(name);
    }
    expect(api.fetchMock.mock.calls.length).toBe(before);
    expect(screen.getByRole("button", { name: "Đơn ngoại sàn" })).toHaveAttribute("aria-pressed", "true");
  });
});

describe("controls that are not supported yet (BR-126, AC-023-73)", () => {
  const CONTROLS = ["Thêm mới", "Thêm mới (Chưa hỗ trợ)", "Chỉnh sửa", "Thao tác", "In đơn", "Lưu chế độ xem", "Cài đặt cột"];

  it.each(CONTROLS.map((n) => [n]))("%s is visible, disabled and carries the hint", async (name) => {
    renderScreen();
    await loaded();
    const control = screen.getByRole("button", { name });
    expect(control).toBeDisabled();
    expect(control).toHaveAttribute("title", "Chưa hỗ trợ");
  });

  it("opens nothing and asks nothing when they are pressed", async () => {
    renderScreen();
    await loaded();
    const before = api.fetchMock.mock.calls.length;
    for (const name of CONTROLS) await press(name);
    expect(screen.queryByRole("menu")).toBeNull();
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.queryByRole("link", { name: "Thêm mới" })).toBeNull();
    expect(api.fetchMock.mock.calls.length).toBe(before);
  });

  it("shows no header or row checkbox", async () => {
    renderScreen();
    await loaded();
    expect(screen.queryAllByRole("checkbox")).toHaveLength(0);
  });
});

describe("tabs (BR-113, AC-023-6..10)", () => {
  it("shows the nine tabs with Tất cả selected, and the panel is named by the active tab", async () => {
    renderScreen();
    await loaded();
    const tabs = within(screen.getByRole("tablist", { name: "Nhóm đơn hàng" })).getAllByRole("tab");
    expect(tabs.map((t) => t.textContent)).toEqual([
      "Tất cả",
      "Xác nhận thanh toán",
      "Xác nhận",
      "In & đóng gói",
      "Đang chuyển",
      "Cần xử lý",
      "Thanh toán",
      "Khiếu nại",
      "GH1P",
    ]);
    expect(tab("Tất cả")).toHaveAttribute("aria-selected", "true");
    for (const name of ["Xác nhận thanh toán", "Thanh toán", "Khiếu nại", "GH1P"]) {
      expect(tab(name)).toBeDisabled();
      expect(tab(name)).toHaveAttribute("title", "Chưa hỗ trợ");
    }
    expect(screen.getByRole("tabpanel", { name: "Tất cả" })).toBeInTheDocument();
  });

  it.each([
    ["Xác nhận", "processing"],
    ["In & đóng gói", "warehouse"],
    ["Đang chuyển", "shipping"],
    ["Cần xử lý", "stockPending"],
  ])("%s sends statusGroup=%s and Tất cả sends none (AC-023-7)", async (name, group) => {
    renderScreen();
    await loaded();
    await userEvent.click(tab(name));
    await waitFor(() => expect(api.lastList().get("statusGroup")).toBe(group));
    expect(tab(name)).toHaveAttribute("aria-selected", "true");
    expect(tab("Tất cả")).toHaveAttribute("aria-selected", "false");
    expect(screen.getByRole("tabpanel", { name })).toBeInTheDocument();
    await userEvent.click(tab("Tất cả"));
    await waitFor(() => expect(api.lastList().has("statusGroup")).toBe(false));
  });

  it("does not ask again when the active tab or a disabled tab is pressed", async () => {
    renderScreen();
    await loaded();
    const before = api.listCalls().length;
    await userEvent.click(tab("Tất cả"));
    await userEvent.click(tab("Khiếu nại"));
    await userEvent.click(tab("GH1P"));
    expect(api.listCalls()).toHaveLength(before);
    expect(tab("Tất cả")).toHaveAttribute("aria-selected", "true");
  });

  it("keeps the applied ID and goes to page 1 when the tab changes (AC-023-9)", async () => {
    // The pager reads page, pageSize and totalCount, never the row count, so one row per page is enough
    // here; four loads of 50 rows made this test the slowest of the file and it timed out under load.
    api.list = (url) => pageOf([makeOrder(2609)], 51, Number(url.searchParams.get("page")));
    renderScreen();
    await screen.findByText("1 - 50 / 51");
    await userEvent.type(screen.getByLabelText("ID"), "2614");
    await press("Lọc");
    await waitFor(() => expect(api.lastList().get("number")).toBe("2614"));
    await screen.findByText("1 - 50 / 51");
    await press("Trang sau");
    await waitFor(() => expect(api.lastList().get("page")).toBe("2"));
    await userEvent.click(tab("Xác nhận"));
    await waitFor(() => expect(api.lastList().get("statusGroup")).toBe("processing"));
    expect(api.lastList().get("page")).toBe("1");
    expect(api.lastList().get("number")).toBe("2614");
    expect(screen.getByLabelText("ID")).toHaveValue("2614");
  }, 15000);

  it("keeps the other applied filters, the sort and the store across a tab switch (AC-023-9)", async () => {
    renderScreen();
    await loaded();
    await userEvent.type(screen.getByLabelText("Khách hàng"), "linh");
    await screen.findByRole("option", { name: "Thành công" });
    await userEvent.selectOptions(screen.getByRole("combobox", { name: "Trạng thái" }), "Thành công");
    await press("Lọc");
    await waitFor(() => expect(api.lastList().get("customer")).toBe("linh"));
    await userEvent.click(screen.getByRole("button", { name: "ID" }));
    await waitFor(() => expect(api.lastList().get("sort")).toBe("number"));
    await userEvent.click(tab("Đang chuyển"));
    await waitFor(() => expect(api.lastList().get("statusGroup")).toBe("shipping"));
    expect(Object.fromEntries(api.lastList())).toMatchObject({ customer: "linh", status: "60", sort: "number", page: "1" });
  });

  it("applies the tab and the status together, and an empty answer shows the empty state (AC-023-10)", async () => {
    renderScreen();
    await loaded();
    await userEvent.click(tab("Đang chuyển"));
    await waitFor(() => expect(api.lastList().get("statusGroup")).toBe("shipping"));
    await screen.findByRole("option", { name: "Thành công" });
    await userEvent.selectOptions(screen.getByRole("combobox", { name: "Trạng thái" }), "Thành công");
    api.list = () => pageOf([], 0);
    await press("Lọc");
    await screen.findByText("Không tìm thấy dữ liệu");
    expect(Object.fromEntries(api.lastList())).toMatchObject({ statusGroup: "shipping", status: "60", page: "1" });
    expect(screen.getByText("0 / 0")).toBeInTheDocument();
  });

  it("moves between the usable tabs with the arrow keys and asks for the new one", async () => {
    renderScreen();
    await loaded();
    tab("Tất cả").focus();
    await userEvent.keyboard("{ArrowRight}");
    await waitFor(() => expect(api.lastList().get("statusGroup")).toBe("processing"));
    expect(tab("Xác nhận")).toHaveFocus();
  });
});

describe("badges (BR-114, AC-023-11..13)", () => {
  const COUNTS: OrderTabCounts = { processing: 4, warehouse: 0, shipping: 2, stockPending: 1 };

  it("shows the counts of the answer, hides a tab with 0, and none on Tất cả", async () => {
    api.list = () => pageOf([makeOrder(2609)], 1, 1, COUNTS);
    renderScreen();
    await loaded();
    expect(await screen.findByRole("tab", { name: "Xác nhận 4 đơn" })).toBeInTheDocument();
    expect(tab("Đang chuyển 2 đơn")).toBeInTheDocument();
    expect(tab("Cần xử lý 1 đơn")).toBeInTheDocument();
    expect(tab("In & đóng gói")).toHaveTextContent(/^In & đóng gói$/);
    expect(tab("Tất cả")).toHaveTextContent(/^Tất cả$/);
  });

  it("paints Cần xử lý red and the other tabs blue (AC-023-13)", async () => {
    api.list = () => pageOf([makeOrder(2609)], 1, 1, { processing: 1, warehouse: 1, shipping: 2, stockPending: 2 });
    renderScreen();
    await loaded();
    await screen.findByRole("tab", { name: "Cần xử lý 2 đơn" });
    expect(within(tab("Cần xử lý 2 đơn")).getByText("2")).toHaveClass("bg-danger");
    for (const name of ["Xác nhận 1 đơn", "In & đóng gói 1 đơn", "Đang chuyển 2 đơn"]) {
      expect(within(tab(name)).getByText(/^\d$/)).toHaveClass("bg-accent");
    }
  });

  it("follows the store: the counts of the answer for each store, and none for a store with none (AC-023-11)", async () => {
    api.list = (url) => {
      const store = url.searchParams.get("depotId");
      const counts =
        store === TAY_SON
          ? { processing: 4, warehouse: 0, shipping: 0, stockPending: 0 }
          : store === CAU_GIAY
            ? NO_COUNTS
            : { processing: 4, warehouse: 0, shipping: 0, stockPending: 0 };
      return pageOf([makeOrder(2609)], 1, 1, counts);
    };
    renderScreen();
    await loaded();
    await screen.findByRole("tab", { name: "Xác nhận 4 đơn" });
    await userEvent.click(screen.getByRole("button", { name: "header Tây Sơn" }));
    await waitFor(() => expect(api.lastList().get("depotId")).toBe(TAY_SON));
    await screen.findByRole("tab", { name: "Xác nhận 4 đơn" });
    await userEvent.selectOptions(screen.getByRole("combobox", { name: "Cửa hàng" }), CAU_GIAY);
    await press("Lọc");
    await waitFor(() => expect(api.lastList().get("depotId")).toBe(CAU_GIAY));
    await waitFor(() => expect(tab("Xác nhận")).toHaveTextContent(/^Xác nhận$/));
  });

  it("keeps the badges while the next page loads, so the tabs do not jump", async () => {
    api.list = () => pageOf(manyOrders(50), 51, 1, COUNTS);
    renderScreen();
    await screen.findByText("1 - 50 / 51");
    await screen.findByRole("tab", { name: "Xác nhận 4 đơn" });
    let release!: (r: Response) => void;
    api.list = () => new Promise<Response>((resolve) => (release = resolve));
    await press("Trang sau");
    await screen.findByRole("table", { name: /đang tải/ });
    expect(tab("Xác nhận 4 đơn")).toBeInTheDocument();
    release(pageOf([makeOrder(2949)], 51, 2, { processing: 5, warehouse: 0, shipping: 2, stockPending: 1 }));
    await screen.findByRole("tab", { name: "Xác nhận 5 đơn" });
  });

  it("drops the badges of the old store while the list of the new store loads", async () => {
    api.list = () => pageOf([makeOrder(2609)], 1, 1, COUNTS);
    renderScreen();
    await loaded();
    await screen.findByRole("tab", { name: "Xác nhận 4 đơn" });
    let release!: (r: Response) => void;
    api.list = () => new Promise<Response>((resolve) => (release = resolve));
    await userEvent.click(screen.getByRole("button", { name: "header Tây Sơn" }));
    await screen.findByRole("table", { name: /đang tải/ });
    expect(tab("Xác nhận")).toHaveTextContent(/^Xác nhận$/);
    release(pageOf([makeOrder(2609)], 1, 1, { processing: 7, warehouse: 0, shipping: 0, stockPending: 0 }));
    await screen.findByRole("tab", { name: "Xác nhận 7 đơn" });
  });

  it("leaves no old badge and no old row after a failed request, and brings them back on retry", async () => {
    api.list = () => pageOf([makeOrder(2609)], 1, 1, COUNTS);
    renderScreen();
    await loaded();
    await screen.findByRole("tab", { name: "Xác nhận 4 đơn" });
    api.list = () => problem(500);
    await userEvent.click(tab("Đang chuyển 2 đơn"));
    await screen.findByText("Không tải được danh sách đơn hàng.");
    expect(screen.queryByText("Sản phẩm 2609")).toBeNull();
    expect(tab("Xác nhận")).toHaveTextContent(/^Xác nhận$/);
    expect(tab("Đang chuyển")).toHaveTextContent(/^Đang chuyển$/);
    expect(tab("Cần xử lý")).toHaveTextContent(/^Cần xử lý$/);
    api.list = () => pageOf([makeOrder(2609)], 1, 1, COUNTS);
    await press("Thử lại");
    await screen.findByRole("tab", { name: "Xác nhận 4 đơn" });
    await loaded();
  });

  it("does not count the filters: the answer's counts are shown whatever is applied (AC-023-12)", async () => {
    api.list = () => pageOf([makeOrder(2609)], 1, 1, { processing: 0, warehouse: 0, shipping: 0, stockPending: 1 });
    renderScreen();
    await loaded();
    await userEvent.type(screen.getByLabelText("Khách hàng"), "Linh");
    await press("Lọc");
    await waitFor(() => expect(api.lastList().get("customer")).toBe("Linh"));
    await screen.findByRole("tab", { name: "Cần xử lý 1 đơn" });
  });
});

describe("quick filters (BR-115, AC-023-15..22)", () => {
  it("sends the quick filters together from page 1 (AC-023-22)", async () => {
    pagedList();
    renderScreen();
    await screen.findByText("1 - 50 / 51");
    await press("Trang sau");
    await waitFor(() => expect(api.lastList().get("page")).toBe("2"));
    await userEvent.type(screen.getByLabelText("ID"), "2614");
    await userEvent.type(screen.getByLabelText("Khách hàng"), "linh");
    await userEvent.type(screen.getByLabelText("Sản phẩm"), "valentino");
    await screen.findByRole("option", { name: "Hết hàng" });
    await userEvent.selectOptions(screen.getByRole("combobox", { name: "Trạng thái" }), "Hết hàng");
    await press("Lọc");
    await waitFor(() => expect(api.lastList().get("number")).toBe("2614"));
    expect(Object.fromEntries(api.lastList())).toMatchObject({
      number: "2614",
      customer: "linh",
      product: "valentino",
      status: "68",
      page: "1",
      pageSize: "50",
    });
  }, 15000);

  it("sends nothing before Lọc is pressed", async () => {
    renderScreen();
    await loaded();
    const before = api.listCalls().length;
    await userEvent.type(screen.getByLabelText("Khách hàng"), "linh");
    await userEvent.type(screen.getByLabelText("ID"), "2614");
    fireEvent.change(screen.getByLabelText("Ngày tạo: từ ngày"), { target: { value: "2026-12-01" } });
    expect(api.listCalls()).toHaveLength(before);
  });

  it("applies the typed range on Lọc (AC-023-15)", async () => {
    renderScreen();
    await loaded();
    fireEvent.change(screen.getByLabelText("Ngày tạo: từ ngày"), { target: { value: "2026-12-01" } });
    fireEvent.change(screen.getByLabelText("Ngày tạo: đến ngày"), { target: { value: "2026-12-20" } });
    await press("Lọc");
    await waitFor(() => expect(api.lastList().get("from")).toBe("2026-12-01"));
    expect(api.lastList().get("to")).toBe("2026-12-20");
  });

  it("shows a message on the range and leaves the list unchanged when Từ is after Đến (AC-023-17)", async () => {
    renderScreen();
    await loaded();
    const before = api.listCalls().length;
    fireEvent.change(screen.getByLabelText("Ngày tạo: từ ngày"), { target: { value: "2026-12-31" } });
    await press("Lọc");
    expect(screen.getByRole("alert")).toHaveTextContent("Ngày bắt đầu không được sau ngày kết thúc.");
    expect(screen.getByLabelText("Ngày tạo: từ ngày")).toHaveAttribute("aria-invalid", "true");
    expect(api.listCalls()).toHaveLength(before);
    expect(screen.getByText("Sản phẩm 2609")).toBeInTheDocument();
  });

  it("applies nothing, not even a valid field, while the range is wrong", async () => {
    renderScreen();
    await loaded();
    const before = api.listCalls().length;
    await userEvent.type(screen.getByLabelText("Khách hàng"), "linh");
    fireEvent.change(screen.getByLabelText("Ngày tạo: từ ngày"), { target: { value: "2026-12-31" } });
    await press("Lọc");
    expect(api.listCalls()).toHaveLength(before);
    // Fixing the range applies both.
    fireEvent.change(screen.getByLabelText("Ngày tạo: từ ngày"), { target: { value: "2026-12-01" } });
    await press("Lọc");
    await waitFor(() => expect(api.lastList().get("customer")).toBe("linh"));
    expect(api.lastList().get("from")).toBe("2026-12-01");
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("refuses a range of more than 366 days on the range (ASSUMPTION A-2)", async () => {
    renderScreen();
    await loaded();
    const before = api.listCalls().length;
    fireEvent.change(screen.getByLabelText("Ngày tạo: từ ngày"), { target: { value: "2025-12-29" } });
    await press("Lọc");
    expect(screen.getByRole("alert")).toHaveTextContent("Khoảng thời gian không quá 366 ngày.");
    expect(api.listCalls()).toHaveLength(before);
  });

  it("refuses an ID that is not a whole number, on the ID field", async () => {
    renderScreen();
    await loaded();
    const before = api.listCalls().length;
    await userEvent.type(screen.getByLabelText("ID"), "26a");
    await press("Lọc");
    expect(screen.getByRole("alert")).toHaveTextContent("ID chỉ gồm chữ số, từ 1 trở lên.");
    expect(screen.getByLabelText("ID")).toHaveAttribute("aria-invalid", "true");
    expect(api.listCalls()).toHaveLength(before);
  });

  it("sends the ID exactly as typed, trimmed: 2614 and 261 are different asks (AC-023-18)", async () => {
    renderScreen();
    await loaded();
    await userEvent.type(screen.getByLabelText("ID"), " 2614 ");
    await press("Lọc");
    await waitFor(() => expect(api.lastList().get("number")).toBe("2614"));
    await userEvent.clear(screen.getByLabelText("ID"));
    await userEvent.type(screen.getByLabelText("ID"), "261");
    await press("Lọc");
    await waitFor(() => expect(api.lastList().get("number")).toBe("261"));
  });

  it("trims the text and sends the whole phone or name for Khách hàng (AC-023-19)", async () => {
    renderScreen();
    await loaded();
    await userEvent.type(screen.getByLabelText("Khách hàng"), "  0981615863 ");
    await press("Lọc");
    await waitFor(() => expect(api.lastList().get("customer")).toBe("0981615863"));
  });

  it("sends no parameter for a field left blank", async () => {
    renderScreen();
    await loaded();
    await userEvent.type(screen.getByLabelText("Khách hàng"), "   ");
    await press("Lọc");
    await waitFor(() => expect(api.listCalls()).toHaveLength(2));
    expect([...api.lastList().keys()].sort()).toEqual(["from", "page", "pageSize", "sort", "to"]);
  });

  it("reloads when Lọc is pressed again with the same values", async () => {
    renderScreen();
    await loaded();
    const before = api.listCalls().length;
    await press("Lọc");
    await waitFor(() => expect(api.listCalls()).toHaveLength(before + 1));
  });

  it("goes back to page 1 when Lọc is pressed", async () => {
    pagedList();
    renderScreen();
    await screen.findByText("1 - 50 / 51");
    await press("Trang sau");
    await screen.findByText("51 - 51 / 51");
    await press("Lọc");
    await screen.findByText("1 - 50 / 51");
    expect(api.lastList().get("page")).toBe("1");
  });

  it("shows the empty banner and the counter 0 / 0 when nothing matches (AC-023-22)", async () => {
    renderScreen();
    await loaded();
    api.list = () => pageOf([], 0);
    await userEvent.type(screen.getByLabelText("Khách hàng"), "không có ai");
    await press("Lọc");
    await screen.findByText("Không tìm thấy dữ liệu");
    expect(screen.getByText("0 / 0")).toBeInTheDocument();
    expect(within(screen.getByRole("table")).getAllByRole("columnheader")).toHaveLength(9);
  });

  it("puts nothing of a filter in the address bar, the history or the browser storage", async () => {
    const href = window.location.href;
    const push = vi.spyOn(window.history, "pushState");
    const replace = vi.spyOn(window.history, "replaceState");
    renderScreen();
    await loaded();
    await userEvent.type(screen.getByLabelText("Khách hàng"), "Khánh Linh 0981615863");
    await userEvent.type(screen.getByLabelText("ID"), "2614");
    await press("Lọc");
    await waitFor(() => expect(api.lastList().get("customer")).toBe("Khánh Linh 0981615863"));
    await userEvent.click(tab("Xác nhận"));
    await userEvent.click(screen.getByRole("button", { name: "ID" }));
    expect(window.location.href).toBe(href);
    expect(push).not.toHaveBeenCalled();
    expect(replace).not.toHaveBeenCalled();
    expect(window.localStorage.length).toBe(0);
    expect(window.sessionStorage.length).toBe(0);
  });
});

describe("Trạng thái (AC-023-21)", () => {
  it("asks EP-027 once and offers the 18 names under the 7 group labels", async () => {
    renderScreen();
    await loaded();
    const select = screen.getByRole("combobox", { name: "Trạng thái" });
    await waitFor(() => expect(select).toBeEnabled());
    expect(api.statusCalls()).toHaveLength(1);
    expect(within(select).getAllByRole("group")).toHaveLength(7);
    expect(within(select).getAllByRole("option")).toHaveLength(19);
    expect(select).toHaveValue("");
  });

  it("is disabled while the statuses load", async () => {
    let release!: (r: Response) => void;
    api.statuses = () => new Promise<Response>((resolve) => (release = resolve));
    renderScreen();
    await loaded();
    expect(screen.getByRole("combobox", { name: "Trạng thái" })).toBeDisabled();
    release(new Response(JSON.stringify({ items: [] }), { status: 200, headers: { "Content-Type": "application/json" } }));
  });

  it("choosing Hết hàng lists only orders at 68: the request carries status=68", async () => {
    renderScreen();
    await loaded();
    await screen.findByRole("option", { name: "Hết hàng" });
    await userEvent.selectOptions(screen.getByRole("combobox", { name: "Trạng thái" }), "Hết hàng");
    await press("Lọc");
    await waitFor(() => expect(api.lastList().get("status")).toBe("68"));
  });

  it("goes back to all statuses by choosing the first option", async () => {
    renderScreen();
    await loaded();
    await screen.findByRole("option", { name: "Hết hàng" });
    const select = screen.getByRole("combobox", { name: "Trạng thái" });
    await userEvent.selectOptions(select, "Hết hàng");
    await press("Lọc");
    await waitFor(() => expect(api.lastList().get("status")).toBe("68"));
    await userEvent.selectOptions(select, "Tất cả trạng thái");
    await press("Lọc");
    await waitFor(() => expect(api.lastList().has("status")).toBe(false));
  });

  it("keeps the list working and offers a retry when the statuses cannot be loaded", async () => {
    api.statuses = () => problem(500);
    renderScreen();
    await loaded();
    await screen.findByText(/Không tải được danh sách trạng thái/);
    expect(screen.getByRole("combobox", { name: "Trạng thái" })).toBeDisabled();
    await userEvent.type(screen.getByLabelText("Khách hàng"), "linh");
    await press("Lọc");
    await waitFor(() => expect(api.lastList().get("customer")).toBe("linh"));
    api.statuses = () => new Response(JSON.stringify({ items: [{ code: 54, name: "Mới", group: "processing", groupName: "Đang xử lý" }] }), { status: 200, headers: { "Content-Type": "application/json" } });
    await press("Tải lại trạng thái");
    await waitFor(() => expect(screen.getByRole("combobox", { name: "Trạng thái" })).toBeEnabled());
    expect(screen.queryByText(/Không tải được danh sách trạng thái/)).toBeNull();
    expect(api.statusCalls()).toHaveLength(2);
  });
});

describe("shared store (BR-111, AC-023-3)", () => {
  it("lists Tất cả cửa hàng and the two stores", async () => {
    renderScreen();
    await loaded();
    await screen.findByRole("option", { name: "Cầu Giấy" });
    const select = screen.getByRole("combobox", { name: "Cửa hàng" });
    expect(within(select).getAllByRole("option").map((o) => o.textContent)).toEqual(["Tất cả cửa hàng", "Tây Sơn", "Cầu Giấy"]);
    expect(select).toHaveValue("");
  });

  it("is a draft until Lọc: picking a store changes neither the list nor the header", async () => {
    renderScreen();
    await loaded();
    await screen.findByRole("option", { name: "Cầu Giấy" });
    const before = api.listCalls().length;
    await userEvent.selectOptions(screen.getByRole("combobox", { name: "Cửa hàng" }), CAU_GIAY);
    expect(api.listCalls()).toHaveLength(before);
    expect(screen.getByTestId("header-store")).toHaveTextContent("all");
  });

  it("sends the store after Lọc and the header selector shows it", async () => {
    renderScreen();
    await loaded();
    await screen.findByRole("option", { name: "Cầu Giấy" });
    await userEvent.selectOptions(screen.getByRole("combobox", { name: "Cửa hàng" }), CAU_GIAY);
    await press("Lọc");
    await waitFor(() => expect(api.lastList().get("depotId")).toBe(CAU_GIAY));
    expect(screen.getByTestId("header-store")).toHaveTextContent(CAU_GIAY);
    expect(screen.getByRole("combobox", { name: "Cửa hàng" })).toHaveValue(CAU_GIAY);
  });

  it("asks once, not twice, when the store and another filter change together", async () => {
    renderScreen();
    await loaded();
    await screen.findByRole("option", { name: "Cầu Giấy" });
    const before = api.listCalls().length;
    await userEvent.selectOptions(screen.getByRole("combobox", { name: "Cửa hàng" }), CAU_GIAY);
    await userEvent.type(screen.getByLabelText("Khách hàng"), "linh");
    await press("Lọc");
    await waitFor(() => expect(api.lastList().get("depotId")).toBe(CAU_GIAY));
    expect(api.listCalls()).toHaveLength(before + 1);
    expect(api.lastList().get("customer")).toBe("linh");
  });

  it("follows the header selector, in both directions, and shows page 1", async () => {
    pagedList();
    renderScreen();
    await screen.findByText("1 - 50 / 51");
    await screen.findByRole("option", { name: "Tây Sơn" });
    await press("Trang sau");
    await waitFor(() => expect(api.lastList().get("page")).toBe("2"));
    await userEvent.click(screen.getByRole("button", { name: "header Tây Sơn" }));
    await waitFor(() => expect(api.lastList().get("depotId")).toBe(TAY_SON));
    expect(api.lastList().get("page")).toBe("1");
    expect(screen.getByRole("combobox", { name: "Cửa hàng" })).toHaveValue(TAY_SON);
    await userEvent.click(screen.getByRole("button", { name: "header all" }));
    await waitFor(() => expect(api.lastList().has("depotId")).toBe(false));
    expect(screen.getByRole("combobox", { name: "Cửa hàng" })).toHaveValue("");
  });

  it("lets the header change replace a store picked but not applied", async () => {
    renderScreen();
    await loaded();
    await screen.findByRole("option", { name: "Cầu Giấy" });
    await userEvent.selectOptions(screen.getByRole("combobox", { name: "Cửa hàng" }), CAU_GIAY);
    await userEvent.click(screen.getByRole("button", { name: "header Tây Sơn" }));
    await waitFor(() => expect(api.lastList().get("depotId")).toBe(TAY_SON));
    expect(screen.getByRole("combobox", { name: "Cửa hàng" })).toHaveValue(TAY_SON);
  });

  it("keeps a typed but unapplied value when the header store changes", async () => {
    renderScreen();
    await loaded();
    await userEvent.type(screen.getByLabelText("Khách hàng"), "linh");
    await userEvent.click(screen.getByRole("button", { name: "header Tây Sơn" }));
    await waitFor(() => expect(api.lastList().get("depotId")).toBe(TAY_SON));
    expect(api.lastList().has("customer")).toBe(false);
    expect(screen.getByLabelText("Khách hàng")).toHaveValue("linh");
  });

  it("keeps the applied filters and the tab when the header store changes", async () => {
    renderScreen();
    await loaded();
    await userEvent.type(screen.getByLabelText("Khách hàng"), "linh");
    await press("Lọc");
    await userEvent.click(tab("Xác nhận"));
    await waitFor(() => expect(api.lastList().get("statusGroup")).toBe("processing"));
    await userEvent.click(screen.getByRole("button", { name: "header Tây Sơn" }));
    await waitFor(() => expect(api.lastList().get("depotId")).toBe(TAY_SON));
    expect(Object.fromEntries(api.lastList())).toMatchObject({ customer: "linh", statusGroup: "processing", page: "1" });
  });
});

describe("sort and paging (BR-117, AC-023-55..57)", () => {
  const idHeader = () => screen.getByRole("columnheader", { name: "ID" });

  it("shows the newest first and no sort on the ID header at the start (AC-023-55)", async () => {
    renderScreen();
    await loaded();
    expect(api.lastList().get("sort")).toBe("-createdAt");
    expect(idHeader()).toHaveAttribute("aria-sort", "none");
  });

  it("sorts by ID ascending, then descending, then ascending again, on page 1", async () => {
    pagedList();
    renderScreen();
    await screen.findByText("1 - 50 / 51");
    await press("Trang sau");
    await waitFor(() => expect(api.lastList().get("page")).toBe("2"));
    await userEvent.click(screen.getByRole("button", { name: "ID" }));
    await waitFor(() => expect(api.lastList().get("sort")).toBe("number"));
    expect(api.lastList().get("page")).toBe("1");
    await screen.findByText("1 - 50 / 51");
    expect(idHeader()).toHaveAttribute("aria-sort", "ascending");
    await userEvent.click(screen.getByRole("button", { name: "ID" }));
    await waitFor(() => expect(api.lastList().get("sort")).toBe("-number"));
    await screen.findByText("1 - 50 / 51");
    expect(idHeader()).toHaveAttribute("aria-sort", "descending");
    await userEvent.click(screen.getByRole("button", { name: "ID" }));
    await waitFor(() => expect(api.lastList().get("sort")).toBe("number"));
    await screen.findByText("1 - 50 / 51");
    expect(idHeader()).toHaveAttribute("aria-sort", "ascending");
  });

  it("keeps the sort while paging and the filters while sorting", async () => {
    pagedList();
    renderScreen();
    await screen.findByText("1 - 50 / 51");
    await userEvent.type(screen.getByLabelText("Khách hàng"), "linh");
    await press("Lọc");
    await screen.findByText("1 - 50 / 51");
    await userEvent.click(screen.getByRole("button", { name: "ID" }));
    await waitFor(() => expect(api.lastList().get("sort")).toBe("number"));
    await screen.findByText("1 - 50 / 51");
    await press("Trang sau");
    await waitFor(() => expect(api.lastList().get("page")).toBe("2"));
    expect(Object.fromEntries(api.lastList())).toMatchObject({ sort: "number", customer: "linh", page: "2" });
  });

  it("shows 1 - 50 / 51 on page 1 and 51 - 51 / 51 on page 2; an order with three lines counts once (AC-023-56)", async () => {
    const three = makeOrder(4000, {
      lines: [1, 2, 3].map((n) => ({ ...makeOrder(1).lines[0], lineNo: n, productName: `Dòng ${n}` })),
    });
    const all = [three, ...manyOrders(50)];
    pagedList(all);
    renderScreen();
    await screen.findByText("1 - 50 / 51");
    expect(screen.getByText("Dòng 3")).toBeInTheDocument();
    expect(screen.getAllByRole("rowgroup")).toHaveLength(1 + 50); // thead and one tbody per order
    await press("Trang sau");
    await screen.findByText("51 - 51 / 51");
    expect(screen.getByText("Sản phẩm 2951")).toBeInTheDocument();
    expect(screen.queryByText("Dòng 3")).toBeNull();
    expect(api.lastList().get("page")).toBe("2");
    expect(api.lastList().get("pageSize")).toBe("50");
  });

  it("disables first and previous on page 1, and next and last on the last page; first and last jump (AC-023-57)", async () => {
    pagedList(manyOrders(120));
    renderScreen();
    await screen.findByText("1 - 50 / 120");
    expect(screen.getByRole("button", { name: "Trang đầu" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Trang trước" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Trang sau" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "Trang cuối" })).toBeEnabled();
    await press("Trang cuối");
    await screen.findByText("101 - 120 / 120");
    expect(api.lastList().get("page")).toBe("3");
    expect(screen.getByRole("button", { name: "Trang sau" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Trang cuối" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Trang trước" })).toBeEnabled();
    await press("Trang trước");
    await screen.findByText("51 - 100 / 120");
    await press("Trang đầu");
    await screen.findByText("1 - 50 / 120");
    expect(api.lastList().get("page")).toBe("1");
  });

  it("shows the pager only when the list has loaded", async () => {
    let release!: (r: Response) => void;
    api.list = () => new Promise<Response>((resolve) => (release = resolve));
    renderScreen();
    await screen.findByRole("table", { name: /đang tải/ });
    expect(screen.queryByRole("group", { name: "Phân trang" })).toBeNull();
    release(pageOf([makeOrder(2609)], 1));
    await loaded();
    expect(screen.getByRole("group", { name: "Phân trang" })).toBeInTheDocument();
    expect(screen.getByText("1 - 1 / 1")).toBeInTheDocument();
  });
});

describe("states (BR-127, AC-023-72)", () => {
  it("shows a loading table while the request is pending and no counter", async () => {
    let release!: (r: Response) => void;
    api.list = () => new Promise<Response>((resolve) => (release = resolve));
    renderScreen();
    expect(await screen.findByRole("table", { name: /đang tải/ })).toHaveAttribute("aria-busy", "true");
    expect(screen.queryByText("0 / 0")).toBeNull();
    release(pageOf([makeOrder(1)], 1));
    await screen.findByText("Sản phẩm 1");
    expect(screen.queryByRole("table", { name: /đang tải/ })).toBeNull();
  });

  it("shows the banner above a table that keeps its header, and 0 / 0, when nothing matches", async () => {
    api.list = () => pageOf([], 0);
    renderScreen();
    const banner = await screen.findByRole("status");
    expect(banner).toHaveTextContent("Không tìm thấy dữ liệu");
    const table = screen.getByRole("table");
    expect(within(table).getAllByRole("columnheader")).toHaveLength(9);
    expect(within(table).queryAllByRole("cell")).toHaveLength(0);
    expect(screen.getByText("0 / 0")).toBeInTheDocument();
    expect(banner.compareDocumentPosition(table) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("shows an error with the trace id and no rows, then recovers on retry", async () => {
    api.list = () => problem(500, "00-trace-00");
    renderScreen();
    await screen.findByText("Không tải được danh sách đơn hàng.");
    expect(screen.getByText(/00-trace-00/)).toBeInTheDocument();
    expect(screen.queryByRole("table")).toBeNull();
    expect(screen.queryByText("0 / 0")).toBeNull();
    expect(screen.queryByRole("group", { name: "Phân trang" })).toBeNull();
    api.list = () => pageOf([makeOrder(2609)], 1);
    await press("Thử lại");
    await loaded();
    expect(screen.queryByText("Không tải được danh sách đơn hàng.")).toBeNull();
  });

  it("shows no stale rows while a new filter loads", async () => {
    renderScreen();
    await loaded();
    let release!: (r: Response) => void;
    api.list = () => new Promise<Response>((resolve) => (release = resolve));
    await press("Lọc");
    await screen.findByRole("table", { name: /đang tải/ });
    expect(screen.queryByText("Sản phẩm 2609")).toBeNull();
    release(pageOf([], 0));
    await screen.findByText("Không tìm thấy dữ liệu");
  });

  it("keeps the table in a named, scrollable region (AC-023-77)", async () => {
    renderScreen();
    await loaded();
    const region = screen.getByRole("region", { name: "Danh sách đơn hàng" });
    expect(region).toHaveAttribute("tabindex", "0");
    expect(within(region).getByRole("table")).toBeInTheDocument();
  });

  it("shows no cost or margin anywhere on the page (AC-023-75)", async () => {
    renderScreen();
    await loaded();
    expect(document.body.textContent).not.toMatch(/giá vốn|lợi nhuận|margin|cost/i);
  });
});
