/**
 * Shared create screen with the wholesale differences taken from the setting (T-350; AC-022-33..60,
 * -73, -74, -79, -82, -83). Every key is tested on and off: the retail setting is the "off" case.
 * `fetch` is stubbed in this file only (ADR-030 D-7); bodies follow retail-invoices-api v4.
 */
import React from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import userEvent from "@testing-library/user-event";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { renderWithProviders } from "../test-utils/render";
import { PosScreen } from "@/features/sales-documents/PosScreen";
import { RETAIL_CHANNEL, RETAIL_POS_CHANNEL } from "@/features/retail-sales/retail-channel";
import { toPosConfig, type PosChannelConfig, type SalesChannelConfig } from "@/features/sales-documents/channel";
import {
  buildCreateRequest,
  toPosProduct,
  type SalesProduct,
} from "@/features/sales-documents/pos-api";
import {
  hasTabContent,
  hasUnsavedCustomer,
  initialInvoice,
  posReducer,
  type CustomerFieldKey,
} from "@/features/sales-documents/pos-state";
import { balanceAmount, changeAmount, computeInvoice, effectivePaid, validateInvoice } from "@/features/sales-documents/calc";

const TAY_SON = "0193b8a4-0000-7000-8000-000000000001";
const WATCH = "0193d000-0000-7000-8000-000000000011";
const ME = "0193a000-0000-7000-8000-000000000001";
const LAN_ID = "0193c1a0-7c1e-7a2b-9f00-1c2d3e4f5a6b";
const NEW_ID = "0193c1a0-7c1e-7a2b-9f00-1c2d3e4f5a99";
const PHONE = "0981615863";

const WHOLESALE_FIELDS: CustomerFieldKey[] = [
  "phone",
  "cardCode",
  "source",
  "name",
  "tags",
  "group",
  "address",
  "gender",
  "dateOfBirth",
  "address3",
  "email",
  "note",
];

/** A wholesale-like setting built here from the retail one: the keys under test are the only differences. */
const WHOLESALE: PosChannelConfig = {
  ...RETAIL_POS_CHANNEL,
  channel: "wholesale",
  customerType: "wholesale",
  priceField: "wholesalePrice",
  paymentPolicy: "partial",
  customerFields: WHOLESALE_FIELDS,
  contractFields: true,
  disabledExtras: ["Tiếp tục thêm"],
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
const problem = (status: number, extra: Record<string, unknown>) =>
  json({ type: "x", title: "problem", status, traceId: "t", ...extra }, status);

let wholesalePrice: number | null;
const product = (): SalesProduct => ({
  id: WATCH,
  code: "SP00011",
  barcode: null,
  name: "Valentino Uomo Born in Roma",
  imageFileId: null,
  imageUrl: null,
  productType: "standard",
  sellable: true,
  unsupportedReason: null,
  sellPrice: 2700000,
  wholesalePrice,
  saleVatRate: null,
  stockTracked: true,
  qtyAvailable: 10,
});

const detail = (over: Record<string, unknown> = {}) => ({
  id: LAN_ID,
  code: "KH00001",
  name: "Nguyễn Thị Lan",
  phone: PHONE,
  type: "wholesale",
  level: "Bạc",
  groupId: null,
  groupName: null,
  cardCode: null,
  email: null,
  dateOfBirth: "1990-05-17",
  gender: "female",
  province3: "Hà Nội",
  district3: "Cầu Giấy",
  ward3: "Dịch Vọng",
  province2: null,
  ward2: null,
  address: "12 Tây Sơn",
  facebook: null,
  referrerId: null,
  referrerCode: null,
  referrerName: null,
  salespersonId: null,
  salespersonName: null,
  companyName: null,
  taxCode: null,
  companyAddress: null,
  idCard: null,
  note: null,
  tags: [],
  stats: {
    invoiceCount: 0,
    points: 0,
    purchaseDays: 0,
    totalAmount: 0,
    totalProducts: 0,
    firstPurchaseDate: null,
    lastPurchaseDate: null,
  },
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
  ...over,
});

const saved = { id: "0194a0c0-0000-7000-8000-000000002609", number: 2610, channel: "wholesale", status: "completed" };

let customerExists: boolean;
let posts: Record<string, unknown>[];
let created: Record<string, unknown>[];
let post: () => Response;
let fetchMock: ReturnType<typeof vi.fn>;

beforeEach(() => {
  wholesalePrice = 2480000;
  customerExists = false;
  posts = [];
  created = [];
  post = () => json(saved, 201);
  fetchMock = vi.fn(async (input: unknown, init?: RequestInit) => {
    const url = new URL(String(input), "http://x");
    const method = init?.method ?? "GET";
    if (url.pathname === "/api/v1/depots") {
      return json({ items: [{ id: TAY_SON, code: "TS", name: "Tây Sơn", type: "store" }] });
    }
    if (url.pathname === "/api/v1/users/me") return json({ id: ME, username: "nghia", role: "admin" });
    if (url.pathname === "/api/v1/users") return json({ items: [{ id: ME, username: "nghia" }] });
    if (url.pathname === "/api/v1/customer-groups") return json({ items: [] });
    if (url.pathname === "/api/v1/customers" && method === "GET") {
      const phone = url.searchParams.get("phone") ?? "";
      const items =
        customerExists && phone === PHONE
          ? [{ id: LAN_ID, code: "KH00001", name: "Nguyễn Thị Lan", phone, type: "wholesale" }]
          : [];
      return json({ items, page: 1, pageSize: 5, totalCount: items.length });
    }
    if (url.pathname === `/api/v1/customers/${LAN_ID}`) return json(detail());
    if (url.pathname === "/api/v1/customers" && method === "POST") {
      const body = JSON.parse(String(init?.body)) as Record<string, unknown>;
      created.push(body);
      return json(detail({ id: NEW_ID, name: String(body.name), gender: body.gender ?? null }), 201);
    }
    if (url.pathname === "/api/v1/sales/products") return json({ depotId: TAY_SON, items: [product()] });
    if (url.pathname === "/api/v1/sales/stock-availability") {
      return json({
        depotId: TAY_SON,
        items: url.searchParams.getAll("productId").map((productId) => ({ productId, stockTracked: true, qtyAvailable: 10 })),
      });
    }
    if (url.pathname === "/api/v1/sales-invoices" && method === "POST") {
      posts.push(JSON.parse(String(init?.body)) as Record<string, unknown>);
      return post();
    }
    return json({ title: "not found", status: 404 }, 404);
  });
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => vi.unstubAllGlobals());

async function setup(config: PosChannelConfig = WHOLESALE) {
  renderWithProviders(<PosScreen config={config} />);
  await screen.findByRole("option", { name: "Tây Sơn" });
  await userEvent.selectOptions(screen.getByLabelText("Cửa hàng bán"), "Tây Sơn");
  await userEvent.type(screen.getByRole("combobox", { name: "(F3) Tìm sản phẩm" }), "val");
  await userEvent.click(await screen.findByRole("option", { name: /Valentino/ }));
  await waitFor(() => expect(cell(5)).toHaveTextContent("10"));
  await waitFor(() => expect(screen.getByLabelText("NV Bán hàng")).toHaveValue(ME));
}

const row = () => screen.getByText("SP00011").closest("tr")!;
const cell = (i: number) => within(row()).getAllByRole("cell")[i];
const save = () => screen.getByRole("button", { name: "Lưu (F9)" });
const paid = () => screen.getByLabelText("Khách thanh toán (F8)");
const dd = (label: string) => screen.getByText(label, { selector: "dt" }).closest("div")!.querySelector("dd")!;
const fillPaid = () => userEvent.click(screen.getByRole("button", { name: "Điền đủ Tổng thanh toán" }));
const contractDate = () => screen.getByLabelText("Ngày ký hợp đồng") as HTMLInputElement;
const contractNumber = () => screen.getByLabelText("Số PO - Hợp đồng");

async function loadCustomer() {
  customerExists = true;
  await userEvent.type(screen.getByLabelText("Số điện thoại (F4)"), PHONE);
  await screen.findByText("Nguyễn Thị Lan");
}

describe("priceField: wholesalePrice (AC-022-37..40, -83)", () => {
  it("adds a product at Giá bán sỉ, never the retail price, and Tiền hàng follows it", async () => {
    await setup();
    expect(cell(2)).toHaveTextContent("2.480.000");
    expect(cell(6)).toHaveTextContent("2.480.000");
    expect(dd("Tổng thanh toán")).toHaveTextContent("2.480.000");
  });

  it("the search result shows the wholesale price", async () => {
    renderWithProviders(<PosScreen config={WHOLESALE} />);
    await screen.findByRole("option", { name: "Tây Sơn" });
    await userEvent.selectOptions(screen.getByLabelText("Cửa hàng bán"), "Tây Sơn");
    await userEvent.type(screen.getByRole("combobox", { name: "(F3) Tìm sản phẩm" }), "val");
    const option = await screen.findByRole("option", { name: /Valentino/ });
    expect(option).toHaveTextContent("2.480.000");
    expect(option).not.toHaveTextContent("2.700.000");
  });

  it("a blank price is added empty, counts as 0, and blocks the save with a field error on that line (AC-022-38)", async () => {
    wholesalePrice = null;
    await setup();
    expect(screen.getByRole("button", { name: "Giá bán SP00011" }).textContent).toBe("");
    expect(dd("Tổng thanh toán").textContent).toBe("0");
    await userEvent.click(save());
    expect(await within(row()).findByText("Nhập giá bán cho sản phẩm này.")).toBeInTheDocument();
    expect(posts).toHaveLength(0);
  });

  it("0 is a valid price and is saved; the retail price is not used", async () => {
    wholesalePrice = null;
    await setup();
    await userEvent.click(screen.getByRole("button", { name: "Giá bán SP00011" }));
    await userEvent.type(screen.getByRole("textbox", { name: "Giá bán SP00011" }), "0{Enter}");
    await userEvent.click(save());
    await waitFor(() => expect(posts).toHaveLength(1));
    expect((posts[0].lines as { unitPrice: number }[])[0].unitPrice).toBe(0);
  });

  it("entering a price after the refusal clears the error and saves", async () => {
    wholesalePrice = null;
    await setup();
    await userEvent.click(save());
    await screen.findByText("Nhập giá bán cho sản phẩm này.");
    await userEvent.click(screen.getByRole("button", { name: "Giá bán SP00011" }));
    await userEvent.type(screen.getByRole("textbox", { name: "Giá bán SP00011" }), "2400000{Enter}");
    expect(screen.queryByText("Nhập giá bán cho sản phẩm này.")).toBeNull();
    await fillPaid();
    await userEvent.click(save());
    await waitFor(() => expect(posts).toHaveLength(1));
    expect((posts[0].lines as { unitPrice: number }[])[0].unitPrice).toBe(2400000);
  });

  it("off (retail): the retail price is used", async () => {
    await setup(RETAIL_POS_CHANNEL);
    expect(cell(2)).toHaveTextContent("2.700.000");
  });
});

describe("paymentPolicy: partial (AC-022-47, -48, -53, -56..58)", () => {
  it("shows the read-only Còn nợ row, equal to the total while Khách thanh toán is empty; Tiền thừa 0", async () => {
    await setup();
    expect(dd("Còn nợ")).toHaveTextContent("2.480.000");
    expect(dd("Tiền thừa")).toHaveTextContent("0");
    await userEvent.type(paid(), "1000000");
    expect(dd("Còn nợ")).toHaveTextContent("1.480.000");
    expect(dd("Tiền thừa")).toHaveTextContent("0");
  });

  it("a balance without a customer says 'Chọn khách hàng khi còn công nợ' and stores nothing", async () => {
    await setup();
    await userEvent.click(save());
    expect(await screen.findByText("Chọn khách hàng khi còn công nợ")).toBeInTheDocument();
    expect(posts).toHaveLength(0);
  });

  it("F-256: the 'Chọn khách hàng khi còn công nợ' message goes away once a customer is loaded", async () => {
    await setup();
    await userEvent.click(save());
    expect(await screen.findByText("Chọn khách hàng khi còn công nợ")).toBeInTheDocument();
    await loadCustomer();
    expect(screen.queryByText("Chọn khách hàng khi còn công nợ")).toBeNull();
  });

  it("paid in full with no customer is a walk-in sale", async () => {
    await setup();
    await fillPaid();
    await userEvent.click(save());
    await waitFor(() => expect(posts).toHaveLength(1));
    expect(posts[0]).toMatchObject({ channel: "wholesale", customerPaid: 2480000, customerId: null });
  });

  it("with a customer, an empty Khách thanh toán is sent as 0 for cash (balance = total)", async () => {
    await setup();
    await loadCustomer();
    await userEvent.click(save());
    await waitFor(() => expect(posts).toHaveLength(1));
    expect(posts[0]).toMatchObject({ customerId: LAN_ID, customerPaid: 0, paymentMethod: "cash" });
  });

  it("with a customer, an empty Khách thanh toán is 0 for a non-cash method too (not the total)", async () => {
    await setup();
    await loadCustomer();
    await userEvent.click(screen.getByRole("radio", { name: "Chuyển khoản" }));
    await userEvent.click(save());
    await waitFor(() => expect(posts).toHaveLength(1));
    expect(posts[0]).toMatchObject({ paymentMethod: "bankTransfer", customerPaid: 0 });
  });

  it("cash above the total gives Tiền thừa and is saved as typed", async () => {
    await setup();
    await userEvent.type(paid(), "3000000");
    expect(dd("Tiền thừa")).toHaveTextContent("520.000");
    expect(dd("Còn nợ")).toHaveTextContent("0");
    await userEvent.click(save());
    await waitFor(() => expect(posts).toHaveLength(1));
    expect(posts[0]).toMatchObject({ customerPaid: 3000000 });
  });

  it("a non-cash method above the total is a field error and nothing is sent", async () => {
    await setup();
    await userEvent.click(screen.getByRole("radio", { name: "Quẹt thẻ" }));
    await userEvent.type(paid(), "3000000");
    await userEvent.click(save());
    expect(await screen.findByText("Khách thanh toán không được lớn hơn Tổng thanh toán.")).toBeInTheDocument();
    expect(posts).toHaveLength(0);
  });

  it("off (retail): no Còn nợ row, and an empty non-cash payment still means the total", async () => {
    await setup(RETAIL_POS_CHANNEL);
    expect(screen.queryByText("Còn nợ")).toBeNull();
    await userEvent.click(screen.getByRole("radio", { name: "Chuyển khoản" }));
    await userEvent.click(save());
    await waitFor(() => expect(posts).toHaveLength(1));
    expect(posts[0]).toMatchObject({ channel: "retail", paymentMethod: "bankTransfer", customerPaid: 2700000 });
  });
});

describe("customerFields (AC-022-42..44)", () => {
  it("shows the twelve fields of the wholesale tab and neither Facebook nor Cấp độ", async () => {
    await setup();
    for (const name of [
      "Số điện thoại (F4)",
      "Mã thẻ",
      "Nguồn khách hàng",
      "Nhãn",
      "Nhóm",
      "Địa chỉ",
      "Giới tính",
      "Ngày sinh",
      "Tỉnh/Thành phố",
      "Quận/Huyện",
      "Phường/Xã",
      "Email",
      "Ghi chú khách hàng",
      "Ngày ký hợp đồng",
      "Số PO - Hợp đồng",
    ]) {
      expect(screen.getByLabelText(name)).toBeInTheDocument();
    }
    expect(screen.getByLabelText(/^Họ và tên/)).toBeInTheDocument();
    expect(screen.getByText("Tỉnh/Thành phố - Quận/Huyện - Phường/Xã")).toBeInTheDocument();
    expect(screen.getByLabelText("Nguồn khách hàng")).toBeDisabled();
    expect(screen.queryByLabelText("Facebook")).toBeNull();
    expect(screen.queryByLabelText("Cấp độ khách hàng")).toBeNull();
  });

  it("off (retail): the built set, with Facebook and Cấp độ and no wholesale-only field", async () => {
    await setup(RETAIL_POS_CHANNEL);
    expect(screen.getByLabelText("Facebook")).toBeInTheDocument();
    expect(screen.getByLabelText("Cấp độ khách hàng")).toBeInTheDocument();
    for (const name of ["Giới tính", "Ngày sinh", "Tỉnh/Thành phố", "Ngày ký hợp đồng", "Số PO - Hợp đồng"]) {
      expect(screen.queryByLabelText(name)).toBeNull();
    }
  });

  it("saves a new customer with gender, birth date and the three address inputs", async () => {
    await setup();
    await userEvent.type(screen.getByLabelText("Số điện thoại (F4)"), "0912345678");
    await userEvent.type(screen.getByLabelText(/^Họ và tên/), "Trần Văn Nam");
    await userEvent.selectOptions(screen.getByLabelText("Giới tính"), "Nam");
    fireEvent.change(screen.getByLabelText("Ngày sinh"), { target: { value: "1990-05-17" } });
    await userEvent.type(screen.getByLabelText("Tỉnh/Thành phố"), "Hà Nội");
    await userEvent.type(screen.getByLabelText("Quận/Huyện"), "Cầu Giấy");
    await userEvent.type(screen.getByLabelText("Phường/Xã"), "Dịch Vọng");
    await userEvent.click(screen.getByRole("button", { name: "Lưu khách hàng" }));
    await waitFor(() => expect(created).toHaveLength(1));
    expect(created[0]).toMatchObject({
      type: "wholesale",
      name: "Trần Văn Nam",
      phone: "0912345678",
      gender: "male",
      dateOfBirth: "1990-05-17",
      province3: "Hà Nội",
      district3: "Cầu Giấy",
      ward3: "Dịch Vọng",
    });
  });

  it("a retail customer request carries none of the wholesale keys", async () => {
    await setup(RETAIL_POS_CHANNEL);
    await userEvent.type(screen.getByLabelText("Số điện thoại (F4)"), "0912345678");
    await userEvent.type(screen.getByLabelText(/^Họ và tên/), "Trần Văn Nam");
    await userEvent.click(screen.getByRole("button", { name: "Lưu khách hàng" }));
    await waitFor(() => expect(created).toHaveLength(1));
    for (const key of ["gender", "dateOfBirth", "province3", "district3", "ward3"]) {
      expect(created[0]).not.toHaveProperty(key);
    }
  });

  it("a loaded customer shows gender, birth date and address read-only; contract fields stay editable (AC-022-43)", async () => {
    await setup();
    await loadCustomer();
    expect(screen.getByText("Nữ")).toBeInTheDocument();
    expect(screen.getByText("17/05/1990")).toBeInTheDocument();
    expect(screen.getByText("Hà Nội - Cầu Giấy - Dịch Vọng")).toBeInTheDocument();
    expect(screen.queryByLabelText("Giới tính")).toBeNull();
    expect(contractDate()).not.toBeDisabled();
    expect(contractNumber()).not.toBeDisabled();
  });

  it("typed gender, birth date or address counts as unsaved customer data (AC-022-45)", async () => {
    await setup();
    await fillPaid();
    await userEvent.type(screen.getByLabelText("Tỉnh/Thành phố"), "Hà Nội");
    await userEvent.click(save());
    expect(await screen.findByText("Hãy lưu khách hàng hoặc xóa thông tin khách hàng")).toBeInTheDocument();
    expect(posts).toHaveLength(0);
  });
});

describe("contractFields (AC-022-46, -49, -50)", () => {
  it("only the contract values filled: no unsaved-customer refusal, both values saved (AC-022-46)", async () => {
    await setup();
    await fillPaid();
    await userEvent.type(contractNumber(), "  PO-2026/17  ");
    fireEvent.change(contractDate(), { target: { value: "2020-01-01" } });
    await userEvent.click(save());
    await waitFor(() => expect(posts).toHaveLength(1));
    expect(screen.queryByText("Hãy lưu khách hàng hoặc xóa thông tin khách hàng")).toBeNull();
    expect(posts[0]).toMatchObject({ customerId: null, contractNumber: "PO-2026/17", contractDate: "2020-01-01" });
  });

  it("blank or spaces only are sent as null", async () => {
    await setup();
    await fillPaid();
    await userEvent.type(contractNumber(), "   ");
    await userEvent.click(save());
    await waitFor(() => expect(posts).toHaveLength(1));
    expect(posts[0]).toMatchObject({ contractNumber: null, contractDate: null });
  });

  it("101 characters is a field error; 100 are accepted", async () => {
    await setup();
    await fillPaid();
    fireEvent.change(contractNumber(), { target: { value: "x".repeat(101) } });
    await userEvent.click(save());
    expect(await screen.findByText("Số PO - Hợp đồng tối đa 100 ký tự.")).toBeInTheDocument();
    expect(posts).toHaveLength(0);
    fireEvent.change(contractNumber(), { target: { value: "x".repeat(100) } });
    await userEvent.click(save());
    await waitFor(() => expect(posts).toHaveLength(1));
  });

  it("a date after today (Vietnam) is refused; today is accepted", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-27T05:00:00Z"));
    try {
      await setup();
      await fillPaid();
      fireEvent.change(contractDate(), { target: { value: "2026-12-28" } });
      await userEvent.click(save());
      expect(await screen.findByText("Ngày ký hợp đồng không được sau hôm nay.")).toBeInTheDocument();
      expect(posts).toHaveLength(0);
      fireEvent.change(contractDate(), { target: { value: "2026-12-27" } });
      await userEvent.click(save());
      await waitFor(() => expect(posts).toHaveLength(1));
      expect(posts[0]).toMatchObject({ contractDate: "2026-12-27" });
    } finally {
      vi.useRealTimers();
    }
  });

  it("a half-typed or impossible date (empty value, badInput) is refused, not saved as 'no date'", async () => {
    await setup();
    await fillPaid();
    Object.defineProperty(contractDate(), "validity", { value: { badInput: true }, configurable: true });
    await userEvent.click(save());
    expect(await screen.findByText("Ngày ký hợp đồng không hợp lệ.")).toBeInTheDocument();
    expect(posts).toHaveLength(0);
  });

  it("F-255: a stale 'bad' flag does not block the save once the input is no longer badInput (AC-022-50)", async () => {
    await setup();
    await fillPaid();
    const input = contractDate();
    // Half-typed: the change event stores the flag; the input then reports badInput.
    Object.defineProperty(input, "validity", { value: { badInput: true }, configurable: true });
    fireEvent.change(input, { target: { value: "" } });
    // The user deletes the half-typed date with the keyboard: no change event fires, the flag stays stale.
    Object.defineProperty(input, "validity", { value: { badInput: false }, configurable: true });
    await userEvent.click(save());
    await waitFor(() => expect(posts).toHaveLength(1));
    expect(posts[0]).toMatchObject({ contractDate: null });
    expect(screen.queryByText("Ngày ký hợp đồng không hợp lệ.")).toBeNull();
  });

  it("off (retail): no contract fields and no contract keys in the request", async () => {
    await setup(RETAIL_POS_CHANNEL);
    await fillPaid();
    await userEvent.click(save());
    await waitFor(() => expect(posts).toHaveLength(1));
    expect(posts[0]).not.toHaveProperty("contractNumber");
    expect(posts[0]).not.toHaveProperty("contractDate");
  });
});

describe("server errors on their own fields (AC-022-48, -49, -50)", () => {
  it("customerId, contractNumber and contractDate appear on the customer tab, not on the amount", async () => {
    post = () =>
      problem(400, {
        errors: {
          customerId: ["Khách hàng không tồn tại."],
          contractNumber: ["Số hợp đồng không hợp lệ."],
          contractDate: ["Ngày ký không hợp lệ."],
        },
      });
    await setup();
    await fillPaid();
    await userEvent.click(save());
    expect(await screen.findByText("Khách hàng không tồn tại.")).toBeInTheDocument();
    const numberField = contractNumber();
    expect(numberField).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByText("Số hợp đồng không hợp lệ.").id).toBe(numberField.getAttribute("aria-describedby"));
    expect(contractDate()).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByText("Ngày ký không hợp lệ.")).toBeInTheDocument();
  });
});

describe("disabledExtras (AC-022-73)", () => {
  it("shows 'Tiếp tục thêm' disabled with the unsupported hint", async () => {
    await setup();
    const button = screen.getByRole("button", { name: "Tiếp tục thêm" });
    expect(button).toBeDisabled();
    expect(button).toHaveAttribute("title", "Chưa hỗ trợ");
  });

  it("off (retail): not shown", async () => {
    await setup(RETAIL_POS_CHANNEL);
    expect(screen.queryByRole("button", { name: "Tiếp tục thêm" })).toBeNull();
  });
});

describe("toPosConfig passes the keys through (§25.6)", () => {
  it("passes every T-350 key and leaves retail without them", () => {
    const setting: SalesChannelConfig = {
      ...RETAIL_CHANNEL,
      priceField: "wholesalePrice",
      paymentPolicy: "partial",
      customerFields: WHOLESALE_FIELDS,
      contractFields: true,
      disabledExtras: ["Tiếp tục thêm"],
    };
    expect(toPosConfig(setting)).toMatchObject({
      priceField: "wholesalePrice",
      paymentPolicy: "partial",
      customerFields: WHOLESALE_FIELDS,
      contractFields: true,
      disabledExtras: ["Tiếp tục thêm"],
    });
    const retail = toPosConfig(RETAIL_CHANNEL);
    expect(retail.paymentPolicy).toBeUndefined();
    expect(retail.customerFields).toBeUndefined();
    expect(retail.contractFields).toBeUndefined();
    expect(retail.disabledExtras).toBeUndefined();
  });
});

describe("pure rules", () => {
  const base = { paymentMethod: "bankTransfer" as const, customerPaid: null };

  it("effectivePaid: empty is the total for non-cash in 'full', 0 in 'partial'", () => {
    expect(effectivePaid(base, 900)).toBe(900);
    expect(effectivePaid(base, 900, "full")).toBe(900);
    expect(effectivePaid(base, 900, "partial")).toBe(0);
    expect(effectivePaid({ ...base, paymentMethod: "cash" }, 900, "partial")).toBe(0);
    expect(effectivePaid({ ...base, customerPaid: 400 }, 900, "partial")).toBe(400);
  });

  it("change is never negative and the balance is never negative", () => {
    const cash = { paymentMethod: "cash" as const, customerPaid: 1000000 };
    expect(changeAmount(cash, 900000, "partial")).toBe(100000);
    expect(changeAmount({ ...cash, customerPaid: 100 }, 900000, "partial")).toBe(0);
    expect(balanceAmount({ ...cash, customerPaid: 100 }, 900000)).toBe(899900);
    expect(balanceAmount(cash, 900000)).toBe(0);
  });

  it("a null price counts as 0 in the totals; 0 is not blank", () => {
    const blank = computeInvoice([{ unitPrice: null, quantity: 3, discount: null }], null);
    expect(blank.totalAmount).toBe(0);
    const inv = {
      ...initialInvoice,
      salespersonUserId: ME,
      lines: [
        { productId: "a", code: "A", name: "A", imageFileId: null, imageUrl: null, unitPrice: null, vatRate: null, quantity: 1, stock: { status: "known" as const, tracked: false, available: null }, selected: false },
        { productId: "b", code: "B", name: "B", imageFileId: null, imageUrl: null, unitPrice: 0, vatRate: null, quantity: 1, stock: { status: "known" as const, tracked: false, available: null }, selected: false },
      ],
    };
    const calc = computeInvoice(inv.lines.map((l) => ({ unitPrice: l.unitPrice, quantity: l.quantity, discount: null })), null);
    expect(validateInvoice(inv, calc).missingPrice).toEqual(["a"]);
  });

  it("toPosProduct keeps a blank wholesale price blank and never falls back to sellPrice", () => {
    wholesalePrice = null;
    expect(toPosProduct(product(), "wholesalePrice").unitPrice).toBeNull();
    expect(toPosProduct(product(), "sellPrice").unitPrice).toBe(2700000);
  });

  it("validateInvoice: partial policy and contract rules, with an injected today", () => {
    const calc = computeInvoice([{ unitPrice: 5000000, quantity: 1, discount: null }], null);
    const inv = {
      ...initialInvoice,
      salespersonUserId: ME,
      lines: [{ productId: "a", code: "A", name: "A", imageFileId: null, imageUrl: null, unitPrice: 5000000, vatRate: null, quantity: 1, stock: { status: "known" as const, tracked: false, available: null }, selected: false }],
    };
    expect(validateInvoice(inv, calc, { paymentPolicy: "partial" }).customerId).toBe("needCustomer");
    expect(validateInvoice(inv, calc).customerPaid).toBe("paidShort");
    const opts = { paymentPolicy: "partial" as const, contractFields: true, today: "2026-12-27" };
    expect(validateInvoice({ ...inv, customerPaid: 5000000 }, calc, opts)).toEqual({});
    expect(validateInvoice({ ...inv, customerPaid: 5000000, contractDate: "2026-12-28" }, calc, opts).contractDate).toBe("contractDateFuture");
    expect(validateInvoice({ ...inv, customerPaid: 5000000, contractDate: "2026-12-27" }, calc, opts)).toEqual({});
    expect(validateInvoice({ ...inv, customerPaid: 5000000, contractDateBad: true }, calc, opts).contractDate).toBe("contractDateInvalid");
    expect(validateInvoice({ ...inv, customerPaid: 5000000, contractNumber: "x".repeat(101) }, calc, opts).contractNumber).toBe("contractNumberTooLong");
    expect(validateInvoice({ ...inv, customerPaid: 5000000, contractNumber: ` ${"x".repeat(100)} ` }, calc, opts)).toEqual({});
    // Not asked for: the contract rules are off.
    expect(validateInvoice({ ...inv, customerPaid: 5000000, contractDate: "2999-01-01" }, calc, { paymentPolicy: "partial" })).toEqual({});
  });

  it("contract values are invoice data: they do not make an unsaved customer, but they are tab content", () => {
    const withContract = posReducer(posReducer(initialInvoice, { type: "setContractNumber", value: "PO-1" }), {
      type: "setContractDate",
      value: "2026-01-01",
      bad: false,
    });
    expect(hasUnsavedCustomer(withContract.customer)).toBe(false);
    expect(hasTabContent(withContract)).toBe(true);
    expect(hasTabContent(initialInvoice)).toBe(false);
    const bad = posReducer(initialInvoice, { type: "setContractDate", value: "", bad: true });
    expect(hasTabContent(bad)).toBe(true);
    const typedAddress = posReducer(initialInvoice, { type: "setCustomerField", field: "ward3", value: "Dịch Vọng" });
    expect(hasUnsavedCustomer(typedAddress.customer)).toBe(true);
  });

  it("buildCreateRequest adds the contract keys only when asked", () => {
    const calc = computeInvoice([], null);
    const inv = { ...initialInvoice, contractNumber: " PO ", contractDate: "2026-01-01" };
    expect(buildCreateRequest(inv, calc, TAY_SON, "retail")).not.toHaveProperty("contractNumber");
    expect(buildCreateRequest(inv, calc, TAY_SON, "wholesale", { contractFields: true })).toMatchObject({
      contractNumber: "PO",
      contractDate: "2026-01-01",
    });
  });
});
