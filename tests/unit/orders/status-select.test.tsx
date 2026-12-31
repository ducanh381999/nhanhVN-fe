/**
 * StatusSelect: the 18 statuses of EP-027 in lifecycle order under 7 group labels, in a native select
 * (BR-115, AC-023-21).
 */
import React from "react";
import { describe, it, expect, vi } from "vitest";
import userEvent from "@testing-library/user-event";
import { renderWithProviders, screen, within } from "../test-utils/render";
import { StatusSelect, groupStatuses } from "@/features/orders/StatusSelect";
import { STATUSES } from "./order-test-support";

function renderSelect(props: Partial<React.ComponentProps<typeof StatusSelect>> = {}) {
  const onChange = vi.fn();
  renderWithProviders(
    <>
      <label htmlFor="s">Trạng thái</label>
      <StatusSelect id="s" value="" onChange={onChange} load="success" items={STATUSES} {...props} />
    </>,
  );
  return onChange;
}

describe("groupStatuses", () => {
  it("makes 7 groups in the order they first appear, each with its statuses in the order given", () => {
    const groups = groupStatuses(STATUSES);
    expect(groups.map((g) => g.name)).toEqual(["Đang xử lý", "Chờ xử lý tồn", "Kho", "Vận chuyển", "Kết thúc", "Hủy", "Hoàn"]);
    expect(groups.map((g) => g.items.map((i) => Number(i.code)))).toEqual([
      [54, 57, 55, 56],
      [68, 73],
      [42, 40],
      [43, 59],
      [60, 61],
      [63, 64, 58],
      [71, 74, 72],
    ]);
  });

  it("is empty for no statuses", () => {
    expect(groupStatuses([])).toEqual([]);
  });
});

describe("StatusSelect", () => {
  it("offers all statuses first and then the 18 names under their 7 group labels", () => {
    renderSelect();
    const select = screen.getByRole("combobox", { name: "Trạng thái" });
    const groups = within(select).getAllByRole("group");
    expect(groups.map((g) => g.getAttribute("label"))).toEqual([
      "Đang xử lý",
      "Chờ xử lý tồn",
      "Kho",
      "Vận chuyển",
      "Kết thúc",
      "Hủy",
      "Hoàn",
    ]);
    const options = within(select).getAllByRole("option");
    expect(options.map((o) => o.textContent)).toEqual([
      "Tất cả trạng thái",
      "Mới",
      "Chờ xác nhận",
      "Đang xác nhận",
      "Đã xác nhận",
      "Hết hàng",
      "Đổi kho hàng",
      "Đang đóng gói",
      "Đã đóng gói",
      "Chờ thu gom",
      "Đang chuyển",
      "Thành công",
      "Thất bại",
      "Khách hủy",
      "Hệ thống hủy",
      "HVC hủy",
      "Đang hoàn",
      "Xác nhận hoàn",
      "Đã hoàn",
    ]);
    expect(within(groups[1]).getAllByRole("option").map((o) => o.textContent)).toEqual(["Hết hàng", "Đổi kho hàng"]);
  });

  it("uses the status code as the option value", () => {
    renderSelect({ value: "68" });
    const select = screen.getByRole("combobox", { name: "Trạng thái" });
    expect(select).toHaveValue("68");
    expect(within(select).getByRole("option", { name: "Hết hàng" })).toHaveAttribute("value", "68");
    expect(within(select).getByRole("option", { name: "Tất cả trạng thái" })).toHaveAttribute("value", "");
  });

  it("reports the code of the chosen status, and an empty value for all", async () => {
    const onChange = renderSelect({ value: "54" });
    const select = screen.getByRole("combobox", { name: "Trạng thái" });
    await userEvent.selectOptions(select, "Thành công");
    expect(onChange).toHaveBeenLastCalledWith("60");
    await userEvent.selectOptions(select, "Tất cả trạng thái");
    expect(onChange).toHaveBeenLastCalledWith("");
  });

  it("is disabled while the statuses load", () => {
    renderSelect({ load: "loading", items: [], value: "55" });
    const select = screen.getByRole("combobox", { name: "Trạng thái" });
    expect(select).toBeDisabled();
    expect(within(select).getAllByRole("option").map((o) => o.textContent)).toEqual(["Đang tải…"]);
  });

  it("is disabled with a message when the statuses cannot be loaded", () => {
    renderSelect({ load: "error", items: [] });
    const select = screen.getByRole("combobox", { name: "Trạng thái" });
    expect(select).toBeDisabled();
    expect(within(select).getAllByRole("option").map((o) => o.textContent)).toEqual(["Không tải được"]);
  });

  it("passes aria-describedby on", () => {
    renderSelect({ "aria-describedby": "note" });
    expect(screen.getByRole("combobox", { name: "Trạng thái" })).toHaveAttribute("aria-describedby", "note");
  });
});
