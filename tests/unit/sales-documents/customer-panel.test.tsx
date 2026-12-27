/**
 * Customer tab of SCR-031 (T-310): phone lookup (EP-019 then EP-021), quick create (EP-020), the clear
 * button, the unsaved-data block of Lưu and the walk-in sale (AC-021-67..-73). `fetch` is stubbed here
 * only (ADR-030 D-7); bodies follow customers-api v1 and retail-invoices-api v1.
 */
import React from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import userEvent from "@testing-library/user-event";
import { fireEvent, screen, waitFor } from "@testing-library/react";
import { renderWithProviders } from "../test-utils/render";
import { PosScreen } from "@/features/sales-documents/PosScreen";
import { RETAIL_POS_CHANNEL } from "@/features/retail-sales/retail-channel";

const TAY_SON = "0193b8a4-0000-7000-8000-000000000001";
const WATCH = "0193d000-0000-7000-8000-000000000011";
const ME = "0193a000-0000-7000-8000-000000000001";
const LAN_ID = "0193c1a0-7c1e-7a2b-9f00-1c2d3e4f5a6b";
const NEW_ID = "0193c1a0-7c1e-7a2b-9f00-1c2d3e4f5a99";
const PHONE = "0981615863";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
const problem = (status: number, extra: Record<string, unknown>) =>
  json({ type: "x", title: "problem", status, traceId: "t", ...extra }, status);

const detail = (over: Record<string, unknown> = {}) => ({
  id: LAN_ID,
  code: "KH00001",
  name: "Nguyễn Thị Lan",
  phone: PHONE,
  type: "retail",
  level: "Bạc",
  groupId: null,
  groupName: "Khách thân thiết",
  cardCode: "THE001",
  email: "lan@example.com",
  dateOfBirth: null,
  gender: null,
  province3: null,
  district3: null,
  ward3: null,
  province2: null,
  ward2: null,
  address: "12 Tây Sơn, Hà Nội",
  facebook: "fb.com/lan",
  referrerId: null,
  referrerCode: null,
  referrerName: null,
  salespersonId: null,
  salespersonName: null,
  companyName: null,
  taxCode: null,
  companyAddress: null,
  idCard: null,
  note: "Hay mua nước hoa",
  tags: ["VIP", "Quen"],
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

const listItem = (phone: string, id = LAN_ID) => ({
  id,
  code: "KH00001",
  name: "Nguyễn Thị Lan",
  phone,
  type: "retail",
  level: null,
  groupId: null,
  groupName: null,
  cardCode: null,
  totalAmount: 0,
  points: 0,
  purchaseCount: 0,
  totalQuantity: 0,
  purchaseCycleDays: 0,
  createdAt: "2026-01-01T00:00:00.000Z",
});

const page = (items: unknown[]) => ({ items, page: 1, pageSize: 5, totalCount: items.length });

const saved = {
  id: "0194a0c0-0000-7000-8000-000000002609",
  number: 2610,
  channel: "retail",
  status: "completed",
  depotId: TAY_SON,
  depotName: "Tây Sơn",
  createdAt: "2026-12-26T03:00:00.000Z",
  createdBy: { id: ME, username: "nghia" },
  salesperson: { id: ME, username: "nghia" },
  customer: null,
  labels: [],
  stockIssued: true,
  goodsAmount: 750000,
  lineDiscountTotal: 0,
  invoiceDiscountAmount: 0,
  discountTotal: 0,
  discountPercent: null,
  totalAmount: 750000,
  paymentMethod: "cash",
  paidAmount: 750000,
  note: null,
  cancelledAt: null,
  lines: [],
};

let customerSearch: (phone: string) => Promise<Response>;
let customerGet: () => Promise<Response>;
let customerPost: (body: Record<string, unknown>) => Promise<Response>;
let searches: string[];
let created: Record<string, unknown>[];
let invoices: Record<string, unknown>[];
let fetchMock: ReturnType<typeof vi.fn>;

beforeEach(() => {
  searches = [];
  created = [];
  invoices = [];
  customerSearch = async () => json(page([]));
  customerGet = async () => json(detail());
  customerPost = async () => json(detail({ id: NEW_ID, name: "Trần Văn Nam" }), 201);
  fetchMock = vi.fn(async (input: unknown, init?: RequestInit) => {
    const url = new URL(String(input), "http://x");
    const method = init?.method ?? "GET";
    if (url.pathname === "/api/v1/depots") {
      return json({ items: [{ id: TAY_SON, code: "TS", name: "Tây Sơn", type: "store" }] });
    }
    if (url.pathname === "/api/v1/users/me") return json({ id: ME, username: "nghia", role: "admin" });
    if (url.pathname === "/api/v1/users") return json({ items: [{ id: ME, username: "nghia" }] });
    if (url.pathname === "/api/v1/customer-groups") {
      return json({ items: [{ id: "g1", name: "Khách thân thiết", sourceNote: null }] });
    }
    if (url.pathname === "/api/v1/customers" && method === "GET") {
      const phone = url.searchParams.get("phone") ?? "";
      searches.push(phone);
      return customerSearch(phone);
    }
    if (url.pathname === "/api/v1/customers" && method === "POST") {
      const body = JSON.parse(String(init?.body)) as Record<string, unknown>;
      created.push(body);
      return customerPost(body);
    }
    if (url.pathname === `/api/v1/customers/${LAN_ID}` && method === "GET") return customerGet();
    if (url.pathname === "/api/v1/sales/products") {
      return json({
        depotId: TAY_SON,
        items: [
          {
            id: WATCH,
            code: "SP00011",
            barcode: null,
            name: "Valentino Uomo Born in Roma",
            imageFileId: null,
            imageUrl: null,
            productType: "standard",
            sellable: true,
            unsupportedReason: null,
            sellPrice: 750000,
            saleVatRate: null,
            stockTracked: true,
            qtyAvailable: 10,
          },
        ],
      });
    }
    if (url.pathname === "/api/v1/sales/stock-availability") {
      return json({
        depotId: TAY_SON,
        items: url.searchParams.getAll("productId").map((productId) => ({ productId, stockTracked: true, qtyAvailable: 10 })),
      });
    }
    if (url.pathname === "/api/v1/sales-invoices" && method === "POST") {
      invoices.push(JSON.parse(String(init?.body)) as Record<string, unknown>);
      return json(saved, 201);
    }
    return json({ title: "not found", status: 404 }, 404);
  });
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => vi.unstubAllGlobals());

const phoneField = () => screen.getByLabelText("Số điện thoại (F4)");
const save = () => screen.getByRole("button", { name: "Lưu (F9)" });
const saveCustomer = () => screen.getByRole("button", { name: "Lưu khách hàng" });

async function open() {
  renderWithProviders(<PosScreen config={RETAIL_POS_CHANNEL} />);
  await screen.findByRole("option", { name: "Tây Sơn" });
  await userEvent.selectOptions(screen.getByLabelText("Cửa hàng bán"), "Tây Sơn");
}

/** One product in the invoice, ready to save. */
async function openWithLine() {
  await open();
  await userEvent.type(screen.getByRole("combobox", { name: "(F3) Tìm sản phẩm" }), "val");
  await userEvent.click(await screen.findByRole("option", { name: /Valentino/ }));
  await waitFor(() => expect(save()).toBeEnabled());
  await waitFor(() => expect(screen.getByLabelText("NV Bán hàng")).toHaveValue(ME));
  await userEvent.click(screen.getByRole("button", { name: "Điền đủ Tổng thanh toán" }));
}

describe("the tab (AC-021-73)", () => {
  it("shows Nguồn khách hàng disabled with Chưa hỗ trợ and Cấp độ read-only", async () => {
    await open();
    const source = screen.getByLabelText("Nguồn khách hàng");
    expect(source).toBeDisabled();
    expect(source).toHaveValue("Chưa hỗ trợ");
    expect(screen.getByLabelText("Cấp độ khách hàng")).toHaveAttribute("readonly");
    expect(screen.getByText("Chưa chọn khách hàng")).toBeInTheDocument();
  });

  it("F4 focuses Số điện thoại", async () => {
    await open();
    fireEvent.keyDown(window, { key: "F4" });
    expect(phoneField()).toHaveFocus();
  });
});

describe("phone check (AC-021-69)", () => {
  it.each(["12345", "1981615863", "098161586"])("%s shows a field error on blur and sends no request", async (bad) => {
    await open();
    await userEvent.type(phoneField(), bad);
    await userEvent.tab();
    expect(await screen.findByText("Số điện thoại phải là 10 chữ số bắt đầu bằng 0.")).toBeInTheDocument();
    expect(phoneField()).toHaveAttribute("aria-invalid", "true");
    expect(searches).toEqual([]);
  });

  it("keeps digits only", async () => {
    await open();
    await userEvent.type(phoneField(), "09a8-1");
    expect(phoneField()).toHaveValue("0981");
  });
});

describe("load by phone (AC-021-68)", () => {
  it("looks the phone up, loads the customer read-only and links the invoice", async () => {
    customerSearch = async (phone) => json(page([listItem("0981615000", "other"), listItem(phone)]));
    await openWithLine();
    await userEvent.type(phoneField(), PHONE);
    await userEvent.tab();

    expect(await screen.findByText("Nguyễn Thị Lan")).toBeInTheDocument();
    expect(searches).toEqual([PHONE]); // exact match only, asked once (the blur does not repeat it)
    for (const text of ["THE001", "Khách thân thiết", "VIP, Quen", "12 Tây Sơn, Hà Nội", "lan@example.com", "fb.com/lan", "Hay mua nước hoa"]) {
      expect(screen.getByText(text)).toBeInTheDocument();
    }
    expect(screen.getByLabelText("Cấp độ khách hàng")).toHaveValue("Bạc");
    expect(phoneField()).toHaveAttribute("readonly");
    expect(phoneField()).toHaveValue(PHONE);
    expect(screen.queryByRole("button", { name: "Lưu khách hàng" })).not.toBeInTheDocument();

    await userEvent.click(save());
    await waitFor(() => expect(invoices).toHaveLength(1));
    expect(invoices[0].customerId).toBe(LAN_ID);
  });

  it("does not load a customer whose phone only contains the number", async () => {
    customerSearch = async () => json(page([listItem("0981615863" + "1")]));
    await open();
    await userEvent.type(phoneField(), PHONE);
    expect(await screen.findByText(/Chưa có khách hàng với số này/)).toBeInTheDocument();
    expect(screen.queryByText("Nguyễn Thị Lan")).not.toBeInTheDocument();
  });

  it("offers a retry when the lookup fails and loads on the retry", async () => {
    customerSearch = async () => json({ title: "Server error", status: 500, traceId: "t" }, 500);
    await open();
    await userEvent.type(phoneField(), PHONE);
    expect(await screen.findByText("Không tìm được khách hàng.")).toBeInTheDocument();
    customerSearch = async (phone) => json(page([listItem(phone)]));
    await userEvent.click(screen.getByRole("button", { name: "Thử lại" }));
    expect(await screen.findByText("Nguyễn Thị Lan")).toBeInTheDocument();
  });
});

describe("quick create (AC-021-70)", () => {
  it("creates the customer with the REQ-017 body, links it and shows it read-only", async () => {
    await openWithLine();
    await userEvent.type(phoneField(), "0912345678");
    await screen.findByText(/Chưa có khách hàng với số này/);
    await userEvent.type(screen.getByLabelText(/^Họ và tên/), "  Trần Văn Nam ");
    await userEvent.type(screen.getByLabelText("Email"), "nam@example.com");
    await userEvent.type(screen.getByLabelText("Nhãn"), "VIP, VIP, Mới");
    await userEvent.click(saveCustomer());

    await waitFor(() => expect(created).toHaveLength(1));
    expect(created[0]).toMatchObject({
      type: "retail",
      name: "Trần Văn Nam",
      phone: "0912345678",
      email: "nam@example.com",
      cardCode: null,
      groupId: null,
      tags: ["VIP", "Mới"],
    });
    expect(await screen.findByText("Trần Văn Nam")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Lưu khách hàng" })).not.toBeInTheDocument();

    await userEvent.click(save());
    await waitFor(() => expect(invoices).toHaveLength(1));
    expect(invoices[0].customerId).toBe(NEW_ID);
  });

  it("requires a name and a valid phone and sends nothing", async () => {
    await open();
    await userEvent.click(saveCustomer());
    expect(await screen.findByText("Họ và tên là bắt buộc (1-200 ký tự).")).toBeInTheDocument();
    expect(screen.getByText("Số điện thoại phải là 10 chữ số bắt đầu bằng 0.")).toBeInTheDocument();
    expect(created).toHaveLength(0);
  });

  it("checks the email shape", async () => {
    await open();
    await userEvent.type(phoneField(), "0912345678");
    await userEvent.type(screen.getByLabelText(/^Họ và tên/), "Nam");
    await userEvent.type(screen.getByLabelText("Email"), "khong-hop-le");
    await userEvent.click(saveCustomer());
    expect(await screen.findByText("Email không hợp lệ.")).toBeInTheDocument();
    expect(created).toHaveLength(0);
  });

  it("keeps the typed data and shows a message when the save fails", async () => {
    customerPost = async () => json({ title: "Server error", status: 500, traceId: "t" }, 500);
    await open();
    await userEvent.type(phoneField(), "0912345678");
    await userEvent.type(screen.getByLabelText(/^Họ và tên/), "Nam");
    await userEvent.click(saveCustomer());
    expect(await screen.findByText("Không lưu được khách hàng. Dữ liệu đã nhập được giữ lại.")).toBeInTheDocument();
    expect(screen.getByLabelText(/^Họ và tên/)).toHaveValue("Nam");
    expect(saveCustomer()).toBeEnabled();
  });
});

describe("duplicate phone (AC-021-71)", () => {
  it("says the phone exists, creates no duplicate and loads the existing customer on request", async () => {
    customerPost = async () =>
      problem(409, { title: "Conflict", errors: { phone: ["Số điện thoại đã được sử dụng."] } });
    await open();
    await userEvent.type(phoneField(), PHONE);
    await screen.findByText(/Chưa có khách hàng với số này/); // the lookup found no one (race: added by another till)
    await userEvent.type(screen.getByLabelText(/^Họ và tên/), "Nam");
    await userEvent.click(saveCustomer());

    expect(await screen.findByText("Số điện thoại đã được sử dụng.")).toBeInTheDocument();
    expect(created).toHaveLength(1);
    expect(screen.queryByText("Nguyễn Thị Lan")).not.toBeInTheDocument();

    customerSearch = async (phone) => json(page([listItem(phone)]));
    await userEvent.click(screen.getByRole("button", { name: "Tải khách hàng đã có" }));
    expect(await screen.findByText("Nguyễn Thị Lan")).toBeInTheDocument();
    expect(created).toHaveLength(1);
  });
});

describe("unsaved customer data (AC-021-72)", () => {
  it.each([
    ["a typed name", async () => userEvent.type(screen.getByLabelText(/^Họ và tên/), "Nam")],
    ["a typed phone", async () => userEvent.type(phoneField(), "0912345678")],
  ])("%s refuses Lưu, stores nothing and keeps the invoice", async (_n, type) => {
    await openWithLine();
    await type();
    await userEvent.click(save());
    expect(await screen.findByText("Hãy lưu khách hàng hoặc xóa thông tin khách hàng")).toBeInTheDocument();
    expect(invoices).toHaveLength(0);
    expect(screen.getByText("SP00011")).toBeInTheDocument();
    expect(phoneField()).toHaveFocus();
  });

  it("F9 is refused the same way", async () => {
    await openWithLine();
    await userEvent.type(screen.getByLabelText(/^Họ và tên/), "Nam");
    fireEvent.keyDown(window, { key: "F9" });
    expect(await screen.findByText("Hãy lưu khách hàng hoặc xóa thông tin khách hàng")).toBeInTheDocument();
    expect(invoices).toHaveLength(0);
  });

  it("the clear button removes the typed data and Lưu sends a walk-in sale", async () => {
    await openWithLine();
    await userEvent.type(screen.getByLabelText(/^Họ và tên/), "Nam");
    await userEvent.click(save());
    await screen.findByText("Hãy lưu khách hàng hoặc xóa thông tin khách hàng");
    await userEvent.click(screen.getByRole("button", { name: "Xóa thông tin khách hàng" }));
    expect(screen.queryByText("Hãy lưu khách hàng hoặc xóa thông tin khách hàng")).not.toBeInTheDocument();
    expect(screen.getByLabelText(/^Họ và tên/)).toHaveValue("");
    await userEvent.click(save());
    await waitFor(() => expect(invoices).toHaveLength(1));
    expect(invoices[0].customerId).toBeNull();
  });
});

describe("clear and walk-in (AC-021-67)", () => {
  it("the clear button unlinks a loaded customer", async () => {
    customerSearch = async (phone) => json(page([listItem(phone)]));
    await openWithLine();
    await userEvent.type(phoneField(), PHONE);
    await screen.findByText("Nguyễn Thị Lan");
    await userEvent.click(screen.getByRole("button", { name: "Xóa thông tin khách hàng" }));
    expect(screen.queryByText("Nguyễn Thị Lan")).not.toBeInTheDocument();
    expect(phoneField()).toHaveValue("");
    expect(phoneField()).not.toHaveAttribute("readonly");
    await userEvent.click(save());
    await waitFor(() => expect(invoices).toHaveLength(1));
    expect(invoices[0].customerId).toBeNull();
  });

  it("with no customer data the invoice is saved as a walk-in sale (customerId null)", async () => {
    await openWithLine();
    await userEvent.click(save());
    expect(await screen.findByText("Đã lưu hóa đơn số 2610.")).toBeInTheDocument();
    expect(invoices[0].customerId).toBeNull();
    expect(searches).toEqual([]);
  });

  it("a new invoice after a save starts with no customer", async () => {
    customerSearch = async (phone) => json(page([listItem(phone)]));
    await openWithLine();
    await userEvent.type(phoneField(), PHONE);
    await screen.findByText("Nguyễn Thị Lan");
    await userEvent.click(save());
    await screen.findByText("Đã lưu hóa đơn số 2610.");
    expect(screen.queryByText("Nguyễn Thị Lan")).not.toBeInTheDocument();
    expect(phoneField()).toHaveValue("");
  });
});
