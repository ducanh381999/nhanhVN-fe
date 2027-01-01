/**
 * The 49 fields of the advanced filter drawer SCR-035, tab "Tất cả bộ lọc" (REQ-023 BR-147, RT-3 of
 * `business-rules.md`; technical-design §26.5 "Drawer" and §26.6). Four columns of 13, 12, 12 and 12 fields
 * in the order of drawer image A, each with the key of orders-api.md "Field keys". That key is also the key
 * of the star (EP-064..EP-066), so the drawer and the favorites name a field the same way.
 *
 * Since O2, 24 fields work (the three order-history dates joined) and 25 are disabled with "Chưa hỗ trợ" and
 * never sent: Mã vận đơn and Hãng vận chuyển until O3, and 23 that have no data. A disabled field has no query parameter at all (the query builder has no key for it),
 * so nothing it holds could reach a request. The backend owns which keys can be marked (ADR-036 D-2); this
 * list only decides what is drawn, and a test holds both key lists as literals copied from the contract.
 */
import { CHARACTERISTICS, CUSTOMER_TYPES, PAYMENT_METHODS, type OrderDrawerErrors } from "./order-filter-state";

export const UNSUPPORTED = "Chưa hỗ trợ";

export type FilterColumn = 1 | 2 | 3 | 4;

export interface ChoiceOption {
  value: string;
  label: string;
}

/** The text fields and the draft value each one edits (the first three are shared with the quick bar). */
export type TextParam =
  | "number"
  | "customer"
  | "product"
  | "createdByName"
  | "salespersonName"
  | "companyName"
  | "taxCode"
  | "note";

/** The fields that are a short list written here; the value is the parameter's own value. */
export type ChoiceParam = "customerType" | "characteristic" | "paymentMethod" | "stockIssued";

export type WorkingControl =
  /** Two dates under one label; `error` names the message of the range. */
  | {
      kind: "dateRange";
      from: "from" | "confirmedFrom" | "packedFrom" | "shippedFrom" | "completedFrom";
      to: "to" | "confirmedTo" | "packedTo" | "shippedTo" | "completedTo";
      error: "range" | "confirmedRange" | "packedRange" | "shippedRange" | "completedRange";
    }
  /** Whole numbers from 0, either end alone; `hint` is the line the help icon shows. */
  | {
      kind: "numberRange";
      from: "totalQuantityFrom" | "lineQuantityFrom";
      to: "totalQuantityTo" | "lineQuantityTo";
      error: "totalQuantity" | "lineQuantity";
      hint: string;
    }
  | { kind: "text"; param: TextParam; maxLength: number; numeric?: true }
  | { kind: "choice"; param: ChoiceParam; options: readonly ChoiceOption[] }
  /** The shared store value (draft until "Lọc"). */
  | { kind: "store" }
  /** The 18 statuses of EP-027, grouped. */
  | { kind: "status" }
  /** The active sales channels of EP-028. */
  | { kind: "channel" }
  /** The categories of EP-009, searchable. */
  | { kind: "category" }
  /** The customer labels of EP-062, searchable. */
  | { kind: "customerTag" };

/** How a disabled field is drawn: `amount` is Tổng thu hộ (comparison select and amount), `greyed` is ID từ API. */
export type DisabledControl = "text" | "select" | "amount" | "greyed";

interface FieldBase {
  /** The key of orders-api.md "Field keys". */
  key: string;
  /** The label of drawer image A. */
  label: string;
  column: FilterColumn;
}

export interface WorkingField extends FieldBase {
  support: "working";
  control: WorkingControl;
}

export interface DisabledField extends FieldBase {
  support: "disabled";
  control: DisabledControl;
}

export type OrderFilterField = WorkingField | DisabledField;

const CUSTOMER_TYPE_LABELS: Record<(typeof CUSTOMER_TYPES)[number], string> = {
  retail: "Khách lẻ",
  wholesale: "Khách buôn",
};
const CHARACTERISTIC_LABELS: Record<(typeof CHARACTERISTICS)[number], string> = {
  discount: "Có chiết khấu",
  debt: "Còn công nợ",
};
const PAYMENT_LABELS: Record<(typeof PAYMENT_METHODS)[number], string> = {
  cash: "Tiền mặt",
  bankTransfer: "Chuyển khoản",
  card: "Quẹt thẻ",
  other: "Khác",
};

/** AC-023-35: the customer types of REQ-017. AC-023-36: both apply to orders of every channel. AC-023-37: four methods. */
const CUSTOMER_TYPE_OPTIONS: readonly ChoiceOption[] = CUSTOMER_TYPES.map((value) => ({ value, label: CUSTOMER_TYPE_LABELS[value] }));
const CHARACTERISTIC_OPTIONS: readonly ChoiceOption[] = CHARACTERISTICS.map((value) => ({ value, label: CHARACTERISTIC_LABELS[value] }));
const PAYMENT_OPTIONS: readonly ChoiceOption[] = PAYMENT_METHODS.map((value) => ({ value, label: PAYMENT_LABELS[value] }));
/** AC-023-38: "Đã xuất kho" is `stockIssued=true`, "Chưa xuất kho" is `stockIssued=false`. */
const STOCK_ISSUED_OPTIONS: readonly ChoiceOption[] = [
  { value: "true", label: "Đã xuất kho" },
  { value: "false", label: "Chưa xuất kho" },
];

/** Help lines of the two quantity fields (RT-3 "Meaning of the filter"; the wording is ASSUMPTION, Q-023-10). */
const TOTAL_QUANTITY_HINT = "Tổng số lượng của tất cả các dòng trong đơn. Có thể chỉ nhập Từ hoặc chỉ nhập Đến.";
const LINE_QUANTITY_HINT = "Đơn có ít nhất một dòng có số lượng nằm trong khoảng này. Có thể chỉ nhập Từ hoặc chỉ nhập Đến.";

const on = (column: FilterColumn, key: string, label: string, control: WorkingControl): OrderFilterField => ({
  key,
  label,
  column,
  support: "working",
  control,
});
const off = (column: FilterColumn, key: string, label: string, control: DisabledControl = "text"): OrderFilterField => ({
  key,
  label,
  column,
  support: "disabled",
  control,
});

export const ORDER_FILTER_FIELDS: readonly OrderFilterField[] = [
  // Column 1 (13)
  on(1, "createdDate", "Ngày tạo", { kind: "dateRange", from: "from", to: "to", error: "range" }),
  on(1, "customer", "Khách hàng", { kind: "text", param: "customer", maxLength: 100 }),
  off(1, "trackingCode", "Mã vận đơn"),
  on(1, "totalQuantity", "Số lượng SP", {
    kind: "numberRange",
    from: "totalQuantityFrom",
    to: "totalQuantityTo",
    error: "totalQuantity",
    hint: TOTAL_QUANTITY_HINT,
  }),
  on(1, "lineQuantity", "Số lượng 1 SP", {
    kind: "numberRange",
    from: "lineQuantityFrom",
    to: "lineQuantityTo",
    error: "lineQuantity",
    hint: LINE_QUANTITY_HINT,
  }),
  off(1, "district", "Quận/huyện", "select"),
  on(1, "createdByName", "Người tạo", { kind: "text", param: "createdByName", maxLength: 100 }),
  on(1, "salespersonName", "NV bán hàng", { kind: "text", param: "salespersonName", maxLength: 100 }),
  off(1, "packer", "Người đóng gói"),
  off(1, "careStaff", "NV CSKH"),
  on(1, "companyName", "Tên công ty", { kind: "text", param: "companyName", maxLength: 200 }),
  on(1, "taxCode", "Mã số thuế công ty", { kind: "text", param: "taxCode", maxLength: 20 }),
  off(1, "technician", "Nhân viên kỹ thuật"),
  // Column 2 (12)
  on(2, "depot", "Cửa hàng", { kind: "store" }),
  on(2, "customerType", "Loại khách hàng", { kind: "choice", param: "customerType", options: CUSTOMER_TYPE_OPTIONS }),
  on(2, "characteristic", "Đặc điểm", { kind: "choice", param: "characteristic", options: CHARACTERISTIC_OPTIONS }),
  on(2, "category", "Danh mục", { kind: "category" }),
  off(2, "couponCode", "Mã giảm giá"),
  off(2, "affiliateCode", "Mã affiliate"),
  off(2, "carrierConnection", "Kết nối VC", "select"),
  off(2, "carrierAccount", "Tài khoản VC", "select"),
  off(2, "codAmount", "Tổng thu hộ", "amount"),
  off(2, "cancelReason", "Lý do hủy hàng", "select"),
  on(2, "paymentMethod", "Thanh toán", { kind: "choice", param: "paymentMethod", options: PAYMENT_OPTIONS }),
  off(2, "reconciliation", "Đối soát", "select"),
  // Column 3 (12)
  on(3, "status", "Trạng thái", { kind: "status" }),
  on(3, "number", "ID", { kind: "text", param: "number", maxLength: 19, numeric: true }),
  on(3, "salesChannel", "Kênh bán", { kind: "channel" }),
  off(3, "fanpage", "Fanpage", "select"),
  off(3, "label", "Nhãn", "select"),
  on(3, "customerTag", "Nhãn khách hàng", { kind: "customerTag" }),
  off(3, "orderType", "Kiểu", "select"),
  on(3, "stockIssued", "Xuất kho", { kind: "choice", param: "stockIssued", options: STOCK_ISSUED_OPTIONS }),
  off(3, "orderSource", "Nguồn đơn hàng", "select"),
  off(3, "handoverReportNumber", "ID biên bản"),
  on(3, "note", "Ghi chú", { kind: "text", param: "note", maxLength: 100 }),
  off(3, "careNote", "Ghi chú CSKH (Nội bộ)"),
  // Column 4 (12)
  on(4, "product", "Sản phẩm", { kind: "text", param: "product", maxLength: 100 }),
  off(4, "carrier", "Hãng vận chuyển", "select"),
  off(4, "imei", "IMEI"),
  off(4, "city", "Thành phố", "select"),
  off(4, "apiId", "ID từ API", "greyed"),
  off(4, "kind", "Loại", "select"),
  on(4, "confirmedDate", "Ngày xác nhận", { kind: "dateRange", from: "confirmedFrom", to: "confirmedTo", error: "confirmedRange" }),
  on(4, "packedDate", "Ngày đóng gói", { kind: "dateRange", from: "packedFrom", to: "packedTo", error: "packedRange" }),
  on(4, "shippedDate", "Ngày gửi hàng", { kind: "dateRange", from: "shippedFrom", to: "shippedTo", error: "shippedRange" }),
  on(4, "completedDate", "Ngày giao hàng", { kind: "dateRange", from: "completedFrom", to: "completedTo", error: "completedRange" }),
  off(4, "handoverStatus", "Trạng thái bàn giao", "select"),
  off(4, "purchaseOrderNumber", "ID đơn hàng mua"),
];

export const FILTER_COLUMNS: readonly FilterColumn[] = [1, 2, 3, 4];

export function fieldsOfColumn(column: FilterColumn): OrderFilterField[] {
  return ORDER_FILTER_FIELDS.filter((f) => f.column === column);
}

export function fieldOfKey(key: string): OrderFilterField | undefined {
  return ORDER_FILTER_FIELDS.find((f) => f.key === key);
}

/** The field that shows each message of `validateDrawerDraft`, so "Lọc" can open the tab that holds it. */
export const ERROR_FIELD: Record<keyof OrderDrawerErrors, string> = {
  number: "number",
  range: "createdDate",
  confirmedRange: "confirmedDate",
  packedRange: "packedDate",
  shippedRange: "shippedDate",
  completedRange: "completedDate",
  totalQuantity: "totalQuantity",
  lineQuantity: "lineQuantity",
};
