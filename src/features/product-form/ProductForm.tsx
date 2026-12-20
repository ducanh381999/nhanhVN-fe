"use client";

/**
 * ProductForm — SCR-026 create (EP-052) and edit (EP-053, used by T-228).
 * technical-design §22.4; AC-020-2, -5..-13, -17..-31, -35..-48.
 */
import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { PageContainer } from "@/components/layout/page-container";
import { Button } from "@/components/ui/button";
import { useDepotFilter } from "@/features/depot-filter/useDepotFilter";
import { ApiError } from "@/lib/api/client";
import { useApiClient } from "@/lib/api/use-api-client";
import { BrandQuickAddDialog } from "./BrandQuickAddDialog";
import { FieldError, MoneyField, SelectField, TextField } from "./fields";
import { ParentProductPicker } from "./ParentProductPicker";
import { createProduct, updateProduct } from "./product-write-api";
import { ProductImageField } from "./ProductImageField";
import { ReferencePicker } from "./ReferencePicker";
import { TagInput } from "./TagInput";
import { PRODUCT_STATUS_LABELS, PRODUCT_TYPE_LABELS, type ProductDetail } from "./types";
import {
  toFormValues,
  toWriteBody,
  validateProduct,
  type ProductFormErrors,
  type ProductFormValues,
} from "./validation";

const LIST_PATH = "/products";
const GENERIC_ERROR = "Không thể lưu sản phẩm. Vui lòng thử lại.";
const NOT_SUPPORTED = "Chưa hỗ trợ";

const toOptions = (labels: Record<string, string>) =>
  Object.entries(labels).map(([value, label]) => ({ value, label }));
const TYPE_OPTIONS = toOptions(PRODUCT_TYPE_LABELS);
const STATUS_OPTIONS = toOptions(PRODUCT_STATUS_LABELS);
const VAT_MODE_OPTIONS = [
  { value: "excluded", label: "Giá chưa bao gồm VAT" },
  { value: "included", label: "Giá đã bao gồm VAT" },
];
const VAT_RATE_OPTIONS = [
  { value: "", label: "VAT" },
  ...["0", "5", "8", "10"].map((value) => ({ value, label: `${value}%` })),
];

/** Server error keys that have a place on this form (others → generic message). */
const FIELD_KEYS = new Set([
  "name", "productType", "code", "barcode", "status", "parentId", "unit", "categoryId", "brandId",
  "supplierId", "tags", "purchasePrice", "sellPrice", "wholesalePrice", "purchaseVatRate",
  "saleVatRate", "lengthCm", "widthCm", "heightCm", "weightGrams", "imageFileId",
  "openingStockQuantity", "openingStockDepotId",
]);

/** Form value → the server's error key, where the two differ. */
const ERROR_KEY: Partial<Record<keyof ProductFormValues, string>> = {
  parent: "parentId",
  category: "categoryId",
  brand: "brandId",
  supplier: "supplierId",
  tagDraft: "tags",
  imageUrl: "imageFileId",
};

function serverErrors(err: unknown): { fields: ProductFormErrors; general: string | null } {
  const fields: ProductFormErrors = {};
  if (err instanceof ApiError && (err.status === 400 || err.status === 409)) {
    let unmapped = false;
    for (const [raw, messages] of Object.entries(err.problem?.errors ?? {})) {
      let key = raw.replace(/\[\d+\]$/, "");
      if (key === "file" || key === "imageUrl") key = "imageFileId";
      if (FIELD_KEYS.has(key)) fields[key] = fields[key] ?? messages[0];
      else unmapped = true;
    }
    if (Object.keys(fields).length > 0 && !unmapped) return { fields, general: null };
  }
  return { fields, general: GENERIC_ERROR };
}

const cardClass = "rounded border border-gray-200 bg-white p-4";
const twoColumns = "grid gap-4 sm:grid-cols-2";
const tabClass = "border-b-2 px-3 py-2 text-sm";
const activeTabClass = `${tabClass} border-primary-600 font-medium text-gray-900`;
const disabledTabClass = `${tabClass} cursor-not-allowed border-transparent text-gray-400`;
const addButtonClass =
  "inline-flex h-9 w-9 shrink-0 items-center justify-center rounded border border-gray-300 bg-white text-lg text-green-700 hover:bg-gray-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500";

function DisabledTab({ children }: { children: React.ReactNode }) {
  return (
    <button type="button" role="tab" aria-selected="false" disabled title={NOT_SUPPORTED} className={disabledTabClass}>
      {children}
      <span className="sr-only"> ({NOT_SUPPORTED})</span>
    </button>
  );
}

export interface ProductFormProps {
  /** Present in edit mode (EP-008 → EP-053); absent in create mode (EP-052). */
  initialData?: ProductDetail;
}

export function ProductForm({ initialData }: ProductFormProps) {
  const isEdit = !!initialData;
  // A new instance number remounts the body, which resets every field and picker.
  const [instance, setInstance] = useState(0);
  const [success, setSuccess] = useState<string | null>(null);

  return (
    <PageContainer
      title={isEdit ? "Sửa sản phẩm" : "Thêm sản phẩm"}
      breadcrumbs={[{ label: "Sản phẩm", href: LIST_PATH }, { label: isEdit ? "Sửa" : "Thêm mới" }]}
    >
      {success && (
        <p role="status" className="rounded border border-gray-200 bg-white px-4 py-2 text-sm font-medium text-green-700">
          {success}
        </p>
      )}
      <ProductFormBody
        key={instance}
        initialData={initialData}
        focusName={instance > 0}
        onSubmitStart={() => setSuccess(null)}
        onCreatedStay={(message) => {
          setSuccess(message);
          setInstance((n) => n + 1);
        }}
      />
    </PageContainer>
  );
}

interface BodyProps extends ProductFormProps {
  focusName: boolean;
  onSubmitStart: () => void;
  onCreatedStay: (message: string) => void;
}

function ProductFormBody({ initialData, focusName, onSubmitStart, onCreatedStay }: BodyProps) {
  const router = useRouter();
  const client = useApiClient();
  const { depots, status: depotsStatus } = useDepotFilter();
  const mode = initialData ? "edit" : "create";
  const [values, setValues] = useState<ProductFormValues>(() => toFormValues(initialData));
  const [errors, setErrors] = useState<ProductFormErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [brandDialog, setBrandDialog] = useState(false);
  const [afterSave, setAfterSave] = useState<"new" | "list">("list");
  const savingRef = useRef(false);

  useEffect(() => {
    if (focusName) document.getElementById("product-name")?.focus();
  }, [focusName]);

  const service = values.productType === "service";

  function set<K extends keyof ProductFormValues>(key: K, value: ProductFormValues[K]) {
    setValues((v) => ({ ...v, [key]: value }));
    const errorKey = ERROR_KEY[key] ?? key;
    setErrors((e) => {
      if (!e[errorKey]) return e;
      const next = { ...e };
      delete next[errorKey];
      return next;
    });
  }

  function changeType(type: string) {
    set("productType", type as ProductFormValues["productType"]);
    if (type === "service") {
      // AC-020-26: a service has no stock.
      set("openingStockQuantity", "");
      set("openingStockDepotId", "");
    }
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (savingRef.current || uploading) return;
    onSubmitStart();
    setSubmitError(null);
    const invalid = validateProduct(values, mode);
    setErrors(invalid);
    if (Object.keys(invalid).length > 0) return;

    savingRef.current = true;
    setSubmitting(true);
    try {
      const body = toWriteBody(values, mode);
      if (initialData) {
        await updateProduct(client, initialData.id, body);
        router.push(`${LIST_PATH}/${initialData.id}`);
      } else {
        const created = await createProduct(client, body);
        if (afterSave === "new") onCreatedStay(`Đã thêm sản phẩm "${created.name}" (mã ${created.code}).`);
        else router.push(LIST_PATH);
      }
    } catch (err) {
      const { fields, general } = serverErrors(err);
      setErrors(fields);
      setSubmitError(general);
      savingRef.current = false;
      setSubmitting(false);
    }
    // On success the button stays busy until the page changes, preventing a second save.
  }

  const textField = (
    key: "name" | "code" | "barcode" | "unit",
    label: string,
    required?: boolean,
  ) => (
    <TextField
      id={`product-${key}`}
      label={label}
      required={required}
      value={values[key]}
      onChange={(v) => set(key, v)}
      error={errors[key]}
    />
  );

  const numberField = (key: "lengthCm" | "widthCm" | "heightCm" | "weightGrams", label: string) => (
    <TextField
      id={`product-${key}`}
      label={label}
      inputMode={key === "weightGrams" ? "numeric" : "decimal"}
      value={values[key]}
      onChange={(v) => set(key, v)}
      error={errors[key]}
    />
  );

  const moneyField = (key: "purchasePrice" | "sellPrice" | "wholesalePrice", label: string) => (
    <MoneyField
      id={`product-${key}`}
      label={label}
      value={values[key]}
      onChange={(v) => set(key, v)}
      error={errors[key]}
    />
  );

  const vatFields = (side: "purchase" | "sale", sideLabel: string) => {
    const includesKey = side === "purchase" ? "purchasePriceIncludesVat" : "salePriceIncludesVat";
    const rateKey = side === "purchase" ? "purchaseVatRate" : "saleVatRate";
    return (
      <>
        <SelectField
          label={`Chế độ VAT ${sideLabel}`}
          hideLabel
          options={VAT_MODE_OPTIONS}
          value={values[includesKey] ? "included" : "excluded"}
          onChange={(v) => set(includesKey, v === "included")}
        />
        <SelectField
          label={`VAT ${sideLabel}`}
          hideLabel
          options={VAT_RATE_OPTIONS}
          value={values[rateKey]}
          onChange={(v) => set(rateKey, v)}
          error={errors[rateKey]}
        />
      </>
    );
  };

  const depotOptions = [
    { value: "", label: depotsStatus === "error" ? "Không tải được" : "Chọn cửa hàng" },
    ...depots.map((d) => ({ value: d.id, label: d.name })),
  ];

  return (
    <>
      <form onSubmit={(e) => void handleSubmit(e)} noValidate className="flex flex-col gap-4">
        <div role="tablist" aria-label="Phần thông tin sản phẩm" className="flex gap-2 border-b border-gray-200">
          <button type="button" role="tab" aria-selected="true" className={activeTabClass}>
            Thông tin cơ bản
          </button>
          <DisabledTab>Website</DisabledTab>
          <DisabledTab>Bảo hành</DisabledTab>
        </div>

        {submitError && (
          <div role="alert" className="flex flex-wrap items-center gap-3 rounded border border-danger-200 bg-danger-50 px-4 py-2 text-sm text-danger-700">
            <span>{submitError}</span>
            <Button type="submit" variant="secondary" size="sm" disabled={submitting || uploading}>
              Thử lại
            </Button>
          </div>
        )}

        <div className="grid items-start gap-4 lg:grid-cols-2">
          <section aria-label="Thông tin sản phẩm" className={`${cardClass} space-y-4`}>
            {textField("name", "Tên sản phẩm", true)}
            <div className={twoColumns}>
              <SelectField
                label="Loại sản phẩm"
                required
                options={TYPE_OPTIONS}
                value={values.productType}
                onChange={changeType}
                error={errors.productType}
              />
              {textField("code", "Mã", mode === "edit")}
              {textField("barcode", "Mã vạch")}
              <SelectField
                label="Trạng thái"
                options={STATUS_OPTIONS}
                value={values.status}
                onChange={(v) => set("status", v as ProductFormValues["status"])}
                error={errors.status}
              />
              <ParentProductPicker
                value={values.parent}
                excludeId={initialData?.id}
                onChange={(v) => set("parent", v)}
                error={errors.parentId}
              />
              {textField("unit", "Đơn vị tính")}
              <div className="flex items-start gap-1">
                <div className="min-w-0 flex-1">
                  <ReferencePicker
                    kind="category"
                    label="Danh mục"
                    value={values.category}
                    onChange={(v) => set("category", v)}
                    error={errors.categoryId}
                  />
                </div>
                <Link
                  href="/products/categories/new"
                  target="_blank"
                  rel="noopener"
                  aria-label="Thêm danh mục (mở tab mới)"
                  className={`${addButtonClass} mt-6`}
                >
                  +
                </Link>
              </div>
              <TextField
                id="product-internal-category"
                label="Danh mục nội bộ"
                value=""
                onChange={() => {}}
                disabled
                placeholder={NOT_SUPPORTED}
              />
              <div className="flex items-start gap-1">
                <div className="min-w-0 flex-1">
                  <ReferencePicker
                    kind="brand"
                    label="Thương hiệu"
                    value={values.brand}
                    onChange={(v) => set("brand", v)}
                    error={errors.brandId}
                  />
                </div>
                <button
                  type="button"
                  aria-label="Thêm thương hiệu"
                  aria-haspopup="dialog"
                  onClick={() => setBrandDialog(true)}
                  className={`${addButtonClass} mt-6`}
                >
                  +
                </button>
              </div>
              <TagInput
                tags={values.tags}
                draft={values.tagDraft}
                onTagsChange={(t) => set("tags", t)}
                onDraftChange={(d) => set("tagDraft", d)}
                error={errors.tags}
              />
            </div>
            <div className="grid gap-4 sm:grid-cols-3">
              {numberField("lengthCm", "Chiều dài (cm)")}
              {numberField("widthCm", "Chiều rộng (cm)")}
              {numberField("heightCm", "Chiều cao (cm)")}
            </div>
            <div className={twoColumns}>
              {numberField("weightGrams", "Khối lượng (Gram)")}
              <TextField
                id="product-decimals"
                label="Lấy số lượng đến số thập phân thứ"
                value=""
                onChange={() => {}}
                disabled
                placeholder={NOT_SUPPORTED}
              />
            </div>
          </section>

          <section aria-label="Giá sản phẩm" className={cardClass}>
            <div className="grid items-start gap-4 sm:grid-cols-2">
              <div role="group" aria-label="Giá nhập" className="space-y-4">
                <h3 className="text-sm font-semibold text-gray-900">Giá nhập</h3>
                {moneyField("purchasePrice", "Giá nhập")}
                {vatFields("purchase", "giá nhập")}
              </div>
              <div role="group" aria-label="Giá bán" className="space-y-4">
                <h3 className="text-sm font-semibold text-gray-900">Giá bán</h3>
                <div className="grid grid-cols-2 gap-2">
                  {moneyField("sellPrice", "Giá bán lẻ")}
                  {moneyField("wholesalePrice", "Giá bán sỉ")}
                </div>
                {vatFields("sale", "giá bán")}
              </div>
            </div>
          </section>
        </div>

        <section aria-labelledby="product-image-heading" className={cardClass}>
          <h3 id="product-image-heading" className="mb-3 text-sm font-semibold text-gray-900">
            Ảnh sản phẩm
          </h3>
          <ProductImageField
            fileId={values.imageFileId}
            imageUrl={values.imageUrl}
            onChange={(id) => {
              set("imageFileId", id);
              set("imageUrl", null);
            }}
            onUploadingChange={setUploading}
            error={errors.imageFileId}
          />
        </section>

        <section aria-label="Tồn kho và nhà cung cấp" className={cardClass}>
          <div role="tablist" aria-label="Tùy chọn thêm" className="mb-4 flex flex-wrap gap-2 border-b border-gray-200">
            <button type="button" role="tab" aria-selected="true" className={activeTabClass}>
              {mode === "create" ? "Tồn đầu" : "Nhà cung cấp"}
            </button>
            <DisabledTab>Thuộc tính</DisabledTab>
            <DisabledTab>Tạo sản phẩm con</DisabledTab>
          </div>
          <div className="space-y-4">
            {mode === "create" && (
              <div className={twoColumns}>
                <TextField
                  id="product-openingStockQuantity"
                  label="Tồn đầu"
                  inputMode="numeric"
                  disabled={service}
                  value={values.openingStockQuantity}
                  onChange={(v) => set("openingStockQuantity", v)}
                  error={errors.openingStockQuantity}
                />
                <SelectField
                  label="Cửa hàng"
                  options={depotOptions}
                  disabled={service || depotsStatus !== "success"}
                  value={values.openingStockDepotId}
                  onChange={(v) => set("openingStockDepotId", v)}
                  error={errors.openingStockDepotId}
                />
              </div>
            )}
            <div className="flex items-start gap-1">
              <div className="min-w-0 flex-1">
                <ReferencePicker
                  kind="supplier"
                  label="Nhà cung cấp"
                  value={values.supplier}
                  onChange={(v) => set("supplier", v)}
                  error={errors.supplierId}
                />
              </div>
              <Link
                href="/products/suppliers/new"
                target="_blank"
                rel="noopener"
                aria-label="Thêm nhà cung cấp (mở tab mới)"
                className={`${addButtonClass} mt-6`}
              >
                +
              </Link>
            </div>
          </div>
        </section>

        {mode === "create" && (
          <fieldset className="flex flex-wrap items-center gap-4 text-sm text-gray-800">
            <legend className="sr-only">Sau khi lưu</legend>
            {(
              [
                ["new", "Thêm mới"],
                ["list", "Danh sách sản phẩm"],
              ] as const
            ).map(([value, label]) => (
              <label key={value} className="inline-flex items-center gap-2">
                <input
                  type="radio"
                  name="after-save"
                  value={value}
                  checked={afterSave === value}
                  onChange={() => setAfterSave(value)}
                />
                {label}
              </label>
            ))}
          </fieldset>
        )}

        <FieldError
          message={Object.keys(errors).length > 0 ? "Vui lòng kiểm tra các trường được đánh dấu." : null}
        />
        <div>
          <Button
            type="submit"
            loading={submitting}
            disabled={submitting || uploading}
            className="bg-green-700 hover:bg-green-800 focus-visible:ring-green-600 disabled:bg-green-300"
          >
            Lưu
          </Button>
        </div>
      </form>

      {/* Outside the product form: forms must not be nested. */}
      {brandDialog && (
        <BrandQuickAddDialog
          onClose={() => setBrandDialog(false)}
          onCreated={(brand) => {
            set("brand", brand);
            setBrandDialog(false);
          }}
        />
      )}
    </>
  );
}
