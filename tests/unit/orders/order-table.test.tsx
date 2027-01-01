/**
 * OrderTable: row groups, cells, states and the ID sort (REQ-023 phase O1, technical-design §26.5).
 * AC-023-4, 58..65, 67..73 (table part), 75, 77 (table part). Fixtures are typed as EP-025 items
 * (orders contract v1); nothing is fetched, the table takes data and callbacks as props.
 */
import React from "react";
import { describe, it, expect, vi } from "vitest";
import userEvent from "@testing-library/user-event";
import { renderWithProviders, screen, within } from "../test-utils/render";
import { OrderTable, type OrderTableProps } from "@/features/orders/OrderTable";
import type { OrderListItem, OrderListLine, OrderPaymentMethod, OrderStatusGroup } from "@/features/orders/types";
import { ApiError } from "@/lib/api/client";

const TAY_SON = "0193b8a4-0000-7000-8000-000000000001";
const CAU_GIAY = "0193b8a4-0000-7000-8000-000000000002";

function line(
  no: number,
  name: string,
  price: number | string,
  qty: number,
  share: number,
  extra: Partial<OrderListLine> = {},
): OrderListLine {
  return {
    lineNo: no,
    productId: `0193d000-0000-7000-8000-0000000000${10 + no}`,
    productCode: `SP000${10 + no}`,
    productName: name,
    imageFileId: null,
    imageUrl: null,
    unitPrice: price,
    quantity: qty,
    allocatedDiscountAmount: share,
    ...extra,
  };
}

/** An order whose discount and total follow from its lines; `extra` overrides any field. */
function order(number: number, lines: OrderListLine[], extra: Partial<OrderListItem> = {}): OrderListItem {
  const goods = lines.reduce((s, l) => s + Number(l.unitPrice) * Number(l.quantity), 0);
  const discount = lines.reduce((s, l) => s + Number(l.allocatedDiscountAmount), 0);
  return {
    id: `0194a0c0-0000-7000-8000-${String(number).padStart(12, "0")}`,
    number,
    createdAt: "2026-12-29T10:36:00.000Z",
    depotId: TAY_SON,
    depotName: "Tây Sơn",
    channelId: "0194a000-0000-7000-8000-000000000001",
    channelName: "Bán lẻ",
    status: 60,
    statusName: "Thành công",
    statusGroup: "completed",
    customer: { name: "Đức Duấn", phone: "0946688113" },
    stockIssued: true,
    orderDiscountAmount: discount,
    totalAmount: goods - discount,
    balanceAmount: 0,
    paymentMethod: "cash",
    note: null,
    lines,
    nextStatuses: [{ status: 63, statusName: "Khách hủy", stockEffect: "restore" }],
    ...extra,
  };
}

// AC-023-61: 2.650.000 x 1, order discount 15.000, paid by transfer.
const A = order(2614, [line(1, "Marc Jacobs Daisy Love", 2_650_000, 1, 15_000)], { paymentMethod: "bankTransfer" });
// AC-023-62: 3.530.000 + 1.980.000, no discount.
const B = order(2615, [line(1, "Yves Saint Laurent Libre", 3_530_000, 1, 0), line(2, "Gucci Bloom", 1_980_000, 1, 0)], {
  customer: { name: "BT Vũ Như Quỳnh - CHĐ", phone: "0869043277" },
});
// AC-023-63 and AC-023-58: two lines, discount 117.000 shared 58.107 + 58.893, total 7.333.000.
const C = order(2609, [line(1, "Valentino Uomo Born in Roma", 3_700_000, 1, 58_107), line(2, "Lattafa Khamrah", 3_750_000, 1, 58_893)], {
  paymentMethod: "bankTransfer",
  note: "Giao buổi sáng",
});

function renderTable(props: Partial<OrderTableProps> = {}) {
  const onRetry = vi.fn();
  const onSortById = vi.fn();
  const onChangeStatus = vi.fn();
  const view = renderWithProviders(
    <OrderTable
      status="success"
      items={[A, B, C]}
      error={null}
      onRetry={onRetry}
      sort="-createdAt"
      onSortById={onSortById}
      onChangeStatus={onChangeStatus}
      {...props}
    />,
  );
  return { ...view, onRetry, onSortById, onChangeStatus };
}

/** The `<tbody>` (row group) of one order, found by its bold ID. */
const group = (number: number) => screen.getByText(String(number), { selector: "td span.font-semibold" }).closest("tbody")!;
/** The cells of one sub-row of a group, in column order. */
const cellsOf = (g: HTMLElement, row = 0) => within(within(g).getAllByRole("row")[row]).getAllByRole("cell");

// Column positions on the first sub-row of a group.
const ID = 0;
const CUSTOMER = 1;
const PRODUCT = 2;
const PRICE = 3;
const QTY = 4;
const CARRIER = 5;
const PAYMENT = 6;
const NOTE = 7;
const STATUS = 8;

describe("columns and header (AC-023-77)", () => {
  it("has five text columns and four icon columns whose names are read aloud", () => {
    renderTable();
    expect(screen.getAllByRole("columnheader").map((h) => h.textContent)).toEqual([
      "ID",
      "Khách hàng",
      "Sản phẩm",
      "Giá",
      "SL",
      "Hãng vận chuyển",
      "Thanh toán",
      "Ghi chú",
      "Trạng thái",
    ]);
    for (const name of ["Hãng vận chuyển", "Thanh toán", "Ghi chú", "Trạng thái"]) {
      const header = screen.getByRole("columnheader", { name });
      // The visible part is an icon only; the name is the hidden text.
      expect(header.querySelector("svg[aria-hidden='true']")).not.toBeNull();
      expect(within(header).getByText(name)).toHaveClass("sr-only");
    }
  });

  it("is a named, focusable region with a caption", () => {
    renderTable();
    expect(screen.getByRole("region", { name: "Danh sách đơn hàng" })).toHaveAttribute("tabindex", "0");
    expect(screen.getByRole("table", { name: "Danh sách đơn hàng" })).toBeInTheDocument();
  });
});

describe("row groups (AC-023-58)", () => {
  it("gives an order one sub-row per line and spans the order cells", () => {
    renderTable();
    const g = group(2609);
    expect(within(g).getAllByRole("row")).toHaveLength(2);
    const first = cellsOf(g, 0);
    expect(first).toHaveLength(9);
    for (const i of [ID, CUSTOMER, CARRIER, PAYMENT, NOTE, STATUS]) expect(first[i]).toHaveAttribute("rowspan", "2");
    for (const i of [PRODUCT, PRICE, QTY]) expect(first[i]).not.toHaveAttribute("rowspan");
    // The second sub-row holds only the line cells.
    const second = cellsOf(g, 1);
    expect(second).toHaveLength(3);
    expect(within(first[PRODUCT]).getByText("Valentino Uomo Born in Roma")).toBeInTheDocument();
    expect(within(second[0]).getByText("Lattafa Khamrah")).toBeInTheDocument();
  });

  it("draws each order-level value once for an order of two lines", () => {
    renderTable();
    const g = group(2609);
    expect(within(g).getAllByText("Tây Sơn")).toHaveLength(1);
    expect(within(g).getAllByText("Thành công")).toHaveLength(1);
    expect(within(g).getAllByText("0946688113")).toHaveLength(1);
    expect(within(g).getAllByText("Giao buổi sáng")).toHaveLength(1);
  });

  it("is one row group for each order", () => {
    const { container } = renderTable();
    expect(container.querySelectorAll("tbody")).toHaveLength(3);
  });

  it("gives an order with no line one row, so its cells are not lost", () => {
    renderTable({ items: [order(2700, [])] });
    const g = group(2700);
    expect(within(g).getAllByRole("row")).toHaveLength(1);
    const cells = cellsOf(g);
    expect(cells).toHaveLength(9);
    expect(cells[PRODUCT]).toBeEmptyDOMElement();
    expect(within(cells[STATUS]).getByText("Thành công")).toBeInTheDocument();
  });
});

describe("ID cell (AC-023-4, 59, 69)", () => {
  it("shows the ID in bold, the date and time in Vietnam time, the store and the tag, in that order", () => {
    renderTable();
    const cell = cellsOf(group(2614))[ID];
    const id = within(cell).getByText("2614");
    expect(id).toHaveClass("font-semibold");
    expect(Array.from(cell.children).map((c) => c.textContent)).toEqual(["2614", "29/12/2026 17:36", "Tây Sơn", "ĐÃ XUẤT TỒN"]);
    expect(within(cell).getByText("29/12/2026 17:36")).toHaveAttribute("datetime", "2026-12-29T10:36:00.000Z");
  });

  it("is plain text: no link and no control in the cell", () => {
    renderTable();
    const cell = cellsOf(group(2614))[ID];
    expect(within(cell).queryByRole("link")).toBeNull();
    expect(within(cell).queryAllByRole("button")).toHaveLength(0);
  });

  it("shows the store of each order, never a sum of stores (AC-023-4)", () => {
    renderTable({
      items: [order(1, [line(1, "A", 1000, 1, 0)]), order(2, [line(1, "B", 2000, 1, 0)], { depotId: CAU_GIAY, depotName: "Cầu Giấy" })],
    });
    expect(within(cellsOf(group(1))[ID]).getByText("Tây Sơn")).toBeInTheDocument();
    expect(within(cellsOf(group(2))[ID]).getByText("Cầu Giấy")).toBeInTheDocument();
  });

  it("shows the tag with no remove control when stock was issued", () => {
    renderTable();
    const tag = screen.getAllByText("ĐÃ XUẤT TỒN")[0];
    expect(tag).toBeInTheDocument();
    expect(within(tag).queryByRole("button")).toBeNull();
    expect(screen.queryByRole("button", { name: /Xoá|Xóa/ })).toBeNull();
  });

  it.each([
    ["an order at 54, only reserved", { status: 54, statusName: "Mới", statusGroup: "processing" as OrderStatusGroup }],
    ["an order of services only at 60", { status: 60, statusName: "Thành công", statusGroup: "completed" as OrderStatusGroup }],
    ["an order cancelled after issue", { status: 63, statusName: "Khách hủy", statusGroup: "cancelled" as OrderStatusGroup }],
  ])("shows no tag for %s (stockIssued false)", (_name, extra) => {
    renderTable({ items: [order(2800, [line(1, "X", 1000, 1, 0)], { ...extra, stockIssued: false })] });
    expect(screen.queryByText("ĐÃ XUẤT TỒN")).toBeNull();
    expect(cellsOf(group(2800))[ID].children).toHaveLength(3);
  });
});

describe("customer cell (AC-023-60)", () => {
  it("shows the phone, then the name", () => {
    renderTable();
    const cell = cellsOf(group(2614))[CUSTOMER];
    expect(Array.from(cell.children).map((c) => c.textContent)).toEqual(["0946688113", "Đức Duấn"]);
  });

  it("has no control beside the phone", () => {
    renderTable();
    expect(within(cellsOf(group(2614))[CUSTOMER]).queryAllByRole("button")).toHaveLength(0);
    expect(within(cellsOf(group(2614))[CUSTOMER]).queryByRole("link")).toBeNull();
  });

  it("is empty for a walk-in order", () => {
    renderTable({ items: [order(2900, [line(1, "X", 1000, 1, 0)], { customer: null })] });
    expect(cellsOf(group(2900))[CUSTOMER]).toBeEmptyDOMElement();
  });

  it("shows the name alone when the customer has no phone", () => {
    renderTable({ items: [order(2901, [line(1, "X", 1000, 1, 0)], { customer: { name: "Khách lẻ A", phone: null } })] });
    const cell = cellsOf(group(2901))[CUSTOMER];
    expect(Array.from(cell.children).map((c) => c.textContent)).toEqual(["Khách lẻ A"]);
  });

  it("wraps a long name inside the cell", () => {
    const longName = "Hộ Kinh Doanh Parfumerie Phường Bình Đông, Hồ Chí Minh ".repeat(4).trim();
    renderTable({ items: [order(2902, [line(1, "X", 1000, 1, 0)], { customer: { name: longName, phone: "0938303113" } })] });
    expect(within(cellsOf(group(2902))[CUSTOMER]).getByText(longName)).toHaveClass("wrap-anywhere");
  });
});

describe("price, quantity and red figures (AC-023-61..63)", () => {
  it("AC-023-61: Giá with a red '- 15.000', SL, and the payment with its own red '- 15.000' above the total", () => {
    renderTable();
    const cells = cellsOf(group(2614));
    const price = cells[PRICE];
    expect(within(price).getByText("2.650.000")).toBeInTheDocument();
    const share = within(price).getByText("- 15.000");
    expect(share).toBeInTheDocument();
    expect(share.parentElement).toHaveClass("text-danger");
    expect(cells[QTY]).toHaveTextContent(/^1$/);

    const payment = cells[PAYMENT];
    expect(within(payment).getByText("- 15.000").parentElement).toHaveClass("text-danger");
    expect(within(payment).getByText("2.635.000")).toBeInTheDocument();
    const text = payment.textContent ?? "";
    expect(text.indexOf("- 15.000")).toBeGreaterThanOrEqual(0);
    expect(text.indexOf("- 15.000")).toBeLessThan(text.indexOf("2.635.000"));
  });

  it("AC-023-62: no red figure and the total 5.510.000 when there is no discount", () => {
    renderTable();
    const g = group(2615);
    expect(within(g).queryByText(/^- /)).toBeNull();
    expect(within(cellsOf(g)[PAYMENT]).getByText("5.510.000")).toBeInTheDocument();
    expect(within(cellsOf(g)[PRICE]).getByText("3.530.000")).toBeInTheDocument();
    expect(within(cellsOf(g, 1)[1]).getByText("1.980.000")).toBeInTheDocument();
  });

  it("AC-023-63: the shares 58.107 and 58.893 under Giá, '- 117.000' above the payment 7.333.000", () => {
    renderTable();
    const g = group(2609);
    expect(within(cellsOf(g, 0)[PRICE]).getByText("- 58.107")).toBeInTheDocument();
    expect(within(cellsOf(g, 1)[1]).getByText("- 58.893")).toBeInTheDocument();
    const payment = cellsOf(g)[PAYMENT];
    expect(within(payment).getByText("- 117.000")).toBeInTheDocument();
    expect(within(payment).getByText("7.333.000")).toBeInTheDocument();
    // The two shares add up to the order discount.
    expect(58_107 + 58_893).toBe(117_000);
  });

  it("shows no share under Giá for a line whose share is 0, even when the order has a discount", () => {
    renderTable({ items: [order(3000, [line(1, "X", 100_000, 1, 0), line(2, "Y", 200_000, 1, 30_000)], { orderDiscountAmount: 30_000 })] });
    const g = group(3000);
    expect(within(cellsOf(g, 0)[PRICE]).queryByText(/^- /)).toBeNull();
    expect(within(cellsOf(g, 1)[1]).getByText("- 30.000")).toBeInTheDocument();
  });

  it("reads amounts that arrive as digit strings (int64)", () => {
    renderTable({
      items: [order(3001, [line(1, "X", "2650000", 3, 0)], { totalAmount: "7950000", orderDiscountAmount: "0", balanceAmount: "0" })],
    });
    const cells = cellsOf(group(3001));
    expect(within(cells[PRICE]).getByText("2.650.000")).toBeInTheDocument();
    expect(cells[QTY]).toHaveTextContent(/^3$/);
    expect(within(cells[PAYMENT]).getByText("7.950.000")).toBeInTheDocument();
  });
});

describe("payment cell (AC-023-64, 65)", () => {
  it.each<[OrderPaymentMethod, string, string]>([
    ["cash", "Tiền mặt", "lucide-banknote"],
    ["bankTransfer", "Chuyển khoản", "lucide-landmark"],
    ["card", "Quẹt thẻ", "lucide-credit-card"],
    ["other", "Khác", "lucide-wallet"],
  ])("shows the icon of %s and names it for a screen reader", (method, label, iconClass) => {
    renderTable({ items: [order(3100, [line(1, "X", 100_000, 1, 0)], { paymentMethod: method })] });
    const cell = cellsOf(group(3100))[PAYMENT];
    expect(within(cell).getByText(`${label}:`, { exact: false })).toHaveClass("sr-only");
    expect(cell.querySelector(`svg[class*='${iconClass}']`)).not.toBeNull();
  });

  it("shows the amount and no icon when no method is stored", () => {
    renderTable({ items: [order(3101, [line(1, "X", 100_000, 1, 0)], { paymentMethod: null })] });
    const cell = cellsOf(group(3101))[PAYMENT];
    expect(within(cell).getByText("100.000")).toBeInTheDocument();
    expect(cell.querySelector("svg")).toBeNull();
    expect(cell.querySelector(".sr-only")).toBeNull();
  });

  it("AC-023-65: shows 'Còn nợ 3.000.000' under a total of 5.000.000 with a balance", () => {
    renderTable({
      items: [order(3102, [line(1, "X", 5_000_000, 1, 0)], { balanceAmount: 3_000_000, paymentMethod: "bankTransfer" })],
    });
    const cell = cellsOf(group(3102))[PAYMENT];
    expect(within(cell).getByText("5.000.000")).toBeInTheDocument();
    expect(within(cell).getByText("Còn nợ 3.000.000")).toBeInTheDocument();
  });

  it("AC-023-65: shows no 'Còn nợ' for a fully paid order or a cancelled one (balance 0)", () => {
    renderTable({
      items: [
        order(3103, [line(1, "X", 5_000_000, 1, 0)]),
        order(3104, [line(1, "Y", 5_000_000, 1, 0)], { status: 63, statusName: "Khách hủy", statusGroup: "cancelled", stockIssued: false }),
      ],
    });
    expect(screen.queryByText(/Còn nợ/)).toBeNull();
  });
});

describe("carrier and note cells (AC-023-66 empty cells, AC-023-67)", () => {
  it("leaves the carrier cell empty in O1", () => {
    renderTable();
    for (const n of [2614, 2615, 2609]) expect(cellsOf(group(n))[CARRIER]).toBeEmptyDOMElement();
  });

  it("wraps a 200-character note with line breaks inside the cell and keeps it as typed", () => {
    const note = `${"a".repeat(99)}\n${"b".repeat(100)}`;
    expect(note).toHaveLength(200);
    renderTable({ items: [order(3200, [line(1, "X", 1000, 1, 0)], { note })] });
    const cell = cellsOf(group(3200))[NOTE];
    const text = cell.firstElementChild as HTMLElement;
    expect(text.textContent).toBe(note);
    // Line breaks are kept and a long unbroken run wraps instead of widening the row.
    expect(text).toHaveClass("whitespace-pre-wrap", "wrap-anywhere");
    expect(cell).toHaveClass("max-w-64");
  });

  it("is empty without a note (null or empty text)", () => {
    renderTable({
      items: [order(3201, [line(1, "X", 1000, 1, 0)], { note: null }), order(3202, [line(1, "Y", 1000, 1, 0)], { note: "" })],
    });
    expect(cellsOf(group(3201))[NOTE]).toBeEmptyDOMElement();
    expect(cellsOf(group(3202))[NOTE]).toBeEmptyDOMElement();
  });

  it("draws the note as text, never as markup", () => {
    renderTable({ items: [order(3203, [line(1, "X", 1000, 1, 0)], { note: "<img src=x onerror=alert(1)><b>đậm</b>" })] });
    const cell = cellsOf(group(3203))[NOTE];
    expect(cell.querySelector("img, b")).toBeNull();
    expect(cell).toHaveTextContent("<img src=x onerror=alert(1)><b>đậm</b>");
  });
});

// RT-1 and ADR-022: code, name, group, and the badge class of the variant of technical-design §26.5 (A-3).
const SUCCESS = "bg-success-tint";
const WARNING = "bg-warning-tint";
const INFO = "bg-accent-subtle";
const ERROR = "bg-danger-tint";
const DEFAULT = "bg-surface-raised";
const STATUSES: [number, string, OrderStatusGroup, string][] = [
  [54, "Mới", "processing", SUCCESS],
  [57, "Chờ xác nhận", "processing", WARNING],
  [55, "Đang xác nhận", "processing", WARNING],
  [56, "Đã xác nhận", "processing", INFO],
  [68, "Hết hàng", "stockPending", ERROR],
  [73, "Đổi kho hàng", "stockPending", WARNING],
  [42, "Đang đóng gói", "warehouse", INFO],
  [40, "Đã đóng gói", "warehouse", INFO],
  [43, "Chờ thu gom", "shipping", INFO],
  [59, "Đang chuyển", "shipping", INFO],
  [60, "Thành công", "completed", SUCCESS],
  [61, "Thất bại", "completed", ERROR],
  [63, "Khách hủy", "cancelled", DEFAULT],
  [64, "Hệ thống hủy", "cancelled", DEFAULT],
  [58, "HVC hủy", "cancelled", DEFAULT],
  [71, "Đang hoàn", "returned", DEFAULT],
  [74, "Xác nhận hoàn", "returned", DEFAULT],
  [72, "Đã hoàn", "returned", DEFAULT],
];

describe("status cell (AC-023-68)", () => {
  const all = STATUSES.map(([code, name, statusGroup], i) =>
    // No next status: the chevron stays disabled whatever the code (AC-023-79).
    order(4000 + i, [line(1, "Hàng mẫu", 100_000, 1, 0)], { status: code, statusName: name, statusGroup, stockIssued: false, nextStatuses: [] }),
  );

  it("covers the 18 statuses of RT-1", () => {
    expect(new Set(STATUSES.map((s) => s[0])).size).toBe(18);
  });

  it.each(STATUSES)("shows %i '%s' (%s) as a badge with its colour and a disabled chevron", (code, name, _group, cls) => {
    renderTable({ items: all });
    const i = STATUSES.findIndex((s) => s[0] === code);
    const cell = cellsOf(group(4000 + i))[STATUS];
    const badge = within(cell).getByText(name);
    expect(badge).toHaveClass(cls);
    const chevron = within(cell).getByRole("button", { name: `Đổi trạng thái đơn hàng ${4000 + i}` });
    expect(chevron).toBeDisabled();
    expect(chevron).not.toHaveAttribute("title");
  });

  it("shows 60 as a green 'Thành công' with a chevron", () => {
    renderTable();
    const cell = cellsOf(group(2614))[STATUS];
    expect(within(cell).getByText("Thành công")).toHaveClass("bg-success-tint", "text-success");
    expect(cell.querySelector("svg[class*='lucide-chevron-down']")).not.toBeNull();
  });

  it("writes the name the response gives, so a status the client does not know is still named", () => {
    renderTable({ items: [order(4100, [line(1, "X", 1000, 1, 0)], { status: 99, statusName: "Trạng thái mới" })] });
    expect(within(cellsOf(group(4100))[STATUS]).getByText("Trạng thái mới")).toHaveClass(DEFAULT);
  });

  it("opens the menu of the row from its chevron and reports the order and the chosen entry (AC-023-78)", async () => {
    const { onChangeStatus } = renderTable();
    await userEvent.click(within(cellsOf(group(2614))[STATUS]).getByRole("button"));
    await userEvent.click(screen.getByRole("menuitem", { name: "Khách hủy" }));
    expect(onChangeStatus).toHaveBeenCalledTimes(1);
    expect(onChangeStatus).toHaveBeenCalledWith(A, A.nextStatuses[0]);
  });
});

describe("controls the list does not show (AC-023-73 table part)", () => {
  it("has no header or row checkbox, no package icon and no chevron beside the phone", () => {
    const { container } = renderTable();
    expect(screen.queryAllByRole("checkbox")).toHaveLength(0);
    expect(container.querySelector("svg[class*='lucide-package']")).toBeNull();
    expect(container.querySelector("input[type='checkbox']")).toBeNull();
  });

  it("has only the ID sort and the status chevrons as buttons", () => {
    renderTable();
    const buttons = screen.getAllByRole("button");
    expect(buttons.map((b) => b.getAttribute("aria-label") ?? b.textContent)).toEqual([
      "ID",
      "Đổi trạng thái đơn hàng 2614",
      "Đổi trạng thái đơn hàng 2615",
      "Đổi trạng thái đơn hàng 2609",
    ]);
    expect(buttons.filter((b) => (b as HTMLButtonElement).disabled)).toHaveLength(0);
  });
});

describe("no cost figure (AC-023-75)", () => {
  it("shows no cost or margin wording anywhere in the table", () => {
    const { container } = renderTable();
    expect(container.textContent).not.toMatch(/giá vốn|vốn|lợi nhuận|margin|cost/i);
  });
});

describe("ID sort (AC-023-55, 77)", () => {
  const idHeader = () => screen.getByRole("columnheader", { name: "ID" });

  it("marks the ID header as not sorted while the list is by creation time", () => {
    renderTable({ sort: "-createdAt" });
    expect(idHeader()).toHaveAttribute("aria-sort", "none");
    expect(idHeader().querySelector("svg.lucide-arrow-up-down")).not.toBeNull();
  });

  it("marks the header ascending for number and descending for -number", () => {
    const { unmount } = renderTable({ sort: "number" });
    expect(idHeader()).toHaveAttribute("aria-sort", "ascending");
    expect(idHeader().querySelector("svg.lucide-arrow-up")).not.toBeNull();
    unmount();
    renderTable({ sort: "-number" });
    expect(idHeader()).toHaveAttribute("aria-sort", "descending");
    expect(idHeader().querySelector("svg.lucide-arrow-down")).not.toBeNull();
  });

  it("is the only sortable header", () => {
    renderTable();
    const sorted = screen.getAllByRole("columnheader").filter((h) => h.hasAttribute("aria-sort"));
    expect(sorted).toHaveLength(1);
    expect(sorted[0]).toBe(idHeader());
  });

  it("asks for the next order when pressed with the mouse", async () => {
    const { onSortById } = renderTable();
    await userEvent.click(within(idHeader()).getByRole("button", { name: "ID" }));
    expect(onSortById).toHaveBeenCalledTimes(1);
  });

  it("is reached by Tab and pressed with Enter and with Space", async () => {
    const { onSortById } = renderTable();
    const button = within(idHeader()).getByRole("button", { name: "ID" });
    // The first stop is the scrolling region of the table, the second the sort button.
    await userEvent.tab();
    expect(screen.getByRole("region", { name: "Danh sách đơn hàng" })).toHaveFocus();
    await userEvent.tab();
    expect(button).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    expect(onSortById).toHaveBeenCalledTimes(1);
    await userEvent.keyboard(" ");
    expect(onSortById).toHaveBeenCalledTimes(2);
  });
});

describe("states (AC-023-72)", () => {
  it("loading: keeps the header, shows placeholder rows, hides old rows and says it is busy", () => {
    const { container } = renderTable({ status: "loading", items: [A] });
    expect(screen.getAllByRole("columnheader")).toHaveLength(9);
    expect(container.querySelectorAll("tbody tr")).toHaveLength(5);
    expect(screen.queryByText("Marc Jacobs Daisy Love")).toBeNull();
    expect(screen.getByRole("table", { name: "Danh sách đơn hàng (đang tải)" })).toHaveAttribute("aria-busy", "true");
    expect(screen.queryByText("Không tìm thấy dữ liệu")).toBeNull();
  });

  it("empty: shows the banner above the table, keeps the header and has no body row", () => {
    const { container } = renderTable({ items: [] });
    expect(screen.getByRole("status")).toHaveTextContent("Không tìm thấy dữ liệu");
    expect(screen.getAllByRole("columnheader")).toHaveLength(9);
    expect(container.querySelectorAll("tbody tr")).toHaveLength(0);
    // The banner comes before the table in the document.
    const banner = screen.getByText("Không tìm thấy dữ liệu");
    const table = screen.getByRole("table");
    expect(banner.compareDocumentPosition(table) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("success with rows: no banner and no busy mark", () => {
    renderTable();
    expect(screen.queryByText("Không tìm thấy dữ liệu")).toBeNull();
    expect(screen.getByRole("table")).not.toHaveAttribute("aria-busy");
  });

  it("error: shows the message and a retry, no table and no old rows", async () => {
    const error = new ApiError("Server error", 500, { type: "", title: "Server error", status: 500, traceId: "t-123" });
    const { onRetry } = renderTable({ status: "error", error, items: [A] });
    expect(screen.getByRole("alert")).toHaveTextContent("Không tải được danh sách đơn hàng.");
    expect(screen.getByText("Trace: t-123")).toBeInTheDocument();
    expect(screen.queryByRole("table")).toBeNull();
    expect(screen.queryByText("Marc Jacobs Daisy Love")).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "Thử lại" }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it("error without a trace id shows only the message", () => {
    renderTable({ status: "error", error: null, items: [] });
    expect(screen.getByRole("alert")).toHaveTextContent("Không tải được danh sách đơn hàng.");
    expect(screen.queryByText(/Trace:/)).toBeNull();
  });
});
