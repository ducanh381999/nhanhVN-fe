/**
 * MSW handlers for customer endpoints.
 * EP-019 GET /api/v1/customers
 * EP-020 POST /api/v1/customers
 * EP-021 GET /api/v1/customers/{id}
 * EP-022 PUT /api/v1/customers/{id}
 * EP-023 GET /api/v1/customer-groups
 * EP-024 DELETE /api/v1/customers/{id}
 */
import { http, HttpResponse } from "msw";
import type { components } from "@/lib/api/schema";

type CustomerListItemDto = components["schemas"]["CustomerListItemDto"];
type CustomerDetailDto = components["schemas"]["CustomerDetailDto"];
type CustomerGroupItemDto = components["schemas"]["CustomerGroupItemDto"];
type CustomerCreateRequest = components["schemas"]["CustomerCreateRequest"];
type CustomerUpdateRequest = components["schemas"]["CustomerUpdateRequest"];
type CustomerStatsDto = components["schemas"]["CustomerStatsDto"];

// ── Seed data ─────────────────────────────────────────────────────────────────

const GROUPS: CustomerGroupItemDto[] = [
  { id: "grp-001", name: "KHÁCH LẺ", sourceNote: "Bất kỳ nguồn nào" },
  { id: "grp-002", name: "KHÁCH SỈ", sourceNote: null },
  { id: "grp-003", name: "KHÁCH VIP", sourceNote: "Mời từ chương trình VIP" },
];

const NULL_STATS: CustomerStatsDto = {
  invoiceCount: null,
  points: null,
  purchaseDays: null,
  totalAmount: null,
  totalProducts: null,
  firstPurchaseDate: null,
  lastPurchaseDate: null,
};

// Mutable store so POST/PUT/DELETE can mutate it
const CUSTOMERS: CustomerDetailDto[] = [
  {
    id: "cust-001",
    code: "KH00001",
    name: "Nguyễn Thị Lan",
    phone: "0982791186",
    type: "retail",
    level: null,
    groupId: "grp-001",
    groupName: "KHÁCH LẺ",
    cardCode: null,
    email: "lan@example.com",
    dateOfBirth: "1995-04-12",
    gender: "female",
    province3: "Hà Nội",
    district3: "Cầu Giấy",
    ward3: "Dịch Vọng",
    province2: null,
    ward2: null,
    address: "12 Trần Thái Tông",
    facebook: null,
    referrerId: null,
    referrerCode: null,
    referrerName: null,
    salespersonId: null,
    salespersonName: null,
    companyName: null,
    taxCode: null,
    companyAddress: null,
    idCard: "038095123456",
    note: null,
    tags: ["VIP"],
    stats: { ...NULL_STATS },
    createdAt: "2026-11-01T03:00:00.000Z",
    updatedAt: "2026-11-01T03:00:00.000Z",
  },
  {
    id: "cust-002",
    code: "KH00002",
    name: "Trần Văn Hùng",
    phone: "0912345678",
    type: "wholesale",
    level: null,
    groupId: "grp-002",
    groupName: "KHÁCH SỈ",
    cardCode: "CARD001",
    email: null,
    dateOfBirth: "1988-08-20",
    gender: "male",
    province3: null,
    district3: null,
    ward3: null,
    province2: "Hồ Chí Minh",
    ward2: "Quận 1",
    address: "88 Lê Lợi",
    facebook: "https://facebook.com/tranvanhung",
    referrerId: null,
    referrerCode: null,
    referrerName: null,
    salespersonId: null,
    salespersonName: null,
    companyName: "Công ty TNHH Hùng Phát",
    taxCode: "0312345678",
    companyAddress: "88 Lê Lợi, Q1, HCM",
    idCard: null,
    note: "Khách buôn sỉ lớn",
    tags: [],
    stats: { ...NULL_STATS },
    createdAt: "2026-11-05T03:00:00.000Z",
    updatedAt: "2026-11-05T03:00:00.000Z",
  },
  {
    id: "cust-003",
    code: "KH00003",
    name: "Lê Thị Hoa",
    phone: "0978123456",
    type: "retail",
    level: null,
    groupId: "grp-001",
    groupName: "KHÁCH LẺ",
    cardCode: null,
    email: "hoa@example.com",
    dateOfBirth: "2000-01-15",
    gender: "female",
    province3: null,
    district3: null,
    ward3: null,
    province2: null,
    ward2: null,
    address: null,
    facebook: null,
    referrerId: "cust-001",
    referrerCode: "KH00001",
    referrerName: "Nguyễn Thị Lan",
    salespersonId: null,
    salespersonName: null,
    companyName: null,
    taxCode: null,
    companyAddress: null,
    idCard: null,
    note: null,
    tags: ["new"],
    stats: { ...NULL_STATS },
    createdAt: "2026-11-10T03:00:00.000Z",
    updatedAt: "2026-11-10T03:00:00.000Z",
  },
  {
    id: "cust-004",
    code: "KH00004",
    name: "Phạm Minh Tuấn",
    phone: null,
    type: "wholesale",
    level: null,
    groupId: "grp-003",
    groupName: "KHÁCH VIP",
    cardCode: "VIP001",
    email: "tuan@business.vn",
    dateOfBirth: null,
    gender: "male",
    province3: null,
    district3: null,
    ward3: null,
    province2: "Hà Nội",
    ward2: "Đống Đa",
    address: "45 Chùa Láng",
    facebook: null,
    referrerId: null,
    referrerCode: null,
    referrerName: null,
    salespersonId: null,
    salespersonName: null,
    companyName: "Minh Tuấn Corp",
    taxCode: "0101234567",
    companyAddress: "45 Chùa Láng, Đống Đa, HN",
    idCard: null,
    note: "Khách VIP ưu tiên xử lý",
    tags: ["VIP", "priority"],
    stats: { ...NULL_STATS },
    createdAt: "2026-11-15T03:00:00.000Z",
    updatedAt: "2026-11-15T03:00:00.000Z",
  },
  {
    id: "cust-005",
    code: "KH00005",
    name: "Vũ Thị Mai",
    phone: "0931234567",
    type: "retail",
    level: null,
    groupId: null,
    groupName: null,
    cardCode: null,
    email: null,
    dateOfBirth: null,
    gender: null,
    province3: null,
    district3: null,
    ward3: null,
    province2: null,
    ward2: null,
    address: null,
    facebook: null,
    referrerId: null,
    referrerCode: null,
    referrerName: null,
    salespersonId: null,
    salespersonName: null,
    companyName: null,
    taxCode: null,
    companyAddress: null,
    idCard: null,
    note: null,
    tags: [],
    stats: { ...NULL_STATS },
    createdAt: "2026-12-01T03:00:00.000Z",
    updatedAt: "2026-12-01T03:00:00.000Z",
  },
];

// Track deleted ids
const DELETED_IDS = new Set<string>();

// ── Helpers ───────────────────────────────────────────────────────────────────

function toListItem(c: CustomerDetailDto): CustomerListItemDto {
  return {
    id: c.id,
    code: c.code,
    name: c.name,
    phone: c.phone,
    type: c.type,
    level: c.level,
    groupId: c.groupId,
    groupName: c.groupName,
    cardCode: c.cardCode,
    totalAmount: null,
    points: null,
    purchaseCount: null,
    totalQuantity: null,
    purchaseCycleDays: null,
    createdAt: c.createdAt,
  };
}

function filterCustomers(
  customers: CustomerDetailDto[],
  q?: string,
  type?: string,
  groupId?: string,
): CustomerDetailDto[] {
  let result = customers.filter((c) => !DELETED_IDS.has(c.id));
  if (q) {
    const lower = q.toLowerCase();
    result = result.filter(
      (c) =>
        c.name.toLowerCase().includes(lower) ||
        c.code.toLowerCase().includes(lower),
    );
  }
  if (type) {
    result = result.filter((c) => c.type === type);
  }
  if (groupId) {
    result = result.filter((c) => c.groupId === groupId);
  }
  return result;
}

let nextCodeSeq = 6; // next auto-generated code number

// ── Handlers ──────────────────────────────────────────────────────────────────

export const customersHandlers = [
  // EP-023 GET /api/v1/customer-groups
  http.get("*/api/v1/customer-groups", () =>
    HttpResponse.json({ items: GROUPS }),
  ),

  // EP-019 GET /api/v1/customers
  http.get("*/api/v1/customers", ({ request }) => {
    const url = new URL(request.url);
    const q = url.searchParams.get("q") ?? undefined;
    const type = url.searchParams.get("type") ?? undefined;
    const groupId = url.searchParams.get("groupId") ?? undefined;
    const page = parseInt(url.searchParams.get("page") ?? "1", 10);
    const pageSize = parseInt(url.searchParams.get("pageSize") ?? "20", 10);

    const filtered = filterCustomers(CUSTOMERS, q, type, groupId);
    const totalCount = filtered.length;
    const start = (page - 1) * pageSize;
    const items = filtered.slice(start, start + pageSize).map(toListItem);

    return HttpResponse.json({ items, page, pageSize, totalCount });
  }),

  // EP-021 GET /api/v1/customers/:id
  http.get("*/api/v1/customers/:id", ({ params }) => {
    const id = params.id as string;
    if (DELETED_IDS.has(id)) {
      return HttpResponse.json(
        { type: "", title: "Not Found", status: 404, traceId: "test" },
        { status: 404 },
      );
    }
    const customer = CUSTOMERS.find((c) => c.id === id);
    if (!customer) {
      return HttpResponse.json(
        { type: "", title: "Not Found", status: 404, traceId: "test" },
        { status: 404 },
      );
    }
    return HttpResponse.json(customer);
  }),

  // EP-020 POST /api/v1/customers
  http.post("*/api/v1/customers", async ({ request }) => {
    const body = (await request.json()) as CustomerCreateRequest;

    // Minimal validation
    if (!body.name?.trim()) {
      return HttpResponse.json(
        {
          type: "https://tools.ietf.org/html/rfc9110#section-15.5.1",
          title: "One or more validation errors occurred.",
          status: 400,
          traceId: "test",
          errors: { name: ["'name' is required (1-200 characters)."] },
        },
        { status: 400 },
      );
    }

    // Phone uniqueness (409)
    if (body.phone) {
      const existing = CUSTOMERS.find(
        (c) => c.phone === body.phone && !DELETED_IDS.has(c.id),
      );
      if (existing) {
        return HttpResponse.json(
          {
            type: "https://tools.ietf.org/html/rfc9110#section-15.5.10",
            title: "Conflict",
            status: 409,
            traceId: "test",
            errors: { phone: ["Số điện thoại đã được sử dụng."] },
          },
          { status: 409 },
        );
      }
    }

    const id = `cust-${Date.now()}`;
    const code =
      body.code?.trim() ||
      `KH${String(nextCodeSeq++).padStart(5, "0")}`;

    const newCustomer: CustomerDetailDto = {
      id,
      code,
      name: body.name!.trim(),
      phone: body.phone ?? null,
      type: body.type ?? "retail",
      level: null,
      groupId: body.groupId ?? null,
      groupName:
        GROUPS.find((g) => g.id === body.groupId)?.name ?? null,
      cardCode: body.cardCode ?? null,
      email: body.email ?? null,
      dateOfBirth: body.dateOfBirth ?? null,
      gender: body.gender ?? null,
      province3: body.province3 ?? null,
      district3: body.district3 ?? null,
      ward3: body.ward3 ?? null,
      province2: body.province2 ?? null,
      ward2: body.ward2 ?? null,
      address: body.address ?? null,
      facebook: body.facebook ?? null,
      referrerId: body.referrerId ?? null,
      referrerCode: null,
      referrerName: null,
      salespersonId: null,
      salespersonName: null,
      companyName: body.companyName ?? null,
      taxCode: body.taxCode ?? null,
      companyAddress: body.companyAddress ?? null,
      idCard: body.idCard ?? null,
      note: body.note ?? null,
      tags: body.tags ?? [],
      stats: { ...NULL_STATS },
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    CUSTOMERS.push(newCustomer);
    return HttpResponse.json(newCustomer, { status: 201 });
  }),

  // EP-022 PUT /api/v1/customers/:id
  http.put("*/api/v1/customers/:id", async ({ params, request }) => {
    const id = params.id as string;
    if (DELETED_IDS.has(id)) {
      return HttpResponse.json(
        { type: "", title: "Not Found", status: 404, traceId: "test" },
        { status: 404 },
      );
    }
    const idx = CUSTOMERS.findIndex((c) => c.id === id);
    if (idx === -1) {
      return HttpResponse.json(
        { type: "", title: "Not Found", status: 404, traceId: "test" },
        { status: 404 },
      );
    }
    const body = (await request.json()) as CustomerUpdateRequest;

    if (!body.name?.trim()) {
      return HttpResponse.json(
        {
          type: "https://tools.ietf.org/html/rfc9110#section-15.5.1",
          title: "One or more validation errors occurred.",
          status: 400,
          traceId: "test",
          errors: { name: ["'name' is required (1-200 characters)."] },
        },
        { status: 400 },
      );
    }

    const updated: CustomerDetailDto = {
      ...CUSTOMERS[idx],
      name: body.name!.trim(),
      type: body.type ?? CUSTOMERS[idx].type,
      groupId: body.groupId ?? null,
      groupName: body.groupId
        ? GROUPS.find((g) => g.id === body.groupId)?.name ?? null
        : null,
      phone: body.phone ?? null,
      email: body.email ?? null,
      dateOfBirth: body.dateOfBirth ?? null,
      gender: body.gender ?? null,
      cardCode: body.cardCode ?? null,
      province3: body.province3 ?? null,
      district3: body.district3 ?? null,
      ward3: body.ward3 ?? null,
      province2: body.province2 ?? null,
      ward2: body.ward2 ?? null,
      address: body.address ?? null,
      facebook: body.facebook ?? null,
      referrerId: body.referrerId ?? null,
      companyName: body.companyName ?? null,
      taxCode: body.taxCode ?? null,
      companyAddress: body.companyAddress ?? null,
      idCard: body.idCard ?? null,
      note: body.note ?? null,
      tags: body.tags ?? [],
      updatedAt: new Date().toISOString(),
    };

    CUSTOMERS[idx] = updated;
    return HttpResponse.json(updated);
  }),

  // EP-024 DELETE /api/v1/customers/:id
  http.delete("*/api/v1/customers/:id", ({ params }) => {
    const id = params.id as string;
    if (DELETED_IDS.has(id) || !CUSTOMERS.find((c) => c.id === id)) {
      return HttpResponse.json(
        { type: "", title: "Not Found", status: 404, traceId: "test" },
        { status: 404 },
      );
    }
    DELETED_IDS.add(id);
    return new HttpResponse(null, { status: 204 });
  }),
];
