/**
 * OrderFilterDrawer SCR-035 in jsdom, opened from the chevron of "Lọc" on the order list (REQ-023 phase O1,
 * technical-design §26.5 "Drawer"): the shell, the 49 fields, closing and reopening, keyboard, clear, the
 * lists of the fields and privacy. EP-025, EP-027, EP-012, EP-064..EP-066, EP-009, EP-062 and EP-028 are
 * answered by the typed fetch stub of `order-test-support.ts`.
 * AC-023-25..28, 30, 77 (drawer part). What each field sends, apply and the ranges are in
 * `order-filter-drawer-params.test.tsx`; the stars are in `order-filter-drawer-stars.test.tsx`.
 */
import { describe, it, expect } from "vitest";
import userEvent from "@testing-library/user-event";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { json, problem, TAY_SON, CAU_GIAY } from "./order-test-support";
import {
  BASE,
  COLUMN_KEYS,
  COLUMN_LABELS,
  DISABLED_KEYS,
  WORKING_KEYS,
  allStars,
  api,
  apply,
  chevron,
  choose,
  clearAll,
  closed,
  expectSent,
  field,
  fillIn,
  installDrawerSuite,
  loaded,
  openDrawer,
  pressedLabels,
  quickBar,
  renderScreen,
  row,
  sent,
  setup,
  shownKeys,
  showTab,
  star,
  tab,
} from "./order-drawer-support";

installDrawerSuite();

describe("opening the drawer (AC-023-25)", () => {
  it("enables the chevron, and opens nothing until it is pressed", async () => {
    renderScreen();
    await loaded();
    expect(chevron()).toBeEnabled();
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(api.favoriteReads()).toHaveLength(0);
  });

  it("slides in as a dialog with the close icon, the two tabs and Lọc and Xóa bộ lọc", async () => {
    const dialog = await setup();
    expect(dialog).toHaveAccessibleName("Bộ lọc nâng cao");
    expect(within(dialog).getByRole("heading", { name: "Bộ lọc nâng cao" })).toBeInTheDocument();
    expect(within(dialog).getByRole("button", { name: "Đóng bộ lọc" })).toBeInTheDocument();
    const tabs = within(dialog).getAllByRole("tab");
    expect(tabs.map((t) => t.textContent)).toEqual(["Tất cả bộ lọc", "Bộ lọc hay dùng"]);
    expect(tabs[0]).toHaveAttribute("aria-selected", "true");
    expect(tabs[1]).toHaveAttribute("aria-selected", "false");
    expect(within(dialog).getByRole("tablist", { name: "Loại bộ lọc" })).toBeInTheDocument();
    expect(within(dialog).getByRole("button", { name: "Lọc" })).toHaveAttribute("type", "submit");
    expect(within(dialog).getByRole("button", { name: "Xóa bộ lọc" })).toHaveAttribute("type", "button");
  });

  it("leaves the list unchanged on opening, and the main part of Lọc applies the quick bar without opening it", async () => {
    renderScreen();
    await loaded();
    const before = api.listCalls().length;
    await userEvent.click(chevron());
    await screen.findByRole("dialog", { name: "Bộ lọc nâng cao" });
    expect(api.listCalls()).toHaveLength(before);
    await userEvent.keyboard("{Escape}");
    await closed();
    await userEvent.click(within(quickBar()).getByRole("button", { name: "Lọc" }));
    await waitFor(() => expect(api.listCalls()).toHaveLength(before + 1));
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("always opens on Tất cả bộ lọc, even after the user left it on Bộ lọc hay dùng (AC-023-51)", async () => {
    let dialog = await setup();
    await showTab(dialog, "Bộ lọc hay dùng");
    expect(tab(dialog, "Bộ lọc hay dùng")).toHaveAttribute("aria-selected", "true");
    await userEvent.keyboard("{Escape}");
    await closed();
    dialog = await openDrawer();
    expect(tab(dialog, "Tất cả bộ lọc")).toHaveAttribute("aria-selected", "true");
    expect(within(dialog).getByRole("tabpanel")).toHaveAttribute("aria-labelledby", tab(dialog, "Tất cả bộ lọc").id);
  });
});

describe("the 49 fields (AC-023-27, AC-023-28)", () => {
  it("draws four columns of 13, 12, 12 and 12 fields, with the keys and the labels of the contract in order", async () => {
    const dialog = await setup();
    const columns = Array.from(dialog.querySelectorAll<HTMLElement>("ul[data-column]"));
    expect(columns.map((c) => c.getAttribute("data-column"))).toEqual(["1", "2", "3", "4"]);
    expect(columns.map((c) => c.querySelectorAll("[data-field]").length)).toEqual([13, 12, 12, 12]);
    columns.forEach((column, i) => {
      const rows = Array.from(column.querySelectorAll<HTMLElement>("[data-field]"));
      expect(rows.map((r) => r.getAttribute("data-field"))).toEqual(COLUMN_KEYS[i]);
      expect(rows.map((r) => r.querySelector("label, legend")?.textContent)).toEqual(COLUMN_LABELS[i]);
    });
    expect(shownKeys(dialog)).toHaveLength(49);
  });

  it("has 21 working fields with an enabled control, and 28 disabled fields with only disabled controls", async () => {
    const dialog = await setup();
    expect(WORKING_KEYS).toHaveLength(21);
    expect(DISABLED_KEYS).toHaveLength(28);
    const controls = (key: string) => Array.from(row(dialog, key).querySelectorAll<HTMLInputElement | HTMLSelectElement>("input, select"));
    for (const key of WORKING_KEYS) {
      expect(controls(key).some((c) => !c.disabled), key).toBe(true);
    }
    for (const key of DISABLED_KEYS) {
      expect(controls(key).length, key).toBeGreaterThan(0);
      for (const control of controls(key)) {
        expect(control, key).toBeDisabled();
        expect(control, key).toHaveAttribute("title", "Chưa hỗ trợ");
      }
      expect(within(row(dialog, key)).getByText("Chưa hỗ trợ"), key).toBeInTheDocument();
    }
    expect(within(dialog).getAllByText("Chưa hỗ trợ")).toHaveLength(28);
  });

  it("shows ID từ API greyed, Tổng thu hộ with its comparison select and the order-history dates as two disabled dates", async () => {
    const dialog = await setup();
    expect(field(dialog, "ID từ API")).toBeDisabled();
    expect(field(dialog, "ID từ API")).toHaveAttribute("data-greyed");
    expect(field(dialog, "Tổng thu hộ: so sánh")).toBeDisabled();
    expect(field(dialog, "Tổng thu hộ: số tiền")).toBeDisabled();
    for (const label of ["Ngày xác nhận", "Ngày đóng gói", "Ngày gửi hàng"]) {
      expect(field(dialog, `${label}: từ ngày`)).toBeDisabled();
      expect(field(dialog, `${label}: đến ngày`)).toBeDisabled();
    }
    expect(field(dialog, "Hãng vận chuyển")).toBeDisabled();
    expect(field(dialog, "Mã vận đơn")).toBeDisabled();
  });

  it("starts from the applied values: Ngày tạo is the last 60 days and every other field is empty", async () => {
    const dialog = await setup();
    expect(field(dialog, "Ngày tạo: từ ngày")).toHaveValue("2026-10-31");
    expect(field(dialog, "Ngày tạo: đến ngày")).toHaveValue("2026-12-30");
    for (const label of ["Khách hàng", "ID", "Sản phẩm", "Ghi chú", "Người tạo", "NV bán hàng", "Tên công ty", "Mã số thuế công ty", "Số lượng SP: từ", "Số lượng SP: đến", "Số lượng 1 SP: từ", "Số lượng 1 SP: đến", "Ngày giao hàng: từ ngày", "Ngày giao hàng: đến ngày"]) {
      expect(field(dialog, label), label).toHaveValue("");
    }
    for (const label of ["Cửa hàng", "Trạng thái", "Kênh bán", "Loại khách hàng", "Đặc điểm", "Thanh toán", "Xuất kho"]) {
      expect(field(dialog, label), label).toHaveValue("");
    }
  });

  it("offers the options of the contract in the lists (AC-023-35..39)", async () => {
    const dialog = await setup();
    const options = (label: string) => within(field(dialog, label)).getAllByRole("option", { hidden: true }).map((o) => o.textContent);
    expect(options("Loại khách hàng")).toEqual(["Tất cả", "Khách lẻ", "Khách buôn"]);
    expect(options("Đặc điểm")).toEqual(["Tất cả", "Có chiết khấu", "Còn công nợ"]);
    expect(options("Thanh toán")).toEqual(["Tất cả", "Tiền mặt", "Chuyển khoản", "Quẹt thẻ", "Khác"]);
    expect(options("Xuất kho")).toEqual(["Tất cả", "Đã xuất kho", "Chưa xuất kho"]);
    expect(options("Kênh bán")).toEqual(["Tất cả", "Bán lẻ", "Bán sỉ"]);
    expect(options("Cửa hàng")).toEqual(["Tất cả cửa hàng", "Tây Sơn", "Cầu Giấy"]);
    const status = field(dialog, "Trạng thái");
    expect(within(status).getAllByRole("group", { hidden: true })).toHaveLength(7);
    expect(within(status).getAllByRole("option", { hidden: true })).toHaveLength(19);
  });

  it("shows the help line of the two quantity fields when its icon is pressed", async () => {
    const dialog = await setup();
    const help = within(dialog).getByRole("button", { name: "Giải thích: Số lượng SP" });
    expect(help).toHaveAttribute("aria-expanded", "false");
    expect(within(dialog).getByText(/Tổng số lượng của tất cả các dòng/)).not.toBeVisible();
    await userEvent.click(help);
    expect(help).toHaveAttribute("aria-expanded", "true");
    expect(within(dialog).getByText(/Tổng số lượng của tất cả các dòng/)).toBeVisible();
    await userEvent.click(within(dialog).getByRole("button", { name: "Giải thích: Số lượng 1 SP" }));
    expect(within(dialog).getByText(/ít nhất một dòng/)).toBeVisible();
  });

  it("names every control and every star (AC-023-77)", async () => {
    const dialog = await setup();
    const unnamed = Array.from(dialog.querySelectorAll<HTMLInputElement | HTMLSelectElement>("input, select")).filter(
      (el) => (el.labels?.length ?? 0) === 0 && !el.getAttribute("aria-label"),
    );
    expect(unnamed.map((el) => el.outerHTML)).toEqual([]);
    expect(allStars(dialog)).toHaveLength(49);
  });
});

describe("closing and reopening (AC-023-26)", () => {
  it("drops what was typed on Escape, sends nothing, returns the focus to the chevron and reopens on the applied values", async () => {
    let dialog = await setup();
    const before = api.listCalls().length;
    fillIn(dialog, "Khách hàng", "xyz");
    await choose(dialog, "Trạng thái", "Hết hàng");
    await userEvent.keyboard("{Escape}");
    await closed();
    expect(api.listCalls()).toHaveLength(before);
    await waitFor(() => expect(chevron()).toHaveFocus());
    expect(within(quickBar()).getByLabelText("Khách hàng")).toHaveValue("");
    dialog = await openDrawer();
    expect(field(dialog, "Khách hàng")).toHaveValue("");
    expect(field(dialog, "Trạng thái")).toHaveValue("");
  });

  it("drops what was typed when the close icon is pressed, and returns the focus to the chevron", async () => {
    let dialog = await setup();
    const before = api.listCalls().length;
    fillIn(dialog, "Ghi chú", "xyz");
    await userEvent.click(within(dialog).getByRole("button", { name: "Đóng bộ lọc" }));
    await closed();
    expect(api.listCalls()).toHaveLength(before);
    await waitFor(() => expect(chevron()).toHaveFocus());
    dialog = await openDrawer();
    expect(field(dialog, "Ghi chú")).toHaveValue("");
  });

  it("reopens on the last applied values", async () => {
    let dialog = await setup();
    fillIn(dialog, "Ghi chú", "gói quà");
    fillIn(dialog, "Số lượng SP: từ", "3");
    await choose(dialog, "Đặc điểm", "Có chiết khấu");
    await apply(dialog);
    await closed();
    dialog = await openDrawer();
    expect(field(dialog, "Ghi chú")).toHaveValue("gói quà");
    expect(field(dialog, "Số lượng SP: từ")).toHaveValue("3");
    expect(field(dialog, "Đặc điểm")).toHaveValue("discount");
  });

  it("does not carry a quick-bar value that was never applied, and leaves it in the bar", async () => {
    renderScreen();
    await loaded();
    fireEvent.change(within(quickBar()).getByLabelText("Khách hàng"), { target: { value: "linh" } });
    const before = api.listCalls().length;
    const dialog = await openDrawer();
    expect(field(dialog, "Khách hàng")).toHaveValue("");
    await userEvent.keyboard("{Escape}");
    await closed();
    expect(within(quickBar()).getByLabelText("Khách hàng")).toHaveValue("linh");
    expect(api.listCalls()).toHaveLength(before);
  });

  it("starts the store from the header value and changes the header value only on Lọc", async () => {
    renderScreen();
    await loaded();
    await userEvent.click(screen.getByRole("button", { name: "header Tây Sơn" }));
    await waitFor(() => expect(sent().depotId).toBe(TAY_SON));
    let dialog = await openDrawer();
    expect(field(dialog, "Cửa hàng")).toHaveValue(TAY_SON);
    await choose(dialog, "Cửa hàng", "Cầu Giấy");
    expect(screen.getByTestId("header-store")).toHaveTextContent(TAY_SON);
    await userEvent.keyboard("{Escape}");
    await closed();
    expect(screen.getByTestId("header-store")).toHaveTextContent(TAY_SON);
    expect(sent().depotId).toBe(TAY_SON);
    dialog = await openDrawer();
    expect(field(dialog, "Cửa hàng")).toHaveValue(TAY_SON);
    await choose(dialog, "Cửa hàng", "Cầu Giấy");
    await apply(dialog);
    await waitFor(() => expect(sent().depotId).toBe(CAU_GIAY));
    expect(screen.getByTestId("header-store")).toHaveTextContent(CAU_GIAY);
  });
});

describe("keyboard (AC-023-26, AC-023-77)", () => {
  it("keeps Tab inside the drawer, forward from the last control and backward from the first", async () => {
    const dialog = await setup();
    const close = within(dialog).getByRole("button", { name: "Đóng bộ lọc" });
    const clear = within(dialog).getByRole("button", { name: "Xóa bộ lọc" });
    clear.focus();
    await userEvent.tab();
    expect(close).toHaveFocus();
    await userEvent.tab({ shift: true });
    expect(clear).toHaveFocus();
    for (let i = 0; i < 6; i++) {
      await userEvent.tab();
      expect(dialog.contains(document.activeElement), `after Tab ${i + 1}`).toBe(true);
    }
  });

  it("moves between the two tabs with the arrows, Home and End, and keeps one of them in the Tab order", async () => {
    const dialog = await setup();
    const all = tab(dialog, "Tất cả bộ lọc");
    const favorites = tab(dialog, "Bộ lọc hay dùng");
    expect(all).toHaveAttribute("tabindex", "0");
    expect(favorites).toHaveAttribute("tabindex", "-1");
    all.focus();
    await userEvent.keyboard("{ArrowRight}");
    expect(favorites).toHaveAttribute("aria-selected", "true");
    expect(favorites).toHaveFocus();
    expect(favorites).toHaveAttribute("tabindex", "0");
    expect(all).toHaveAttribute("tabindex", "-1");
    expect(within(dialog).getByRole("tabpanel")).toHaveAttribute("aria-labelledby", favorites.id);
    await userEvent.keyboard("{ArrowRight}");
    expect(all).toHaveAttribute("aria-selected", "true");
    expect(all).toHaveFocus();
    await userEvent.keyboard("{ArrowLeft}");
    expect(favorites).toHaveAttribute("aria-selected", "true");
    await userEvent.keyboard("{Home}");
    expect(all).toHaveAttribute("aria-selected", "true");
    await userEvent.keyboard("{End}");
    expect(favorites).toHaveAttribute("aria-selected", "true");
    expect(favorites).toHaveFocus();
  });

  it("applies with Enter in a field", async () => {
    const dialog = await setup();
    fillIn(dialog, "Ghi chú", "abc");
    await userEvent.type(field(dialog, "Sản phẩm"), "{Enter}");
    await expectSent({ note: "abc" });
    await closed();
  });
});

describe("clear (AC-023-30)", () => {
  it("clears both tabs, the store and Ngày tạo at once, and keeps the drawer, the tab group and the stars", async () => {
    renderScreen();
    await loaded();
    await userEvent.click(screen.getByRole("tab", { name: "Đang chuyển" }));
    await userEvent.click(screen.getByRole("button", { name: "header Tây Sơn" }));
    await waitFor(() => expect(sent()).toMatchObject({ statusGroup: "shipping", depotId: TAY_SON }));
    let dialog = await openDrawer();
    fillIn(dialog, "Khách hàng", "linh");
    fillIn(dialog, "Ghi chú", "gói quà");
    fillIn(dialog, "Số lượng SP: từ", "2");
    fillIn(dialog, "Ngày tạo: từ ngày", "2026-11-15");
    await choose(dialog, "Thanh toán", "Tiền mặt");
    await apply(dialog);
    await waitFor(() =>
      expect(sent()).toMatchObject({ customer: "linh", note: "gói quà", totalQuantityFrom: "2", from: "2026-11-15", paymentMethod: "cash" }),
    );
    await closed();

    dialog = await openDrawer();
    expect(field(dialog, "Ghi chú")).toHaveValue("gói quà");
    await clearAll(dialog);
    await waitFor(() => expect(sent()).toEqual({ ...BASE, statusGroup: "shipping" }));
    expect(screen.getByRole("dialog", { name: "Bộ lọc nâng cao" })).toBeInTheDocument();
    expect(field(dialog, "Khách hàng")).toHaveValue("");
    expect(field(dialog, "Ghi chú")).toHaveValue("");
    expect(field(dialog, "Số lượng SP: từ")).toHaveValue("");
    expect(field(dialog, "Ngày tạo: từ ngày")).toHaveValue("2026-10-31");
    expect(field(dialog, "Ngày tạo: đến ngày")).toHaveValue("2026-12-30");
    expect(field(dialog, "Thanh toán")).toHaveValue("");
    expect(field(dialog, "Cửa hàng")).toHaveValue("");
    expect(screen.getByTestId("header-store")).toHaveTextContent("all");
    expect(within(quickBar()).getByLabelText("Khách hàng")).toHaveValue("");
    expect(within(quickBar()).getByLabelText("Ngày tạo: từ ngày")).toHaveValue("2026-10-31");
    expect(pressedLabels(dialog)).toEqual(["Trạng thái", "Kênh bán", "Nhãn", "Nguồn đơn hàng"]);
    expect(api.favoriteWrites()).toEqual([]);

    await userEvent.keyboard("{Escape}");
    await closed();
    expect(screen.getByRole("tab", { name: "Đang chuyển" })).toHaveAttribute("aria-selected", "true");
  });

  it("stays on the tab Bộ lọc hay dùng and removes the messages of the fields", async () => {
    const dialog = await setup();
    fillIn(dialog, "Số lượng SP: từ", "9");
    fillIn(dialog, "Số lượng SP: đến", "1");
    await apply(dialog);
    expect(await within(row(dialog, "totalQuantity")).findByRole("alert")).toBeInTheDocument();
    await showTab(dialog, "Bộ lọc hay dùng");
    await clearAll(dialog);
    await waitFor(() => expect(tab(dialog, "Bộ lọc hay dùng")).toHaveAttribute("aria-selected", "true"));
    await showTab(dialog, "Tất cả bộ lọc");
    expect(field(dialog, "Số lượng SP: từ")).toHaveValue("");
    expect(within(row(dialog, "totalQuantity")).queryByRole("alert")).toBeNull();
  });
});

describe("the lists of the fields", () => {
  it("offers a retry of the status list inside the drawer when EP-027 fails", async () => {
    api.statuses = () => problem(500);
    const dialog = await setup({ lists: false });
    await waitFor(() => expect(field(dialog, "Trạng thái")).toBeDisabled());
    expect(within(dialog).getByText(/Không tải được danh sách trạng thái/)).toBeInTheDocument();
    api.statuses = () => json({ items: [{ code: 60, name: "Thành công", group: "completed", groupName: "Kết thúc" }] });
    await userEvent.click(within(dialog).getByRole("button", { name: "Tải lại trạng thái" }));
    await waitFor(() => expect(field(dialog, "Trạng thái")).toBeEnabled());
    await choose(dialog, "Trạng thái", "Thành công");
    await apply(dialog);
    await expectSent({ status: "60" });
  });

  it("disables Danh mục and says so when EP-009 fails, and still filters with the other fields", async () => {
    api.categories = () => problem(500);
    const dialog = await setup({ lists: false });
    await waitFor(() => expect(row(dialog, "category").querySelector("input")).toBeDisabled());
    expect(within(row(dialog, "category")).getByText("Không tải được danh sách.")).toBeInTheDocument();
    fillIn(dialog, "Ghi chú", "abc");
    await apply(dialog);
    await expectSent({ note: "abc" });
  });

  it("disables Nhãn khách hàng when EP-062 fails", async () => {
    api.customerTags = () => problem(500);
    const dialog = await setup({ lists: false });
    await waitFor(() => expect(row(dialog, "customerTag").querySelector("input")).toBeDisabled());
    expect(within(row(dialog, "customerTag")).getByText("Không tải được danh sách.")).toBeInTheDocument();
  });

  it("disables Kênh bán and says so when EP-028 fails", async () => {
    api.channels = () => problem(500);
    const dialog = await setup({ lists: false });
    await waitFor(() => expect(field(dialog, "Kênh bán")).toBeDisabled());
    expect(within(row(dialog, "salesChannel")).getByText("Không tải được danh sách.")).toBeInTheDocument();
  });
});

describe("privacy", () => {
  it("puts no filter value in the address, the history, the storage or any request other than EP-025", async () => {
    const dialog = await setup();
    const address = window.location.href;
    const history = window.history.length;
    const stored = JSON.stringify({ local: { ...window.localStorage }, session: { ...window.sessionStorage } });
    fillIn(dialog, "Khách hàng", "Khánh Linh 0981615863");
    fillIn(dialog, "Người tạo", "Khánh Linh");
    fillIn(dialog, "Ghi chú", "gọi 0981615863");
    await userEvent.click(star(dialog, "Khách hàng"));
    await apply(dialog);
    await waitFor(() => expect(sent().customer).toBe("Khánh Linh 0981615863"));
    expect(window.location.href).toBe(address);
    expect(window.location.search).toBe("");
    expect(window.history.length).toBe(history);
    expect(JSON.stringify({ local: { ...window.localStorage }, session: { ...window.sessionStorage } })).toBe(stored);
    await waitFor(() => expect(api.favoriteWrites()).toEqual([{ method: "PUT", key: "customer" }]));
    const others = api.fetchMock.mock.calls
      .map(([u]) => new URL(String(u), "http://x"))
      .filter((u) => u.pathname !== "/api/v1/orders");
    for (const url of others) {
      expect(decodeURIComponent(url.href)).not.toMatch(/Linh|0981615863/);
    }
  });

  it("never sends a disabled field, whatever is put in it (AC-023-28)", async () => {
    const dialog = await setup();
    for (const key of DISABLED_KEYS) {
      for (const control of Array.from(row(dialog, key).querySelectorAll<HTMLInputElement | HTMLSelectElement>("input, select"))) {
        await userEvent.type(control, "abc");
        expect(control.value, key).toBe("");
        fireEvent.change(control, { target: { value: "2026-11-01" } });
      }
    }
    await apply(dialog);
    await expectSent({});
    for (const name of api.listCalls().flatMap((u) => Array.from(u.searchParams.keys()))) {
      expect(["page", "pageSize", "sort", "from", "to"]).toContain(name);
    }
  });
});
