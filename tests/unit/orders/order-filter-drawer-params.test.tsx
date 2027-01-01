/**
 * OrderFilterDrawer SCR-035: what "Lọc" sends, and what it refuses (REQ-023 phase O1, technical-design
 * §26.5 "Drawer"). Every working field sends exactly its EP-025 parameter and nothing else; the drawer
 * closes and shows page 1; a wrong range keeps the drawer open and sends nothing.
 * AC-023-29, 31, 32..42 (the part the screen owns: the parameter each field sends).
 */
import { describe, it, expect } from "vitest";
import userEvent from "@testing-library/user-event";
import { screen, waitFor, within } from "@testing-library/react";
import {
  CATEGORY_ID,
  CAU_GIAY,
  TAY_SON,
  WHOLESALE_CHANNEL_ID,
  makeOrder,
  pageOf,
} from "./order-test-support";
import {
  WORKING_KEYS,
  api,
  apply,
  choose,
  closed,
  expectSent,
  field,
  fillIn,
  installDrawerSuite,
  loaded,
  openDrawer,
  pick,
  quickBar,
  renderScreen,
  row,
  sent,
  setup,
  showTab,
  star,
  tab,
  BASE,
} from "./order-drawer-support";

installDrawerSuite();

interface FieldCase {
  key: string;
  fill: (dialog: HTMLElement) => unknown;
  sent: Record<string, string>;
}

/** One case for each of the 24 working fields: what is filled, and the parameters that must follow. */
const CASES: FieldCase[] = [
  {
    key: "createdDate",
    fill: (d) => {
      fillIn(d, "Ngày tạo: từ ngày", "2026-11-01");
      fillIn(d, "Ngày tạo: đến ngày", "2026-12-15");
    },
    sent: { from: "2026-11-01", to: "2026-12-15" },
  },
  { key: "customer", fill: (d) => fillIn(d, "Khách hàng", "linh"), sent: { customer: "linh" } },
  {
    key: "totalQuantity",
    fill: (d) => {
      fillIn(d, "Số lượng SP: từ", "2");
      fillIn(d, "Số lượng SP: đến", "10");
    },
    sent: { totalQuantityFrom: "2", totalQuantityTo: "10" },
  },
  {
    key: "lineQuantity",
    fill: (d) => {
      fillIn(d, "Số lượng 1 SP: từ", "0");
      fillIn(d, "Số lượng 1 SP: đến", "5");
    },
    sent: { lineQuantityFrom: "0", lineQuantityTo: "5" },
  },
  { key: "createdByName", fill: (d) => fillIn(d, "Người tạo", "nghia"), sent: { createdByName: "nghia" } },
  { key: "salespersonName", fill: (d) => fillIn(d, "NV bán hàng", "linh"), sent: { salespersonName: "linh" } },
  { key: "companyName", fill: (d) => fillIn(d, "Tên công ty", "Công ty ABC"), sent: { companyName: "Công ty ABC" } },
  { key: "taxCode", fill: (d) => fillIn(d, "Mã số thuế công ty", "0312345678"), sent: { taxCode: "0312345678" } },
  { key: "depot", fill: (d) => choose(d, "Cửa hàng", "Cầu Giấy"), sent: { depotId: CAU_GIAY } },
  { key: "customerType", fill: (d) => choose(d, "Loại khách hàng", "Khách buôn"), sent: { customerType: "wholesale" } },
  { key: "characteristic", fill: (d) => choose(d, "Đặc điểm", "Còn công nợ"), sent: { characteristic: "debt" } },
  { key: "category", fill: (d) => pick(d, "category", "Nước hoa"), sent: { categoryId: CATEGORY_ID } },
  { key: "paymentMethod", fill: (d) => choose(d, "Thanh toán", "Chuyển khoản"), sent: { paymentMethod: "bankTransfer" } },
  { key: "status", fill: (d) => choose(d, "Trạng thái", "Hết hàng"), sent: { status: "68" } },
  { key: "number", fill: (d) => fillIn(d, "ID", "2614"), sent: { number: "2614" } },
  { key: "salesChannel", fill: (d) => choose(d, "Kênh bán", "Bán sỉ"), sent: { channelId: WHOLESALE_CHANNEL_ID } },
  { key: "customerTag", fill: (d) => pick(d, "customerTag", "VIP"), sent: { customerTag: "VIP" } },
  { key: "stockIssued", fill: (d) => choose(d, "Xuất kho", "Chưa xuất kho"), sent: { stockIssued: "false" } },
  { key: "note", fill: (d) => fillIn(d, "Ghi chú", "gói quà"), sent: { note: "gói quà" } },
  { key: "product", fill: (d) => fillIn(d, "Sản phẩm", "valentino"), sent: { product: "valentino" } },
  {
    key: "confirmedDate",
    fill: (d) => {
      fillIn(d, "Ngày xác nhận: từ ngày", "2026-12-28");
      fillIn(d, "Ngày xác nhận: đến ngày", "2026-12-28");
    },
    sent: { confirmedFrom: "2026-12-28", confirmedTo: "2026-12-28" },
  },
  {
    key: "packedDate",
    fill: (d) => {
      fillIn(d, "Ngày đóng gói: từ ngày", "2026-12-29");
      fillIn(d, "Ngày đóng gói: đến ngày", "2026-12-29");
    },
    sent: { packedFrom: "2026-12-29", packedTo: "2026-12-29" },
  },
  {
    key: "shippedDate",
    fill: (d) => {
      fillIn(d, "Ngày gửi hàng: từ ngày", "2026-12-30");
      fillIn(d, "Ngày gửi hàng: đến ngày", "2026-12-30");
    },
    sent: { shippedFrom: "2026-12-30", shippedTo: "2026-12-30" },
  },
  {
    key: "completedDate",
    fill: (d) => {
      fillIn(d, "Ngày giao hàng: từ ngày", "2026-11-05");
      fillIn(d, "Ngày giao hàng: đến ngày", "2026-11-20");
    },
    sent: { completedFrom: "2026-11-05", completedTo: "2026-11-20" },
  },
];

describe("what each working field sends (AC-023-32..42)", () => {
  it("has one case for each of the 24 working fields, in the order of the contract", () => {
    expect(CASES.map((c) => c.key)).toEqual(WORKING_KEYS);
  });

  it.each(CASES)("$key sends exactly its parameter, once, and the drawer closes", async ({ fill, sent: extra }) => {
    const dialog = await setup();
    const before = api.listCalls().length;
    await fill(dialog);
    expect(api.listCalls()).toHaveLength(before);
    await apply(dialog);
    await expectSent(extra);
    expect(api.listCalls()).toHaveLength(before + 1);
    await closed();
  });

  it("sends Xuất kho Đã xuất kho as true (AC-023-38)", async () => {
    const dialog = await setup();
    await choose(dialog, "Xuất kho", "Đã xuất kho");
    await apply(dialog);
    await expectSent({ stockIssued: "true" });
  });

  it("sends the 35 parameters of EP-025 together, with the tab group (AC-023-29)", async () => {
    renderScreen();
    await loaded();
    await userEvent.click(screen.getByRole("tab", { name: "Đang chuyển" }));
    await waitFor(() => expect(sent().statusGroup).toBe("shipping"));
    const dialog = await openDrawer();
    for (const c of CASES) await c.fill(dialog);
    await apply(dialog);
    const everything = {
      page: "1",
      pageSize: "50",
      sort: "-createdAt",
      statusGroup: "shipping",
      from: "2026-11-01",
      to: "2026-12-15",
      depotId: CAU_GIAY,
      number: "2614",
      status: "68",
      customer: "linh",
      product: "valentino",
      confirmedFrom: "2026-12-28",
      confirmedTo: "2026-12-28",
      packedFrom: "2026-12-29",
      packedTo: "2026-12-29",
      shippedFrom: "2026-12-30",
      shippedTo: "2026-12-30",
      completedFrom: "2026-11-05",
      completedTo: "2026-11-20",
      channelId: WHOLESALE_CHANNEL_ID,
      categoryId: CATEGORY_ID,
      totalQuantityFrom: "2",
      totalQuantityTo: "10",
      lineQuantityFrom: "0",
      lineQuantityTo: "5",
      createdByName: "nghia",
      salespersonName: "linh",
      companyName: "Công ty ABC",
      taxCode: "0312345678",
      customerType: "wholesale",
      customerTag: "VIP",
      characteristic: "debt",
      paymentMethod: "bankTransfer",
      stockIssued: "false",
      note: "gói quà",
    };
    await waitFor(() => expect(sent()).toEqual(everything));
    expect(Object.keys(sent())).toHaveLength(35);
  });

  it("trims the text and drops the spaces around a quantity", async () => {
    const dialog = await setup();
    fillIn(dialog, "Ghi chú", "  gói quà  ");
    fillIn(dialog, "Số lượng SP: từ", " 7 ");
    await apply(dialog);
    await expectSent({ note: "gói quà", totalQuantityFrom: "7" });
  });

  it("sends a range with one end only: Từ is at least, Đến is at most, and 0 is kept (AC-023-32)", async () => {
    let dialog = await setup();
    fillIn(dialog, "Số lượng SP: từ", "5");
    fillIn(dialog, "Ngày giao hàng: từ ngày", "2026-12-01");
    await apply(dialog);
    await expectSent({ totalQuantityFrom: "5", completedFrom: "2026-12-01" });
    await closed();
    dialog = await openDrawer();
    fillIn(dialog, "Số lượng SP: từ", "");
    fillIn(dialog, "Ngày giao hàng: từ ngày", "");
    fillIn(dialog, "Số lượng 1 SP: đến", "0");
    fillIn(dialog, "Ngày giao hàng: đến ngày", "2026-12-10");
    await apply(dialog);
    await expectSent({ lineQuantityTo: "0", completedTo: "2026-12-10" });
  });
});

describe("apply (AC-023-29)", () => {
  it("closes the drawer, shows page 1 and mirrors the shared fields in the quick bar", async () => {
    renderScreen();
    await loaded();
    const dialog = await openDrawer();
    fillIn(dialog, "ID", "2614");
    fillIn(dialog, "Khách hàng", "linh");
    fillIn(dialog, "Sản phẩm", "valentino");
    fillIn(dialog, "Ngày tạo: từ ngày", "2026-11-01");
    fillIn(dialog, "Ngày tạo: đến ngày", "2026-12-15");
    await choose(dialog, "Trạng thái", "Hết hàng");
    await choose(dialog, "Cửa hàng", "Tây Sơn");
    await apply(dialog);
    await closed();
    await waitFor(() => expect(sent().number).toBe("2614"));
    const bar = within(quickBar());
    expect(bar.getByLabelText("ID")).toHaveValue("2614");
    expect(bar.getByLabelText("Khách hàng")).toHaveValue("linh");
    expect(bar.getByLabelText("Sản phẩm")).toHaveValue("valentino");
    expect(bar.getByLabelText("Ngày tạo: từ ngày")).toHaveValue("2026-11-01");
    expect(bar.getByLabelText("Ngày tạo: đến ngày")).toHaveValue("2026-12-15");
    expect(bar.getByLabelText("Trạng thái")).toHaveValue("68");
    expect(bar.getByLabelText("Cửa hàng")).toHaveValue(TAY_SON);
    expect(screen.getByTestId("header-store")).toHaveTextContent(TAY_SON);
    expect(bar.getByLabelText("Hãng vận chuyển")).toHaveValue("");
    expect(bar.getByLabelText("Mã vận đơn")).toHaveValue("");
  });

  it("goes back to page 1 and keeps the active tab", async () => {
    const all = Array.from({ length: 51 }, (_, i) => makeOrder(3000 - i));
    api.list = (url) => {
      const page = Number(url.searchParams.get("page"));
      return pageOf(all.slice((page - 1) * 50, page * 50), all.length, page);
    };
    renderScreen();
    await screen.findByText("1 - 50 / 51");
    await userEvent.click(screen.getByRole("tab", { name: "Đang chuyển" }));
    await waitFor(() => expect(sent().statusGroup).toBe("shipping"));
    await userEvent.click(await screen.findByRole("button", { name: "Trang sau" }));
    await screen.findByText("51 - 51 / 51");
    expect(sent().page).toBe("2");
    const dialog = await openDrawer();
    fillIn(dialog, "Ghi chú", "abc");
    await apply(dialog);
    await waitFor(() => expect(sent().note).toBe("abc"));
    expect(sent().page).toBe("1");
    expect(sent().statusGroup).toBe("shipping");
    await screen.findByText("1 - 50 / 51");
  });

  it("applies the values of both tabs when Lọc is pressed on Bộ lọc hay dùng (AC-023-49)", async () => {
    const dialog = await setup();
    fillIn(dialog, "Khách hàng", "linh");
    await choose(dialog, "Trạng thái", "Thành công");
    await showTab(dialog, "Bộ lọc hay dùng");
    expect(field(dialog, "Trạng thái")).toHaveValue("60");
    await choose(dialog, "Trạng thái", "Hết hàng");
    await apply(dialog);
    await expectSent({ customer: "linh", status: "68" });
  });

  it("sends the request again when Lọc is pressed with nothing changed", async () => {
    const dialog = await setup();
    const before = api.listCalls().length;
    await apply(dialog);
    await waitFor(() => expect(api.listCalls()).toHaveLength(before + 1));
    expect(sent()).toEqual(BASE);
  });

  it("is kept when the quick bar applies: its Lọc changes its own fields and leaves the drawer-only ones (BR-116)", async () => {
    let dialog = await setup();
    fillIn(dialog, "Ghi chú", "abc");
    await choose(dialog, "Loại khách hàng", "Khách lẻ");
    await apply(dialog);
    await expectSent({ note: "abc", customerType: "retail" });
    await closed();
    await userEvent.type(within(quickBar()).getByLabelText("Khách hàng"), "linh");
    await userEvent.click(within(quickBar()).getByRole("button", { name: "Lọc" }));
    await expectSent({ note: "abc", customerType: "retail", customer: "linh" });
    dialog = await openDrawer();
    expect(field(dialog, "Ghi chú")).toHaveValue("abc");
    expect(field(dialog, "Khách hàng")).toHaveValue("linh");
  });
});

describe("a wrong range (AC-023-31)", () => {
  const RANGES = [
    { name: "Số lượng SP", key: "totalQuantity", from: ["Số lượng SP: từ", "5"], to: ["Số lượng SP: đến", "2"], fixed: "7", message: "Từ không được lớn hơn Đến." },
    { name: "Số lượng 1 SP", key: "lineQuantity", from: ["Số lượng 1 SP: từ", "9"], to: ["Số lượng 1 SP: đến", "3"], fixed: "9", message: "Từ không được lớn hơn Đến." },
    { name: "Ngày xác nhận", key: "confirmedDate", from: ["Ngày xác nhận: từ ngày", "2026-12-20"], to: ["Ngày xác nhận: đến ngày", "2026-12-10"], fixed: "2026-12-25", message: "Ngày bắt đầu không được sau ngày kết thúc." },
    { name: "Ngày đóng gói", key: "packedDate", from: ["Ngày đóng gói: từ ngày", "2026-12-20"], to: ["Ngày đóng gói: đến ngày", "2026-12-10"], fixed: "2026-12-25", message: "Ngày bắt đầu không được sau ngày kết thúc." },
    { name: "Ngày gửi hàng", key: "shippedDate", from: ["Ngày gửi hàng: từ ngày", "2026-12-20"], to: ["Ngày gửi hàng: đến ngày", "2026-12-10"], fixed: "2026-12-25", message: "Ngày bắt đầu không được sau ngày kết thúc." },
    { name: "Ngày giao hàng", key: "completedDate", from: ["Ngày giao hàng: từ ngày", "2026-12-20"], to: ["Ngày giao hàng: đến ngày", "2026-12-10"], fixed: "2026-12-25", message: "Ngày bắt đầu không được sau ngày kết thúc." },
    { name: "Ngày tạo", key: "createdDate", from: ["Ngày tạo: từ ngày", "2026-12-31"], to: ["Ngày tạo: đến ngày", "2026-12-30"], fixed: "2026-12-31", message: "Ngày bắt đầu không được sau ngày kết thúc." },
  ] as const;

  it.each(RANGES)("shows a message on $name, stays open and sends nothing until it is corrected", async ({ key, from, to, fixed, message }) => {
    const dialog = await setup();
    const before = api.listCalls().length;
    fillIn(dialog, from[0], from[1]);
    fillIn(dialog, to[0], to[1]);
    await apply(dialog);
    expect(await within(row(dialog, key)).findByRole("alert")).toHaveTextContent(message);
    expect(field(dialog, from[0])).toHaveAttribute("aria-invalid", "true");
    expect(field(dialog, from[0])).toHaveAccessibleDescription(message);
    expect(screen.getByRole("dialog", { name: "Bộ lọc nâng cao" })).toBeInTheDocument();
    expect(api.listCalls()).toHaveLength(before);

    fillIn(dialog, to[0], fixed);
    await apply(dialog);
    await closed();
    await waitFor(() => expect(api.listCalls()).toHaveLength(before + 1));
  });

  it("shows the message of each wrong field at once", async () => {
    const dialog = await setup();
    fillIn(dialog, "Số lượng SP: từ", "5");
    fillIn(dialog, "Số lượng SP: đến", "2");
    fillIn(dialog, "Số lượng 1 SP: từ", "abc");
    fillIn(dialog, "ID", "0");
    await apply(dialog);
    expect(await within(row(dialog, "totalQuantity")).findByRole("alert")).toHaveTextContent("Từ không được lớn hơn Đến.");
    expect(within(row(dialog, "lineQuantity")).getByRole("alert")).toHaveTextContent("Chỉ nhập số nguyên từ 0 đến 999.999.999.");
    expect(within(row(dialog, "number")).getByRole("alert")).toHaveTextContent("ID chỉ gồm chữ số, từ 1 trở lên.");
  });

  it("refuses an empty Ngày tạo and a range of more than 366 days", async () => {
    const dialog = await setup();
    fillIn(dialog, "Ngày tạo: từ ngày", "");
    await apply(dialog);
    expect(await within(row(dialog, "createdDate")).findByRole("alert")).toHaveTextContent("Chọn ngày bắt đầu và ngày kết thúc.");
    fillIn(dialog, "Ngày tạo: từ ngày", "2025-01-01");
    await apply(dialog);
    await waitFor(() => expect(within(row(dialog, "createdDate")).getByRole("alert")).toHaveTextContent("Khoảng thời gian không quá 366 ngày."));
    expect(api.listCalls()).toHaveLength(1);
  });

  it.each(["-1", "1.5", "abc", "1 2", "1000000000", "1e3", "٣"])("refuses the quantity %j", async (value) => {
    const dialog = await setup();
    fillIn(dialog, "Số lượng SP: đến", value);
    await apply(dialog);
    expect(await within(row(dialog, "totalQuantity")).findByRole("alert")).toHaveTextContent("Chỉ nhập số nguyên từ 0 đến 999.999.999.");
    expect(screen.getByRole("dialog", { name: "Bộ lọc nâng cao" })).toBeInTheDocument();
    expect(api.listCalls()).toHaveLength(1);
  });

  it.each(["0", "4", "999999999"])("accepts the quantity %s at both ends of a range", async (value) => {
    const dialog = await setup();
    fillIn(dialog, "Số lượng SP: từ", value);
    fillIn(dialog, "Số lượng SP: đến", value);
    await apply(dialog);
    await expectSent({ totalQuantityFrom: value, totalQuantityTo: value });
  });

  it("opens Tất cả bộ lọc when the wrong field is not starred and the user is on Bộ lọc hay dùng", async () => {
    const dialog = await setup();
    fillIn(dialog, "Số lượng 1 SP: từ", "8");
    fillIn(dialog, "Số lượng 1 SP: đến", "1");
    await showTab(dialog, "Bộ lọc hay dùng");
    expect(within(dialog).queryByLabelText("Số lượng 1 SP: từ")).toBeNull();
    await apply(dialog);
    await waitFor(() => expect(tab(dialog, "Tất cả bộ lọc")).toHaveAttribute("aria-selected", "true"));
    expect(await within(row(dialog, "lineQuantity")).findByRole("alert")).toHaveTextContent("Từ không được lớn hơn Đến.");
    expect(api.listCalls()).toHaveLength(1);
  });

  it("stays on Bộ lọc hay dùng when the wrong field is starred, and shows the message there", async () => {
    const dialog = await setup();
    await userEvent.click(star(dialog, "Số lượng SP"));
    await showTab(dialog, "Bộ lọc hay dùng");
    fillIn(dialog, "Số lượng SP: từ", "8");
    fillIn(dialog, "Số lượng SP: đến", "1");
    await apply(dialog);
    expect(await within(row(dialog, "totalQuantity")).findByRole("alert")).toHaveTextContent("Từ không được lớn hơn Đến.");
    expect(tab(dialog, "Bộ lọc hay dùng")).toHaveAttribute("aria-selected", "true");
  });
});
