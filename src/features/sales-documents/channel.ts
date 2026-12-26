/**
 * Sales-channel setting (ADR-030 D-1). A screen of this module receives one of these as a prop;
 * every channel-specific word, route and price field lives in the setting, never in a component.
 */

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
  emptyTitle: string;
  loadError: string;
}

export interface SalesChannelConfig {
  /** Value of the `channel` query parameter of the list endpoint. */
  channel: string;
  /** Route of the list; the create screen is `${routeBase}/new`. */
  routeBase: string;
  /** Product price field this channel sells at. */
  priceField: "sellPrice";
  listColumns: ListColumn[];
  labels: SalesChannelLabels;
}
