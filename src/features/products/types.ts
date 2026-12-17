/**
 * Product domain type aliases — generated from schema.d.ts via §A of the spec.
 * products-api.md v1 / openapi 1.3.0 (EP-007, EP-009, EP-010).
 */
import type { components, operations } from "@/lib/api/schema";

export type ProductListPage =
  components["schemas"]["ProductListResponse"];

export type ProductListItem =
  components["schemas"]["ProductListItemDto"];

export type ProductListQuery = NonNullable<
  operations["GetProducts"]["parameters"]["query"]
>;

export type CategoryListResponse =
  components["schemas"]["CategoryListResponse"];

export type CategoryItem =
  components["schemas"]["CategoryItemDto"];

export type ReferenceListResponse =
  components["schemas"]["ReferenceListResponse"];

export type ReferenceItem =
  components["schemas"]["ReferenceItemDto"];
