/**
 * Typed fixtures and a fetch stub for the order-list screen tests (orders contract v1, EP-025, EP-027
 * and EP-012). Every body is typed with the contract's schemas; the stub answers by path and keeps the
 * calls, so a test can read the request the screen made. Used by the tests of this folder only.
 */
import { vi } from "vitest";
import type { DepotItem } from "@/features/depot-filter/depots-api";
import type { OrderListItem, OrderListPage, OrderStatusItem, OrderTabCounts } from "@/features/orders/types";

export const TAY_SON = "0193b8a4-0000-7000-8000-000000000001";
export const CAU_GIAY = "0193b8a4-0000-7000-8000-000000000002";
/** A uuid that is not in `DEPOTS`. */
export const UNKNOWN_STORE = "0193b8a4-0000-7000-8000-000000000099";

export const DEPOTS: DepotItem[] = [
  { id: TAY_SON, code: "TS", name: "Tây Sơn", type: "store" },
  { id: CAU_GIAY, code: "CG", name: "Cầu Giấy", type: "store" },
];

const G = {
  processing: "Đang xử lý",
  stockPending: "Chờ xử lý tồn",
  warehouse: "Kho",
  shipping: "Vận chuyển",
  completed: "Kết thúc",
  cancelled: "Hủy",
  returned: "Hoàn",
} as const;

/** EP-027: the 18 statuses of ADR-022 in lifecycle order. */
export const STATUSES: OrderStatusItem[] = (
  [
    [54, "Mới", "processing"],
    [57, "Chờ xác nhận", "processing"],
    [55, "Đang xác nhận", "processing"],
    [56, "Đã xác nhận", "processing"],
    [68, "Hết hàng", "stockPending"],
    [73, "Đổi kho hàng", "stockPending"],
    [42, "Đang đóng gói", "warehouse"],
    [40, "Đã đóng gói", "warehouse"],
    [43, "Chờ thu gom", "shipping"],
    [59, "Đang chuyển", "shipping"],
    [60, "Thành công", "completed"],
    [61, "Thất bại", "completed"],
    [63, "Khách hủy", "cancelled"],
    [64, "Hệ thống hủy", "cancelled"],
    [58, "HVC hủy", "cancelled"],
    [71, "Đang hoàn", "returned"],
    [74, "Xác nhận hoàn", "returned"],
    [72, "Đã hoàn", "returned"],
  ] as const
).map(([code, name, group]) => ({ code, name, group, groupName: G[group] }));

export const NO_COUNTS: OrderTabCounts = { processing: 0, warehouse: 0, shipping: 0, stockPending: 0 };

/** An order of one line; `extra` overrides any field. */
export function makeOrder(number: number, extra: Partial<OrderListItem> = {}): OrderListItem {
  return {
    id: `0194a0c0-0000-7000-8000-${String(number).padStart(12, "0")}`,
    number,
    createdAt: "2026-12-29T10:36:00.000Z",
    depotId: TAY_SON,
    depotName: "Tây Sơn",
    channelId: "0194a000-0000-7000-8000-000000000001",
    channelName: "Bán lẻ",
    status: 60,
    statusName: "Thành công",
    statusGroup: "completed",
    customer: { name: "Khánh Linh", phone: "0981615863" },
    stockIssued: true,
    orderDiscountAmount: 0,
    totalAmount: 1000,
    balanceAmount: 0,
    paymentMethod: "cash",
    note: null,
    lines: [
      {
        lineNo: 1,
        productId: "0193d000-0000-7000-8000-000000000011",
        productCode: "SP00011",
        productName: `Sản phẩm ${number}`,
        imageFileId: null,
        imageUrl: null,
        unitPrice: 1000,
        quantity: 1,
        allocatedDiscountAmount: 0,
      },
    ],
    // The row of RT-2 for 60; `extra` gives the entries of another status.
    nextStatuses: [{ status: 63, statusName: "Khách hủy", stockEffect: "restore" }],
    ...extra,
  };
}

export const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

export function pageOf(
  items: OrderListItem[],
  totalCount: number,
  page = 1,
  tabCounts: OrderTabCounts = NO_COUNTS,
  depotId: string | null = null,
): Response {
  const body: OrderListPage = { items, page, pageSize: 50, totalCount, depotId, tabCounts };
  return json(body);
}

export const problem = (status: number, traceId = "00-trace-00") =>
  json({ type: "", title: "Server error", status, traceId }, status);

export const CATEGORY_ID = "0193c000-0000-7000-8000-000000000001";
export const RETAIL_CHANNEL_ID = "0194a000-0000-7000-8000-000000000001";
export const WHOLESALE_CHANNEL_ID = "0194a000-0000-7000-8000-000000000002";

/** What a user who never changed a star has (orders contract, "Favorite filters"). */
export const INITIAL_FAVORITES = ["status", "label", "salesChannel", "orderSource"] as const;

type Answer = (url: URL) => Response | Promise<Response>;

/** One EP-065 (PUT) or EP-066 (DELETE) request the screen made. */
export interface FavoriteWrite {
  method: string;
  key: string;
}

export interface ApiStub {
  fetchMock: ReturnType<typeof vi.fn>;
  /** The answer to EP-025; replace it in a test. */
  list: Answer;
  /** The answer to EP-012 (stores). */
  depots: Answer;
  /** The answer to EP-027 (statuses). */
  statuses: Answer;
  /** The answer to EP-064 (the marked filters); by default the server's list below. */
  favorites: Answer;
  /**
   * The answer to EP-065 and EP-066. By default it changes `serverFavorites` as the backend does (append
   * when absent, remove when present) and answers with the whole list.
   */
  favoriteWrite: (write: FavoriteWrite) => Response | Promise<Response>;
  /** The server's list of marked fields, as EP-064 reads it. */
  serverFavorites: string[];
  /** The answers to EP-009, EP-062 and EP-028, the lists the drawer fills its selects from. */
  categories: Answer;
  customerTags: Answer;
  channels: Answer;
  listCalls: () => URL[];
  /** The query of the last EP-025 request. */
  lastList: () => URLSearchParams;
  statusCalls: () => URL[];
  /** Every EP-064 request. */
  favoriteReads: () => URL[];
  /** Every EP-065 and EP-066 request, in order. */
  favoriteWrites: () => FavoriteWrite[];
}

const FAVORITES_PATH = "/api/v1/orders/filter-favorites";

/** Stubs `fetch` for the screen; call `vi.unstubAllGlobals()` afterwards. */
export function stubApi(): ApiStub {
  const stub: ApiStub = {
    fetchMock: vi.fn(),
    list: () => pageOf([makeOrder(2609)], 1),
    depots: () => json({ items: DEPOTS }),
    statuses: () => json({ items: STATUSES }),
    serverFavorites: [...INITIAL_FAVORITES],
    favorites: () => json({ items: [...stub.serverFavorites] }),
    favoriteWrite: ({ method, key }) => {
      if (method === "PUT" && !stub.serverFavorites.includes(key)) stub.serverFavorites.push(key);
      if (method === "DELETE") stub.serverFavorites = stub.serverFavorites.filter((k) => k !== key);
      return json({ items: [...stub.serverFavorites] });
    },
    categories: () => json({ items: [{ id: CATEGORY_ID, code: "NH", name: "Nước hoa", parentId: null }] }),
    customerTags: () => json({ items: ["VIP", "Sỉ"] }),
    channels: () =>
      json({
        items: [
          { id: RETAIL_CHANNEL_ID, code: "RETAIL", name: "Bán lẻ" },
          { id: WHOLESALE_CHANNEL_ID, code: "WHOLESALE", name: "Bán sỉ" },
        ],
      }),
    listCalls: () => callsTo("/api/v1/orders"),
    lastList: () => stub.listCalls().at(-1)!.searchParams,
    statusCalls: () => callsTo("/api/v1/order-statuses"),
    favoriteReads: () => callsTo(FAVORITES_PATH),
    favoriteWrites: () =>
      stub.fetchMock.mock.calls
        .map(([u, init]) => ({ url: new URL(String(u), "http://x"), method: String((init as RequestInit | undefined)?.method ?? "GET") }))
        .filter(({ url }) => url.pathname.startsWith(`${FAVORITES_PATH}/`))
        .map(({ url, method }) => ({ method, key: decodeURIComponent(url.pathname.slice(FAVORITES_PATH.length + 1)) })),
  };
  function callsTo(path: string): URL[] {
    return stub.fetchMock.mock.calls
      .map(([u]) => new URL(String(u), "http://x"))
      .filter((u) => u.pathname === path);
  }
  stub.fetchMock.mockImplementation(async (input: unknown, init?: RequestInit) => {
    const url = new URL(String(input), "http://x");
    if (url.pathname === "/api/v1/depots") return stub.depots(url);
    if (url.pathname === "/api/v1/orders") return stub.list(url);
    if (url.pathname === "/api/v1/order-statuses") return stub.statuses(url);
    if (url.pathname === FAVORITES_PATH) return stub.favorites(url);
    if (url.pathname.startsWith(`${FAVORITES_PATH}/`)) {
      const key = decodeURIComponent(url.pathname.slice(FAVORITES_PATH.length + 1));
      return stub.favoriteWrite({ method: String(init?.method ?? "GET"), key });
    }
    if (url.pathname === "/api/v1/categories") return stub.categories(url);
    if (url.pathname === "/api/v1/customer-tags") return stub.customerTags(url);
    if (url.pathname === "/api/v1/sales-channels") return stub.channels(url);
    return json({ title: "not found", status: 404 }, 404);
  });
  vi.stubGlobal("fetch", stub.fetchMock);
  return stub;
}
