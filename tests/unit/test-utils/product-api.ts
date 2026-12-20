/**
 * `fetch` stub and fixtures for the REQ-020 coverage tests, shaped as products-api v3 /
 * products-write-api v1. Test use only; each test sets the routes it depends on.
 */
import { vi } from "vitest";

export const PRODUCT_ID = "0194c000-0000-7000-8000-000000000001";
export const PARENT_ID = "0194c000-0000-7000-8000-000000000009";
export const CHILD_ID = "0194c000-0000-7000-8000-000000000008";
export const TAY_SON = "0193b8a4-0000-7000-8000-000000000001";
export const CAU_GIAY = "0193b8a4-0000-7000-8000-000000000002";

export const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

export const problem = (status: number, errors?: Record<string, string[]>) =>
  json({ type: "", title: "Error", status, traceId: "t", errors }, status);

export const page = (items: unknown[], totalCount = items.length) =>
  json({ items, page: 1, pageSize: 20, totalCount, depotId: null });

export type Route = (url: URL, init?: RequestInit) => Response;

export function stubProductApi(overrides: Record<string, Route> = {}) {
  const routes: Record<string, Route> = {
    "GET /api/v1/depots": () =>
      json({
        items: [
          { id: TAY_SON, code: "TS", name: "Tây Sơn", type: "store" },
          { id: CAU_GIAY, code: "CG", name: "Cầu Giấy", type: "store" },
        ],
      }),
    "GET /api/v1/categories": () => json({ items: [{ id: "c1", code: null, name: "Nước hoa", parentId: null }] }),
    "GET /api/v1/brands": () => json({ items: [{ id: "b1", code: null, name: "Gucci" }] }),
    "GET /api/v1/suppliers": () => json({ items: [{ id: "s1", code: null, name: "Thùy Ngân" }] }),
    "GET /api/v1/products": () => page([]),
    "POST /api/v1/products": () => json({ id: PRODUCT_ID, name: "Flora", code: "SP00001" }, 201),
    ...overrides,
  };

  const fetchMock = vi.fn(async (input: unknown, init?: RequestInit) => {
    const url = new URL(String(input), "http://x");
    const route = routes[`${init?.method ?? "GET"} ${url.pathname}`];
    return route ? route(url, init) : problem(404);
  });
  vi.stubGlobal("fetch", fetchMock);
  URL.createObjectURL = vi.fn(() => "blob:local");
  URL.revokeObjectURL = vi.fn();

  const calls = (method: string, path: string) =>
    fetchMock.mock.calls
      .map(([input, init]) => ({ url: new URL(String(input), "http://x"), init }))
      .filter((c) => (c.init?.method ?? "GET") === method && c.url.pathname === path);

  return {
    routes,
    calls,
    bodies: (method: string, path: string) =>
      calls(method, path).map((c) => JSON.parse(c.init?.body as string) as Record<string, unknown>),
    listParams: () => Object.fromEntries(calls("GET", "/api/v1/products").at(-1)!.url.searchParams),
  };
}

const stock = (n: number) => ({
  qtyOnHand: n,
  qtyDefective: 0,
  qtyInTransit: 0,
  qtyReserved: 0,
  qtyAvailable: n,
  qtySoldUnconfirmed: 0,
  qtyConfirmed: 0,
});

export const depotStock = (depotId: string, depotName: string, n: number) => ({
  depotId,
  depotName,
  updatedAt: "2026-12-18T10:05:00Z",
  ...stock(n),
});

/** EP-008 response. */
export const productDetail = (over: Record<string, unknown> = {}) => ({
  id: PRODUCT_ID,
  code: "S4G05",
  barcode: "3616307101332",
  name: "Flora",
  imageUrl: null,
  imageFileId: null,
  unit: "Bộ",
  costPrice: 0, // never null in the contract (EP-007/EP-008: integer VND)
  sellPrice: 3500000,
  isActive: true,
  productType: "standard",
  categoryId: null,
  categoryName: null,
  brandId: null,
  brandName: null,
  supplierId: null,
  supplierName: null,
  parentId: null,
  parentCode: null,
  parentName: null,
  weight: null,
  weightGrams: null,
  apiId: null,
  tags: [],
  attributes: {},
  totals: stock(0),
  stockByDepot: [],
  variants: [],
  createdAt: "2026-12-18T10:05:00Z",
  updatedAt: "2026-12-18T10:05:00Z",
  status: "new",
  purchasePrice: null,
  wholesalePrice: null,
  sellMarginPercent: null,
  wholesaleMarginPercent: null,
  purchasePriceIncludesVat: false,
  salePriceIncludesVat: false,
  purchaseVatRate: null,
  saleVatRate: null,
  lengthCm: null,
  widthCm: null,
  heightCm: null,
  createdByName: null,
  ...over,
});

/** EP-007 list item. */
export const listItem = (over: Record<string, unknown> = {}) => ({
  ...productDetail(),
  ...stock(0),
  ...over,
});
