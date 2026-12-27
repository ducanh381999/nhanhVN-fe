/**
 * PosScreen amounts and save (T-309): editing the lines, the live totals, payment, Lưu (F9) through
 * EP-058 with `requestId`, the refusals and the keyboard (AC-021-48..-66, -74..-84, -87, -97, -98).
 * `fetch` is stubbed here only (ADR-030 D-7); bodies follow the retail-invoices contract.
 */
import React from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import userEvent from "@testing-library/user-event";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { renderWithProviders } from "../test-utils/render";
import { PosScreen } from "@/features/sales-documents/PosScreen";
import { RETAIL_POS_CHANNEL } from "@/features/retail-sales/retail-channel";
import type { SalesProduct } from "@/features/sales-documents/pos-api";

const TAY_SON = "0193b8a4-0000-7000-8000-000000000001";
const WATCH = "0193d000-0000-7000-8000-000000000011";
const ME = "0193a000-0000-7000-8000-000000000001";
const LAN = "0193a000-0000-7000-8000-000000000002";

const CONFIG = RETAIL_POS_CHANNEL;

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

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
  sellPrice: 750000,
  wholesalePrice: null,
  saleVatRate: null,
  stockTracked: true,
  qtyAvailable: stock,
});

const saved = (number: number) => ({
  id: "0194a0c0-0000-7000-8000-000000002609",
  number,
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
});

let stock = 10;
let stockFails = false;
interface SaveBody {
  requestId: string;
  customerPaid: number;
  expectedTotalAmount: number;
  salespersonUserId: string;
  invoiceDiscount: unknown;
  note: string | null;
  lines: { vatRate: number | null; discount: unknown }[];
}
let post: (body: SaveBody) => Promise<Response>;
let posts: SaveBody[];
let fetchMock: ReturnType<typeof vi.fn>;
const stockCalls = () =>
  fetchMock.mock.calls.filter(([u]) => new URL(String(u), "http://x").pathname === "/api/v1/sales/stock-availability");

beforeEach(() => {
  stock = 10;
  stockFails = false;
  posts = [];
  post = async () => json(saved(2610), 201);
  fetchMock = vi.fn(async (input: unknown, init?: RequestInit) => {
    const url = new URL(String(input), "http://x");
    if (url.pathname === "/api/v1/depots") {
      return json({ items: [{ id: TAY_SON, code: "TS", name: "Tây Sơn", type: "store" }] });
    }
    if (url.pathname === "/api/v1/users/me") return json({ id: ME, username: "nghia", role: "admin" });
    if (url.pathname === "/api/v1/users") {
      return json({
        items: [
          { id: LAN, username: "lan" },
          { id: ME, username: "nghia" },
        ],
      });
    }
    if (url.pathname === "/api/v1/sales/products") {
      return json({ depotId: TAY_SON, items: [product()] });
    }
    if (url.pathname === "/api/v1/sales/stock-availability") {
      if (stockFails) return json({ title: "Server error", status: 500 }, 500);
      return json({
        depotId: TAY_SON,
        items: url.searchParams
          .getAll("productId")
          .map((productId) => ({ productId, stockTracked: true, qtyAvailable: stock })),
      });
    }
    if (url.pathname === "/api/v1/sales-invoices" && init?.method === "POST") {
      const body = JSON.parse(String(init.body)) as SaveBody;
      posts.push(body);
      return post(body);
    }
    return json({ title: "not found", status: 404 }, 404);
  });
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => vi.unstubAllGlobals());

const problem = (status: number, extra: Record<string, unknown>) =>
  json({ type: "x", title: "problem", status, traceId: "t", ...extra }, status);

async function setup() {
  renderWithProviders(<PosScreen config={CONFIG} />);
  await screen.findByRole("option", { name: "Tây Sơn" });
  await userEvent.selectOptions(screen.getByLabelText("Cửa hàng bán"), "Tây Sơn");
  await userEvent.type(screen.getByRole("combobox", { name: "(F3) Tìm sản phẩm" }), "val");
  await userEvent.click(await screen.findByRole("option", { name: /Valentino/ }));
  await waitFor(() => expect(cell(5)).toHaveTextContent("10"));
  await waitFor(() => expect(screen.getByLabelText("NV Bán hàng")).toHaveValue(ME));
}

const row = () => screen.getByText("SP00011").closest("tr")!;
const cell = (i: number) => within(row()).getAllByRole("cell")[i];
const total = () => screen.getByText("Tổng thanh toán", { selector: "dt" }).closest("div")!.querySelector("dd")!;
const subtotal = () => screen.getByText("Tổng tiền", { selector: "dt" }).closest("div")!.querySelector("dd")!;
const save = () => screen.getByRole("button", { name: "Lưu (F9)" });

/** Opens a grid field, replaces its text and applies it with Enter. */
async function edit(buttonName: string | RegExp, inputName: string, value: string) {
  await userEvent.click(screen.getByRole("button", { name: buttonName }));
  const input = screen.getByRole("textbox", { name: inputName });
  await userEvent.clear(input);
  if (value !== "") await userEvent.type(input, value);
  await userEvent.keyboard("{Enter}");
}
const editPrice = (v: string) => edit("Giá bán SP00011", "Giá bán SP00011", v);
const editQty = (v: string) => edit("Số lượng SP00011", "Số lượng SP00011", v);

async function editDiscount(v: string, type: "%" | "đ") {
  await userEvent.click(screen.getByRole("button", { name: /^Chiết khấu dòng SP00011/ }));
  await userEvent.selectOptions(screen.getByRole("combobox", { name: "Loại chiết khấu SP00011" }), type);
  const input = screen.getByRole("textbox", { name: "Chiết khấu dòng SP00011" });
  await userEvent.clear(input);
  if (v !== "") await userEvent.type(input, v);
  await userEvent.keyboard("{Enter}");
}

const fillPaid = () => userEvent.click(screen.getByRole("button", { name: "Điền đủ Tổng thanh toán" }));

describe("channel of the request", () => {
  it("the retail setting carries the channel and the saved body contains it", async () => {
    expect(RETAIL_POS_CHANNEL.channel).toBe("retail");
    await setup();
    await fillPaid();
    await userEvent.click(save());
    await waitFor(() => expect(posts).toHaveLength(1));
    expect(posts[0]).toMatchObject({ channel: "retail" });
  });
});

describe("price (AC-021-48)", () => {
  it("sets the price and recalculates Tiền hàng; 0 is accepted", async () => {
    await setup();
    await editPrice("700000");
    expect(cell(2)).toHaveTextContent("700.000");
    expect(cell(6)).toHaveTextContent("700.000");
    expect(total()).toHaveTextContent("700.000");
    await editPrice("0");
    expect(cell(2)).toHaveTextContent("0");
    expect(total()).toHaveTextContent("0");
  });

  it.each(["-1", "10.5", "abc"])("shows a field error for %s and keeps the previous value", async (bad) => {
    await setup();
    await editPrice(bad);
    expect(within(row()).getByRole("alert")).toHaveTextContent("Giá bán phải là số nguyên không âm.");
    expect(cell(2)).toHaveTextContent("750.000");
    expect(total()).toHaveTextContent("750.000");
  });

  it("Esc leaves the price as it was", async () => {
    await setup();
    await userEvent.click(screen.getByRole("button", { name: "Giá bán SP00011" }));
    await userEvent.type(screen.getByRole("textbox", { name: "Giá bán SP00011" }), "9{Escape}");
    expect(cell(2)).toHaveTextContent("750.000");
  });
});

describe("VAT (AC-021-49)", () => {
  it("offers the empty value, 0%, 5%, 8% and 10% and changes no amount", async () => {
    await setup();
    const vat = within(row()).getByRole("combobox", { name: "VAT SP00011" });
    expect(within(vat).getAllByRole("option").map((o) => o.textContent)).toEqual(["—", "0%", "5%", "8%", "10%"]);
    await userEvent.selectOptions(vat, "8%");
    expect(vat).toHaveValue("8");
    expect(total()).toHaveTextContent("750.000");
  });

  it("is stored on the line in the save request", async () => {
    await setup();
    await userEvent.selectOptions(within(row()).getByRole("combobox", { name: "VAT SP00011" }), "8%");
    await fillPaid();
    await userEvent.click(save());
    await waitFor(() => expect(posts).toHaveLength(1));
    expect(posts[0].lines[0].vatRate).toBe(8);
  });
});

describe("quantity (AC-021-50)", () => {
  it.each(["0", "-1", "1.5", "abc", "1000000"])("shows a field error for %s and keeps the quantity", async (bad) => {
    await setup();
    await editQty(bad);
    expect(within(row()).getByRole("alert")).toHaveTextContent("Số lượng phải là số nguyên từ 1 đến 999.999.");
    expect(cell(4)).toHaveTextContent("1");
    expect(total()).toHaveTextContent("750.000");
  });

  it.each(["1", "999999"])("accepts %s", async (ok) => {
    await setup();
    await editQty("3");
    await editQty(ok);
    expect(cell(4)).toHaveTextContent(ok === "1" ? "1" : "999.999");
    expect(within(row()).queryByRole("alert")).not.toBeInTheDocument();
  });

  it("recalculates Tiền hàng for price x quantity", async () => {
    await setup();
    await editPrice("1270000");
    await editQty("3");
    expect(cell(6)).toHaveTextContent("3.810.000");
  });
});

describe("line discount (AC-021-52..-54)", () => {
  it("10% of 750.000 gives 75.000 and Thành tiền 675.000", async () => {
    await setup();
    await editDiscount("10", "%");
    expect(cell(8)).toHaveTextContent("10%");
    expect(cell(7)).toHaveTextContent("675.000");
    expect(total()).toHaveTextContent("675.000");
  });

  it("an amount of 250.000 gives Thành tiền 500.000", async () => {
    await setup();
    await editDiscount("250000", "đ");
    expect(cell(7)).toHaveTextContent("500.000");
  });

  it("accepts 100% and an amount equal to Tiền hàng", async () => {
    await setup();
    await editDiscount("100", "%");
    expect(cell(7)).toHaveTextContent("0");
    await editDiscount("750000", "đ");
    expect(cell(7)).toHaveTextContent("0");
    expect(within(row()).queryByRole("alert")).not.toBeInTheDocument();
  });

  it.each([
    ["101", "%"],
    ["-5", "%"],
    ["750001", "đ"],
  ] as const)("refuses %s%s and does not apply it", async (v, type) => {
    await setup();
    await editDiscount(v, type);
    expect(within(row()).getByRole("alert")).toBeInTheDocument();
    expect(cell(8)).toHaveTextContent("—");
    expect(cell(7)).toHaveTextContent("750.000");
  });

  it("rounds half away from zero (AC-021-54)", async () => {
    await setup();
    await editPrice("999");
    await editDiscount("10", "%");
    expect(cell(7)).toHaveTextContent("899");
  });

  it("empty removes the discount", async () => {
    await setup();
    await editDiscount("10", "%");
    await editDiscount("", "%");
    expect(cell(8)).toHaveTextContent("—");
    expect(cell(7)).toHaveTextContent("750.000");
  });
});

describe("totals (AC-021-55, -59, -60)", () => {
  it("an invoice discount changes Tổng thanh toán and the share of the line shows", async () => {
    await setup();
    await userEvent.type(screen.getByLabelText("Chiết khấu (F6)"), "10");
    expect(subtotal()).toHaveTextContent("750.000");
    expect(total()).toHaveTextContent("675.000");
    expect(cell(9)).toHaveTextContent("675.000");
    expect(cell(9)).toHaveTextContent("-75.000");
  });

  it("deleting the line brings every total to 0", async () => {
    await setup();
    await userEvent.click(screen.getByRole("checkbox", { name: "Chọn dòng SP00011" }));
    await userEvent.click(screen.getByRole("button", { name: "Xóa dòng đã chọn" }));
    expect(subtotal()).toHaveTextContent("0");
    expect(total()).toHaveTextContent("0");
  });
});

describe("saving (AC-021-66, -74, -76)", () => {
  it("sends the contract body, shows the number and opens a new empty invoice", async () => {
    await setup();
    await editQty("2");
    await userEvent.type(screen.getByLabelText("Ghi chú"), "  giao nhanh ");
    await fillPaid();
    await userEvent.click(save());

    expect(await screen.findByText("Đã lưu hóa đơn số 2610.")).toBeInTheDocument();
    expect(posts).toHaveLength(1);
    const body = posts[0];
    expect(body.requestId).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/);
    expect(body).toMatchObject({
      channel: "retail",
      depotId: TAY_SON,
      customerId: null,
      salespersonUserId: ME,
      paymentMethod: "cash",
      customerPaid: 1_500_000,
      invoiceDiscount: null,
      note: "giao nhanh",
      expectedTotalAmount: 1_500_000,
      lines: [{ productId: WATCH, quantity: 2, unitPrice: 750000, vatRate: null, discount: null }],
    });
    // A new empty invoice that keeps the store and the salesperson.
    expect(screen.getByText("Chưa có sản phẩm")).toBeInTheDocument();
    expect(screen.getByLabelText("Ghi chú")).toHaveValue("");
    expect(screen.getByLabelText("NV Bán hàng")).toHaveValue(ME);
    expect(screen.getByLabelText("Cửa hàng bán")).toHaveValue(TAY_SON);
  });

  it("sends the discounts and the chosen salesperson", async () => {
    await setup();
    await editDiscount("10", "%");
    await userEvent.type(screen.getByLabelText("Chiết khấu (F6)"), "5");
    await userEvent.selectOptions(screen.getByLabelText("NV Bán hàng"), "lan");
    await fillPaid();
    await userEvent.click(save());
    await waitFor(() => expect(posts).toHaveLength(1));
    expect(posts[0].salespersonUserId).toBe(LAN);
    expect(posts[0].invoiceDiscount).toEqual({ type: "percent", value: 5 });
    expect(posts[0].lines[0].discount).toEqual({ type: "percent", value: 10 });
    expect(posts[0].expectedTotalAmount).toBe(641_250); // 675.000 less 5%
  });

  it("a new invoice gets a new requestId after a success", async () => {
    await setup();
    await fillPaid();
    await userEvent.click(save());
    await screen.findByText("Đã lưu hóa đơn số 2610.");
    await userEvent.type(screen.getByRole("combobox", { name: "(F3) Tìm sản phẩm" }), "val");
    await userEvent.click(await screen.findByRole("option", { name: /Valentino/ }));
    await waitFor(() => expect(cell(5)).toHaveTextContent("10"));
    await fillPaid();
    await userEvent.click(save());
    await waitFor(() => expect(posts).toHaveLength(2));
    expect(posts[1].requestId).not.toBe(posts[0].requestId);
  });
});

describe("no lines (AC-021-75)", () => {
  it("says the invoice is empty and sends nothing", async () => {
    renderWithProviders(<PosScreen config={CONFIG} />);
    await screen.findByRole("option", { name: "Tây Sơn" });
    await userEvent.selectOptions(screen.getByLabelText("Cửa hàng bán"), "Tây Sơn");
    await userEvent.click(save());
    expect(await screen.findByText("Hóa đơn chưa có sản phẩm", { selector: "p" })).toBeInTheDocument();
    expect(posts).toHaveLength(0);
  });
});

describe("payment (AC-021-62..-65)", () => {
  it("cash below the total shows a field error and sends nothing (AC-021-63)", async () => {
    await setup();
    await userEvent.type(screen.getByLabelText("Khách thanh toán (F8)"), "749999");
    await userEvent.click(save());
    expect(await screen.findByText("Khách thanh toán chưa đủ")).toBeInTheDocument();
    expect(posts).toHaveLength(0);
  });

  it("cash left empty is refused too", async () => {
    await setup();
    await userEvent.click(save());
    expect(await screen.findByText("Khách thanh toán chưa đủ")).toBeInTheDocument();
    expect(posts).toHaveLength(0);
  });

  it("cash above the total is saved with the change not stored (AC-021-66)", async () => {
    await setup();
    await userEvent.type(screen.getByLabelText("Khách thanh toán (F8)"), "1000000");
    expect(screen.getByText("Tiền thừa").closest("div")!.querySelector("dd")).toHaveTextContent("250.000");
    await userEvent.click(save());
    await waitFor(() => expect(posts).toHaveLength(1));
    expect(posts[0].customerPaid).toBe(1_000_000);
    expect(posts[0].expectedTotalAmount).toBe(750_000);
  });

  it.each(["Chuyển khoản", "Quẹt thẻ", "Khác"])("%s above the total is refused, the exact amount saved (AC-021-64)", async (method) => {
    await setup();
    await userEvent.click(screen.getByRole("radio", { name: method }));
    await userEvent.type(screen.getByLabelText("Khách thanh toán (F8)"), "800000");
    await userEvent.click(save());
    expect(await screen.findByText("Khách thanh toán phải bằng Tổng thanh toán.")).toBeInTheDocument();
    expect(posts).toHaveLength(0);

    await fillPaid();
    await userEvent.click(save());
    await waitFor(() => expect(posts).toHaveLength(1));
    expect(posts[0].customerPaid).toBe(750_000);
  });

  it("a non-cash method with an empty field sends the total", async () => {
    await setup();
    await userEvent.click(screen.getByRole("radio", { name: "Chuyển khoản" }));
    await userEvent.click(save());
    await waitFor(() => expect(posts).toHaveLength(1));
    expect(posts[0]).toMatchObject({ paymentMethod: "bankTransfer", customerPaid: 750_000 });
  });
});

describe("note (AC-021-80)", () => {
  it("refuses 501 characters and accepts 500", async () => {
    await setup();
    await fillPaid();
    fireEvent.change(screen.getByLabelText("Ghi chú"), { target: { value: "a".repeat(501) } });
    await userEvent.click(save());
    expect(await screen.findByText("Ghi chú tối đa 500 ký tự.")).toBeInTheDocument();
    expect(posts).toHaveLength(0);

    fireEvent.change(screen.getByLabelText("Ghi chú"), { target: { value: "a".repeat(500) } });
    await userEvent.click(save());
    await waitFor(() => expect(posts).toHaveLength(1));
    expect(posts[0].note).toHaveLength(500);
  });
});

describe("one request for a double press (AC-021-78)", () => {
  it("F9 twice and a click while pending send one request and disable Lưu", async () => {
    let release!: () => void;
    const gate = new Promise<void>((r) => {
      release = r;
    });
    post = async () => {
      await gate;
      return json(saved(2610), 201);
    };
    await setup();
    await fillPaid();
    fireEvent.keyDown(window, { key: "F9" });
    fireEvent.keyDown(window, { key: "F9" });
    await waitFor(() => expect(save()).toBeDisabled());
    await userEvent.click(save());
    expect(posts).toHaveLength(1);
    release();
    expect(await screen.findByText("Đã lưu hóa đơn số 2610.")).toBeInTheDocument();
    expect(posts).toHaveLength(1);
  });
});

describe("stock (AC-021-87, -97, -98)", () => {
  it("marks a line above Số tồn and keeps Lưu off (AC-021-87)", async () => {
    await setup();
    await editQty("11");
    expect(within(cell(5)).getByText("Vượt tồn kho")).toBeInTheDocument();
    expect(save()).toBeDisabled();
    expect(screen.getByText("Vượt tồn kho", { selector: "p" })).toBeInTheDocument();
    await editQty("10");
    expect(save()).toBeEnabled();
  });

  it("keeps Lưu off with no store", async () => {
    renderWithProviders(<PosScreen config={CONFIG} />);
    await screen.findByRole("option", { name: "Tây Sơn" });
    expect(save()).toBeDisabled();
    expect(screen.getByText("Chọn cửa hàng bán trước khi lưu.")).toBeInTheDocument();
  });

  it("keeps Lưu off while a Số tồn is not known and turns it on when it is", async () => {
    post = async () =>
      problem(422, {
        code: "stockInsufficient",
        detail: "Không đủ tồn kho: Valentino Uomo Born in Roma.",
        stockErrors: [{ productId: WATCH, productName: "Valentino Uomo Born in Roma", requested: 1, available: 5 }],
      });
    await setup();
    await fillPaid();
    stockFails = true;
    await userEvent.click(save());
    expect(await screen.findByText("Không tải được số tồn.")).toBeInTheDocument();
    expect(save()).toBeDisabled();
    expect(screen.getByText("Đang kiểm tra số tồn, chưa thể lưu.")).toBeInTheDocument();

    stockFails = false;
    await userEvent.click(screen.getAllByRole("button", { name: "Thử lại" })[0]);
    await waitFor(() => expect(save()).toBeEnabled());
  });

  it("a 422 stockInsufficient keeps the data, marks the line and a retry with the same requestId saves", async () => {
    post = async () => {
      stock = 0; // another sale took the last unit
      return problem(422, {
        code: "stockInsufficient",
        detail: "Không đủ tồn kho: Valentino Uomo Born in Roma.",
        stockErrors: [{ productId: WATCH, productName: "Valentino Uomo Born in Roma", requested: 1, available: 0 }],
      });
    };
    await setup();
    await userEvent.type(screen.getByLabelText("Ghi chú"), "giữ lại");
    await fillPaid();
    await userEvent.click(save());

    expect(await screen.findByText("Không đủ tồn kho: Valentino Uomo Born in Roma.")).toBeInTheDocument();
    await waitFor(() => expect(within(cell(5)).getByText("Vượt tồn kho")).toBeInTheDocument());
    expect(stockCalls().length).toBeGreaterThanOrEqual(1); // EP-060 refreshed Số tồn
    expect(screen.getByLabelText("Ghi chú")).toHaveValue("giữ lại");
    expect(screen.getByLabelText("Khách thanh toán (F8)")).toHaveValue("750.000");
    expect(save()).toBeDisabled();

    // Stock is back; the user asks again and saves the same invoice.
    stock = 10;
    post = async () => json(saved(2611), 201);
    await userEvent.click(screen.getByRole("button", { name: "Kiểm tra lại số tồn" }));
    await waitFor(() => expect(save()).toBeEnabled());
    await userEvent.click(save());
    expect(await screen.findByText("Đã lưu hóa đơn số 2611.")).toBeInTheDocument();
    expect(posts).toHaveLength(2);
    expect(posts[1].requestId).toBe(posts[0].requestId);
  });
});

describe("other refusals and failures (AC-021-77, -84)", () => {
  it("a totalMismatch shows the message and keeps the data", async () => {
    post = async () =>
      problem(422, {
        code: "totalMismatch",
        detail: "Tổng tiền đã thay đổi, vui lòng kiểm tra lại.",
        expectedTotalAmount: 750000,
        computedTotalAmount: 700000,
      });
    await setup();
    await fillPaid();
    await userEvent.click(save());
    expect(await screen.findByText("Tổng tiền đã thay đổi, vui lòng kiểm tra lại.")).toBeInTheDocument();
    expect(screen.getByText("SP00011")).toBeInTheDocument();
    expect(save()).toBeEnabled();
  });

  it("a network failure shows a retry; the retry reuses the requestId and saves", async () => {
    post = async () => {
      throw new TypeError("Failed to fetch");
    };
    await setup();
    await fillPaid();
    await userEvent.click(save());
    expect(await screen.findByText(/Không thể kết nối đến máy chủ/)).toBeInTheDocument();
    expect(screen.getByText("SP00011")).toBeInTheDocument();
    post = async () => json(saved(2612), 201);
    await userEvent.click(screen.getByRole("button", { name: "Thử lại" }));
    expect(await screen.findByText("Đã lưu hóa đơn số 2612.")).toBeInTheDocument();
    expect(posts).toHaveLength(2);
    expect(posts[1].requestId).toBe(posts[0].requestId);
  });

  it("a server error shows a retry and keeps the data", async () => {
    post = async () => json({ title: "Server error", status: 500, traceId: "t" }, 500);
    await setup();
    await fillPaid();
    await userEvent.click(save());
    expect(await screen.findByText("Không lưu được hóa đơn. Dữ liệu đã nhập được giữ lại.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Thử lại" })).toBeInTheDocument();
    expect(screen.getByText("SP00011")).toBeInTheDocument();
  });

  it("maps 400 field errors to the fields and to the line", async () => {
    post = async () =>
      problem(400, {
        errors: {
          customerPaid: ["Khách thanh toán chưa đủ"],
          "lines[0].quantity": ["'quantity' must be between 1 and 999999."],
        },
      });
    await setup();
    await fillPaid();
    await userEvent.click(save());
    expect(await screen.findByText("Khách thanh toán chưa đủ")).toBeInTheDocument();
    expect(within(row()).getByText("'quantity' must be between 1 and 999999.")).toBeInTheDocument();
    expect(screen.getByText("SP00011")).toBeInTheDocument();
  });

  it("changing the content after a failure uses a new requestId", async () => {
    post = async () => json({ title: "Server error", status: 500, traceId: "t" }, 500);
    await setup();
    await fillPaid();
    await userEvent.click(save());
    await screen.findByText("Không lưu được hóa đơn. Dữ liệu đã nhập được giữ lại.");
    await editQty("2");
    await fillPaid();
    await userEvent.click(save());
    await waitFor(() => expect(posts).toHaveLength(2));
    expect(posts[1].requestId).not.toBe(posts[0].requestId);
  });
});

describe("hotkeys on the screen (AC-021-82)", () => {
  it("F3 focuses the search, F6 the invoice discount, F8 fills and focuses Khách thanh toán", async () => {
    await setup();
    fireEvent.keyDown(window, { key: "F3" });
    expect(screen.getByRole("combobox", { name: "(F3) Tìm sản phẩm" })).toHaveFocus();
    fireEvent.keyDown(window, { key: "F6" });
    expect(screen.getByLabelText("Chiết khấu (F6)")).toHaveFocus();
    fireEvent.keyDown(window, { key: "F8" });
    const paid = screen.getByLabelText("Khách thanh toán (F8)");
    expect(paid).toHaveFocus();
    expect(paid).toHaveValue("750.000");
  });

  it("F4 is suppressed (the phone field comes with T-310) and does not throw", async () => {
    await setup();
    expect(fireEvent.keyDown(window, { key: "F4" })).toBe(false);
  });

  it("F9 saves", async () => {
    await setup();
    await fillPaid();
    fireEvent.keyDown(window, { key: "F9" });
    await waitFor(() => expect(posts).toHaveLength(1));
  });

  it("the Coupon field is off", async () => {
    await setup();
    expect(screen.getByLabelText("Coupon")).toBeDisabled();
  });
});

describe("leaving the screen (AC-021-81)", () => {
  it("asks before an in-app link is followed while the invoice has lines, and drops it on cancel", async () => {
    const clicks: string[] = [];
    const onClick = (e: MouseEvent) => {
      const a = (e.target as Element).closest("a");
      if (a) {
        clicks.push(a.getAttribute("href") ?? "");
        e.preventDefault();
      }
    };
    document.addEventListener("click", onClick);
    try {
      await setup();
      const link = document.createElement("a");
      link.href = "/sales/stores/retail";
      link.textContent = "Danh sách hóa đơn";
      document.body.appendChild(link);
      await userEvent.click(link);
      const dialog = await screen.findByRole("dialog", { name: "Rời khỏi hóa đơn?" });
      expect(clicks).toEqual([]);
      // F9 does nothing while the dialog is open.
      fireEvent.keyDown(window, { key: "F9" });
      expect(posts).toHaveLength(0);
      await userEvent.click(within(dialog).getByRole("button", { name: "Huỷ" }));
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      expect(screen.getByText("SP00011")).toBeInTheDocument();

      await userEvent.click(link);
      await userEvent.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "Rời đi" }));
      expect(clicks).toEqual(["/sales/stores/retail"]);
      link.remove();
    } finally {
      document.removeEventListener("click", onClick);
    }
  });

  it("does not ask while the invoice is empty", async () => {
    renderWithProviders(<PosScreen config={CONFIG} />);
    const e = new Event("beforeunload", { cancelable: true });
    window.dispatchEvent(e);
    expect(e.defaultPrevented).toBe(false);
  });

  it("asks the browser before the tab closes while the invoice has lines", async () => {
    await setup();
    const e = new Event("beforeunload", { cancelable: true });
    window.dispatchEvent(e);
    expect(e.defaultPrevented).toBe(true);
  });
});
