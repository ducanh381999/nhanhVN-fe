/**
 * Supplier-product types — suppliers-api.md v1 (EP-035..EP-039).
 * Hand-written from the approved contract until the OpenAPI 1.4.0 file
 * (T-191) is synced; replace with components["schemas"] aliases then.
 */
export interface SupplierProductListItem {
  id: string;
  supplierId: string;
  supplierName: string;
  supplierCode: string | null;
  productId: string;
  productCode: string;
  productBarcode: string | null;
  productName: string;
  createdAt: string;
}

export interface SupplierProductListPage {
  items: SupplierProductListItem[];
  page: number;
  pageSize: number;
  totalCount: number;
}

export interface SupplierProductSearchQuery {
  page?: number;
  pageSize?: number;
  sort?: string;
  supplierCode?: string;
  supplierId?: string;
  product?: string;
  repeated?: true;
  parentOnly?: true;
}

export interface SelectableProduct {
  id: string;
  code: string;
  barcode: string | null;
  name: string;
}

export interface SelectableProductsQuery {
  q?: string;
  limit?: number;
}

export interface CreateSupplierProductsBody {
  supplierId: string;
  productIds: string[];
}

export interface CreateSupplierProductsResult {
  items: SupplierProductListItem[];
}

export interface BulkDeleteResult {
  deletedCount: number;
}
