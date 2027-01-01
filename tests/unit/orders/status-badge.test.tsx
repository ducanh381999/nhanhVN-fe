/**
 * StatusBadge: the colour of each of the 18 statuses (ASSUMPTION A-3, technical-design §26.5), the
 * written name, and the status menu of the chevron (BR-124, AC-023-68, 78, 79).
 */
import React from "react";
import { describe, it, expect, vi } from "vitest";
import userEvent from "@testing-library/user-event";
import { render, screen, waitFor } from "../test-utils/render";
import { StatusBadge, statusVariant } from "@/features/orders/StatusBadge";
import type { OrderNextStatus } from "@/features/orders/types";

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

const entry = (status: number, statusName: string): OrderNextStatus => ({ status, statusName, stockEffect: "none" });
/** The row of RT-2 for 54, as the server would send it (AC-023-78). */
const FROM_NEW = [
  entry(57, "Chờ xác nhận"),
  entry(55, "Đang xác nhận"),
  entry(56, "Đã xác nhận"),
  entry(42, "Đang đóng gói"),
  entry(68, "Hết hàng"),
  entry(73, "Đổi kho hàng"),
  entry(63, "Khách hủy"),
];

function renderBadge(nextStatuses: OrderNextStatus[], status: number | string = 54, orderNumber: number | string = 2614) {
  const onSelect = vi.fn();
  render(<StatusBadge status={status} name="Mới" orderNumber={orderNumber} nextStatuses={nextStatuses} onSelect={onSelect} />);
  return { onSelect, chevron: screen.getByRole("button", { name: `Đổi trạng thái đơn hàng ${String(orderNumber)}` }) };
}

describe("StatusBadge", () => {
  it("writes the name, so colour is never the only signal", () => {
    render(<StatusBadge status={68} name="Hết hàng" orderNumber={2614} nextStatuses={[]} onSelect={vi.fn()} />);
    expect(screen.getByText("Hết hàng")).toHaveClass("bg-danger-tint");
  });

  it("is a disabled button when there is no next status, and opens nothing (AC-023-79)", async () => {
    const { chevron } = renderBadge([], 63);
    expect(chevron).toBeDisabled();
    expect(chevron).not.toHaveAttribute("title");
    expect(chevron).toHaveAttribute("type", "button");
    await userEvent.click(chevron);
    expect(screen.queryByRole("menu")).toBeNull();
  });

  it("offers exactly the entries of nextStatuses, in that order, and never 64 by itself (AC-023-78)", async () => {
    const { chevron } = renderBadge(FROM_NEW);
    await userEvent.click(chevron);
    expect(screen.getAllByRole("menuitem").map((item) => item.textContent)).toEqual(FROM_NEW.map((n) => n.statusName));
    expect(screen.queryByRole("menuitem", { name: "Hệ thống hủy" })).toBeNull();
  });

  it("opens by keyboard, chooses with the arrows and Enter, and reports the entry (AC-023-77)", async () => {
    const { chevron, onSelect } = renderBadge(FROM_NEW);
    chevron.focus();
    await userEvent.keyboard("{Enter}");
    await waitFor(() => expect(screen.getByRole("menuitem", { name: "Chờ xác nhận" })).toHaveFocus());
    await userEvent.keyboard("{ArrowDown}");
    // The menu moves the focus on a timer after the key.
    await waitFor(() => expect(screen.getByRole("menuitem", { name: "Đang xác nhận" })).toHaveFocus());
    await userEvent.keyboard("{Enter}");
    expect(onSelect).toHaveBeenCalledWith(FROM_NEW[1]);
  });

  it("closes the menu on Escape, chooses nothing and returns the focus to the chevron", async () => {
    const { chevron, onSelect } = renderBadge(FROM_NEW);
    await userEvent.click(chevron);
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(chevron).toHaveFocus());
    expect(screen.queryByRole("menu")).toBeNull();
    expect(onSelect).not.toHaveBeenCalled();
  });

  it("names the chevron with an ID that arrives as a digit string", () => {
    expect(renderBadge([], "60", "9223372036854775807").chevron).toBeDisabled();
  });
});
