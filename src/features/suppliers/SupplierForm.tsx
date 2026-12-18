"use client";

/**
 * SupplierForm — SCR-021 (add + edit). EP-030, EP-032.
 * AC-018-7..19, AC-018-48.
 */
import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { PageContainer } from "@/components/layout/page-container";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { useApiClient } from "@/lib/api/use-api-client";
import type { ApiError } from "@/lib/api/client";
import { createSupplier, updateSupplier } from "./suppliers-api";
import type {
  SupplierDetail,
  SupplierStatus,
  SupplierType,
  SupplierWriteFields,
} from "./types";

export interface SupplierFormProps {
  /** Present in edit mode (EP-032); absent in create mode (EP-030). */
  initialData?: SupplierDetail;
}

interface Fields {
  status: SupplierStatus;
  name: string;
  code: string;
  phone: string;
  email: string;
  address: string;
  taxNumber: string;
  type: SupplierType;
  idCardNumber: string;
  bankName: string;
  bankBranch: string;
  bankAccountNumber: string;
  bankAccountHolder: string;
  note: string;
}

function fromDetail(d?: SupplierDetail): Fields {
  return {
    status: d?.status ?? "active",
    name: d?.name ?? "",
    code: d?.code ?? "",
    phone: d?.phone ?? "",
    email: d?.email ?? "",
    address: d?.address ?? "",
    taxNumber: d?.taxNumber ?? "",
    type: d?.type ?? "individual",
    idCardNumber: d?.idCardNumber ?? "",
    bankName: d?.bankName ?? "",
    bankBranch: d?.bankBranch ?? "",
    bankAccountNumber: d?.bankAccountNumber ?? "",
    bankAccountHolder: d?.bankAccountHolder ?? "",
    note: d?.note ?? "",
  };
}

const CODE_RE = /^[A-Za-z0-9._-]{1,50}$/;
const PHONE_RE = /^0\d{9}$/;
const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const TAX_RE = /^(\d{10}|\d{13})$/;
const ID_RE = /^(\d{9}|\d{12})$/;
const DIGITS_RE = /^\d{1,255}$/;

export function validateSupplier(f: Fields, originalCode: string | null = null): Record<string, string> {
  const e: Record<string, string> = {};
  const t = (s: string) => s.trim();
  if (!t(f.name)) e.name = "Tên nhà cung cấp là bắt buộc (1-255 ký tự).";
  else if (t(f.name).length > 255) e.name = "Tên không được vượt quá 255 ký tự.";
  // Keeping the supplier's current code is always accepted (contract EP-032).
  if (t(f.code) && t(f.code) !== originalCode && !CODE_RE.test(t(f.code))) {
    e.code = "Mã chỉ gồm chữ, số, dấu chấm, gạch dưới, gạch ngang (tối đa 50 ký tự).";
  }
  if (t(f.phone) && !PHONE_RE.test(t(f.phone))) e.phone = "Số điện thoại phải gồm 10 chữ số, bắt đầu bằng 0.";
  if (t(f.email)) {
    if (t(f.email).length > 255) e.email = "Email không được vượt quá 255 ký tự.";
    else if (!EMAIL_RE.test(t(f.email))) e.email = "Email không hợp lệ.";
  }
  if (t(f.address).length > 255) e.address = "Địa chỉ không được vượt quá 255 ký tự.";
  if (t(f.taxNumber) && !TAX_RE.test(t(f.taxNumber))) e.taxNumber = "Mã số thuế phải gồm 10 hoặc 13 chữ số.";
  if (t(f.idCardNumber) && !ID_RE.test(t(f.idCardNumber))) e.idCardNumber = "CMND/CCCD phải gồm 9 hoặc 12 chữ số.";
  if (t(f.bankName).length > 255) e.bankName = "Ngân hàng không được vượt quá 255 ký tự.";
  if (t(f.bankBranch).length > 255) e.bankBranch = "Chi nhánh không được vượt quá 255 ký tự.";
  if (t(f.bankAccountNumber) && !DIGITS_RE.test(t(f.bankAccountNumber))) {
    e.bankAccountNumber = "Số tài khoản chỉ gồm chữ số (tối đa 255 ký tự).";
  }
  if (t(f.bankAccountHolder).length > 255) e.bankAccountHolder = "Chủ tài khoản không được vượt quá 255 ký tự.";
  if (t(f.note).length > 2000) e.note = "Ghi chú không được vượt quá 2000 ký tự.";
  return e;
}

function toBody(f: Fields): SupplierWriteFields {
  const opt = (s: string) => s.trim() || null;
  return {
    name: f.name.trim(),
    code: opt(f.code),
    status: f.status,
    type: f.type,
    phone: opt(f.phone),
    email: opt(f.email),
    address: opt(f.address),
    taxNumber: opt(f.taxNumber),
    idCardNumber: opt(f.idCardNumber),
    bankName: opt(f.bankName),
    bankBranch: opt(f.bankBranch),
    bankAccountNumber: opt(f.bankAccountNumber),
    bankAccountHolder: opt(f.bankAccountHolder),
    note: opt(f.note),
  };
}

/** Every key of Fields has an input (or select) that can show its own error. */
const RENDERED_FIELDS: ReadonlySet<string> = new Set<keyof Fields>([
  "status", "name", "code", "phone", "email", "address", "taxNumber", "type",
  "idCardNumber", "bankName", "bankBranch", "bankAccountNumber", "bankAccountHolder", "note",
]);

const STATUS_OPTIONS = [
  { value: "active", label: "Đang giao dịch" },
  { value: "inactive", label: "Ngừng giao dịch" },
];
const TYPE_OPTIONS = [
  { value: "individual", label: "Cá nhân" },
  { value: "business", label: "Doanh nghiệp" },
];

export function SupplierForm({ initialData }: SupplierFormProps) {
  const router = useRouter();
  const client = useApiClient();
  const isEdit = !!initialData;
  const [fields, setFields] = useState<Fields>(() => fromDetail(initialData));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  function set<K extends keyof Fields>(key: K, value: Fields[K]) {
    setFields((p) => ({ ...p, [key]: value }));
    setErrors((p) => {
      if (!p[key]) return p;
      const c = { ...p };
      delete c[key];
      return c;
    });
  }

  async function handleSubmit(ev: React.FormEvent) {
    ev.preventDefault();
    if (submitting) return;
    const v = validateSupplier(fields, initialData?.code ?? null);
    if (Object.keys(v).length > 0) {
      setErrors(v);
      return;
    }
    setErrors({});
    setSubmitError(null);
    setSubmitting(true);
    try {
      const body = toBody(fields);
      if (initialData) await updateSupplier(client, initialData.id, body);
      else await createSupplier(client, body);
      router.push("/products/suppliers");
    } catch (err) {
      const ae = err as ApiError;
      const server = ae.problem?.errors;
      if ((ae.status === 400 || ae.status === 409) && server && Object.keys(server).length > 0) {
        const mapped: Record<string, string> = {};
        for (const [k, msgs] of Object.entries(server)) {
          mapped[k] = Array.isArray(msgs) ? msgs[0] : String(msgs);
        }
        setErrors(mapped);
        // Keys with no rendered field (for example "body") would otherwise fail silently (AC-018-48).
        if (!Object.keys(mapped).some((k) => RENDERED_FIELDS.has(k))) {
          setSubmitError("Không thể lưu nhà cung cấp. Vui lòng thử lại.");
        }
      } else {
        setSubmitError("Không thể lưu nhà cung cấp. Vui lòng thử lại.");
      }
    } finally {
      setSubmitting(false);
    }
  }

  function text(
    key: keyof Fields,
    label: string,
    opts: { required?: boolean; maxLength: number; inputMode?: "numeric" } ,
  ) {
    const id = `sup-${key}`;
    const err = errors[key];
    return (
      <div>
        <label htmlFor={id} className="mb-1 block text-sm font-medium text-gray-700">
          {label}
          {opts.required && (
            <span aria-hidden="true" className="ml-1 text-danger-600">
              *
            </span>
          )}
        </label>
        <Input
          id={id}
          value={fields[key]}
          maxLength={opts.maxLength}
          inputMode={opts.inputMode}
          aria-required={opts.required ? "true" : undefined}
          aria-invalid={err ? "true" : undefined}
          aria-describedby={err ? `${id}-error` : undefined}
          onChange={(e) => set(key, e.target.value as never)}
        />
        {err && (
          <p id={`${id}-error`} role="alert" className="mt-0.5 text-xs text-danger-600">
            {err}
          </p>
        )}
      </div>
    );
  }

  const cardClass = "rounded border border-gray-200 bg-white p-4 space-y-4";

  return (
    <PageContainer
      title={isEdit ? "Sửa nhà cung cấp" : "Thêm nhà cung cấp"}
      breadcrumbs={[
        { label: "Nhà cung cấp", href: "/products/suppliers" },
        { label: isEdit ? "Sửa" : "Thêm mới" },
      ]}
    >
      <form onSubmit={(e) => void handleSubmit(e)} noValidate>
        {submitError && (
          <div role="alert" className="mb-4 rounded border border-danger-200 bg-danger-50 px-4 py-2 text-sm text-danger-700">
            {submitError}
          </div>
        )}
        <div className="grid gap-4 lg:grid-cols-2">
          <section aria-labelledby="sup-card-info" className={cardClass}>
            <h3 id="sup-card-info" className="text-base font-semibold text-gray-900">
              Thông tin
            </h3>
            <div>
              <span aria-hidden="true" className="mb-1 block text-sm font-medium text-gray-700">
                Trạng thái
              </span>
              <Select
                aria-label="Trạng thái"
                options={STATUS_OPTIONS}
                value={fields.status}
                onChange={(v) => set("status", v as SupplierStatus)}
              />
              {errors.status && (
                <p role="alert" className="mt-0.5 text-xs text-danger-600">
                  {errors.status}
                </p>
              )}
            </div>
            {text("name", "Tên", { required: true, maxLength: 255 })}
            {text("code", "Mã", { maxLength: 50 })}
            {text("phone", "Số điện thoại", { maxLength: 10, inputMode: "numeric" })}
            {text("email", "Email", { maxLength: 255 })}
            {text("address", "Địa chỉ", { maxLength: 255 })}
            {text("taxNumber", "Mã số thuế", { maxLength: 13, inputMode: "numeric" })}
            <div>
              <span aria-hidden="true" className="mb-1 block text-sm font-medium text-gray-700">
                Loại
              </span>
              <Select
                aria-label="Loại"
                options={TYPE_OPTIONS}
                value={fields.type}
                onChange={(v) => set("type", v as SupplierType)}
              />
              {errors.type && (
                <p role="alert" className="mt-0.5 text-xs text-danger-600">
                  {errors.type}
                </p>
              )}
            </div>
            {text("idCardNumber", "CMND | CCCD", { maxLength: 12, inputMode: "numeric" })}
          </section>

          <section aria-labelledby="sup-card-pay" className={cardClass}>
            <h3 id="sup-card-pay" className="text-base font-semibold text-gray-900">
              Thanh toán
            </h3>
            {text("bankName", "Ngân hàng", { maxLength: 255 })}
            {text("bankBranch", "Chi nhánh", { maxLength: 255 })}
            {text("bankAccountNumber", "Số tài khoản", { maxLength: 255, inputMode: "numeric" })}
            {text("bankAccountHolder", "Chủ tài khoản", { maxLength: 255 })}
            <div>
              <label htmlFor="sup-note" className="mb-1 block text-sm font-medium text-gray-700">
                Ghi chú
              </label>
              <textarea
                id="sup-note"
                rows={4}
                maxLength={2000}
                value={fields.note}
                aria-invalid={errors.note ? "true" : undefined}
                onChange={(e) => set("note", e.target.value)}
                className="w-full rounded border border-gray-300 px-3 py-2 text-sm outline-none focus:border-primary-500 focus:ring-1 focus:ring-primary-500"
              />
              {errors.note && (
                <p role="alert" className="mt-0.5 text-xs text-danger-600">
                  {errors.note}
                </p>
              )}
            </div>
          </section>
        </div>

        <div className="mt-6 flex gap-3">
          <Button
            type="submit"
            loading={submitting}
            className="bg-green-700 hover:bg-green-800 focus-visible:ring-green-600 disabled:bg-green-300"
          >
            Lưu
          </Button>
          <Button
            type="button"
            variant="secondary"
            disabled={submitting}
            onClick={() => router.push("/products/suppliers")}
          >
            Huỷ
          </Button>
        </div>
      </form>
    </PageContainer>
  );
}
