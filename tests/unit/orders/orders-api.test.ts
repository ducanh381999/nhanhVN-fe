/**
 * Orders API client: EP-025, EP-027, EP-028 (orders contract v1). `fetch` is stubbed in this file only;
 * the responses are typed as the contract's schemas.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { ApiError, createApiClient } from "@/lib/api/client";
import { listOrders, listOrderStatuses, listSalesChannels } from "@/features/orders/orders-api";
import type { OrderListPage, OrderStatusListResponse, SalesChannelListResponse } from "@/features/orders/types";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

let fetchMock: ReturnType<typeof vi.fn>;
const client = createApiClient({ baseUrl: "http://api.test", getAuthHeaders: () => ({ Authorization: "Bearer test-token" }) });

const lastUrl = () => new URL(String(fetchMock.mock.calls.at(-1)![0]));

const PAGE: OrderListPage = {
  items: [],
  page: 1,
  pageSize: 50,
  totalCount: 0,
  depotId: null,
  tabCounts: { processing: 0, warehouse: 0, shipping: 0, stockPending: 0 },
};

beforeEach(() => {
  fetchMock = vi.fn(async () => json(PAGE));
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => {
  vi.unstubAllGlobals();
});

describe("listOrders (EP-025)", () => {
  it("calls GET /api/v1/orders with the token and returns the page as the contract types it", async () => {
    const page = await listOrders(client, {});
    expect(page).toEqual(PAGE);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(new URL(url).pathname).toBe("/api/v1/orders");
    expect(new URL(url).search).toBe("");
    expect((init.headers as Record<string, string>).Authorization).toBe("Bearer test-token");
  });

  it("sends the parameters of the contract by their names", async () => {
    await listOrders(client, {
      page: 2,
      pageSize: 50,
      sort: "-number",
      depotId: "0193b8a4-0000-7000-8000-000000000001",
      statusGroup: "warehouse",
      status: 42,
      from: "2026-10-31",
      to: "2026-12-30",
      customer: "Đức Duấn",
      stockIssued: false,
      characteristic: "debt",
    });
    expect(Object.fromEntries(lastUrl().searchParams)).toEqual({
      page: "2",
      pageSize: "50",
      sort: "-number",
      depotId: "0193b8a4-0000-7000-8000-000000000001",
      statusGroup: "warehouse",
      status: "42",
      from: "2026-10-31",
      to: "2026-12-30",
      customer: "Đức Duấn",
      stockIssued: "false",
      characteristic: "debt",
    });
  });

  it("leaves out a parameter that is undefined or empty", async () => {
    await listOrders(client, { page: 1, depotId: undefined, customer: "", note: undefined });
    expect(Object.fromEntries(lastUrl().searchParams)).toEqual({ page: "1" });
  });

  it("sends an ID beyond a JS number as its digit string, unchanged", async () => {
    await listOrders(client, { number: "9223372036854775807" });
    expect(lastUrl().searchParams.get("number")).toBe("9223372036854775807");
  });

  it("encodes the text of a filter", async () => {
    await listOrders(client, { customer: "a&b=c d" });
    expect(lastUrl().searchParams.get("customer")).toBe("a&b=c d");
    expect(Array.from(lastUrl().searchParams)).toHaveLength(1);
  });

  it("throws the ApiError of a 400 with its field errors", async () => {
    fetchMock.mockResolvedValueOnce(
      json(
        {
          type: "https://tools.ietf.org/html/rfc9110#section-15.5.1",
          title: "One or more validation errors occurred.",
          status: 400,
          traceId: "t-1",
          errors: { totalQuantityFrom: ["'totalQuantityFrom' must not be greater than 'totalQuantityTo'."] },
        },
        400,
      ),
    );
    const error = await listOrders(client, { totalQuantityFrom: 5, totalQuantityTo: 1 }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(400);
    expect((error as ApiError).problem.errors?.totalQuantityFrom).toHaveLength(1);
  });

  it("throws the ApiError of a 500", async () => {
    fetchMock.mockResolvedValueOnce(json({ title: "Internal Server Error", status: 500, traceId: "t-2" }, 500));
    const error = await listOrders(client, {}).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(500);
  });
});

describe("listOrderStatuses (EP-027)", () => {
  it("calls GET /api/v1/order-statuses and returns the items", async () => {
    const body: OrderStatusListResponse = {
      items: [{ code: 54, name: "Mới", group: "processing", groupName: "Đang xử lý" }],
    };
    fetchMock.mockResolvedValueOnce(json(body));
    expect(await listOrderStatuses(client)).toEqual(body);
    expect(lastUrl().pathname).toBe("/api/v1/order-statuses");
    expect(lastUrl().search).toBe("");
  });
});

describe("listSalesChannels (EP-028)", () => {
  it("calls GET /api/v1/sales-channels and returns the items", async () => {
    const body: SalesChannelListResponse = {
      items: [{ id: "0193c1a0-0000-7000-8000-000000000002", code: "RETAIL", name: "Bán lẻ" }],
    };
    fetchMock.mockResolvedValueOnce(json(body));
    expect(await listSalesChannels(client)).toEqual(body);
    expect(lastUrl().pathname).toBe("/api/v1/sales-channels");
    expect(lastUrl().search).toBe("");
  });
});
