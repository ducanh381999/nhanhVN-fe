/**
 * The retail channel setting (ADR-030 D-1). The only place that holds retail wording and routes.
 */
import { toPosConfig, type SalesChannelConfig } from "@/features/sales-documents/channel";
import type { FilterFieldSchema } from "@/features/sales-documents/filter-fields";
import type { PosLabels } from "@/features/sales-documents/pos-state";

const off =(label: string): FilterFieldSchema => ({ kind: "disabled", key: label, label });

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

/** Wording and price field of the create screen SCR-031 (T-308). Giá bán lẻ = `sellPrice` (BR-070). */
const RETAIL_POS_LABELS: PosLabels = {
    title: "Bán lẻ",
    invoiceTab: "Hóa đơn",
    storeLabel: "Cửa hàng bán",
    storePlaceholder: "Chọn cửa hàng",
    storeGate: "Chọn cửa hàng bán",
    searchLabel: "(F3) Tìm sản phẩm",
    searchPlaceholder: "Tên, mã hoặc mã vạch",
    searchEmpty: "Không tìm thấy sản phẩm",
    searchError: "Không tìm được sản phẩm.",
    searching: "Đang tìm sản phẩm",
    unsupported: "Chưa hỗ trợ",
    retry: "Thử lại",
    stockLabel: "Số tồn",
    stockNotTracked: "Không quản lý tồn kho",
    stockOver: "Vượt tồn kho",
    stockLoading: "Đang tải",
    stockError: "Không tải được số tồn.",
    gridName: "Sản phẩm trong hóa đơn",
    emptyGridTitle: "Chưa có sản phẩm",
    emptyGridHint: "Tìm sản phẩm để thêm vào hóa đơn.",
    deleteSelected: "Xóa dòng đã chọn",
    selectLine: "Chọn dòng",
    customerTab: "Khách hàng",
    customerTabHint: "Chưa chọn khách hàng",
    disabledTabs: ["Xuất hóa đơn", "Quà tặng", "Ca làm việc"],
    columns: {
      product: "Sản phẩm",
      price: "Giá bán lẻ",
      vat: "VAT",
      quantity: "SL",
      stock: "Số tồn",
      goodsAmount: "Tiền hàng",
      lineAmount: "Thành tiền",
    },
};

/** The one retail setting: `channel` and `priceField` are stated here and nowhere else. */
export const RETAIL_CHANNEL: SalesChannelConfig = {
  filterFields: RETAIL_FILTER_FIELDS,
  channel: "retail",
  routeBase: "/sales/stores/retail",
  priceField: "sellPrice",
  customerType: "retail",
  pos: RETAIL_POS_LABELS,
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

/** The create-screen view of `RETAIL_CHANNEL` (SCR-031). Giá bán lẻ = `sellPrice` (BR-070). */
export const RETAIL_POS_CHANNEL = toPosConfig(RETAIL_CHANNEL);
