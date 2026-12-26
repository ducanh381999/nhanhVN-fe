/**
 * The retail channel setting (ADR-030 D-1). The only place that holds retail wording and routes.
 */
import type { SalesChannelConfig } from "@/features/sales-documents/channel";

export const RETAIL_CHANNEL: SalesChannelConfig = {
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
