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

type Answer = (url: URL) => Response | Promise<Response>;

export interface ApiStub {
  fetchMock: ReturnType<typeof vi.fn>;
  /** The answer to EP-025; replace it in a test. */
  list: Answer;
  /** The answer to EP-012 (stores). */
  depots: Answer;
  /** The answer to EP-027 (statuses). */
  statuses: Answer;
  listCalls: () => URL[];
  /** The query of the last EP-025 request. */
  lastList: () => URLSearchParams;
  statusCalls: () => URL[];
}

/** Stubs `fetch` for the screen; call `vi.unstubAllGlobals()` afterwards. */
export function stubApi(): ApiStub {
  const stub: ApiStub = {
    fetchMock: vi.fn(),
    list: () => pageOf([makeOrder(2609)], 1),
    depots: () => json({ items: DEPOTS }),
    statuses: () => json({ items: STATUSES }),
    listCalls: () => callsTo("/api/v1/orders"),
    lastList: () => stub.listCalls().at(-1)!.searchParams,
    statusCalls: () => callsTo("/api/v1/order-statuses"),
  };
  function callsTo(path: string): URL[] {
    return stub.fetchMock.mock.calls
      .map(([u]) => new URL(String(u), "http://x"))
      .filter((u) => u.pathname === path);
  }
  stub.fetchMock.mockImplementation(async (input: unknown) => {
    const url = new URL(String(input), "http://x");
    if (url.pathname === "/api/v1/depots") return stub.depots(url);
    if (url.pathname === "/api/v1/orders") return stub.list(url);
    if (url.pathname === "/api/v1/order-statuses") return stub.statuses(url);
    return json({ title: "not found", status: 404 }, 404);
  });
  vi.stubGlobal("fetch", stub.fetchMock);
  return stub;
}
