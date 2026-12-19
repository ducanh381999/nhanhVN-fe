/**
 * Category types — categories-api.md v1 (OpenAPI 1.5.1), derived from the generated schema.
 * Enums (status, parentStatus) are precise in the schema and used as generated. The generator
 * still widens integers to `number | string`, so displayOrder and the counts are narrowed here
 * to what the contract promises (Shared schemas).
 */
import type { components } from "@/lib/api/schema";

type Schemas = components["schemas"];

export type CategoryStatus = NonNullable<Schemas["CategoryStatusRequest"]["status"]>;

export const CATEGORY_STATUS_LABELS: Record<CategoryStatus, string> = {
  active: "Hoạt động",
  inactive: "Ngừng hoạt động",
};

export type CategoryListItem = Omit<Schemas["CategoryListItemDto"], "displayOrder" | "productCount"> & {
  displayOrder: number | null;
  productCount: number;
};

export interface CategoryListPage {
  items: CategoryListItem[];
  page: number;
  pageSize: number;
  totalCount: number;
}

export type CategoryDetail = Omit<Schemas["CategoryDetailDto"], "displayOrder"> & {
  displayOrder: number | null;
};

export type CategoryOption = Schemas["CategoryOptionDto"];
export type CategoryBlockedItem = Omit<Schemas["CategoryBlockedItem"], "productCount" | "childCount"> & {
  productCount: number;
  childCount: number;
};

export interface CategorySearchQuery {
  page?: number;
  pageSize?: number;
  name?: string;
  code?: string;
}

/** Body of EP-042/EP-043 (CategoryWriteFields). */
export interface CategoryWriteFields {
  name: string;
  code: string;
  parentId?: string | null;
  status?: CategoryStatus;
  showOnHome?: boolean;
  displayOrder?: number | null;
  description?: string | null;
  tags?: string[] | null;
  metaTitle?: string | null;
  metaDescription?: string | null;
  metaKeywords?: string | null;
  imageFileId?: string | null;
  iconFileId?: string | null;
  contentHtml?: string | null;
}
