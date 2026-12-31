/**
 * Filter state of the order list (SCR-034, REQ-023 phase O1, technical-design §26.5): the applied
 * values, the default range, the validation of the quick bar and the query of EP-025.
 * The server stays the authority; these checks only save a round trip.
 *
 * Nothing here reads or writes the URL. A name or a phone typed in a filter would end up in the
 * address bar and in the history, so the state lives in memory only.
 */
import { addDays, businessToday } from "@/lib/format/date";
import type { OrderListQuery, OrderSort, OrderStatusGroup } from "./types";

/** 50 orders per page (BR-117). */
export const PAGE_SIZE = 50;
/** Ngày tạo starts at today minus 60 days, both days counted (BR-115). */
export const DEFAULT_RANGE_DAYS = 60;
/** Longest accepted range in days, both ends counted (ADR-019 for EP-025; ASSUMPTION A-2). */
export const MAX_RANGE_DAYS = 366;

/** Server limit of the quick text filters (EP-025: 1..100). */
const TEXT_LIMIT = 100;
const MAX_NUMBER = "9223372036854775807";
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * The 18 status codes of ADR-022, in lifecycle order. The names come from EP-027; this list only
 * decides which codes a link or a select value may carry, because the page checks the link on the
 * server, where there is no token to ask the API.
 */
export const ORDER_STATUS_CODES: readonly number[] = [
  54, 57, 55, 56, 68, 73, 42, 40, 43, 59, 60, 61, 63, 64, 58, 71, 74, 72,
];

export function isOrderStatusCode(code: number): boolean {
  return ORDER_STATUS_CODES.includes(code);
}

/** What a link to the list may carry (BR-129), already checked. */
export interface OrderLink {
  status?: number;
  depotId?: string;
}

/**
 * Reads `status` and `depotId` of the address. A value that is repeated, is not one of the 18 codes
 * (written as a plain number) or is not a uuid is ignored, so a bad link opens the default list.
 */
export function parseOrderLink(params: Record<string, string | string[] | undefined>): OrderLink {
  const link: OrderLink = {};
  const status = params.status;
  if (typeof status === "string" && /^[1-9]\d*$/.test(status) && isOrderStatusCode(Number(status))) {
    link.status = Number(status);
  }
  const depotId = params.depotId;
  if (typeof depotId === "string" && UUID.test(depotId)) {
    // Store ids are lowercase in every answer; the provider compares them as written.
    link.depotId = depotId.toLowerCase();
  }
  return link;
}

/**
 * The parameters of the 15 drawer-only fields (18 keys: Ngày giao hàng and the two quantity fields
 * are ranges), kept in the shape of the query. The quick bar edits none of them. The drawer (T-367)
 * writes them; "Lọc" of the quick bar leaves them as they are. Only fields that work in O1 have a
 * key here (RT-3), so nothing from a disabled field can reach the query.
 */
export const DRAWER_FILTER_KEYS = [
  "completedFrom",
  "completedTo",
  "channelId",
  "categoryId",
  "totalQuantityFrom",
  "totalQuantityTo",
  "lineQuantityFrom",
  "lineQuantityTo",
  "createdByName",
  "salespersonName",
  "companyName",
  "taxCode",
  "customerType",
  "customerTag",
  "characteristic",
  "paymentMethod",
  "stockIssued",
  "note",
] as const;
export type DrawerFilterKey = (typeof DRAWER_FILTER_KEYS)[number];
export type OrderDrawerFilters = Partial<Pick<OrderListQuery, DrawerFilterKey>>;

/** The applied filters. The store is not here: it is the shared header value (`useDepotFilter`). */
export interface OrderFilterState {
  /** ID, digits; "" = not applied. */
  number: string;
  customer: string;
  product: string;
  /** A status code as text, "" = all statuses. */
  status: string;
  /** Ngày tạo, business dates "YYYY-MM-DD". */
  from: string;
  to: string;
  drawer: OrderDrawerFilters;
}

/** What the quick bar edits: the applied quick values and the store, which stays a draft until "Lọc". */
export type OrderQuickValues = Pick<OrderFilterState, "number" | "customer" | "product" | "status" | "from" | "to"> & {
  depotId: string | null;
};

export interface OrderQuickErrors {
  number?: string;
  range?: string;
}

/** Today minus 60 days to today; `status` is the one of a dashboard link, if any (BR-129). */
export function defaultFilterState(today: string = businessToday(), status?: number): OrderFilterState {
  return {
    number: "",
    customer: "",
    product: "",
    status: status === undefined ? "" : String(status),
    from: addDays(today, -DEFAULT_RANGE_DAYS),
    to: today,
    drawer: {},
  };
}

/** The values the quick bar starts from. */
export function quickValuesOf(filters: OrderFilterState, depotId: string | null): OrderQuickValues {
  const { number, customer, product, status, from, to } = filters;
  return { number, customer, product, status, from, to, depotId };
}

function dayNumber(date: string): number {
  const [y, m, d] = date.split("-").map(Number);
  return Date.UTC(y, m - 1, d) / 86_400_000;
}

function numberIsValid(value: string): boolean {
  if (!/^\d+$/.test(value)) return false;
  const digits = value.replace(/^0+(?=\d)/, "");
  if (digits === "0") return false;
  if (digits.length !== MAX_NUMBER.length) return digits.length < MAX_NUMBER.length;
  return digits <= MAX_NUMBER;
}

/** BR-115: Từ must not be after Đến, otherwise the range is not applied; ID is a whole number from 1. */
export function validateQuickValues(v: OrderQuickValues): OrderQuickErrors {
  const errors: OrderQuickErrors = {};
  if (!ISO_DATE.test(v.from) || !ISO_DATE.test(v.to)) {
    errors.range = "Chọn ngày bắt đầu và ngày kết thúc.";
  } else if (dayNumber(v.from) > dayNumber(v.to)) {
    errors.range = "Ngày bắt đầu không được sau ngày kết thúc.";
  } else if (dayNumber(v.to) - dayNumber(v.from) + 1 > MAX_RANGE_DAYS) {
    errors.range = `Khoảng thời gian không quá ${MAX_RANGE_DAYS} ngày.`;
  }
  const number = v.number.trim();
  if (number !== "" && !numberIsValid(number)) {
    errors.number = "ID chỉ gồm chữ số, từ 1 trở lên.";
  }
  return errors;
}

/** Trim the text filters and cut them to the server limit (1..100). */
export function normalizeQuickValues(v: OrderQuickValues): OrderQuickValues {
  return {
    ...v,
    number: v.number.trim(),
    customer: v.customer.trim().slice(0, TEXT_LIMIT),
    product: v.product.trim().slice(0, TEXT_LIMIT),
  };
}

/**
 * "Lọc" of the quick bar: the quick values replace the applied ones, the drawer-only values stay
 * (BR-116). The store is not part of the state; the caller passes it to the shared store value.
 */
export function applyQuickValues(filters: OrderFilterState, v: OrderQuickValues): OrderFilterState {
  return {
    ...filters,
    number: v.number,
    customer: v.customer,
    product: v.product,
    status: v.status,
    from: v.from,
    to: v.to,
  };
}

function statusCodeOf(value: string): number | undefined {
  if (value === "") return undefined;
  const code = Number(value);
  return isOrderStatusCode(code) ? code : undefined;
}

export interface OrderQueryInput {
  filters: OrderFilterState;
  /** The shared store value; null = all stores. */
  depotId: string | null;
  /** The active tab's group, null on "Tất cả". Both it and `status` hold (BR-113). */
  statusGroup: OrderStatusGroup | null;
  sort: OrderSort;
  page: number;
}

/**
 * The EP-025 query. An empty value is left out later by `buildQuery`. Hãng vận chuyển and Mã vận đơn
 * have no key: they are disabled until O3 and are never sent (BR-122).
 */
export function toOrderQuery({ filters: f, depotId, statusGroup, sort, page }: OrderQueryInput): OrderListQuery {
  return {
    ...f.drawer,
    page,
    pageSize: PAGE_SIZE,
    sort,
    depotId: depotId ?? undefined,
    statusGroup: statusGroup ?? undefined,
    status: statusCodeOf(f.status),
    from: f.from,
    to: f.to,
    number: f.number,
    customer: f.customer,
    product: f.product,
  };
}
