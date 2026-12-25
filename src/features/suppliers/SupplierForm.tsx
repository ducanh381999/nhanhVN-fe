"use client";

/**
 * SupplierForm — SCR-021 (add + edit). EP-030, EP-032.
 * AC-018-7..19, AC-018-48.
 *
 * Restyle (T-268, REQ-007 v3): tokens and the shared Input, Select, Button and Alert only. The two
 * cards, the field order, the option sets, the validation rules and every message are the ones the
 * code already had.
 */
import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { PageContainer } from "@/components/layout/page-container";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input, inputClasses } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { cn } from "@/lib/utils";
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

const LABEL = "mb-1 block text-sm font-medium text-text-2";
/** Danger border on a field that has an error; it applies only while `aria-invalid` is set (PD-18). */
const INVALID = "aria-invalid:border-danger";
/** The two cards: one raised surface each, one padding. */
const CARD = "min-w-0 space-y-4 rounded-card border border-line bg-surface-card p-4 sm:p-5";

/** Links a field to its message: `aria-invalid` and `aria-describedby` while it has an error. */
function fieldProps(id: string, error?: string) {
  return {
    "aria-invalid": error ? (true as const) : undefined,
    "aria-describedby": error ? `${id}-error` : undefined,
  };
}

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={`${id}-error`} role="alert" className="mt-1 text-xs text-danger">
      {message}
    </p>
  );
}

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
        <label htmlFor={id} className={LABEL}>
          {label}
          {opts.required && (
            <span aria-hidden="true" className="ml-1 text-danger">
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
          className={INVALID}
          {...fieldProps(id, err)}
          onChange={(e) => set(key, e.target.value as never)}
        />
        <FieldError id={id} message={err} />
      </div>
    );
  }

  /** A shared Select named by a real label (it was a hidden span plus an aria-label; the words are the same). */
  function choice(
    key: "status" | "type",
    label: string,
    options: { value: string; label: string }[],
    onChange: (value: string) => void,
  ) {
    const id = `sup-${key}`;
    const err = errors[key];
    return (
      <div>
        <label htmlFor={id} className={LABEL}>
          {label}
        </label>
        <Select
          id={id}
          options={options}
          value={fields[key]}
          className={INVALID}
          {...fieldProps(id, err)}
          onChange={(v) => onChange(v as string)}
        />
        <FieldError id={id} message={err} />
      </div>
    );
  }

  return (
    <PageContainer
      title={isEdit ? "Sửa nhà cung cấp" : "Thêm nhà cung cấp"}
      breadcrumbs={[
        { label: "Nhà cung cấp", href: "/products/suppliers" },
        { label: isEdit ? "Sửa" : "Thêm mới" },
      ]}
    >
      <form onSubmit={(e) => void handleSubmit(e)} noValidate className="flex flex-col gap-4">
        {submitError && <Alert variant="error">{submitError}</Alert>}
        <div className="grid gap-4 lg:grid-cols-2">
          <section aria-labelledby="sup-card-info" className={CARD}>
            <h3 id="sup-card-info" className="text-lg font-medium text-text">
              Thông tin
            </h3>
            {choice("status", "Trạng thái", STATUS_OPTIONS, (v) => set("status", v as SupplierStatus))}
            {text("name", "Tên", { required: true, maxLength: 255 })}
            {text("code", "Mã", { maxLength: 50 })}
            {text("phone", "Số điện thoại", { maxLength: 10, inputMode: "numeric" })}
            {text("email", "Email", { maxLength: 255 })}
            {text("address", "Địa chỉ", { maxLength: 255 })}
            {text("taxNumber", "Mã số thuế", { maxLength: 13, inputMode: "numeric" })}
            {choice("type", "Loại", TYPE_OPTIONS, (v) => set("type", v as SupplierType))}
            {text("idCardNumber", "CMND | CCCD", { maxLength: 12, inputMode: "numeric" })}
          </section>

          <section aria-labelledby="sup-card-pay" className={CARD}>
            <h3 id="sup-card-pay" className="text-lg font-medium text-text">
              Thanh toán
            </h3>
            {text("bankName", "Ngân hàng", { maxLength: 255 })}
            {text("bankBranch", "Chi nhánh", { maxLength: 255 })}
            {text("bankAccountNumber", "Số tài khoản", { maxLength: 255, inputMode: "numeric" })}
            {text("bankAccountHolder", "Chủ tài khoản", { maxLength: 255 })}
            <div>
              <label htmlFor="sup-note" className={LABEL}>
                Ghi chú
              </label>
              {/* The textarea takes the same focus pattern as the inputs: the shared `inputClasses()`. */}
              <textarea
                id="sup-note"
                rows={4}
                maxLength={2000}
                value={fields.note}
                onChange={(e) => set("note", e.target.value)}
                className={inputClasses("md", cn("h-auto py-2", INVALID))}
                {...fieldProps("sup-note", errors.note)}
              />
              <FieldError id="sup-note" message={errors.note} />
            </div>
          </section>
        </div>

        <div className="flex flex-wrap gap-3">
          {/* "Lưu" was green and takes the accent (OQ-287-6). */}
          <Button type="submit" variant="primary" loading={submitting}>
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
