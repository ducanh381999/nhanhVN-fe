/**
 * The wholesale channel setting (ADR-033 D-1, technical-design §25.6). Wording, route and the
 * list switches of SCR-032 live here and nowhere else; the page is a thin wrapper.
 * W2 values (T-351, CHG-005): create and row cancel are on; price, payment, customer and contract keys are set.
 */
import { RETAIL_CHANNEL, RETAIL_FILTER_FIELDS } from "@/features/retail-sales/retail-channel";
import { toPosConfig, type SalesChannelConfig } from "@/features/sales-documents/channel";
import type { PosLabels } from "@/features/sales-documents/pos-state";

/** Wording of the create screen SCR-033 (T-351 builds it). Same keys as retail, wholesale words. */
const WHOLESALE_POS_LABELS: PosLabels = {
  ...RETAIL_CHANNEL.pos,
  title: "Bán sỉ",
  // W2 (§25.6): bottom tabs Khách hàng, Xuất hóa đơn, Quà tặng; no Ca làm việc.
  disabledTabs: ["Xuất hóa đơn", "Quà tặng"],
  columns: { ...RETAIL_CHANNEL.pos.columns, price: "Giá bán sỉ" },
};

/** The one wholesale setting. Same columns as retail (BR-098); drawer fields as retail (FR-022-5). */
export const WHOLESALE_CHANNEL: SalesChannelConfig = {
  filterFields: RETAIL_FILTER_FIELDS,
  channel: "wholesale",
  routeBase: "/sales/stores/wholesale",
  priceField: "wholesalePrice",
  // ASSUMPTION (handoff HO-279): the customer type for wholesale is "wholesale" (Khách buôn).
  customerType: "wholesale",
  paymentPolicy: "partial",
  // The 12 fields of AC-022-42, in display order.
  customerFields: [
    "phone",
    "cardCode",
    "source",
    "name",
    "tags",
    "group",
    "address",
    "gender",
    "dateOfBirth",
    "address3",
    "email",
    "note",
  ],
  contractFields: true,
  disabledExtras: ["Tiếp tục thêm"],
  pos: WHOLESALE_POS_LABELS,
  listColumns: RETAIL_CHANNEL.listColumns,
  tabs: [
    { key: "wholesale", label: "Hóa đơn bán sỉ" },
    { key: "discount", label: "Có chiết khấu", characteristic: "discount" },
    { key: "debt", label: "Có công nợ", characteristic: "debt" },
  ],
  characteristicOptions: { discount: "Có chiết khấu", debt: "Còn công nợ" },
  showProductQuickFilter: false,
  emptyResult: "banner",
  createEnabled: true,
  createMenu: true,
  rowCancelEnabled: true,
  keepListState: true,
  labels: {
    ...RETAIL_CHANNEL.labels,
    title: "Bán sỉ",
    characteristic: "Đặc điểm",
    emptyTitle: "Không tìm thấy dữ liệu",
    // The system does not refund money already received (AC-022-88).
    cancelPaidNotice: "Số tiền đã thu {amount} đ sẽ không được hệ thống hoàn lại.",
  },
};

/** The create-screen view of `WHOLESALE_CHANNEL` (SCR-033, T-351). */
export const WHOLESALE_POS_CHANNEL = toPosConfig(WHOLESALE_CHANNEL);
