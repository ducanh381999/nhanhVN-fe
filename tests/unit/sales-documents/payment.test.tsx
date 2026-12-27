/**
 * PaymentField (T-309): exactly four methods, exactly one selected at any time (AC-021-65).
 */
import React, { useState } from "react";
import { describe, it, expect, vi } from "vitest";
import userEvent from "@testing-library/user-event";
import { render, screen } from "../test-utils/render";
import { PaymentField } from "@/features/sales-documents/PaymentField";
import { DEFAULT_AMOUNT_LABELS, type PaymentMethod } from "@/features/sales-documents/pos-state";

function Harness({ onChange }: { onChange?: (m: PaymentMethod) => void }) {
  const [value, setValue] = useState<PaymentMethod>("cash");
  return (
    <PaymentField
      labels={DEFAULT_AMOUNT_LABELS}
      value={value}
      onChange={(m) => {
        setValue(m);
        onChange?.(m);
      }}
    />
  );
}

describe("PaymentField (AC-021-65)", () => {
  it("offers exactly Tiền mặt, Chuyển khoản, Quẹt thẻ and Khác with Tiền mặt selected", () => {
    render(<Harness />);
    const radios = screen.getAllByRole("radio");
    expect(radios.map((r) => r.closest("label")?.textContent)).toEqual([
      "Tiền mặt",
      "Chuyển khoản",
      "Quẹt thẻ",
      "Khác",
    ]);
    expect(radios.filter((r) => (r as HTMLInputElement).checked)).toHaveLength(1);
    expect(screen.getByRole("radio", { name: "Tiền mặt" })).toBeChecked();
  });

  it("is a named group", () => {
    render(<Harness />);
    expect(screen.getByRole("group", { name: "Hình thức thanh toán" })).toBeInTheDocument();
  });

  it("moves the selection and keeps exactly one", async () => {
    const onChange = vi.fn();
    render(<Harness onChange={onChange} />);
    await userEvent.click(screen.getByRole("radio", { name: "Quẹt thẻ" }));
    expect(onChange).toHaveBeenCalledWith("card");
    expect(screen.getAllByRole("radio").filter((r) => (r as HTMLInputElement).checked)).toHaveLength(1);
    expect(screen.getByRole("radio", { name: "Quẹt thẻ" })).toBeChecked();
  });

  it("works with the arrow keys", async () => {
    render(<Harness />);
    screen.getByRole("radio", { name: "Tiền mặt" }).focus();
    await userEvent.keyboard("{ArrowDown}");
    expect(screen.getByRole("radio", { name: "Chuyển khoản" })).toBeChecked();
  });
});
