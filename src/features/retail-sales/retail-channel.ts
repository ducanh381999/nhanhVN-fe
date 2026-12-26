/**
 * The retail channel setting (ADR-030 D-1). The only place that holds retail wording and routes.
 */
import type { FilterableChannelConfig, FilterFieldSchema } from "@/features/sales-documents/filter-fields";

const off = (label: string): FilterFieldSchema => ({ kind: "disabled", key: label, label });

/**
 * The 21 drawer fields in BR-064 order (AC-021-28). Nine have no data yet: they are shown
 * disabled and never sent (AC-021-29).
 */
export const RETAIL_FILTER_FIELDS: FilterFieldSchema[] = [
  { kind: "number", key: "number", label: "ID Hóa đơn" },
  { kind: "select", key: "store", label: "Cửa hàng" },
  { kind: "dateRange", key: "range", label: "Thời gian" },
  { kind: "text", key: "customer", label: "Khách hàng", maxLength: 100 },
  { kind: "text", key: "product", label: "Sản phẩm", maxLength: 100 },
  off("Đặc điểm"),
  off("IMEI"),
  off("ID đơn hàng"),
  off("Nhãn"),
  off("Hạn thanh toán"),
  { kind: "reference", key: "categoryId", label: "Danh mục", source: "categories" },
  off("Danh mục nội bộ"),
  { kind: "reference", key: "customerTag", label: "Nhãn khách hàng", source: "customerTags" },
  { kind: "reference", key: "createdByUserId", label: "Nhân viên thu ngân", source: "users" },
  { kind: "reference", key: "salespersonUserId", label: "Nhân viên bán hàng", source: "users" },
  off("Nhân viên kỹ thuật"),
  { kind: "text", key: "taxCode", label: "Mã số thuế công ty", maxLength: 20 },
  off("Mã giảm giá"),
  { kind: "text", key: "note", label: "Mô tả", maxLength: 100 },
  off("Nguồn khách hàng"),
  { kind: "text", key: "companyName", label: "Tên công ty", maxLength: 200 },
];

export const RETAIL_CHANNEL: FilterableChannelConfig = {
  filterFields: RETAIL_FILTER_FIELDS,
  channel: "retail",
  routeBase: "/sales/stores/retail",
  priceField: "sellPrice",
  listColumns: [
    { key: "creator", header: "Người tạo" },
    { key: "number", header: "ID" },
    { key: "customer", header: "Khách hàng" },
    { key: "product", header: "Sản phẩm" },
    { key: "price", header: "Giá bán", numeric: true },
    { key: "quantity", header: "SL", numeric: true },
    { key: "discount", header: "Chiết khấu", numeric: true },
    { key: "total", header: "Tổng tiền", numeric: true },
    { key: "payment", header: "Thanh toán", numeric: true },
    { key: "note", header: "Ghi chú" },
  ],
  labels: {
    title: "Bán lẻ",
    tabAll: "Tất cả",
    tabConfirmPayment: "Xác nhận thanh toán",
    actions: "Thao tác",
    addNew: "Thêm mới",
    filterApply: "Lọc",
    filterMore: "Bộ lọc nâng cao",
    unsupported: "Chưa hỗ trợ",
    numberFilter: "ID Hóa đơn",
    storeFilter: "Cửa hàng",
    allStores: "Tất cả cửa hàng",
    customerFilter: "Khách hàng",
    productFilter: "Sản phẩm",
    rangeLabel: "Thời gian",
    tableName: "Danh sách hóa đơn",
    emptyTitle: "Không tìm thấy hóa đơn",
    loadError: "Không tải được danh sách hóa đơn.",
  },
};
