/**
 * Supplier-product types — aliases of the generated schema (contract/openapi.json 1.4.0,
 * src/lib/api/schema.d.ts). Where the generator is looser than suppliers-api.md v1
 * (`number | string` counters, optional-but-required request fields), the alias narrows
 * only that member.
 */
import type { components, operations } from "@/lib/api/schema";

type Schemas = components["schemas"];

export type SupplierProductListItem = Schemas["SupplierProductListItemDto"];

export type SupplierProductListPage = Omit<
  Schemas["SupplierProductListPage"],
  "items" | "page" | "pageSize" | "totalCount"
> & {
  items: SupplierProductListItem[];
  page: number;
  pageSize: number;
  totalCount: number;
};

/** EP-035 query; `repeated` and `parentOnly` are only ever sent as true. */
export type SupplierProductSearchQuery = Omit<
  NonNullable<operations["ListSupplierProducts"]["parameters"]["query"]>,
  "repeated" | "parentOnly"
> & {
  repeated?: true;
  parentOnly?: true;
};

export type SelectableProduct = Schemas["SelectableProductDto"];

/** EP-037 query; the generator types `limit` as string, the client sends a number. */
export type SelectableProductsQuery = Omit<
  NonNullable<operations["ListSelectableProducts"]["parameters"]["query"]>,
  "limit"
> & {
  limit?: number;
};

export type CreateSupplierProductsBody = Omit<
  Schemas["SupplierProductCreateRequest"],
  "supplierId" | "productIds"
> & {
  supplierId: string;
  productIds: string[];
};

export type CreateSupplierProductsResult = Schemas["SupplierProductCreateResponse"];

export type BulkDeleteResult = Omit<Schemas["SupplierProductBulkDeleteResponse"], "deletedCount"> & {
  deletedCount: number;
};
