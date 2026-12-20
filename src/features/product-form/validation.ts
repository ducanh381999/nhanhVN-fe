/**
 * Client validation and request mapping for SCR-026. Messages and limits mirror
 * products-write-api.md v1 (BR-040..BR-049, BR-056); the server stays authoritative.
 */
import type {
  ParentOption,
  PickerOption,
  ProductDetail,
  ProductStatus,
  ProductType,
  ProductWriteBody,
} from "./types";

export const TAG_MAX_LENGTH = 100;
export const TAG_MAX_COUNT = 20;
export const TAG_LENGTH_MESSAGE = "Mỗi nhãn từ 1 đến 100 ký tự.";
export const TAG_COUNT_MESSAGE = "Tối đa 20 nhãn.";

const PRICE_MESSAGE = "Giá phải là số nguyên từ 0 đến 999.999.999.999.999.999.";
const SIZE_MESSAGE = "Kích thước phải ≥ 0, tối đa 2 chữ số thập phân.";
const WEIGHT_MESSAGE = "Khối lượng phải là số nguyên gram từ 0 đến 9.999.999.";
const STOCK_MESSAGE = "Tồn đầu phải là số nguyên ≥ 0.";

export interface ProductFormValues {
  name: string;
  productType: ProductType;
  code: string;
  barcode: string;
  status: ProductStatus;
  parent: ParentOption | null;
  unit: string;
  category: PickerOption | null;
  brand: PickerOption | null;
  supplier: PickerOption | null;
  tags: string[];
  /** Label text typed but not yet added; it is included on save. */
  tagDraft: string;
  purchasePrice: string;
  sellPrice: string;
  wholesalePrice: string;
  purchasePriceIncludesVat: boolean;
  /** "" = no rate. */
  purchaseVatRate: string;
  salePriceIncludesVat: boolean;
  saleVatRate: string;
  lengthCm: string;
  widthCm: string;
  heightCm: string;
  weightGrams: string;
  imageFileId: string | null;
  /** Legacy image address: can be kept or cleared, never set. */
  imageUrl: string | null;
  openingStockQuantity: string;
  openingStockDepotId: string;
}

export type ProductFormErrors = Record<string, string>;

const text = (v: number | string | null): string => (v === null ? "" : String(v));

function option(id: string | null, name: string | null): PickerOption | null {
  return id ? { id, name: name ?? "" } : null;
}

export function toFormValues(detail?: ProductDetail): ProductFormValues {
  if (!detail) {
    return {
      name: "",
      productType: "standard",
      code: "",
      barcode: "",
      status: "new",
      parent: null,
      unit: "",
      category: null,
      brand: null,
      supplier: null,
      tags: [],
      tagDraft: "",
      purchasePrice: "",
      sellPrice: "",
      wholesalePrice: "",
      purchasePriceIncludesVat: false,
      purchaseVatRate: "",
      salePriceIncludesVat: false,
      saleVatRate: "",
      lengthCm: "",
      widthCm: "",
      heightCm: "",
      weightGrams: "",
      imageFileId: null,
      imageUrl: null,
      openingStockQuantity: "",
      openingStockDepotId: "",
    };
  }
  return {
    name: detail.name,
    productType: detail.productType,
    code: detail.code,
    barcode: detail.barcode ?? "",
    status: detail.status,
    parent: detail.parentId
      ? { id: detail.parentId, name: detail.parentName ?? "", code: detail.parentCode ?? "" }
      : null,
    unit: detail.unit,
    category: option(detail.categoryId, detail.categoryName),
    brand: option(detail.brandId, detail.brandName),
    supplier: option(detail.supplierId, detail.supplierName),
    tags: [...detail.tags],
    tagDraft: "",
    purchasePrice: text(detail.purchasePrice),
    sellPrice: text(detail.sellPrice),
    wholesalePrice: text(detail.wholesalePrice),
    purchasePriceIncludesVat: detail.purchasePriceIncludesVat,
    purchaseVatRate: text(detail.purchaseVatRate),
    salePriceIncludesVat: detail.salePriceIncludesVat,
    saleVatRate: text(detail.saleVatRate),
    lengthCm: text(detail.lengthCm),
    widthCm: text(detail.widthCm),
    heightCm: text(detail.heightCm),
    weightGrams: text(detail.weightGrams),
    imageFileId: detail.imageFileId,
    imageUrl: detail.imageUrl,
    openingStockQuantity: "",
    openingStockDepotId: "",
  };
}

/** Trims, drops empty items and duplicates ignoring case, keeping the first spelling. */
export function normalizeTags(tags: string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const raw of tags) {
    const tag = raw.trim();
    const key = tag.toLowerCase();
    if (!tag || seen.has(key)) continue;
    seen.add(key);
    result.push(tag);
  }
  return result;
}

/**
 * Plain digits or dot-grouped digits ("2.200.000"). Returns the digit string, null when
 * empty, undefined when invalid ("-1", "1.5", "abc", more than 18 digits).
 */
export function parseMoney(raw: string): string | null | undefined {
  const v = raw.trim();
  if (!v) return null;
  if (!/^(\d+|\d{1,3}(\.\d{3})+)$/.test(v)) return undefined;
  const digits = v.replace(/\./g, "").replace(/^0+(?=\d)/, "");
  return digits.length <= 18 ? digits : undefined;
}

export function formatMoney(raw: string): string {
  return /^\d+$/.test(raw) ? raw.replace(/\B(?=(\d{3})+(?!\d))/g, ".") : raw;
}

function parseInteger(raw: string, max: number): number | null | undefined {
  const v = raw.trim();
  if (!v) return null;
  if (!/^\d+$/.test(v)) return undefined;
  const n = Number(v);
  return n <= max ? n : undefined;
}

function parseDimension(raw: string): number | null | undefined {
  const v = raw.trim();
  if (!v) return null;
  if (!/^\d+([.,]\d{1,2})?$/.test(v)) return undefined;
  const n = Number(v.replace(",", "."));
  return n <= 999_999.99 ? n : undefined;
}

export function validateProduct(v: ProductFormValues, mode: "create" | "edit"): ProductFormErrors {
  const e: ProductFormErrors = {};
  const name = v.name.trim();
  if (!name) e.name = "Vui lòng nhập tên sản phẩm.";
  else if (name.length > 500) e.name = "Tên sản phẩm tối đa 500 ký tự.";
  if (!v.productType) e.productType = "Vui lòng chọn loại sản phẩm.";

  const code = v.code.trim();
  if (mode === "edit" && !code) e.code = "Vui lòng nhập mã sản phẩm.";
  else if (code.length > 100) e.code = "Mã sản phẩm tối đa 100 ký tự.";
  if (v.barcode.trim().length > 100) e.barcode = "Mã vạch tối đa 100 ký tự.";
  if (v.unit.trim().length > 50) e.unit = "Đơn vị tính tối đa 50 ký tự.";

  const tags = normalizeTags([...v.tags, v.tagDraft]);
  if (tags.some((t) => t.length > TAG_MAX_LENGTH)) e.tags = TAG_LENGTH_MESSAGE;
  else if (tags.length > TAG_MAX_COUNT) e.tags = TAG_COUNT_MESSAGE;

  for (const key of ["purchasePrice", "sellPrice", "wholesalePrice"] as const) {
    if (parseMoney(v[key]) === undefined) e[key] = PRICE_MESSAGE;
  }
  for (const key of ["lengthCm", "widthCm", "heightCm"] as const) {
    if (parseDimension(v[key]) === undefined) e[key] = SIZE_MESSAGE;
  }
  if (parseInteger(v.weightGrams, 9_999_999) === undefined) e.weightGrams = WEIGHT_MESSAGE;

  if (mode === "create" && v.productType !== "service") {
    const quantity = parseInteger(v.openingStockQuantity, 2_147_483_647);
    if (quantity === undefined) e.openingStockQuantity = STOCK_MESSAGE;
    if (v.openingStockQuantity.trim() && !v.openingStockDepotId) {
      e.openingStockDepotId = "Vui lòng chọn cửa hàng.";
    }
  }
  return e;
}

/** Call only after `validateProduct` returned no error. */
export function toWriteBody(v: ProductFormValues, mode: "create" | "edit"): ProductWriteBody {
  const optional = (s: string) => s.trim() || null;
  const rate = (s: string) => (s === "" ? null : Number(s));
  const body: ProductWriteBody = {
    name: v.name.trim(),
    productType: v.productType,
    code: optional(v.code),
    barcode: optional(v.barcode),
    status: v.status,
    parentId: v.parent?.id ?? null,
    unit: optional(v.unit),
    categoryId: v.category?.id ?? null,
    brandId: v.brand?.id ?? null,
    supplierId: v.supplier?.id ?? null,
    tags: normalizeTags([...v.tags, v.tagDraft]),
    purchasePrice: parseMoney(v.purchasePrice) ?? null,
    sellPrice: parseMoney(v.sellPrice) ?? null,
    wholesalePrice: parseMoney(v.wholesalePrice) ?? null,
    purchasePriceIncludesVat: v.purchasePriceIncludesVat,
    purchaseVatRate: rate(v.purchaseVatRate),
    salePriceIncludesVat: v.salePriceIncludesVat,
    saleVatRate: rate(v.saleVatRate),
    lengthCm: parseDimension(v.lengthCm) ?? null,
    widthCm: parseDimension(v.widthCm) ?? null,
    heightCm: parseDimension(v.heightCm) ?? null,
    weightGrams: parseInteger(v.weightGrams, 9_999_999) ?? null,
    imageFileId: v.imageFileId,
    imageUrl: mode === "edit" ? v.imageUrl : null,
  };
  if (mode === "create") {
    const service = v.productType === "service";
    body.openingStockQuantity = service ? null : (parseInteger(v.openingStockQuantity, 2_147_483_647) ?? null);
    body.openingStockDepotId = service ? null : v.openingStockDepotId || null;
  }
  return body;
}
