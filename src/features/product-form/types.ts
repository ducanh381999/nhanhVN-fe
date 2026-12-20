/** Types of the product write API (products-write-api.md v1, contract 1.6.0). */
import type { components } from "@/lib/api/schema";

type Schemas = components["schemas"];

export type ProductDetail = Schemas["ProductDetailResponse"];
export type ProductWriteBody = Schemas["ProductWriteRequest"];
export type ProductType = ProductDetail["productType"];
export type ProductStatus = ProductDetail["status"];
export type ProductFile = Schemas["ProductFileDto"];

/** A chosen reference item (category, brand, supplier). */
export interface PickerOption {
  id: string;
  name: string;
}

export interface ParentOption extends PickerOption {
  code: string;
}

export const PRODUCT_TYPE_LABELS: Record<ProductType, string> = {
  standard: "Sản phẩm",
  serial: "Serial",
  combo: "Combo",
  service: "Dịch vụ",
};

export const PRODUCT_STATUS_LABELS: Record<ProductStatus, string> = {
  new: "Mới",
  selling: "Đang bán",
  discontinued: "Ngừng bán",
};
