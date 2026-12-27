/**
 * SalesInvoiceTable: row groups and cells (AC-021-4..15, AC-021-26, AC-021-37).
 * Fixtures are the five invoices of the PO's list image, typed as EP-057 items.
 */
import React from "react";
import { describe, it, expect, vi } from "vitest";
import userEvent from "@testing-library/user-event";
import { screen, within } from "@testing-library/react";
import { renderWithProviders } from "../test-utils/render";
import { SalesInvoiceTable } from "@/features/sales-documents/SalesInvoiceTable";
import { RETAIL_CHANNEL } from "@/features/retail-sales/retail-channel";
import { ApiError } from "@/lib/api/client";
import type { SalesInvoice, SalesInvoiceLine } from "@/features/sales-documents/types";

const USER = { id: "0193a000-0000-7000-8000-000000000001", username: "nghia" };

function line(no: number, name: string, price: number, qty: number, share: number, extra: Partial<SalesInvoiceLine> = {}): SalesInvoiceLine {
  const goods = price * qty;
  return {
    lineNo: no,
    productId: `0193d000-0000-7000-8000-0000000000${10 + no}`,
    productCode: `SP000${10 + no}`,
    productName: name,
    imageFileId: null,
    imageUrl: null,
    unitPrice: price,
    vatRate: null,
    quantity: qty,
    goodsAmount: goods,
    lineDiscountAmount: 0,
    lineAmount: goods,
    allocatedDiscountAmount: share,
    payAmount: goods - share,
    stockTracked: true,
    ...extra,
  };
}

function invoice(number: number, lines: SalesInvoiceLine[], extra: Partial<SalesInvoice> = {}): SalesInvoice {
  const goods = lines.reduce((s, l) => s + Number(l.goodsAmount), 0);
  const discount = lines.reduce((s, l) => s + Number(l.allocatedDiscountAmount), 0);
  return {
    id: `0194a0c0-0000-7000-8000-00000000${number}`,
    number,
    channel: "retail",
    status: "completed",
    depotId: "0193b8a4-0000-7000-8000-000000000001",
    depotName: "Tây Sơn",
    createdAt: "2026-12-25T10:27:00.000Z",
    createdBy: USER,
    salesperson: USER,
    customer: { id: "0193c1a0-7c1e-7a2b-9f00-1c2d3e4f5a6b", name: "Khánh Linh", phone: "0981615863" },
    labels: [],
    stockIssued: true,
    goodsAmount: goods,
    lineDiscountTotal: 0,
    invoiceDiscountAmount: discount,
    discountTotal: discount,
    discountPercent: null,
    totalAmount: goods - discount,
    paymentMethod: "cash",
    paidAmount: goods - discount,
    note: null,
    balanceAmount: 0,
    contractNumber: null,
    contractDate: null,
    cancelledAt: null,
    lines,
    ...extra,
  };
}

// AC-021-6 / -8: 3.700.000 + 3.750.000, discount 117.000 (1,57%), shares 58.107 + 58.893.
const A = invoice(
  2609,
  [
    line(1, "Valentino Uomo Born in Roma", 3_700_000, 1, 58_107, { imageUrl: "https://img.example/valentino.jpg" }),
    line(2, "Lattafa Khamrah", 3_750_000, 1, 58_893),
  ],
  { discountPercent: 1.57, paymentMethod: "bankTransfer" },
);
// AC-021-7 / -13: 3.300.000, discount 487.000 (14,76%), user label.
const B = invoice(2614, [line(1, "Creed Aventus", 3_300_000, 1, 487_000)], {
  discountPercent: 14.76,
  labels: ["Nghĩa Kho gói"],
  customer: null,
});
// AC-021-9: one line, discount 150.000.
const C = invoice(2605, [line(1, "Dior Sauvage", 1_500_000, 1, 150_000)], { discountPercent: 10, paymentMethod: "card" });
// AC-021-10: 140.000 x 3 and 1.270.000 x 1, discount 12.000 (0,71%), shares 2.982 + 9.018.
const D = invoice(2600, [line(1, "Xịt thơm", 140_000, 3, 2_982), line(2, "Chanel Bleu", 1_270_000, 1, 9_018)], {
  discountPercent: 0.71,
  paymentMethod: "other",
});
// AC-021-7 (no discount) and AC-021-14 (note with line breaks).
const NOTE = `${"Giao hàng buổi sáng, gọi trước khi đến. ".repeat(4)}\nDòng hai của ghi chú`;
const E = invoice(2599, [line(1, "Nước hoa mẫu thử", 250_000, 2, 0)], { stockIssued: false, note: NOTE });

const ITEMS = [A, B, C, D, E];
const noop = () => {};

function renderTable(items: SalesInvoice[] = ITEMS) {
  return renderWithProviders(
    <SalesInvoiceTable config={RETAIL_CHANNEL} status="success" items={items} error={null} onRetry={noop} />,
  );
}

/** The `<tbody>` of one invoice (the group). */
const group = (number: number) => screen.getByText(String(number), { selector: "td span" }).closest("tbody")!;

describe("SalesInvoiceTable row groups", () => {
  it("shows the columns of the channel setting in order, plus an actions column", () => {
    renderTable();
    const headers = screen.getAllByRole("columnheader").map((h) => h.textContent);
    expect(headers).toEqual([...RETAIL_CHANNEL.listColumns.map((c) => c.header), "Thao tác"]);
  });

  it("gives an invoice one sub-row per line and spans the invoice cells (AC-021-4, -5)", () => {
    renderTable();
    const g = group(2609);
    expect(within(g).getAllByRole("row")).toHaveLength(2);
    const idCell = within(g).getByText("2609").closest("td")!;
    expect(idCell).toHaveAttribute("rowspan", "2");
    // Invoice-level values appear once for the group.
    expect(within(g).getAllByText("nghia")).toHaveLength(1);
    expect(within(g).getAllByText("7.333.000")).toHaveLength(2); // Tổng tiền and Thanh toán
    // Line values appear once per line.
    expect(within(g).getByText("Valentino Uomo Born in Roma")).toBeInTheDocument();
    expect(within(g).getByText("Lattafa Khamrah")).toBeInTheDocument();
    expect(within(g).getByText("3.700.000")).toBeInTheDocument();
    expect(within(g).getByText("3.750.000")).toBeInTheDocument();
  });

  it("does not span a one-line invoice beyond its single row", () => {
    renderTable();
    const g = group(2614);
    expect(within(g).getAllByRole("row")).toHaveLength(1);
  });
});

describe("amounts, shares and percent (AC-021-6..10)", () => {
  it("shows the discount, its percent and the total of invoice 2609", () => {
    renderTable();
    const g = group(2609);
    expect(within(g).getByText("117.000")).toBeInTheDocument();
    expect(within(g).getByText("(1,57%)")).toBeInTheDocument();
    expect(within(g).getAllByText("7.333.000").length).toBeGreaterThan(0);
  });

  it("shows the orange shares 58.107 and 58.893 that add up to the invoice discount", () => {
    renderTable();
    const g = group(2609);
    const first = within(g).getByText("58.107");
    const second = within(g).getByText("58.893");
    expect(first.closest(".text-warning")).not.toBeNull();
    expect(second.closest(".text-warning")).not.toBeNull();
    expect(58_107 + 58_893).toBe(117_000);
  });

  it("shows 487.000 (14,76%) and total 2.813.000", () => {
    renderTable();
    const g = group(2614);
    expect(within(g).getAllByText("487.000").length).toBeGreaterThan(0); // Chiết khấu and the one share
    expect(within(g).getByText("(14,76%)")).toBeInTheDocument();
    expect(within(g).getAllByText("2.813.000").length).toBeGreaterThan(0);
  });

  it("shows the whole discount as the orange figure of a single-line invoice", () => {
    renderTable();
    const g = group(2605);
    const orange = g.querySelector(".text-warning");
    expect(orange?.textContent).toContain("150.000");
  });

  it("shows 12.000 (0,71%), shares 2.982 and 9.018, total 1.678.000", () => {
    renderTable();
    const g = group(2600);
    expect(within(g).getByText("12.000")).toBeInTheDocument();
    expect(within(g).getByText("(0,71%)")).toBeInTheDocument();
    expect(within(g).getByText("2.982")).toBeInTheDocument();
    expect(within(g).getByText("9.018")).toBeInTheDocument();
    expect(within(g).getAllByText("1.678.000").length).toBeGreaterThan(0);
    expect(2_982 + 9_018).toBe(12_000);
  });

  it("leaves the discount cell and the orange figure out when there is no discount", () => {
    renderTable();
    const g = group(2599);
    expect(g.querySelector(".text-warning")).toBeNull();
    expect(within(g).queryByText(/%\)/)).toBeNull();
    // Tổng tiền equals the goods amount: 250.000 x 2.
    expect(within(g).getAllByText("500.000").length).toBeGreaterThan(0);
  });

  it("keeps a discount without a percent when the server sends none", () => {
    renderTable([invoice(1, [line(1, "X", 1000, 1, 100)], { discountPercent: null })]);
    expect(screen.getByText("100", { selector: "td > span" })).toBeInTheDocument();
    expect(screen.queryByText(/%\)/)).toBeNull();
  });
});

describe("payment, tags, labels, note, creator (AC-021-11..15)", () => {
  it("names the payment method next to the amount", () => {
    renderTable();
    expect(within(group(2609)).getByText("Chuyển khoản:", { exact: false })).toBeInTheDocument();
    expect(within(group(2614)).getByText("Tiền mặt:", { exact: false })).toBeInTheDocument();
    expect(within(group(2605)).getByText("Quẹt thẻ:", { exact: false })).toBeInTheDocument();
    expect(within(group(2600)).getByText("Khác:", { exact: false })).toBeInTheDocument();
  });

  it("falls back to the other method for an unknown value", () => {
    renderTable([invoice(1, [line(1, "X", 1000, 1, 0)], { paymentMethod: "voucher" })]);
    expect(screen.getByText("Khác:", { exact: false })).toBeInTheDocument();
  });

  it("shows ĐÃ XUẤT TỒN only on invoices whose stock was issued", () => {
    renderTable();
    expect(within(group(2609)).getByText("ĐÃ XUẤT TỒN")).toBeInTheDocument();
    expect(within(group(2599)).queryByText("ĐÃ XUẤT TỒN")).toBeNull();
  });

  it("shows a user label read-only, with no remove control", () => {
    renderTable();
    const g = group(2614);
    expect(within(g).getByText("Nghĩa Kho gói")).toBeInTheDocument();
    expect(within(g).queryByRole("button", { name: /Xoá|Xóa/ })).toBeNull();
  });

  it("wraps the note inside its cell and keeps its line breaks; no note leaves an empty cell", () => {
    renderTable();
    const g = group(2599);
    const note = within(g).getByText(/Dòng hai của ghi chú/);
    expect(note.textContent).toBe(NOTE);
    expect(note).toHaveClass("whitespace-pre-wrap", "wrap-anywhere");
    expect(note.closest("td")).toHaveClass("max-w-64");
    // The invoice without a note has an empty note cell.
    const firstRow = within(group(2609)).getAllByRole("row")[0];
    const noteCell = within(firstRow).getAllByRole("cell").at(-2)!; // note, then the row menu
    expect(noteCell.textContent).toBe("");
  });

  it("renders a note as text, never as markup", () => {
    renderTable([invoice(1, [line(1, "X", 1000, 1, 0)], { note: "<b>đậm</b><img src=x onerror=alert(1)>" })]);
    expect(screen.getByText("<b>đậm</b><img src=x onerror=alert(1)>")).toBeInTheDocument();
    expect(document.querySelector("td b")).toBeNull();
  });

  it("shows the creator name and the Vietnam time as dd/MM HH:mm", () => {
    renderTable();
    const g = group(2609);
    expect(within(g).getByText("nghia")).toBeInTheDocument();
    expect(within(g).getByText("25/12 17:27")).toBeInTheDocument();
  });

  it("shows the customer name and phone, and an empty cell for a walk-in sale", () => {
    renderTable();
    expect(within(group(2609)).getByText("Khánh Linh")).toBeInTheDocument();
    expect(within(group(2609)).getByText("0981615863")).toBeInTheDocument();
    const walkIn = within(group(2614)).getAllByRole("cell")[2];
    expect(walkIn.textContent).toBe("");
  });
});

describe("product image", () => {
  it("renders an image for a line with an address and an icon placeholder for the others", () => {
    renderTable();
    const g = group(2609);
    const imgs = g.querySelectorAll("img");
    expect(imgs).toHaveLength(1);
    expect(imgs[0]).toHaveAttribute("src", "https://img.example/valentino.jpg");
    expect(group(2599).querySelectorAll("img")).toHaveLength(0);
    expect(group(2599).querySelector("svg.lucide-image, svg[class*='lucide-image']")).not.toBeNull();
  });
});

describe("unsupported controls (AC-021-37)", () => {
  it("shows a disabled row menu with the hint on every invoice", () => {
    renderTable();
    const menus = screen.getAllByRole("button", { name: /^Thao tác hóa đơn/ });
    expect(menus).toHaveLength(ITEMS.length);
    for (const m of menus) {
      expect(m).toBeDisabled();
      expect(m).toHaveAttribute("title", "Chưa hỗ trợ");
    }
  });

  it("has no checkbox column", () => {
    renderTable();
    expect(screen.queryAllByRole("checkbox")).toHaveLength(0);
  });
});

describe("states (AC-021-26)", () => {
  it("shows a busy table with skeleton rows while loading and no invoice", () => {
    renderWithProviders(
      <SalesInvoiceTable config={RETAIL_CHANNEL} status="loading" items={[]} error={null} onRetry={noop} />,
    );
    expect(screen.getByRole("table", { name: /đang tải/ })).toHaveAttribute("aria-busy", "true");
    expect(screen.queryByText("2609")).toBeNull();
  });

  it("shows the empty state", () => {
    renderWithProviders(
      <SalesInvoiceTable config={RETAIL_CHANNEL} status="success" items={[]} error={null} onRetry={noop} />,
    );
    expect(screen.getByText("Không tìm thấy hóa đơn")).toBeInTheDocument();
    expect(screen.queryByRole("table")).toBeNull();
  });

  it("shows the error with the trace id and a working retry, and no stale rows", async () => {
    const onRetry = vi.fn();
    const error = new ApiError("boom", 500, { type: "", title: "x", status: 500, traceId: "00-abc-00" });
    renderWithProviders(
      <SalesInvoiceTable config={RETAIL_CHANNEL} status="error" items={ITEMS} error={error} onRetry={onRetry} />,
    );
    expect(screen.getByText("Không tải được danh sách hóa đơn.")).toBeInTheDocument();
    expect(screen.getByText(/00-abc-00/)).toBeInTheDocument();
    expect(screen.queryByText("2609")).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "Thử lại" }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });
});
