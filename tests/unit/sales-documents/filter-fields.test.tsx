/**
 * The drawer field list of the retail channel (BR-064; AC-021-28, -29): 21 fields in order, nine
 * disabled, and every working field maps to one state key.
 */
import { describe, it, expect } from "vitest";
import { RETAIL_FILTER_FIELDS, RETAIL_CHANNEL } from "@/features/retail-sales/retail-channel";

const ORDER = [
  "ID Hóa đơn",
  "Cửa hàng",
  "Thời gian",
  "Khách hàng",
  "Sản phẩm",
  "Đặc điểm",
  "IMEI",
  "ID đơn hàng",
  "Nhãn",
  "Hạn thanh toán",
  "Danh mục",
  "Danh mục nội bộ",
  "Nhãn khách hàng",
  "Nhân viên thu ngân",
  "Nhân viên bán hàng",
  "Nhân viên kỹ thuật",
  "Mã số thuế công ty",
  "Mã giảm giá",
  "Mô tả",
  "Nguồn khách hàng",
  "Tên công ty",
];

const DISABLED = [
  "Đặc điểm",
  "IMEI",
  "ID đơn hàng",
  "Nhãn",
  "Hạn thanh toán",
  "Danh mục nội bộ",
  "Nhân viên kỹ thuật",
  "Mã giảm giá",
  "Nguồn khách hàng",
];

describe("RETAIL_FILTER_FIELDS", () => {
  it("lists the 21 fields in BR-064 order (AC-021-28)", () => {
    expect(RETAIL_FILTER_FIELDS.map((f) => f.label)).toEqual(ORDER);
  });

  it("disables exactly nine fields (AC-021-29)", () => {
    const off = RETAIL_FILTER_FIELDS.filter((f) => f.kind === "disabled").map((f) => f.label);
    expect(off).toEqual(DISABLED);
  });

  it("gives the 12 working fields distinct state keys", () => {
    const working = RETAIL_FILTER_FIELDS.filter((f) => f.kind !== "disabled");
    expect(working).toHaveLength(12);
    expect(new Set(working.map((f) => f.key)).size).toBe(12);
  });

  it("is the list the retail setting hands to the drawer", () => {
    expect(RETAIL_CHANNEL.filterFields).toBe(RETAIL_FILTER_FIELDS);
  });
});
