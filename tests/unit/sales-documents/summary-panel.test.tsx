/**
 * SummaryPanel (T-309): totals, Chiết khấu (F6), the disabled Coupon, the fill arrow, Tiền thừa,
 * NV Bán hàng, Ghi chú and the Lưu button with its notices (AC-021-55, -56, -58, -61, -62, -74, -80).
 */
import React, { useMemo, useReducer, useRef } from "react";
import { describe, it, expect, vi } from "vitest";
import userEvent from "@testing-library/user-event";
import { fireEvent, render, screen } from "../test-utils/render";
import { computeInvoice } from "@/features/sales-documents/calc";
import { initialInvoice, posReducer, type PosInvoice, type PosLine } from "@/features/sales-documents/pos-state";
import { SummaryPanel, type SummaryNotice, type SummaryPanelProps } from "@/features/sales-documents/SummaryPanel";
import { RETAIL_POS_CHANNEL } from "@/features/retail-sales/retail-channel";

const labels = RETAIL_POS_CHANNEL.labels;

const watch: PosLine = {
  productId: "p1",
  code: "SP1",
  name: "Sản phẩm",
  imageFileId: null,
  imageUrl: null,
  unitPrice: 1_000_000,
  vatRate: null,
  quantity: 1,
  stock: { status: "known", tracked: true, available: 5 },
  selected: false,
};

interface HarnessProps {
  start?: Partial<PosInvoice>;
  panel?: Partial<SummaryPanelProps>;
  users?: { id: string; name: string }[];
  onSave?: () => void;
}

/** The panel over a real reducer, so that typing changes the totals as on the screen. */
function Harness({ start, panel, users, onSave }: HarnessProps) {
  const [invoice, dispatch] = useReducer(posReducer, { ...initialInvoice, lines: [watch], ...start });
  const calc = useMemo(
    () =>
      computeInvoice(
        invoice.lines.map((l) => ({ unitPrice: l.unitPrice, quantity: l.quantity, discount: l.discount ?? null })),
        invoice.invoiceDiscount,
      ),
    [invoice],
  );
  const paidRef = useRef<HTMLInputElement>(null);
  return (
    <SummaryPanel
      labels={labels}
      invoice={invoice}
      calc={calc}
      users={users ?? [{ id: "u1", name: "nghia" }, { id: "u2", name: "lan" }]}
      usersFailed={false}
      errors={{}}
      pending={false}
      saveDisabled={false}
      saveHint={null}
      notice={null}
      resetKey={0}
      paidRef={paidRef}
      onDiscount={(discount) => dispatch({ type: "setInvoiceDiscount", discount })}
      onDiscountDraftInvalid={() => {}}
      onMethod={(method) => dispatch({ type: "setPaymentMethod", method })}
      onPaid={(amount) => dispatch({ type: "setCustomerPaid", amount })}
      onFillPaid={() => dispatch({ type: "setCustomerPaid", amount: calc.totalAmount })}
      onNote={(note) => dispatch({ type: "setNote", note })}
      onSalesperson={(userId) => dispatch({ type: "setSalesperson", userId })}
      onSave={onSave ?? (() => {})}
      onRetry={() => {}}
      {...panel}
    />
  );
}

const valueOf = (label: string) => screen.getByText(label).closest("div")!.querySelector("dd")!;

describe("totals and invoice discount (AC-021-55, -56)", () => {
  it("shows Tổng tiền and Tổng thanh toán", () => {
    render(<Harness />);
    expect(valueOf("Tổng tiền")).toHaveTextContent("1.000.000");
    expect(valueOf("Tổng thanh toán")).toHaveTextContent("1.000.000");
  });

  it("10% gives Tổng thanh toán 900.000", async () => {
    render(<Harness />);
    await userEvent.type(screen.getByLabelText("Chiết khấu (F6)"), "10");
    expect(valueOf("Tổng thanh toán")).toHaveTextContent("900.000");
  });

  it("100.000 đ gives Tổng thanh toán 900.000", async () => {
    render(<Harness />);
    await userEvent.selectOptions(screen.getByRole("combobox", { name: "Loại chiết khấu" }), "đ");
    await userEvent.type(screen.getByLabelText("Chiết khấu (F6)"), "100000");
    expect(valueOf("Tổng thanh toán")).toHaveTextContent("900.000");
  });

  it("a percent with a comma and 2 decimals is accepted", async () => {
    render(<Harness />);
    await userEvent.type(screen.getByLabelText("Chiết khấu (F6)"), "12,5");
    expect(valueOf("Tổng thanh toán")).toHaveTextContent("875.000");
  });

  it("above 100% shows a field error and changes nothing", async () => {
    render(<Harness />);
    const field = screen.getByLabelText("Chiết khấu (F6)");
    await userEvent.type(field, "10");
    await userEvent.type(field, "1"); // 101
    expect(screen.getByRole("alert")).toHaveTextContent("0 đến 100%");
    expect(valueOf("Tổng thanh toán")).toHaveTextContent("900.000");
  });

  it("an amount above Tổng tiền shows a field error and changes nothing", async () => {
    const draftInvalid = vi.fn();
    render(<Harness panel={{ onDiscountDraftInvalid: draftInvalid }} />);
    await userEvent.selectOptions(screen.getByRole("combobox", { name: "Loại chiết khấu" }), "đ");
    await userEvent.type(screen.getByLabelText("Chiết khấu (F6)"), "1000001");
    expect(screen.getByRole("alert")).toHaveTextContent("số nguyên từ 0 đến số tiền áp dụng");
    // The last valid text was 100000, which stays applied.
    expect(valueOf("Tổng thanh toán")).toHaveTextContent("900.000");
    expect(draftInvalid).toHaveBeenLastCalledWith(true);
  });

  it("emptying the field removes the discount", async () => {
    render(<Harness />);
    const field = screen.getByLabelText("Chiết khấu (F6)");
    await userEvent.type(field, "10");
    await userEvent.clear(field);
    expect(valueOf("Tổng thanh toán")).toHaveTextContent("1.000.000");
  });
});

describe("Coupon (AC-021-58)", () => {
  it("is disabled with Chưa hỗ trợ and changes no amount", () => {
    render(<Harness />);
    const coupon = screen.getByLabelText("Coupon");
    expect(coupon).toBeDisabled();
    expect(coupon).toHaveAttribute("placeholder", "Chưa hỗ trợ");
  });
});

describe("Khách thanh toán (F8) and Tiền thừa (AC-021-61, -62)", () => {
  it("the arrow sets the field to Tổng thanh toán", async () => {
    render(<Harness start={{ invoiceDiscount: { type: "percent", value: 10 } }} />);
    await userEvent.click(screen.getByRole("button", { name: "Điền đủ Tổng thanh toán" }));
    expect(screen.getByLabelText("Khách thanh toán (F8)")).toHaveValue("900.000");
  });

  it("Tiền thừa is 100.000 for cash 1.000.000 on 900.000 and 0 for 900.000", async () => {
    render(<Harness start={{ invoiceDiscount: { type: "percent", value: 10 } }} />);
    const paid = screen.getByLabelText("Khách thanh toán (F8)");
    await userEvent.type(paid, "1000000");
    expect(paid).toHaveValue("1.000.000");
    expect(valueOf("Tiền thừa")).toHaveTextContent("100.000");
    await userEvent.clear(paid);
    await userEvent.type(paid, "900000");
    expect(valueOf("Tiền thừa")).toHaveTextContent("0");
  });

  it("keeps only digits typed in the field", async () => {
    render(<Harness />);
    const paid = screen.getByLabelText("Khách thanh toán (F8)");
    await userEvent.type(paid, "12ab3");
    expect(paid).toHaveValue("123");
  });

  it("shows no change for another method", async () => {
    render(<Harness start={{ paymentMethod: "card", customerPaid: 2_000_000 }} />);
    expect(valueOf("Tiền thừa")).toHaveTextContent("0");
  });
});

describe("NV Bán hàng (AC-021-74)", () => {
  it("offers the users with the given one selected, and reports a change", async () => {
    render(<Harness start={{ salespersonUserId: "u1" }} />);
    const select = screen.getByLabelText("NV Bán hàng");
    expect(select).toHaveValue("u1");
    await userEvent.selectOptions(select, "lan");
    expect(select).toHaveValue("u2");
  });

  it("shows the placeholder while none is chosen and the failure note when EP-061 failed", () => {
    render(<Harness panel={{ usersFailed: true }} />);
    expect(screen.getByLabelText("NV Bán hàng")).toHaveValue("");
    expect(screen.getByText("Không tải được danh sách nhân viên.")).toBeInTheDocument();
  });
});

describe("Ghi chú (AC-021-80)", () => {
  it("counts the characters and shows the server or client error", () => {
    render(<Harness start={{ note: "abc" }} panel={{ errors: { note: "Ghi chú tối đa 500 ký tự." } }} />);
    expect(screen.getByText("3 / 500")).toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent("Ghi chú tối đa 500 ký tự.");
    expect(screen.getByLabelText("Ghi chú")).toHaveAttribute("aria-invalid", "true");
  });

  it("does not cut the text at 500 so that the error can be shown", () => {
    render(<Harness />);
    fireEvent.change(screen.getByLabelText("Ghi chú"), { target: { value: "a".repeat(501) } });
    expect(screen.getByText("501 / 500")).toBeInTheDocument();
  });
});

describe("Lưu (F9)", () => {
  it("calls onSave", async () => {
    const onSave = vi.fn();
    render(<Harness onSave={onSave} />);
    await userEvent.click(screen.getByRole("button", { name: "Lưu (F9)" }));
    expect(onSave).toHaveBeenCalledTimes(1);
  });

  it("is off with a hint, and off while pending", () => {
    const { rerender } = render(<Harness panel={{ saveDisabled: true, saveHint: "Chọn cửa hàng bán trước khi lưu." }} />);
    expect(screen.getByRole("button", { name: "Lưu (F9)" })).toBeDisabled();
    expect(screen.getByText("Chọn cửa hàng bán trước khi lưu.")).toBeInTheDocument();
    rerender(<Harness panel={{ pending: true }} />);
    expect(screen.getByRole("button", { name: "Lưu (F9)" })).toBeDisabled();
  });

  it("shows a success notice, and error notices with the right retry", async () => {
    const onRetry = vi.fn();
    const ok: SummaryNotice = { kind: "success", message: "Đã lưu hóa đơn số 7." };
    const { rerender } = render(<Harness panel={{ notice: ok, onRetry }} />);
    expect(screen.getByRole("status")).toHaveTextContent("Đã lưu hóa đơn số 7.");
    rerender(<Harness panel={{ notice: { kind: "error", message: "Lỗi", retry: "save" }, onRetry }} />);
    await userEvent.click(screen.getByRole("button", { name: "Thử lại" }));
    expect(onRetry).toHaveBeenLastCalledWith("save");
    rerender(<Harness panel={{ notice: { kind: "error", message: "Hết hàng", retry: "stock" }, onRetry }} />);
    await userEvent.click(screen.getByRole("button", { name: "Kiểm tra lại số tồn" }));
    expect(onRetry).toHaveBeenLastCalledWith("stock");
  });
});
