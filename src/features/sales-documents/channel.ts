/**
 * Sales-channel setting (ADR-030 D-1). A screen of this module receives one of these as a prop;
 * every channel-specific word, route and price field lives in the setting, never in a component.
 */

import type { FilterFieldSchema } from "./filter-fields";
import type { PosLabels } from "./pos-state";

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

/** Product price fields a channel can sell at (a key of the EP-059 product). */
export type SalesPriceField = "sellPrice";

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
}

/** The create-screen part of a setting, for the screen that takes it as a prop. */
export function toPosConfig(config: SalesChannelConfig): PosChannelConfig {
  return {
    channel: config.channel,
    priceField: config.priceField,
    customerType: config.customerType,
    labels: config.pos,
  };
}
