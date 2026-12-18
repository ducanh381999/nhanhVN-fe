/**
 * Customer domain type aliases — generated from schema.d.ts.
 * customers-api.md v1 / openapi 1.3.0 (EP-019..EP-024).
 */
import type { components, operations } from "@/lib/api/schema";

export type CustomerListItem =
  components["schemas"]["CustomerListItemDto"];

export type CustomerDetail =
  components["schemas"]["CustomerDetailDto"];

export type CustomerStats =
  components["schemas"]["CustomerStatsDto"];

export type CustomerGroup =
  components["schemas"]["CustomerGroupItemDto"];

export type CustomerGroupsResponse =
  components["schemas"]["CustomerGroupsResponse"];

export type CustomerListPage =
  components["schemas"]["CustomerListPage"];

export type CustomerCreateRequest =
  components["schemas"]["CustomerCreateRequest"];

export type CustomerUpdateRequest =
  components["schemas"]["CustomerUpdateRequest"];

export type CustomerListQuery = NonNullable<
  operations["GetCustomers"]["parameters"]["query"]
>;
