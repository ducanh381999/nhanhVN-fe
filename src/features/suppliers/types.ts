/**
 * Supplier types — suppliers-api.md v1 (EP-029..EP-034).
 * Hand-written from the approved contract until the OpenAPI 1.4.0 file
 * (T-191) is synced; replace with components["schemas"] aliases then.
 */
export type SupplierType = "individual" | "business";
export type SupplierStatus = "active" | "inactive";

export const SUPPLIER_TYPE_LABELS: Record<SupplierType, string> = {
  individual: "Cá nhân",
  business: "Doanh nghiệp",
};

export const SUPPLIER_STATUS_LABELS: Record<SupplierStatus, string> = {
  active: "Đang giao dịch",
  inactive: "Ngừng giao dịch",
};

export interface SupplierListItem {
  id: string;
  code: string | null;
  name: string;
  type: SupplierType;
  phone: string | null;
  status: SupplierStatus;
  createdByName: string | null;
  note: string | null;
  createdAt: string;
}

export interface SupplierDetail extends SupplierListItem {
  email: string | null;
  address: string | null;
  taxNumber: string | null;
  idCardNumber: string | null;
  bankName: string | null;
  bankBranch: string | null;
  bankAccountNumber: string | null;
  bankAccountHolder: string | null;
  updatedAt: string;
}

export interface SupplierWriteFields {
  name: string;
  code?: string | null;
  status?: SupplierStatus;
  type?: SupplierType;
  phone?: string | null;
  email?: string | null;
  address?: string | null;
  taxNumber?: string | null;
  idCardNumber?: string | null;
  bankName?: string | null;
  bankBranch?: string | null;
  bankAccountNumber?: string | null;
  bankAccountHolder?: string | null;
  note?: string | null;
}

export interface SupplierListPage {
  items: SupplierListItem[];
  page: number;
  pageSize: number;
  totalCount: number;
}

export interface SupplierSearchQuery {
  page?: number;
  pageSize?: number;
  sort?: string;
  code?: string;
  name?: string;
  phone?: string;
  createdBy?: string;
  createdFrom?: string;
  createdTo?: string;
  type?: SupplierType | "";
  status?: SupplierStatus | "";
}
