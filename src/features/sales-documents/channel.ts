/**
 * Sales-channel setting (ADR-030 D-1). A screen of this module receives one of these as a prop;
 * every channel-specific word, route and price field lives in the setting, never in a component.
 */

import type { FilterFieldSchema } from "./filter-fields";
import type { CustomerFieldKey, PaymentPolicy, PosLabels } from "./pos-state";

/** Keys of the list columns, in display order. */
export type ListColumnKey =
  | "creator"
  | "number"
  | "customer"
  | "product"
  | "price"
  | "quantity"
  | "discount"
  | "total"
  | "payment"
  | "note";

export interface ListColumn {
  key: ListColumnKey;
  header: string;
  /** Right-aligned figures. */
  numeric?: boolean;
}

export interface SalesChannelLabels {
  /** Page title. */
  title: string;
  tabAll: string;
  tabConfirmPayment: string;
  actions: string;
  addNew: string;
  filterApply: string;
  filterMore: string;
  /** Hint of a control that exists but is not supported yet. */
  unsupported: string;
  numberFilter: string;
  storeFilter: string;
  allStores: string;
  customerFilter: string;
  productFilter: string;
  rangeLabel: string;
  tableName: string;
  /** Text of the empty panel, or of the banner when `emptyResult` is "banner". */
  emptyTitle: string;
  loadError: string;
  /**
   * Sentence added to the cancel confirmation when money was received; `{amount}` is the paid amount
   * as the list shows it. A string, not a function: the page is a server component (design D17-3).
   */
  cancelPaidNotice?: string;
  /** Caption of the select that shows the characteristic of the active tab (needs `characteristicOptions`). */
  characteristic?: string;
}

/** One tab of the list. A tab with a `characteristic` sends it on EP-057 while it is active. */
export interface ListTab {
  key: string;
  label: string;
  characteristic?: string;
  /** Shown but not usable; carries the "unsupported" hint. */
  disabled?: boolean;
}

/** Product price fields a channel can sell at (a key of the EP-059 product). */
export type SalesPriceField = "sellPrice" | "wholesalePrice";

/**
 * The only price field EP-059 returns today. Only a caller that does not pass its channel's field
 * (a test) relies on it; the screens always pass `config.priceField`.
 */
export const DEFAULT_PRICE_FIELD: SalesPriceField = "sellPrice";

/** The create screen's view of the setting: what it sends, what it prices at and what it says. */
export interface PosChannelConfig {
  /** Value of `channel` sent on save (contract `SalesChannel`). */
  channel: string;
  /** Product price field this channel sells at. */
  priceField: SalesPriceField;
  /** Type of a customer created on the create screen (customers-api `CustomerType`). */
  customerType: string;
  labels: PosLabels;
  // Differences of the create screen (technical-design §25.6, ADR-033 D-1). All optional; absent = the default screen.
  /** "partial": a balance may stay (wholesale). Default "full". */
  paymentPolicy?: PaymentPolicy;
  /** Fields of the customer tab, in order. Default: the built default set. */
  customerFields?: CustomerFieldKey[];
  /** Show Ngày ký hợp đồng and Số PO - Hợp đồng. Default false. */
  contractFields?: boolean;
  /** Texts of controls shown disabled with the "unsupported" hint (for example "Tiếp tục thêm"). Default none. */
  disabledExtras?: string[];
}

/** One setting per channel: the list screen, the drawer and the create screen all read this. */
export interface SalesChannelConfig {
  /** Value of the `channel` query parameter of the list endpoint and of `channel` on save. */
  channel: string;
  /** Route of the list; the create screen is `${routeBase}/new`. */
  routeBase: string;
  /** Product price field this channel sells at. */
  priceField: SalesPriceField;
  /** Type of a customer created on the create screen; stated here, never taken from `channel`. */
  customerType: string;
  listColumns: ListColumn[];
  labels: SalesChannelLabels;
  /** Drawer fields in display order. None means the drawer is not offered. */
  filterFields?: FilterFieldSchema[];
  /** Wording of the create screen. */
  pos: PosLabels;

  // List differences (technical-design §25.6, ADR-033 D-1). All optional; absent = the default list.
  /** Tabs of the list. Default: `labels.tabAll` (active) and `labels.tabConfirmPayment` (disabled). */
  tabs?: ListTab[];
  /** Text of the select "characteristic" by characteristic value. Needed with `labels.characteristic`. */
  characteristicOptions?: Record<string, string>;
  /** Show the quick filter on products. Default true. */
  showProductQuickFilter?: boolean;
  /** What an empty result looks like: "panel" (default) or a banner above the table, header kept. */
  emptyResult?: "panel" | "banner";
  /** "Thêm mới" opens the create screen. Default true; false shows it disabled. */
  createEnabled?: boolean;
  /** Show the chevron beside "Thêm mới", always disabled. Default false. */
  createMenu?: boolean;
  /** The row action cancels the invoice. Default true; false shows it disabled. */
  rowCancelEnabled?: boolean;
  /** Keep tab, applied filters and page in memory while the create screen is open (ADR-033 D-4). Default false. */
  keepListState?: boolean;

  // Create-screen differences (T-350); passed through `toPosConfig`.
  paymentPolicy?: PaymentPolicy;
  customerFields?: CustomerFieldKey[];
  contractFields?: boolean;
  disabledExtras?: string[];
}

/** The create-screen part of a setting, for the screen that takes it as a prop. */
export function toPosConfig(config: SalesChannelConfig): PosChannelConfig {
  return {
    channel: config.channel,
    priceField: config.priceField,
    customerType: config.customerType,
    labels: config.pos,
    paymentPolicy: config.paymentPolicy,
    customerFields: config.customerFields,
    contractFields: config.contractFields,
    disabledExtras: config.disabledExtras,
  };
}
