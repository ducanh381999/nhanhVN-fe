/**
 * AC-021-113 behaviour check (F-227, F-228, F-234): a second, test-only channel setting with other
 * columns, another price field and another route drives the list, the product search and the save,
 * without touching a component. `fetch` is stubbed here only.
 */
import React from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import userEvent from "@testing-library/user-event";
import { screen, waitFor, within } from "@testing-library/react";
import { renderWithProviders } from "../test-utils/render";
import { SalesInvoiceTable } from "@/features/sales-documents/SalesInvoiceTable";
import { ProductSearchBox } from "@/features/sales-documents/ProductSearchBox";
import { PosScreen } from "@/features/sales-documents/PosScreen";
import { toPosConfig, type SalesChannelConfig, type SalesPriceField } from "@/features/sales-documents/channel";
import { RETAIL_CHANNEL } from "@/features/retail-sales/retail-channel";
import type { SalesProduct } from "@/features/sales-documents/pos-api";
import type { SalesInvoice } from "@/features/sales-documents/types";

// The contract has one price field today; a second one is faked, so the cast is test-only.
const OTHER_PRICE = "otherPrice" as unknown as SalesPriceField;

const SECOND: SalesChannelConfig = {
  ...RETAIL_CHANNEL,
  channel: "second",
  routeBase: "/sales/stores/second",
  priceField: OTHER_PRICE,
  customerType: "second",
  filterFields: undefined,
  listColumns: [
    { key: "total", header: "Cột A", numeric: true },
    { key: "number", header: "Cột B" },
    { key: "product", header: "Cột C" },
    { key: "price", header: "Cột D", numeric: true },
  ],
};

const TAY_SON = "0193b8a4-0000-7000-8000-000000000001";
const ME = "0193a000-0000-7000-8000-000000000001";
const ITEM = "0193d000-0000-7000-8000-000000000011";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

function invoiceLine(no: number, name: string, price: number) {
  return {
    lineNo: no,
    productId: `0193d000-0000-7000-8000-0000000000${10 + no}`,
    productCode: `SP000${10 + no}`,
    productName: name,
    imageFileId: null,
    imageUrl: null,
    unitPrice: price,
    vatRate: null,
    quantity: 1,
    goodsAmount: price,
    lineDiscountAmount: 0,
    lineAmount: price,
    allocatedDiscountAmount: 0,
    payAmount: price,
    stockTracked: true,
  };
}

const INVOICE = {
  id: "0194a0c0-0000-7000-8000-000000002600",
  number: 2600,
  channel: "second",
  status: "completed",
  depotId: TAY_SON,
  depotName: "Tây Sơn",
  createdAt: "2026-12-25T10:27:00.000Z",
  createdBy: { id: ME, username: "nghia" },
  salesperson: { id: ME, username: "nghia" },
  customer: null,
  labels: [],
  stockIssued: true,
  goodsAmount: 1_000_000,
  lineDiscountTotal: 0,
  invoiceDiscountAmount: 0,
  discountTotal: 0,
  discountPercent: null,
  totalAmount: 1_000_000,
  paymentMethod: "cash",
  paidAmount: 1_000_000,
  note: null,
  cancelledAt: null,
  lines: [invoiceLine(1, "Hàng một", 600_000), invoiceLine(2, "Hàng hai", 400_000)],
} as unknown as SalesInvoice;

// A product with the faked second price next to the real one; the two differ on purpose.
const product = {
  id: ITEM,
  code: "SP00011",
  barcode: null,
  name: "Mẫu thử",
  imageFileId: null,
  imageUrl: null,
  productType: "standard",
  sellable: true,
  unsupportedReason: null,
  sellPrice: 750000,
  otherPrice: 500000,
  saleVatRate: null,
  stockTracked: true,
  qtyAvailable: 10,
} as unknown as SalesProduct;

let posts: { channel?: string; lines: { unitPrice: number | string }[] }[];

beforeEach(() => {
  posts = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: unknown, init?: RequestInit) => {
      const url = new URL(String(input), "http://x");
      if (url.pathname === "/api/v1/depots") {
        return json({ items: [{ id: TAY_SON, code: "TS", name: "Tây Sơn", type: "store" }] });
      }
      if (url.pathname === "/api/v1/users/me") return json({ id: ME, username: "nghia", role: "admin" });
      if (url.pathname === "/api/v1/users") return json({ items: [{ id: ME, username: "nghia" }] });
      if (url.pathname === "/api/v1/sales/products") return json({ depotId: TAY_SON, items: [product] });
      if (url.pathname === "/api/v1/sales/stock-availability") {
        return json({
          depotId: TAY_SON,
          items: url.searchParams
            .getAll("productId")
            .map((productId) => ({ productId, stockTracked: true, qtyAvailable: 10 })),
        });
      }
      if (url.pathname === "/api/v1/sales-invoices" && init?.method === "POST") {
        posts.push(JSON.parse(String(init.body)));
        return json({ ...INVOICE, number: 2700 }, 201);
      }
      return json({ title: "not found", status: 404 }, 404);
    }),
  );
});
afterEach(() => vi.unstubAllGlobals());

describe("second channel: the list follows listColumns (F-227)", () => {
  it("draws each header over its own cell, in the setting's order, with line cells on every sub-row", () => {
    renderWithProviders(
      <SalesInvoiceTable config={SECOND} status="success" items={[INVOICE]} error={null} onRetry={() => {}} />,
    );
    expect(screen.getAllByRole("columnheader").map((h) => h.textContent)).toEqual([
      "Cột A",
      "Cột B",
      "Cột C",
      "Cột D",
      "Thao tác",
    ]);

    const rows = within(screen.getAllByRole("rowgroup").find((g) => g.tagName === "TBODY")!).getAllByRole("row");
    expect(rows).toHaveLength(2);

    // First sub-row: A = total, B = number, C = first product, D = its price, then the actions cell.
    const first = within(rows[0]).getAllByRole("cell");
    expect(first).toHaveLength(5);
    expect(first[0]).toHaveTextContent("1.000.000");
    expect(first[0]).toHaveAttribute("rowspan", "2");
    expect(first[1]).toHaveTextContent("2600");
    expect(first[2]).toHaveTextContent("Hàng một");
    expect(first[3]).toHaveTextContent("600.000");

    // Second sub-row: only the line cells C and D; the spanned cells are not repeated.
    const second = within(rows[1]).getAllByRole("cell");
    expect(second).toHaveLength(2);
    expect(second[0]).toHaveTextContent("Hàng hai");
    expect(second[1]).toHaveTextContent("400.000");

    // A column the setting leaves out is not drawn.
    expect(screen.queryByText("nghia")).not.toBeInTheDocument();
  });
});

describe("second channel: the search shows the setting's price field (F-228)", () => {
  it("shows the second price, not the first", async () => {
    renderWithProviders(<ProductSearchBox labels={SECOND.pos} priceField={SECOND.priceField} depotId={TAY_SON} onPick={() => {}} />);
    await userEvent.type(screen.getByRole("combobox"), "mau");
    const option = await screen.findByRole("option", { name: /Mẫu thử/ });
    expect(within(option).getByText("500.000")).toBeInTheDocument();
    expect(within(option).queryByText("750.000")).not.toBeInTheDocument();
  });
});

describe("second channel: the create screen saves with its own channel and price (F-234)", () => {
  it("sends the setting's channel and the price of its field", async () => {
    renderWithProviders(<PosScreen config={toPosConfig(SECOND)} />);
    await screen.findByRole("option", { name: "Tây Sơn" });
    const panel = within(screen.getByRole("tabpanel", { name: `${SECOND.pos.invoiceTab} 1` }));
    await userEvent.selectOptions(panel.getByLabelText(SECOND.pos.storeLabel), "Tây Sơn");
    await userEvent.type(panel.getByRole("combobox", { name: SECOND.pos.searchLabel }), "mau");
    await userEvent.click(await within(document.body).findByRole("option", { name: /Mẫu thử/ }));
    await userEvent.click(await panel.findByRole("button", { name: "Điền đủ Tổng thanh toán" }));
    const save = panel.getByRole("button", { name: "Lưu (F9)" });
    await waitFor(() => expect(save).toBeEnabled());
    await userEvent.click(save);
    await waitFor(() => expect(posts).toHaveLength(1));
    expect(posts[0].channel).toBe("second");
    expect(Number(posts[0].lines[0].unitPrice)).toBe(500000);
  });
});
