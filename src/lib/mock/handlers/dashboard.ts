/**
 * MSW handlers for dashboard endpoints — EP-013..EP-016.
 * NOTE: These are mock-only until the order domain exists (ADR-020).
 * channels fixture: Facebook, Shopee, Cửa hàng (fixed uuids).
 */
import { http, HttpResponse } from "msw";
import { businessToday, addDays } from "@/lib/format/date";

const DEPOT_CG = "0193b8a4-0000-7000-8000-000000000002";

const CHANNELS = [
  { id: "chan-001", code: "FACEBOOK", name: "Facebook" },
  { id: "chan-002", code: "SHOPEE", name: "Shopee" },
  { id: "chan-003", code: "CUA_HANG", name: "Cửa hàng" },
];

function isCauGiay(depotId: string | null) {
  return depotId === DEPOT_CG;
}

export const dashboardHandlers = [
  // EP-013 GET /api/v1/dashboard/summary
  http.get("*/api/v1/dashboard/summary", ({ request }) => {
    const url = new URL(request.url);
    const from = url.searchParams.get("from") ?? "";
    const to = url.searchParams.get("to") ?? "";
    const depotId = url.searchParams.get("depotId") ?? null;

    if (isCauGiay(depotId)) {
      return HttpResponse.json({
        from, to, depotId,
        channels: CHANNELS.map((ch) => ({
          id: ch.id,
          name: ch.name,
          revenue: 0, revenueShare: 0, orderCount: 0, orderShare: 0,
          avgOrderValue: 0, adSpend: null, profit: 0, profitMargin: 0,
          revenueChange: null,
        })),
        totals: {
          revenue: 0, orderCount: 0, avgOrderValue: 0, adSpend: null,
          profit: 0, profitMargin: 0, revenueChange: null,
        },
      });
    }

    return HttpResponse.json({
      from, to, depotId,
      channels: [
        {
          id: CHANNELS[0].id, name: CHANNELS[0].name,
          revenue: 30000000, revenueShare: 60.0, orderCount: 50, orderShare: 55.56,
          avgOrderValue: 600000, adSpend: null, profit: 9000000,
          profitMargin: 30.0,
          revenueChange: 12.5,  // positive
        },
        {
          id: CHANNELS[1].id, name: CHANNELS[1].name,
          revenue: 15000000, revenueShare: 30.0, orderCount: 30, orderShare: 33.33,
          avgOrderValue: 500000, adSpend: null, profit: 4500000,
          profitMargin: 30.0,
          revenueChange: -5.0,  // negative
        },
        {
          id: CHANNELS[2].id, name: CHANNELS[2].name,
          revenue: 5000000, revenueShare: 10.0, orderCount: 10, orderShare: 11.11,
          avgOrderValue: 500000, adSpend: null, profit: 1500000,
          profitMargin: 30.0,
          revenueChange: null,  // null (previous revenue was 0)
        },
      ],
      totals: {
        revenue: 50000000, orderCount: 90, avgOrderValue: 555556,
        adSpend: null, profit: 15000000, profitMargin: 30.0, revenueChange: 8.33,
      },
    });
  }),

  // EP-014 GET /api/v1/dashboard/revenue-chart
  http.get("*/api/v1/dashboard/revenue-chart", ({ request }) => {
    const url = new URL(request.url);
    const daysParam = parseInt(url.searchParams.get("days") ?? "14", 10);
    const depotId = url.searchParams.get("depotId") ?? null;
    const today = businessToday();

    const data = Array.from({ length: daysParam }, (_, i) => {
      const date = addDays(today, -(daysParam - 1 - i));
      if (isCauGiay(depotId)) {
        return {
          date,
          revenue: 0,
          orderCount: 0,
          byChannel: CHANNELS.map((ch) => ({ channelId: ch.id, revenue: 0 })),
        };
      }
      return {
        date,
        revenue: 1000000 + i * 100000,
        orderCount: 5 + i,
        byChannel: CHANNELS.map((ch, ci) => ({
          channelId: ch.id,
          revenue: (ci + 1) * 300000 + i * 50000,
        })),
      };
    });

    return HttpResponse.json({
      from: addDays(today, -(daysParam - 1)),
      to: today,
      depotId,
      channels: CHANNELS.map((ch) => ({ id: ch.id, name: ch.name })),
      data,
    });
  }),

  // EP-015 GET /api/v1/dashboard/order-status
  http.get("*/api/v1/dashboard/order-status", ({ request }) => {
    const url = new URL(request.url);
    const from = url.searchParams.get("from") ?? "";
    const to = url.searchParams.get("to") ?? "";
    const depotId = url.searchParams.get("depotId") ?? null;

    const statuses = isCauGiay(depotId)
      ? [
          { code: 54, name: "Mới", group: "processing", count: 0, share: 0 },
          { code: 60, name: "Thành công", group: "completed", count: 0, share: 0 },
          { code: 71, name: "Khách trả hàng", group: "returned", count: 0, share: 0 },
          { code: 74, name: "Trả hàng thành công", group: "returned", count: 0, share: 0 },
        ]
      : [
          { code: 54, name: "Mới", group: "processing", count: 15, share: 50.0 },
          { code: 60, name: "Thành công", group: "completed", count: 12, share: 40.0 },
          { code: 71, name: "Khách trả hàng", group: "returned", count: 2, share: 6.67 },
          { code: 74, name: "Trả hàng thành công", group: "returned", count: 1, share: 3.33 },
        ];

    return HttpResponse.json({ from, to, depotId, statuses });
  }),

  // EP-016 GET /api/v1/dashboard/top-products
  http.get("*/api/v1/dashboard/top-products", ({ request }) => {
    const url = new URL(request.url);
    const from = url.searchParams.get("from") ?? "";
    const to = url.searchParams.get("to") ?? "";
    const depotId = url.searchParams.get("depotId") ?? null;
    const limit = parseInt(url.searchParams.get("limit") ?? "10", 10);

    if (isCauGiay(depotId)) {
      return HttpResponse.json({ from, to, depotId, products: [] });
    }

    const products = Array.from({ length: Math.min(limit, 10) }, (_, i) => ({
      rank: i + 1,
      id: `prod-${String(i + 1).padStart(3, "0")}`,
      code: `SKU-${String(i + 1).padStart(3, "0")}`,
      name: `Sản phẩm ${i + 1}`,
      qtySold: 100 - i * 8,
      qtyReturned: i % 3 === 0 ? 1 : 0,
      revenue: (10 - i) * 1000000,
    }));

    return HttpResponse.json({ from, to, depotId, products });
  }),
];
