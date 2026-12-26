/**
 * State of one invoice on the point-of-sale screen (SCR-031, ADR-030 D-2): a reducer with an
 * explicit action set. T-309 (amounts, payment, save), T-310 (customer) and T-313 (several
 * invoices) extend `PosInvoice` and `PosAction`; they do not change what is here.
 */
import { toNumber } from "@/lib/format/number";

/** Everything channel-specific the point-of-sale screen shows (ADR-030 D-1). */
export interface PosLabels {
  title: string;
  /** Tab text is `${invoiceTab} ${n}`. */
  invoiceTab: string;
  storeLabel: string;
  storePlaceholder: string;
  /** Message of the store gate (AC-021-41). */
  storeGate: string;
  searchLabel: string;
  searchPlaceholder: string;
  searchEmpty: string;
  searchError: string;
  searching: string;
  unsupported: string;
  retry: string;
  stockLabel: string;
  stockNotTracked: string;
  stockOver: string;
  stockLoading: string;
  stockError: string;
  gridName: string;
  emptyGridTitle: string;
  emptyGridHint: string;
  deleteSelected: string;
  /** Name of the select-all-free row tick: `${selectLine} <code>`. */
  selectLine: string;
  /** Tab labels of the bottom panel. */
  customerTab: string;
  customerTabHint: string;
  disabledTabs: string[];
  columns: {
    product: string;
    price: string;
    vat: string;
    quantity: string;
    stock: string;
    goodsAmount: string;
    lineAmount: string;
  };
}

export interface PosChannelConfig {
  /** Product price field this channel sells at. */
  priceField: "sellPrice";
  labels: PosLabels;
}

/** Số tồn of a line (BR-082). `error` also covers a product the stock call did not return. */
export type StockState =
  | { status: "loading" }
  | { status: "known"; tracked: boolean; available: number | null }
  | { status: "error" };

export interface PosLine {
  productId: string;
  code: string;
  name: string;
  imageFileId: string | null;
  imageUrl: string | null;
  /** Sell price of the channel's price field, integer VND. */
  unitPrice: number;
  /** Sale VAT rate; `null` when the product has none. */
  vatRate: number | null;
  quantity: number;
  stock: StockState;
  /** Ticked for deletion. */
  selected: boolean;
}

export interface PosInvoice {
  lines: PosLine[];
}

/** What the search gives for one product, already read as numbers (the API may send digit strings). */
export interface PosProductInput {
  id: string;
  code: string;
  name: string;
  imageFileId: string | null;
  imageUrl: string | null;
  unitPrice: number;
  vatRate: number | null;
  stock: StockState;
}

export interface StockUpdate {
  productId: string;
  tracked: boolean;
  available: number | null;
}

export type PosAction =
  | { type: "addProduct"; product: PosProductInput }
  | { type: "toggleSelected"; productId: string; selected: boolean }
  | { type: "removeSelected" }
  /** Store changed or a refresh started: every line waits for its new Số tồn. */
  | { type: "stockLoading" }
  /** EP-060 answered: a line whose product is missing from `items` becomes `error`. */
  | { type: "stockLoaded"; items: StockUpdate[] }
  | { type: "stockFailed" };

export const initialInvoice: PosInvoice = { lines: [] };

export function posReducer(state: PosInvoice, action: PosAction): PosInvoice {
  switch (action.type) {
    case "addProduct": {
      const { product } = action;
      const existing = state.lines.find((l) => l.productId === product.id);
      if (existing) {
        // The same product raises the quantity of its line; no second line (AC-021-44).
        return {
          ...state,
          lines: state.lines.map((l) =>
            l.productId === product.id ? { ...l, quantity: l.quantity + 1, stock: product.stock } : l,
          ),
        };
      }
      const line: PosLine = {
        productId: product.id,
        code: product.code,
        name: product.name,
        imageFileId: product.imageFileId,
        imageUrl: product.imageUrl,
        unitPrice: product.unitPrice,
        vatRate: product.vatRate,
        quantity: 1,
        stock: product.stock,
        selected: false,
      };
      return { ...state, lines: [...state.lines, line] };
    }
    case "toggleSelected":
      return {
        ...state,
        lines: state.lines.map((l) =>
          l.productId === action.productId ? { ...l, selected: action.selected } : l,
        ),
      };
    case "removeSelected":
      return { ...state, lines: state.lines.filter((l) => !l.selected) };
    case "stockLoading":
      return { ...state, lines: state.lines.map((l) => ({ ...l, stock: { status: "loading" } })) };
    case "stockLoaded": {
      const byId = new Map(action.items.map((i) => [i.productId, i]));
      return {
        ...state,
        lines: state.lines.map((l) => {
          const item = byId.get(l.productId);
          const stock: StockState = item
            ? { status: "known", tracked: item.tracked, available: item.available }
            : { status: "error" };
          return { ...l, stock };
        }),
      };
    }
    case "stockFailed":
      return { ...state, lines: state.lines.map((l) => ({ ...l, stock: { status: "error" } })) };
  }
}

/** A tracked line asks for more than the store has (BR-082, AC-021-86, AC-021-95). */
export function isOverStock(line: PosLine): boolean {
  const s = line.stock;
  return s.status === "known" && s.tracked && s.available !== null && line.quantity > s.available;
}

/** Tiền hàng = price x quantity. Discounts come with T-309, so Thành tiền equals it for now. */
export function goodsAmount(line: PosLine): number {
  return line.unitPrice * line.quantity;
}

/** Reads an API amount that may arrive as a digit string; `null` stays `null`. */
export function readNullableNumber(v: number | string | null): number | null {
  return v === null ? null : toNumber(v);
}
