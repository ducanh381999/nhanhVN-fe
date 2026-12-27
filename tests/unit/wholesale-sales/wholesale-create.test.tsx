/**
 * Wholesale create screen SCR-033 (T-351, REQ-022 W2): the real page and the real wholesale setting.
 * The shared behavior is tested in tests/unit/sales-documents/wholesale-create.test.tsx (T-350); here
 * the setting's values are proved through the page. AC-022-33, -34, -52, -62, -69..72, -75, -76, -79.
 * `fetch` is stubbed in this file only (ADR-030 D-7); bodies follow retail-invoices-api v4.
 */
import React from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import userEvent from "@testing-library/user-event";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { renderWithProviders } from "../test-utils/render";
import WholesaleNewInvoicePage from "@/app/(protected)/sales/stores/wholesale/new/page";
import { WHOLESALE_CHANNEL, WHOLESALE_POS_CHANNEL } from "@/features/wholesale-sales/wholesale-channel";
import type { SalesProduct } from "@/features/sales-documents/pos-api";

const TAY_SON = "0193b8a4-0000-7000-8000-000000000001";
const WATCH = "0193d000-0000-7000-8000-000000000011";
const ME = "0193a000-0000-7000-8000-000000000001";
const LAN_ID = "0193c1a0-7c1e-7a2b-9f00-1c2d3e4f5a6b";
const PHONE = "0981615863";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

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

const customerDetail = {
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
  dateOfBirth: null,
  gender: null,
  province3: null,
  district3: null,
  ward3: null,
  address: null,
  facebook: null,
  note: null,
  tags: [],
};

let posts: Record<string, unknown>[];
let fetchMock: ReturnType<typeof vi.fn>;

beforeEach(() => {
  wholesalePrice = 2480000;
  posts = [];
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
      const items = phone === PHONE ? [{ id: LAN_ID, code: "KH00001", name: "Nguyễn Thị Lan", phone, type: "wholesale" }] : [];
      return json({ items, page: 1, pageSize: 5, totalCount: items.length });
    }
    if (url.pathname === `/api/v1/customers/${LAN_ID}`) return json(customerDetail);
    if (url.pathname === "/api/v1/sales/products") return json({ depotId: TAY_SON, items: [product()] });
    if (url.pathname === "/api/v1/sales/stock-availability") {
      return json({
        depotId: TAY_SON,
        items: url.searchParams.getAll("productId").map((productId) => ({ productId, stockTracked: true, qtyAvailable: 10 })),
      });
    }
    if (url.pathname === "/api/v1/sales-invoices" && method === "POST") {
      posts.push(JSON.parse(String(init?.body)) as Record<string, unknown>);
      return json({ id: "0194a0c0-0000-7000-8000-000000002609", number: 2610, channel: "wholesale", status: "completed" }, 201);
    }
    return json({ title: "not found", status: 404 }, 404);
  });
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => vi.unstubAllGlobals());

async function setup() {
  renderWithProviders(<WholesaleNewInvoicePage />);
  await screen.findByRole("option", { name: "Tây Sơn" });
  await userEvent.selectOptions(screen.getByLabelText("Cửa hàng bán"), "Tây Sơn");
  await userEvent.type(screen.getByRole("combobox", { name: "(F3) Tìm sản phẩm" }), "val");
  await userEvent.click(await screen.findByRole("option", { name: /Valentino/ }));
  await waitFor(() => expect(screen.getByLabelText("NV Bán hàng")).toHaveValue(ME));
}

const save = () => screen.getByRole("button", { name: "Lưu (F9)" });
const dd = (label: string) => screen.getByText(label, { selector: "dt" }).closest("div")!.querySelector("dd")!;
const row = () => screen.getByText("SP00011").closest("tr")!;

describe("the wholesale setting for the create screen (§25.6)", () => {
  it("states the W2 values", () => {
    expect(WHOLESALE_CHANNEL.priceField).toBe("wholesalePrice");
    expect(WHOLESALE_CHANNEL.paymentPolicy).toBe("partial");
    expect(WHOLESALE_CHANNEL.contractFields).toBe(true);
    expect(WHOLESALE_CHANNEL.disabledExtras).toEqual(["Tiếp tục thêm"]);
    expect(WHOLESALE_CHANNEL.customerFields).toHaveLength(12);
    expect(WHOLESALE_CHANNEL.pos.disabledTabs).toEqual(["Xuất hóa đơn", "Quà tặng"]);
    expect(WHOLESALE_CHANNEL.labels.cancelPaidNotice).toBe("Số tiền đã thu {amount} đ sẽ không được hệ thống hoàn lại.");
    expect(WHOLESALE_POS_CHANNEL).toMatchObject({
      channel: "wholesale",
      customerType: "wholesale",
      priceField: "wholesalePrice",
      paymentPolicy: "partial",
      contractFields: true,
    });
  });
});

describe("opening the page (AC-022-33, -34, -69, -70)", () => {
  it("shows Bán sỉ, the bottom tabs without Ca làm việc, Giá bán sỉ and the disabled Tiếp tục thêm", async () => {
    renderWithProviders(<WholesaleNewInvoicePage />);
    expect(screen.getByRole("heading", { name: "Bán sỉ" })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "Khách hàng" })).toHaveAttribute("aria-selected", "true");
    for (const name of ["Xuất hóa đơn", "Quà tặng"]) expect(screen.getByRole("tab", { name })).toBeDisabled();
    expect(screen.queryByRole("tab", { name: "Ca làm việc" })).toBeNull();
    const extra = screen.getByRole("button", { name: "Tiếp tục thêm" });
    expect(extra).toBeDisabled();
    expect(extra).toHaveAttribute("title", "Chưa hỗ trợ");
    await screen.findByRole("option", { name: "Tây Sơn" });
  });
});

describe("price (AC-022-37..40)", () => {
  it("adds the product at the wholesale price", async () => {
    await setup();
    expect(screen.getByRole("columnheader", { name: "Giá bán sỉ" })).toBeInTheDocument();
    expect(row()).toHaveTextContent("2.480.000");
    expect(row()).not.toHaveTextContent("2.700.000");
  });

  it("a blank wholesale price is shown empty and blocks the save with a field error", async () => {
    wholesalePrice = null;
    await setup();
    expect(screen.getByRole("button", { name: "Giá bán SP00011" }).textContent).toBe("");
    await userEvent.click(save());
    expect(await within(row()).findByText("Nhập giá bán cho sản phẩm này.")).toBeInTheDocument();
    expect(posts).toHaveLength(0);
  });
});

describe("payment and customer (AC-022-47, -48, -52, -56)", () => {
  it("a balance without a customer is refused", async () => {
    await setup();
    await userEvent.click(save());
    expect(await screen.findByText("Chọn khách hàng khi còn công nợ")).toBeInTheDocument();
    expect(posts).toHaveLength(0);
  });

  it("with a customer an empty Khách thanh toán is a debt of the whole total; the request carries channel wholesale", async () => {
    await setup();
    expect(dd("Còn nợ")).toHaveTextContent("2.480.000");
    await userEvent.type(screen.getByLabelText("Số điện thoại (F4)"), PHONE);
    await screen.findByText("Nguyễn Thị Lan");
    await userEvent.click(save());
    await waitFor(() => expect(posts).toHaveLength(1));
    expect(posts[0]).toMatchObject({ channel: "wholesale", customerId: LAN_ID, customerPaid: 0, paymentMethod: "cash" });
  });

  it("shows the twelve customer fields", async () => {
    renderWithProviders(<WholesaleNewInvoicePage />);
    for (const name of ["Mã thẻ", "Nhãn", "Nhóm", "Địa chỉ", "Giới tính", "Ngày sinh", "Tỉnh/Thành phố", "Email", "Ghi chú khách hàng"]) {
      expect(screen.getByLabelText(name)).toBeInTheDocument();
    }
    expect(screen.queryByLabelText("Facebook")).toBeNull();
    await screen.findByRole("option", { name: "Tây Sơn" });
  });
});

describe("contract fields and the next invoice (AC-022-71, -72, -75, -76, -79)", () => {
  it("sends the contract values, then opens a new empty invoice", async () => {
    await setup();
    await userEvent.click(screen.getByRole("button", { name: "Điền đủ Tổng thanh toán" }));
    await userEvent.type(screen.getByLabelText("Số PO - Hợp đồng"), "PO-2026/17");
    fireEvent.change(screen.getByLabelText("Ngày ký hợp đồng"), { target: { value: "2020-01-01" } });
    await userEvent.click(save());
    await waitFor(() => expect(posts).toHaveLength(1));
    expect(posts[0]).toMatchObject({
      channel: "wholesale",
      customerPaid: 2480000,
      contractNumber: "PO-2026/17",
      contractDate: "2020-01-01",
    });
    expect(await screen.findByText("Đã lưu hóa đơn số 2610.")).toBeInTheDocument();
    expect(screen.getByText("Chưa có sản phẩm")).toBeInTheDocument();
    expect(screen.getByLabelText("Số PO - Hợp đồng")).toHaveValue("");
  });

  it("asks before leaving through a link while the invoice has lines", async () => {
    await setup();
    const link = document.createElement("a");
    link.href = "/sales/stores/wholesale";
    link.textContent = "Danh sách bán sỉ";
    document.body.appendChild(link);
    try {
      await userEvent.click(link);
      expect(await screen.findByText("Rời khỏi hóa đơn?")).toBeInTheDocument();
    } finally {
      link.remove();
    }
  });
});
