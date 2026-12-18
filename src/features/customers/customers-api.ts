/**
 * Customer API calls — EP-019..EP-024.
 * customers-api.md v1.
 */
import type { ApiClient } from "@/lib/api/client";
import { buildQuery } from "@/lib/api/query";
import type {
  CustomerListPage,
  CustomerListQuery,
  CustomerDetail,
  CustomerCreateRequest,
  CustomerUpdateRequest,
  CustomerGroupsResponse,
} from "./types";

/** EP-019 — paginated customer list. */
export async function listCustomers(
  client: ApiClient,
  query: CustomerListQuery,
): Promise<CustomerListPage> {
  const qs = buildQuery(
    query as Record<string, string | number | boolean | null | undefined>,
  );
  return client.request<CustomerListPage>(`/api/v1/customers${qs}`);
}

/** EP-021 — single customer detail. */
export async function getCustomer(
  client: ApiClient,
  id: string,
): Promise<CustomerDetail> {
  return client.request<CustomerDetail>(`/api/v1/customers/${id}`);
}

/** EP-020 — create a customer. Returns CustomerDetail (201). */
export async function createCustomer(
  client: ApiClient,
  body: CustomerCreateRequest,
): Promise<CustomerDetail> {
  return client.request<CustomerDetail>("/api/v1/customers", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

/** EP-022 — update a customer (full replacement). Returns CustomerDetail (200). */
export async function updateCustomer(
  client: ApiClient,
  id: string,
  body: CustomerUpdateRequest,
): Promise<CustomerDetail> {
  return client.request<CustomerDetail>(`/api/v1/customers/${id}`, {
    method: "PUT",
    body: JSON.stringify(body),
  });
}

/** EP-024 — soft-delete a customer. Returns void (204). */
export async function deleteCustomer(
  client: ApiClient,
  id: string,
): Promise<void> {
  return client.request<void>(`/api/v1/customers/${id}`, {
    method: "DELETE",
  });
}

/** EP-023 — active customer groups (for filter and form). */
export async function listCustomerGroups(
  client: ApiClient,
): Promise<CustomerGroupsResponse> {
  return client.request<CustomerGroupsResponse>("/api/v1/customer-groups");
}
