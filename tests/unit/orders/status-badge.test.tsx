/**
 * StatusBadge: the colour of each of the 18 statuses (ASSUMPTION A-3, technical-design §26.5), the
 * written name, and the disabled chevron (BR-124, AC-023-68).
 */
import React from "react";
import { describe, it, expect } from "vitest";
import { render, screen } from "../test-utils/render";
import { StatusBadge, statusVariant } from "@/features/orders/StatusBadge";

describe("statusVariant", () => {
  it.each<[string, number[]]>([
    ["success", [54, 60]],
    ["warning", [55, 57, 73]],
    ["info", [56, 42, 40, 43, 59]],
    ["error", [68, 61]],
    ["default", [63, 64, 58, 71, 74, 72]],
  ])("is %s for the codes of the design", (variant, codes) => {
    for (const code of codes) expect(statusVariant(code)).toBe(variant);
  });

  it("covers each of the 18 codes exactly once", () => {
    const codes = [54, 60, 55, 57, 73, 56, 42, 40, 43, 59, 68, 61, 63, 64, 58, 71, 74, 72];
    expect(new Set(codes).size).toBe(18);
  });

  it("reads a code that arrives as a digit string", () => {
    expect(statusVariant("60")).toBe("success");
  });

  it("falls back to default for a code the client does not know", () => {
    expect(statusVariant(99)).toBe("default");
  });
});

describe("StatusBadge", () => {
  it("writes the name, so colour is never the only signal", () => {
    render(<StatusBadge status={68} name="Hết hàng" orderNumber={2614} />);
    expect(screen.getByText("Hết hàng")).toHaveClass("bg-danger-tint");
  });

  it("has a disabled chevron titled 'Chưa hỗ trợ', named with the order ID", () => {
    render(<StatusBadge status={60} name="Thành công" orderNumber={2614} />);
    const chevron = screen.getByRole("button", { name: "Đổi trạng thái đơn hàng 2614" });
    expect(chevron).toBeDisabled();
    expect(chevron).toHaveAttribute("title", "Chưa hỗ trợ");
    expect(chevron).toHaveAttribute("type", "button");
  });

  it("names the chevron with an ID that arrives as a digit string", () => {
    render(<StatusBadge status="60" name="Thành công" orderNumber="9223372036854775807" />);
    expect(screen.getByRole("button", { name: "Đổi trạng thái đơn hàng 9223372036854775807" })).toBeDisabled();
  });
});
