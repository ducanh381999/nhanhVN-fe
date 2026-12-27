/**
 * The wholesale channel setting (ADR-033 D-1, technical-design §25.6). Wording, route and the
 * list switches of SCR-032 live here and nowhere else; the page is a thin wrapper.
 * W1 values: `createEnabled` and `rowCancelEnabled` are false until T-351 (CHG-005) turns both on.
 */
import { RETAIL_CHANNEL, RETAIL_FILTER_FIELDS } from "@/features/retail-sales/retail-channel";
import { toPosConfig, type SalesChannelConfig } from "@/features/sales-documents/channel";
import type { PosLabels } from "@/features/sales-documents/pos-state";

/** Wording of the create screen SCR-033 (T-351 builds it). Same keys as retail, wholesale words. */
const WHOLESALE_POS_LABELS: PosLabels = {
  ...RETAIL_CHANNEL.pos,
  title: "Bán sỉ",
  columns: { ...RETAIL_CHANNEL.pos.columns, price: "Giá bán sỉ" },
};

/** The one wholesale setting. Same columns as retail (BR-098); drawer fields as retail (FR-022-5). */
export const WHOLESALE_CHANNEL: SalesChannelConfig = {
  filterFields: RETAIL_FILTER_FIELDS,
  channel: "wholesale",
  routeBase: "/sales/stores/wholesale",
  priceField: "sellPrice",
  // ASSUMPTION (handoff HO-279): the customer type for wholesale is "wholesale" (Khách buôn).
  customerType: "wholesale",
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
  createEnabled: false,
  createMenu: true,
  rowCancelEnabled: false,
  keepListState: true,
  labels: {
    ...RETAIL_CHANNEL.labels,
    title: "Bán sỉ",
    characteristic: "Đặc điểm",
    emptyTitle: "Không tìm thấy dữ liệu",
  },
};

/** The create-screen view of `WHOLESALE_CHANNEL` (SCR-033, T-351). */
export const WHOLESALE_POS_CHANNEL = toPosConfig(WHOLESALE_CHANNEL);
