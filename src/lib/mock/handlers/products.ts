/**
 * MSW handlers for product and depot endpoints.
 * EP-012 depots, EP-009 categories, EP-010 brands, EP-007 products.
 */
import { http, HttpResponse } from "msw";
import type { components } from "@/lib/api/schema";

type DepotItemDto = components["schemas"]["DepotItemDto"];
type CategoryItemDto = components["schemas"]["CategoryItemDto"];
type ReferenceItemDto = components["schemas"]["ReferenceItemDto"];
type ProductListItemDto = components["schemas"]["ProductListItemDto"];

// ---- EP-012 Depots fixture ----
const DEPOTS: DepotItemDto[] = [
  {
    id: "0193b8a4-0000-7000-8000-000000000002",
    code: "CAU_GIAY",
    name: "Cầu Giấy",
    type: "store",
  },
  {
    id: "0193b8a4-0000-7000-8000-000000000001",
    code: "TAY_SON",
    name: "Tây Sơn",
    type: "store",
  },
];

const DEPOT_CG = DEPOTS[0].id;

// ---- EP-009 Categories fixture (3, one is child of another) ----
const CATEGORIES: CategoryItemDto[] = [
  { id: "cat-001", code: "DƯỠNG", name: "Dưỡng da", parentId: null },
  { id: "cat-002", code: "LAM-SACH", name: "Làm sạch", parentId: null },
  { id: "cat-003", code: "DUONG-MT", name: "Dưỡng mắt", parentId: "cat-001" },
];

// ---- EP-010 Brands fixture (3 brands; one is "Apa") ----
const BRANDS: ReferenceItemDto[] = [
  { id: "brand-001", code: "APA", name: "Apa" },
  { id: "brand-002", code: "CER", name: "CeraVe" },
  { id: "brand-003", code: "LAR", name: "La Roche-Posay" },
];

// ---- EP-007 Products fixture (25 products) ----
function makeProduct(
  i: number,
  overrides: Partial<ProductListItemDto> = {},
): ProductListItemDto {
  const id = `prod-${String(i).padStart(3, "0")}`;
  return {
    id,
    code: `SKU-${String(i).padStart(3, "0")}`,
    barcode: i % 4 === 0 ? null : `893601234${String(i).padStart(4, "0")}`,
    name: `Sản phẩm ${i}`,
    imageUrl: null,
    imageFileId: null,
    unit: "cái",
    costPrice: 50000 + i * 1000,
    sellPrice: 80000 + i * 1500,
    isActive: i !== 5,
    productType: "standard",
    categoryId: i % 3 === 0 ? "cat-001" : i % 3 === 1 ? "cat-002" : null,
    brandId: i % 4 === 0 ? null : BRANDS[i % 3].id,
    brandName: i % 4 === 0 ? null : BRANDS[i % 3].name,
    supplierId: null,
    parentId: null,
    qtyOnHand: 10 + i,
    qtyDefective: 1,
    qtyInTransit: 0,
    qtyReserved: 1,
    qtyAvailable: 10 + i - 2, // Tây Sơn values
    qtySoldUnconfirmed: 0,
    qtyConfirmed: 0,
    createdAt: `2026-12-${String(i % 28 + 1).padStart(2, "0")}T03:00:00.000Z`,
    updatedAt: `2026-12-${String(i % 28 + 1).padStart(2, "0")}T03:00:00.000Z`,
    ...overrides,
  };
}

// Build 25 products with some edge cases
const ALL_PRODUCTS: ProductListItemDto[] = Array.from(
  { length: 25 },
  (_, i) => {
    if (i === 0) {
      // Out of stock (qty = 0)
      return makeProduct(1, { qtyAvailable: 0 });
    }
    if (i === 1) {
      // Negative quantity
      return makeProduct(2, { qtyAvailable: -3 });
    }
    if (i === 2) {
      // No brand
      return makeProduct(3, { brandName: null, brandId: null });
    }
    if (i === 3) {
      // Inactive
      return makeProduct(4, { isActive: false });
    }
    return makeProduct(i + 1);
  },
);

function filterProducts(
  products: ProductListItemDto[],
  q: string | undefined,
  categoryId: string | undefined,
  brandId: string | undefined,
): ProductListItemDto[] {
  let result = products;
  if (q) {
    const lower = q.toLowerCase();
    result = result.filter(
      (p) =>
        p.name.toLowerCase().includes(lower) ||
        p.code.toLowerCase().includes(lower) ||
        (p.barcode?.toLowerCase().includes(lower) ?? false),
    );
  }
  if (categoryId) {
    result = result.filter((p) => p.categoryId === categoryId);
  }
  if (brandId) {
    result = result.filter((p) => p.brandId === brandId);
  }
  return result;
}

function applyDepotStock(
  product: ProductListItemDto,
  depotId: string | undefined,
): ProductListItemDto {
  if (depotId === DEPOT_CG) {
    // Cầu Giấy: all zero stock
    return {
      ...product,
      qtyOnHand: 0,
      qtyDefective: 0,
      qtyInTransit: 0,
      qtyReserved: 0,
      qtyAvailable: 0,
      qtySoldUnconfirmed: 0,
      qtyConfirmed: 0,
    };
  }
  // Tây Sơn or absent (sum = Tây Sơn since Cầu Giấy is zero)
  return product;
}

export const productsHandlers = [
  // EP-012 GET /api/v1/depots
  http.get("*/api/v1/depots", () =>
    HttpResponse.json({ items: DEPOTS }),
  ),

  // EP-009 GET /api/v1/categories
  http.get("*/api/v1/categories", () =>
    HttpResponse.json({ items: CATEGORIES }),
  ),

  // EP-010 GET /api/v1/brands
  http.get("*/api/v1/brands", () =>
    HttpResponse.json({ items: BRANDS }),
  ),

  // EP-007 GET /api/v1/products
  http.get("*/api/v1/products", ({ request }) => {
    const url = new URL(request.url);
    const q = url.searchParams.get("q") ?? undefined;
    const categoryId = url.searchParams.get("categoryId") ?? undefined;
    const brandId = url.searchParams.get("brandId") ?? undefined;
    const depotId = url.searchParams.get("depotId") ?? undefined;
    const page = parseInt(url.searchParams.get("page") ?? "1", 10);
    const pageSize = parseInt(url.searchParams.get("pageSize") ?? "20", 10);

    const filtered = filterProducts(ALL_PRODUCTS, q, categoryId, brandId);
    const withStock = filtered.map((p) => applyDepotStock(p, depotId));
    const totalCount = withStock.length;
    const start = (page - 1) * pageSize;
    const items = withStock.slice(start, start + pageSize);

    return HttpResponse.json({
      items,
      page,
      pageSize,
      totalCount,
      depotId: depotId ?? null,
    });
  }),

  // EP-017 GET /api/v1/dashboard/inventory-kpis
  http.get("*/api/v1/dashboard/inventory-kpis", ({ request }) => {
    const url = new URL(request.url);
    const depotId = url.searchParams.get("depotId");

    if (depotId === DEPOT_CG) {
      return HttpResponse.json({
        depotId,
        totalQtyOnHand: 0,
        totalCostValue: 0,
        totalSellValue: 0,
        asOf: new Date().toISOString(),
      });
    }

    return HttpResponse.json({
      depotId,
      totalQtyOnHand: 1240,
      totalCostValue: 148800000,
      totalSellValue: 234360000,
      asOf: new Date().toISOString(),
    });
  }),
];
