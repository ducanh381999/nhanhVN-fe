/**
 * Field schema of the filter drawer SCR-030 (ADR-030, BR-064). A channel lists its fields in display
 * order; the drawer draws them and never names a field itself.
 */
import type { SalesChannelConfig } from "./channel";

/** Which loader fills a reference field. */
export type ReferenceSource = "categories" | "users" | "customerTags";

export type TextFilterKey = "customer" | "product" | "companyName" | "taxCode" | "note";
export type ReferenceFilterKey = "categoryId" | "customerTag" | "createdByUserId" | "salespersonUserId";

export type FilterFieldSchema =
  | { kind: "number"; key: "number"; label: string }
  | { kind: "select"; key: "store"; label: string }
  | { kind: "dateRange"; key: "range"; label: string }
  | { kind: "text"; key: TextFilterKey; label: string; maxLength: number }
  /** Single choice over a loaded list. */
  | { kind: "reference"; key: ReferenceFilterKey; label: string; source: ReferenceSource }
  /** Shown disabled with the unsupported hint; has no state and is never sent. */
  | { kind: "disabled"; key: string; label: string };

/** A channel setting that also lists drawer fields. No fields means the drawer is not offered. */
export interface FilterableChannelConfig extends SalesChannelConfig {
  filterFields?: FilterFieldSchema[];
}
