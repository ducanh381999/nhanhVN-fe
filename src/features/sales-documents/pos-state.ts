/**
 * State of one invoice on the point-of-sale screen (SCR-031, ADR-030 D-2): a reducer with an
 * explicit action set. T-309 (amounts, payment, save), T-310 (customer) and T-313 (several
 * invoices) extend `PosInvoice` and `PosAction`; they do not change what is here.
 */
import { toNumber } from "@/lib/format/number";
import type { CustomerDetail } from "@/features/customers/types";
import type { Discount } from "./calc";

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
  /** Wording of amounts, payment, save and the leave guard (T-309); gaps use `DEFAULT_AMOUNT_LABELS`. */
  amounts?: PartialAmountLabels;
}

/** Text of the amounts, payment, save and leave-guard parts of SCR-031 (T-309). */
export interface PosAmountLabels {
  columns: { discount: string; pay: string };
  editPrice: string;
  editQuantity: string;
  editDiscount: string;
  discountTypeLabel: string;
  percentSign: string;
  amountSign: string;
  vatNone: string;
  salesperson: string;
  salespersonPlaceholder: string;
  usersError: string;
  subtotal: string;
  invoiceDiscount: string;
  coupon: string;
  total: string;
  paid: string;
  fillPaid: string;
  change: string;
  /** Read-only unpaid balance of a "partial" payment policy. */
  balance: string;
  paymentGroup: string;
  payment: { cash: string; bankTransfer: string; card: string; other: string };
  note: string;
  save: string;
  saving: string;
  /** `{number}` is replaced by the invoice number. */
  saved: string;
  saveFailed: string;
  networkFailed: string;
  stockUnknown: string;
  noStore: string;
  retry: string;
  recheckStock: string;
  errors: {
    price: string;
    quantity: string;
    discountAmount: string;
    discountPercent: string;
    noLines: string;
    noSalesperson: string;
    noteTooLong: string;
    paidShort: string;
    paidExact: string;
    tooLarge: string;
    discountOver: string;
    totalMismatch: string;
    priceMissing: string;
    needCustomer: string;
    paidOver: string;
    contractNumberTooLong: string;
    contractDateFuture: string;
    contractDateInvalid: string;
  };
  leave: { title: string; message: string; confirm: string };
  /** Invoice tabs (T-313, BR-091). `{name}` is the tab text, `{max}` the limit. */
  tabs: {
    add: string;
    close: string;
    closeTitle: string;
    closeMessage: string;
    closeConfirm: string;
    limit: string;
  };
}

export type PartialAmountLabels = {
  [K in keyof PosAmountLabels]?: PosAmountLabels[K] extends string ? string : Partial<PosAmountLabels[K]>;
};

export const DEFAULT_AMOUNT_LABELS: PosAmountLabels = {
  columns: { discount: "Chiết khấu", pay: "Thanh toán" },
  editPrice: "Giá bán",
  editQuantity: "Số lượng",
  editDiscount: "Chiết khấu dòng",
  discountTypeLabel: "Loại chiết khấu",
  percentSign: "%",
  amountSign: "đ",
  vatNone: "—",
  salesperson: "NV Bán hàng",
  salespersonPlaceholder: "Chọn NV Bán hàng",
  usersError: "Không tải được danh sách nhân viên.",
  subtotal: "Tổng tiền",
  invoiceDiscount: "Chiết khấu (F6)",
  coupon: "Coupon",
  total: "Tổng thanh toán",
  paid: "Khách thanh toán (F8)",
  fillPaid: "Điền đủ Tổng thanh toán",
  change: "Tiền thừa",
  balance: "Còn nợ",
  paymentGroup: "Hình thức thanh toán",
  payment: { cash: "Tiền mặt", bankTransfer: "Chuyển khoản", card: "Quẹt thẻ", other: "Khác" },
  note: "Ghi chú",
  save: "Lưu (F9)",
  saving: "Đang lưu",
  saved: "Đã lưu hóa đơn số {number}.",
  saveFailed: "Không lưu được hóa đơn. Dữ liệu đã nhập được giữ lại.",
  networkFailed: "Không thể kết nối đến máy chủ. Dữ liệu đã nhập được giữ lại.",
  stockUnknown: "Đang kiểm tra số tồn, chưa thể lưu.",
  noStore: "Chọn cửa hàng bán trước khi lưu.",
  retry: "Thử lại",
  recheckStock: "Kiểm tra lại số tồn",
  errors: {
    price: "Giá bán phải là số nguyên không âm.",
    quantity: "Số lượng phải là số nguyên từ 1 đến 999.999.",
    discountAmount: "Chiết khấu phải là số nguyên từ 0 đến số tiền áp dụng.",
    discountPercent: "Chiết khấu phải từ 0 đến 100%, tối đa 2 chữ số thập phân.",
    noLines: "Hóa đơn chưa có sản phẩm",
    noSalesperson: "Chọn NV Bán hàng.",
    noteTooLong: "Ghi chú tối đa 500 ký tự.",
    paidShort: "Khách thanh toán chưa đủ",
    paidExact: "Khách thanh toán phải bằng Tổng thanh toán.",
    tooLarge: "Số tiền quá lớn.",
    discountOver: "Chiết khấu vượt số tiền áp dụng.",
    totalMismatch: "Tổng tiền đã thay đổi, vui lòng kiểm tra lại.",
    priceMissing: "Nhập giá bán cho sản phẩm này.",
    needCustomer: "Chọn khách hàng khi còn công nợ",
    paidOver: "Khách thanh toán không được lớn hơn Tổng thanh toán.",
    contractNumberTooLong: "Số PO - Hợp đồng tối đa 100 ký tự.",
    contractDateFuture: "Ngày ký hợp đồng không được sau hôm nay.",
    contractDateInvalid: "Ngày ký hợp đồng không hợp lệ.",
  },
  leave: {
    title: "Rời khỏi hóa đơn?",
    message: "Hóa đơn chưa lưu sẽ bị bỏ.",
    confirm: "Rời đi",
  },
  tabs: {
    add: "Thêm hóa đơn",
    close: "Đóng",
    closeTitle: "Đóng hóa đơn?",
    closeMessage: "{name} có nội dung chưa lưu, đóng sẽ bị bỏ.",
    closeConfirm: "Đóng hóa đơn",
    limit: "Tối đa {max} hóa đơn cùng lúc.",
  },
};

/** Channel wording over the defaults, one level deep. */
export function resolveAmountLabels(labels: PosLabels): PosAmountLabels {
  const d = DEFAULT_AMOUNT_LABELS;
  const o = (labels.amounts ?? {}) as Record<string, unknown>;
  const out: Record<string, unknown> = {};
  for (const key of Object.keys(d) as (keyof PosAmountLabels)[]) {
    const base = d[key];
    const over = o[key];
    out[key] =
      typeof base === "string" ? ((over as string | undefined) ?? base) : { ...base, ...((over as object) ?? {}) };
  }
  return out as unknown as PosAmountLabels;
}

/** Who pays what: "full" = the invoice is paid in full (default); "partial" = a balance may stay (wholesale, BR-105). */
export type PaymentPolicy = "full" | "partial";

/** A field of the customer tab (AC-022-42); the list order is the display order. `address3` = Tỉnh/TP - Quận/Huyện - Phường/Xã. */
export type CustomerFieldKey =
  | "phone"
  | "cardCode"
  | "source"
  | "name"
  | "tags"
  | "group"
  | "address"
  | "gender"
  | "dateOfBirth"
  | "address3"
  | "email"
  | "note";

export interface PosChannelConfig {
  /** Product price field this channel sells at. */
  priceField: "sellPrice" | "wholesalePrice";
  /** The sales channel value sent on save (contract `SalesChannel`); the channel setting supplies it. */
  channel?: string;
  /** Type of a customer created on this screen (customers-api `CustomerType`); defaults to the channel value. */
  customerType?: string;
  labels: PosLabels;
  paymentPolicy?: PaymentPolicy;
  customerFields?: CustomerFieldKey[];
  contractFields?: boolean;
  disabledExtras?: string[];
}

export type PaymentMethod = "cash" | "bankTransfer" | "card" | "other";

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
  /** Price of the channel's price field, integer VND; `null` = no price (a blank wholesale price): it counts as 0 and blocks the save. */
  unitPrice: number | null;
  /** Sale VAT rate; `null` when the product has none. */
  vatRate: number | null;
  quantity: number;
  stock: StockState;
  /** Ticked for deletion. */
  selected: boolean;
  /** Line Chiết khấu (BR-072); absent or `null` = none. */
  discount?: Discount | null;
}

export interface PosInvoice {
  lines: PosLine[];
  /** Invoice Chiết khấu (F6, BR-073). */
  invoiceDiscount: Discount | null;
  paymentMethod: PaymentMethod;
  /** Khách thanh toán; `null` = empty field. */
  customerPaid: number | null;
  note: string;
  /** NV Bán hàng (BR-077); `null` until the signed-in user is known. */
  salespersonUserId: string | null;
  /** The customer tab (T-310, BR-076). */
  customer: CustomerSlice;
  /** Số PO - Hợp đồng as typed (invoice data, not customer data). */
  contractNumber: string;
  /** Ngày ký hợp đồng as `yyyy-MM-dd`; "" = none. */
  contractDate: string;
  /** The date input holds a half-typed or impossible date (its value reads as empty). */
  contractDateBad: boolean;
}

/** What the cashier typed for a new customer; text as typed, trimmed when sent. */
export interface CustomerDraft {
  phone: string;
  name: string;
  cardCode: string;
  groupId: string;
  email: string;
  address: string;
  facebook: string;
  note: string;
  /** Comma-separated Nhãn. */
  tags: string;
  /** `male`, `female`, `other` or "" (wholesale customer tab). */
  gender: string;
  /** `yyyy-MM-dd` or "". */
  dateOfBirth: string;
  province3: string;
  district3: string;
  ward3: string;
}

export const EMPTY_CUSTOMER_DRAFT: CustomerDraft = {
  phone: "",
  name: "",
  cardCode: "",
  groupId: "",
  email: "",
  address: "",
  facebook: "",
  note: "",
  tags: "",
  gender: "",
  dateOfBirth: "",
  province3: "",
  district3: "",
  ward3: "",
};

/** The customer attached to an invoice: the typed draft, and the loaded customer once one is attached (read-only). */
export interface CustomerSlice {
  draft: CustomerDraft;
  loaded: CustomerDetail | null;
}

export const EMPTY_CUSTOMER_SLICE: CustomerSlice = { draft: EMPTY_CUSTOMER_DRAFT, loaded: null };

/** Typed customer data that is neither loaded nor saved blocks Lưu (AC-021-72). */
export function hasUnsavedCustomer(c: CustomerSlice): boolean {
  return c.loaded === null && Object.values(c.draft).some((v) => v.trim() !== "");
}

/** The fields of a line the user may edit (AC-021-48..-53). */
export type LinePatch = Partial<Pick<PosLine, "unitPrice" | "vatRate" | "quantity" | "discount">>;

/** What the search gives for one product, already read as numbers (the API may send digit strings). */
export interface PosProductInput {
  id: string;
  code: string;
  name: string;
  imageFileId: string | null;
  imageUrl: string | null;
  /** `null` = the product has no price at the channel's price field. */
  unitPrice: number | null;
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
  | { type: "stockFailed" }
  /** An EP-058 refusal named these products: show the stock the server saw (EP-060 refreshes it next). */
  | { type: "stockRefused"; items: { productId: string; available: number }[] }
  | { type: "editLine"; productId: string; patch: LinePatch }
  | { type: "setInvoiceDiscount"; discount: Discount | null }
  | { type: "setPaymentMethod"; method: PaymentMethod }
  | { type: "setCustomerPaid"; amount: number | null }
  | { type: "setNote"; note: string }
  | { type: "setSalesperson"; userId: string | null }
  | { type: "setContractNumber"; value: string }
  /** `bad`: the date input reports `validity.badInput`, so its empty value is not "no date". */
  | { type: "setContractDate"; value: string; bad: boolean }
  | { type: "setCustomerField"; field: keyof CustomerDraft; value: string }
  /** EP-021 answered, or EP-020 saved the typed customer: the customer is attached and read-only. */
  | { type: "customerLoaded"; customer: CustomerDetail }
  /** Clear button: back to a walk-in sale. */
  | { type: "clearCustomer" }
  /** After a save: a new empty invoice that keeps the salesperson. */
  | { type: "newInvoice" };

export const initialInvoice: PosInvoice = {
  lines: [],
  invoiceDiscount: null,
  paymentMethod: "cash",
  customerPaid: null,
  note: "",
  salespersonUserId: null,
  customer: EMPTY_CUSTOMER_SLICE,
  contractNumber: "",
  contractDate: "",
  contractDateBad: false,
};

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
    case "stockRefused": {
      const byId = new Map(action.items.map((i) => [i.productId, i.available]));
      return {
        ...state,
        lines: state.lines.map((l) => {
          const available = byId.get(l.productId);
          return available === undefined ? l : { ...l, stock: { status: "known", tracked: true, available } };
        }),
      };
    }
    case "editLine":
      return {
        ...state,
        lines: state.lines.map((l) => (l.productId === action.productId ? { ...l, ...action.patch } : l)),
      };
    case "setInvoiceDiscount":
      return { ...state, invoiceDiscount: action.discount };
    case "setPaymentMethod":
      return { ...state, paymentMethod: action.method };
    case "setCustomerPaid":
      return { ...state, customerPaid: action.amount };
    case "setNote":
      return { ...state, note: action.note };
    case "setSalesperson":
      return { ...state, salespersonUserId: action.userId };
    case "setContractNumber":
      return { ...state, contractNumber: action.value };
    case "setContractDate":
      return { ...state, contractDate: action.value, contractDateBad: action.bad };
    case "setCustomerField":
      return {
        ...state,
        customer: { ...state.customer, draft: { ...state.customer.draft, [action.field]: action.value } },
      };
    case "customerLoaded":
      return { ...state, customer: { draft: EMPTY_CUSTOMER_DRAFT, loaded: action.customer } };
    case "clearCustomer":
      return { ...state, customer: EMPTY_CUSTOMER_SLICE };
    case "newInvoice":
      return { ...initialInvoice, salespersonUserId: state.salespersonUserId };
  }
}

/** At most this many invoices are open at once (BR-091, ASSUMPTION Q-021-1). */
export const MAX_INVOICE_TABS = 10;

/** One open invoice. `key` never repeats; `number` is the "Hóa đơn n" text. */
export interface PosTab {
  key: number;
  number: number;
  invoice: PosInvoice;
}

/** The open invoices and the active one. Never stored (BR-091). */
export interface PosTabsState {
  tabs: PosTab[];
  activeKey: number;
  nextKey: number;
}

export type PosTabsAction =
  /** An invoice action for one tab, whichever is active (a save answers after the user moved on). */
  | { type: "invoice"; key: number; action: PosAction }
  | { type: "addTab" }
  | { type: "selectTab"; key: number }
  /** The last tab is replaced by a new empty one (AC-021-107). */
  | { type: "closeTab"; key: number };

export function initialTabsState(): PosTabsState {
  return { tabs: [{ key: 0, number: 1, invoice: initialInvoice }], activeKey: 0, nextKey: 1 };
}

/** Anything typed that closing the tab would lose (AC-021-107). */
export function hasTabContent(invoice: PosInvoice): boolean {
  return (
    invoice.lines.length > 0 ||
    invoice.invoiceDiscount !== null ||
    invoice.note.trim() !== "" ||
    invoice.contractNumber.trim() !== "" ||
    invoice.contractDate !== "" ||
    invoice.contractDateBad ||
    invoice.customer.loaded !== null ||
    hasUnsavedCustomer(invoice.customer)
  );
}

function lowestFreeNumber(tabs: PosTab[]): number {
  const used = new Set(tabs.map((t) => t.number));
  let n = 1;
  while (used.has(n)) n += 1;
  return n;
}

export function posTabsReducer(state: PosTabsState, action: PosTabsAction): PosTabsState {
  switch (action.type) {
    case "invoice": {
      if (!state.tabs.some((t) => t.key === action.key)) return state;
      return {
        ...state,
        tabs: state.tabs.map((t) =>
          t.key === action.key ? { ...t, invoice: posReducer(t.invoice, action.action) } : t,
        ),
      };
    }
    case "addTab": {
      if (state.tabs.length >= MAX_INVOICE_TABS) return state;
      const tab: PosTab = { key: state.nextKey, number: lowestFreeNumber(state.tabs), invoice: initialInvoice };
      return { tabs: [...state.tabs, tab], activeKey: tab.key, nextKey: state.nextKey + 1 };
    }
    case "selectTab":
      return state.tabs.some((t) => t.key === action.key) ? { ...state, activeKey: action.key } : state;
    case "closeTab": {
      const index = state.tabs.findIndex((t) => t.key === action.key);
      if (index < 0) return state;
      if (state.tabs.length === 1) {
        const tab: PosTab = { key: state.nextKey, number: 1, invoice: initialInvoice };
        return { tabs: [tab], activeKey: tab.key, nextKey: state.nextKey + 1 };
      }
      const tabs = state.tabs.filter((t) => t.key !== action.key);
      const activeKey =
        state.activeKey === action.key ? tabs[Math.max(0, index - 1)].key : state.activeKey;
      return { ...state, tabs, activeKey };
    }
  }
}

/** A tracked line asks for more than the store has (BR-082, AC-021-86, AC-021-95). */
export function isOverStock(line: PosLine): boolean {
  const s = line.stock;
  return s.status === "known" && s.tracked && s.available !== null && line.quantity > s.available;
}

/** Tiền hàng = price x quantity (the amounts with discounts come from `calc.ts`). */
export function goodsAmount(line: PosLine): number {
  return (line.unitPrice ?? 0) * line.quantity;
}

/** Reads an API amount that may arrive as a digit string; `null` stays `null`. */
export function readNullableNumber(v: number | string | null): number | null {
  return v === null ? null : toNumber(v);
}
