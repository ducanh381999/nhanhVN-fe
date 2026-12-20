/**
 * Filter state shared by the inline controls (SCR-005) and the drawer (SCR-028).
 * Field to parameter mapping: products-api v3, EP-007 note. Checks: BR-054.
 * "Cửa hàng" is not part of this state: it lives in useDepotFilter.
 */
import type { ProductListQuery } from "./types";

export interface ProductFilterState {
  q: string;
  id: string;
  apiId: string;
  parentId: string;
  categoryId: string;
  brandId: string;
  supplierId: string;
  parentChildMode: "all" | "parent" | "child";
  productType: "" | NonNullable<ProductListQuery["productType"]>;
  saleStatus: "" | "true" | "false";
  inventoryStatus: "" | NonNullable<ProductListQuery["inventoryStatus"]>;
  qtyFrom: string;
  qtyTo: string;
  priceField: NonNullable<ProductListQuery["priceField"]>;
  priceFrom: string;
  priceTo: string;
  createdFrom: string;
  createdTo: string;
  tag: string;
  weightOperator: ">=" | "<=" | "=";
  weightGrams: string;
}

export const EMPTY_FILTERS: ProductFilterState = {
  q: "",
  id: "",
  apiId: "",
  parentId: "",
  categoryId: "",
  brandId: "",
  supplierId: "",
  parentChildMode: "all",
  productType: "",
  saleStatus: "",
  inventoryStatus: "",
  qtyFrom: "",
  qtyTo: "",
  priceField: "sellPrice",
  priceFrom: "",
  priceTo: "",
  createdFrom: "",
  createdTo: "",
  tag: "",
  weightOperator: ">=",
  weightGrams: "",
};

export type FilterRange = "qty" | "price" | "created" | "weight";
export type FilterErrors = Partial<Record<FilterRange, string>>;

const INT32_MIN = -2_147_483_648;
const INT32_MAX = 2_147_483_647;
/** ADR-019: at most 366 days, both ends counted. */
const MAX_RANGE_DAYS = 366;
const MS_PER_DAY = 86_400_000;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function rangeError(
  from: string,
  to: string,
  isValid: (value: string) => boolean,
  invalidMessage: string,
  label: string,
): string | undefined {
  const sides = [from.trim(), to.trim()];
  if (sides.some((v) => v !== "" && !isValid(v))) return invalidMessage;
  if (sides[0] !== "" && sides[1] !== "" && BigInt(sides[0]) > BigInt(sides[1])) {
    return `${label} từ không được lớn hơn ${label} đến.`;
  }
  return undefined;
}

const isStockQty = (v: string) => /^-?\d+$/.test(v) && Number(v) >= INT32_MIN && Number(v) <= INT32_MAX;
const isWholeAmount = (v: string) => /^\d+$/.test(v) && Number.isSafeInteger(Number(v));
/** products-api v3: 0..999 999 999 999 999 999, that is at most 18 significant digits. */
const isPrice = (v: string) => /^0*\d{1,18}$/.test(v);

export function validateFilters(f: ProductFilterState): FilterErrors {
  const errors: FilterErrors = {};

  const qty = rangeError(f.qtyFrom, f.qtyTo, isStockQty, "Tồn phải là số nguyên.", "Tồn");
  if (qty) errors.qty = qty;

  const price = rangeError(f.priceFrom, f.priceTo, isPrice,"Giá phải là số nguyên không âm.", "Giá");
  if (price) errors.price = price;

  if (f.createdFrom && f.createdTo) {
    const days = (Date.parse(f.createdTo) - Date.parse(f.createdFrom)) / MS_PER_DAY + 1;
    if (days < 1) errors.created = "Ngày bắt đầu không được sau ngày kết thúc.";
    else if (days > MAX_RANGE_DAYS) errors.created = `Khoảng ngày tối đa ${MAX_RANGE_DAYS} ngày.`;
  }

  const weight = f.weightGrams.trim();
  if (weight !== "" && !isWholeAmount(weight)) {
    errors.weight = "Cân nặng phải là số gam nguyên, không âm.";
  }

  return errors;
}

const text = (v: string) => v.trim() || undefined;
const num = (v: string) => (v.trim() === "" ? undefined : Number(v));

/** A price a JS number cannot hold exactly stays text. */
const price = (v: string) => {
  const n = num(v);
  return n === undefined || Number.isSafeInteger(n) ? n : v.trim();
};

/**
 * EP-007 filter parameters for an applied (already validated) state.
 * Returns null when "ID" or "ID cha" is not a uuid: nothing can match (AC-020-67).
 */
export function toProductQuery(f: ProductFilterState): ProductListQuery | null {
  const id = text(f.id);
  const parentId = text(f.parentId);
  if ((id && !UUID.test(id)) || (parentId && !UUID.test(parentId))) return null;

  const priceFrom = price(f.priceFrom);
  const priceTo = price(f.priceTo);
  const grams = num(f.weightGrams);
  const kg = grams === undefined ? undefined : grams / 1000;

  return {
    q: text(f.q),
    id,
    apiId: text(f.apiId),
    parentId,
    categoryId: f.categoryId || undefined,
    brandId: f.brandId || undefined,
    supplierId: f.supplierId || undefined,
    parentChildMode: f.parentChildMode === "all" ? undefined : f.parentChildMode,
    productType: f.productType || undefined,
    isActive: f.saleStatus === "" ? undefined : f.saleStatus === "true",
    inventoryStatus: f.inventoryStatus || undefined,
    qtyFrom: num(f.qtyFrom),
    qtyTo: num(f.qtyTo),
    priceField: priceFrom === undefined && priceTo === undefined ? undefined : f.priceField,
    priceFrom,
    priceTo,
    createdFrom: f.createdFrom || undefined,
    createdTo: f.createdTo || undefined,
    tag: text(f.tag),
    weightFrom: f.weightOperator === "<=" ? undefined : kg,
    weightTo: f.weightOperator === ">=" ? undefined : kg,
  };
}
