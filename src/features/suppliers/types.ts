/**
 * Supplier types — aliases of the generated schema (contract/openapi.json 1.4.0,
 * src/lib/api/schema.d.ts). Where the generator is looser than suppliers-api.md v1
 * (string enums, `number | string` counters, optional-but-required request fields),
 * the alias narrows only that member.
 */
import type { components, operations } from "@/lib/api/schema";

type Schemas = components["schemas"];

export type SupplierType = "individual" | "business";
export type SupplierStatus = "active" | "inactive";

export const SUPPLIER_TYPE_LABELS: Record<SupplierType, string> = {
  individual: "Cá nhân",
  business: "Doanh nghiệp",
};

export const SUPPLIER_STATUS_LABELS: Record<SupplierStatus, string> = {
  active: "Đang giao dịch",
  inactive: "Ngừng giao dịch",
};

type Narrowed = { type: SupplierType; status: SupplierStatus };

export type SupplierListItem = Omit<Schemas["SupplierListItemDto"], keyof Narrowed> & Narrowed;

export type SupplierDetail = Omit<Schemas["SupplierDetailDto"], keyof Narrowed> & Narrowed;

export type SupplierWriteFields = Omit<Schemas["SupplierWriteRequest"], "name" | "status" | "type"> & {
  name: string;
  status?: SupplierStatus;
  type?: SupplierType;
};

export type SupplierListPage = Omit<Schemas["SupplierListPage"], "items" | "page" | "pageSize" | "totalCount"> & {
  items: SupplierListItem[];
  page: number;
  pageSize: number;
  totalCount: number;
};

/** EP-029 query; `type` and `status` also accept "" (filter not set). */
export type SupplierSearchQuery = Omit<
  NonNullable<operations["SearchSuppliers"]["parameters"]["query"]>,
  "type" | "status"
> & {
  type?: SupplierType | "";
  status?: SupplierStatus | "";
};
