/**
 * The 49 fields of the advanced filter drawer SCR-035 (REQ-023 BR-147, RT-3; AC-023-27, 28; ADR-036 D-2).
 * The key lists below are literals copied from `docs/api-contracts/orders-api.md` "Field keys (RT-3 order)",
 * not read back from the module under test, so a drift between the drawer and the contract fails here.
 */
import { describe, it, expect } from "vitest";
import {
  ERROR_FIELD,
  FILTER_COLUMNS,
  ORDER_FILTER_FIELDS,
  UNSUPPORTED,
  fieldOfKey,
  fieldsOfColumn,
  type FilterColumn,
  type OrderFilterField,
  type WorkingField,
} from "@/features/orders/order-filter-fields";

/** Orders contract, "Field keys": the 49 keys by drawer column (13, 12, 12, 12). */
const COLUMN_KEYS: Record<FilterColumn, string[]> = {
  1: ["createdDate", "customer", "trackingCode", "totalQuantity", "lineQuantity", "district", "createdByName", "salespersonName", "packer", "careStaff", "companyName", "taxCode", "technician"],
  2: ["depot", "customerType", "characteristic", "category", "couponCode", "affiliateCode", "carrierConnection", "carrierAccount", "codAmount", "cancelReason", "paymentMethod", "reconciliation"],
  3: ["status", "number", "salesChannel", "fanpage", "label", "customerTag", "orderType", "stockIssued", "orderSource", "handoverReportNumber", "note", "careNote"],
  4: ["product", "carrier", "imei", "city", "apiId", "kind", "confirmedDate", "packedDate", "shippedDate", "completedDate", "handoverStatus", "purchaseOrderNumber"],
};

/** Orders contract, "Field keys": the 24 bold keys, markable and working, in column order. */
const WORKING_KEYS = [
  "createdDate", "customer", "totalQuantity", "lineQuantity", "createdByName", "salespersonName", "companyName", "taxCode",
  "depot", "customerType", "characteristic", "category", "paymentMethod",
  "status", "number", "salesChannel", "customerTag", "stockIssued", "note",
  "product", "confirmedDate", "packedDate", "shippedDate", "completedDate",
];

/** RT-3 and drawer image A: the labels in the order of each column. */
const COLUMN_LABELS: Record<FilterColumn, string[]> = {
  1: ["Ngày tạo", "Khách hàng", "Mã vận đơn", "Số lượng SP", "Số lượng 1 SP", "Quận/huyện", "Người tạo", "NV bán hàng", "Người đóng gói", "NV CSKH", "Tên công ty", "Mã số thuế công ty", "Nhân viên kỹ thuật"],
  2: ["Cửa hàng", "Loại khách hàng", "Đặc điểm", "Danh mục", "Mã giảm giá", "Mã affiliate", "Kết nối VC", "Tài khoản VC", "Tổng thu hộ", "Lý do hủy hàng", "Thanh toán", "Đối soát"],
  3: ["Trạng thái", "ID", "Kênh bán", "Fanpage", "Nhãn", "Nhãn khách hàng", "Kiểu", "Xuất kho", "Nguồn đơn hàng", "ID biên bản", "Ghi chú", "Ghi chú CSKH (Nội bộ)"],
  4: ["Sản phẩm", "Hãng vận chuyển", "IMEI", "Thành phố", "ID từ API", "Loại", "Ngày xác nhận", "Ngày đóng gói", "Ngày gửi hàng", "Ngày giao hàng", "Trạng thái bàn giao", "ID đơn hàng mua"],
};

/** EP-025 query parameters of the 24 working fields (orders contract, EP-025 table). */
const WORKING_PARAMS = [
  "from", "to", "customer", "totalQuantityFrom", "totalQuantityTo", "lineQuantityFrom", "lineQuantityTo",
  "createdByName", "salespersonName", "companyName", "taxCode",
  "depotId", "customerType", "characteristic", "categoryId", "paymentMethod",
  "status", "number", "channelId", "customerTag", "stockIssued", "note",
  "product", "confirmedFrom", "confirmedTo", "packedFrom", "packedTo", "shippedFrom", "shippedTo", "completedFrom", "completedTo",
];

const working = (): WorkingField[] => ORDER_FILTER_FIELDS.filter((f): f is WorkingField => f.support === "working");
const disabled = () => ORDER_FILTER_FIELDS.filter((f) => f.support === "disabled");

/** The query parameters a working field edits. */
function paramsOf(field: WorkingField): string[] {
  const c = field.control;
  switch (c.kind) {
    case "dateRange":
    case "numberRange":
      return [c.from, c.to];
    case "text":
    case "choice":
      return [c.param];
    case "store":
      return ["depotId"];
    case "status":
      return ["status"];
    case "channel":
      return ["channelId"];
    case "category":
      return ["categoryId"];
    case "customerTag":
      return ["customerTag"];
  }
}

describe("the 49 fields in four columns (AC-023-27)", () => {
  it("has 49 fields with 49 different keys", () => {
    expect(ORDER_FILTER_FIELDS).toHaveLength(49);
    expect(new Set(ORDER_FILTER_FIELDS.map((f) => f.key)).size).toBe(49);
  });

  it("has columns of 13, 12, 12 and 12 fields", () => {
    expect(FILTER_COLUMNS).toEqual([1, 2, 3, 4]);
    expect(FILTER_COLUMNS.map((c) => fieldsOfColumn(c).length)).toEqual([13, 12, 12, 12]);
  });

  it.each(FILTER_COLUMNS.map((c) => [c]))("column %i holds the keys of the contract in its order", (column) => {
    expect(fieldsOfColumn(column).map((f) => f.key)).toEqual(COLUMN_KEYS[column]);
  });

  it("is in the order of the columns: all of column 1, then 2, 3 and 4", () => {
    expect(ORDER_FILTER_FIELDS.map((f) => f.key)).toEqual([...COLUMN_KEYS[1], ...COLUMN_KEYS[2], ...COLUMN_KEYS[3], ...COLUMN_KEYS[4]]);
  });

  it.each(FILTER_COLUMNS.map((c) => [c]))("column %i has the labels of drawer image A in order", (column) => {
    expect(fieldsOfColumn(column).map((f) => f.label)).toEqual(COLUMN_LABELS[column]);
  });

  it("finds a field by its key", () => {
    expect(fieldOfKey("totalQuantity")?.label).toBe("Số lượng SP");
    expect(fieldOfKey("orderSource")?.label).toBe("Nguồn đơn hàng");
    expect(fieldOfKey("nope")).toBeUndefined();
  });
});

describe("24 working fields and 25 disabled (AC-023-28, AC-023-43)", () => {
  it("has the 24 working keys of the contract, in order", () => {
    expect(working().map((f) => f.key)).toEqual(WORKING_KEYS);
    expect(working()).toHaveLength(24);
  });

  it("has 25 disabled fields: every key that is not working", () => {
    expect(disabled()).toHaveLength(25);
    const expected = Object.values(COLUMN_KEYS).flat().filter((k) => !WORKING_KEYS.includes(k));
    expect(disabled().map((f) => f.key)).toEqual(expected);
  });

  it.each([["trackingCode"], ["carrier"]])(
    "%s, a field of a later phase, is disabled",
    (key) => {
      expect(fieldOfKey(key)?.support).toBe("disabled");
    },
  );

  it("draws ID từ API greyed and Tổng thu hộ with its comparison select and amount", () => {
    expect(fieldOfKey("apiId")).toMatchObject({ label: "ID từ API", support: "disabled", control: "greyed" });
    expect(fieldOfKey("codAmount")).toMatchObject({ label: "Tổng thu hộ", support: "disabled", control: "amount" });
  });

  it.each([
    ["confirmedDate", "confirmedFrom", "confirmedTo"],
    ["packedDate", "packedFrom", "packedTo"],
    ["shippedDate", "shippedFrom", "shippedTo"],
  ])("draws %s, a date of O2, as a working range of %s and %s", (key, from, to) => {
    expect(fieldOfKey(key)).toMatchObject({ support: "working", control: { kind: "dateRange", from, to } });
  });

  it("gives the working fields exactly the query parameters of EP-025 and no other", () => {
    const params = working().flatMap(paramsOf);
    expect([...params].sort()).toEqual([...WORKING_PARAMS].sort());
    expect(new Set(params).size).toBe(params.length);
  });

  it("gives a disabled field no parameter: its control is a plain kind with no key to send", () => {
    for (const f of disabled()) {
      expect(["text", "select", "dateRange", "amount", "greyed"]).toContain(f.control);
      expect(Object.keys(f).sort()).toEqual(["column", "control", "key", "label", "support"]);
    }
  });

  it("names the hint 'Chưa hỗ trợ'", () => {
    expect(UNSUPPORTED).toBe("Chưa hỗ trợ");
  });
});

describe("the working fields' controls", () => {
  const control = (key: string) => (fieldOfKey(key) as WorkingField).control;

  it("uses the two ranges of whole numbers with a help line", () => {
    expect(control("totalQuantity")).toMatchObject({ kind: "numberRange", from: "totalQuantityFrom", to: "totalQuantityTo", error: "totalQuantity" });
    expect(control("lineQuantity")).toMatchObject({ kind: "numberRange", from: "lineQuantityFrom", to: "lineQuantityTo", error: "lineQuantity" });
    for (const key of ["totalQuantity", "lineQuantity"]) {
      expect((control(key) as { hint: string }).hint.length).toBeGreaterThan(10);
    }
  });

  it("shares Ngày tạo, ID, Khách hàng, Sản phẩm, Trạng thái and Cửa hàng with the quick bar by their draft keys", () => {
    expect(control("createdDate")).toMatchObject({ kind: "dateRange", from: "from", to: "to" });
    expect(control("number")).toMatchObject({ kind: "text", param: "number", numeric: true });
    expect(control("customer")).toMatchObject({ kind: "text", param: "customer" });
    expect(control("product")).toMatchObject({ kind: "text", param: "product" });
    expect(control("status")).toMatchObject({ kind: "status" });
    expect(control("depot")).toMatchObject({ kind: "store" });
  });

  it("offers Khách lẻ and Khách buôn, in this order, for Loại khách hàng (AC-023-35)", () => {
    expect((control("customerType") as { options: unknown }).options).toEqual([
      { value: "retail", label: "Khách lẻ" },
      { value: "wholesale", label: "Khách buôn" },
    ]);
  });

  it("offers Có chiết khấu and Còn công nợ for Đặc điểm (AC-023-36)", () => {
    expect((control("characteristic") as { options: unknown }).options).toEqual([
      { value: "discount", label: "Có chiết khấu" },
      { value: "debt", label: "Còn công nợ" },
    ]);
  });

  it("offers exactly Tiền mặt, Chuyển khoản, Quẹt thẻ and Khác for Thanh toán (AC-023-37)", () => {
    expect((control("paymentMethod") as { options: unknown }).options).toEqual([
      { value: "cash", label: "Tiền mặt" },
      { value: "bankTransfer", label: "Chuyển khoản" },
      { value: "card", label: "Quẹt thẻ" },
      { value: "other", label: "Khác" },
    ]);
  });

  it("offers Đã xuất kho as true and Chưa xuất kho as false for Xuất kho (AC-023-38)", () => {
    expect((control("stockIssued") as { options: unknown }).options).toEqual([
      { value: "true", label: "Đã xuất kho" },
      { value: "false", label: "Chưa xuất kho" },
    ]);
  });

  it("limits each text field to the length the server accepts (EP-025)", () => {
    const limit = (key: string) => (control(key) as { maxLength: number }).maxLength;
    expect(["customer", "product", "createdByName", "salespersonName", "note"].map(limit)).toEqual([100, 100, 100, 100, 100]);
    expect(limit("companyName")).toBe(200);
    expect(limit("taxCode")).toBe(20);
    expect(limit("number")).toBe(19);
  });
});

describe("ERROR_FIELD", () => {
  it("names a working field for every message the drawer can show", () => {
    const keys = new Set(working().map((f) => f.key));
    for (const [message, key] of Object.entries(ERROR_FIELD)) {
      expect(keys.has(key), `${message} -> ${key}`).toBe(true);
    }
    expect(Object.keys(ERROR_FIELD).sort()).toEqual([
      "completedRange",
      "confirmedRange",
      "lineQuantity",
      "number",
      "packedRange",
      "range",
      "shippedRange",
      "totalQuantity",
    ]);
  });

  it("points a range message at the field that draws that range", () => {
    const field = (key: string): OrderFilterField => fieldOfKey(ERROR_FIELD[key as keyof typeof ERROR_FIELD])!;
    expect(field("totalQuantity").label).toBe("Số lượng SP");
    expect(field("lineQuantity").label).toBe("Số lượng 1 SP");
    expect(field("range").label).toBe("Ngày tạo");
    expect(field("completedRange").label).toBe("Ngày giao hàng");
    expect(field("number").label).toBe("ID");
  });
});
