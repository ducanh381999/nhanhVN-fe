"use client";

/**
 * CustomerForm — SCR-018 (add + edit).
 * EP-020 (create), EP-022 (update), EP-023 (groups), EP-019 (referrer search).
 * AC-017-6..15.
 *
 * Restyle (T-265, REQ-007 v3): tokens and shared Input, Select, Button and Alert only. The field
 * order, labels, hints, placeholders, option sets, defaults, validation rules and messages, and
 * the save and cancel buttons are the ones the code already had (AC-007-24). Each field with an
 * error is linked to its message (`aria-invalid`, `aria-describedby`) and gets the danger border.
 */
import React, { useCallback, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { X } from "lucide-react";
import { PageContainer } from "@/components/layout/page-container";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input, inputClasses } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { useApiResource } from "@/lib/api/use-api-resource";
import { useApiClient } from "@/lib/api/use-api-client";
import {
  createCustomer,
  updateCustomer,
  listCustomerGroups,
  listCustomers,
} from "./customers-api";
import type {
  CustomerDetail,
  CustomerCreateRequest,
  CustomerUpdateRequest,
  CustomerGroupsResponse,
  CustomerGroup,
  CustomerListPage,
  CustomerListItem,
} from "./types";
import type { ApiError } from "@/lib/api/client";

export interface CustomerFormProps {
  /** When set, renders in edit mode and calls EP-022. */
  initialData?: CustomerDetail;
  customerId?: string;
}

// ─── Look ────────────────────────────────────────────────────────────────────

/** Label above a field: 13 / 500, secondary text (the same look as the product form). */
const LABEL = "mb-1 block text-sm font-medium text-text-2";
/** Danger border on a field that has an error; it applies only while `aria-invalid` is set. */
const INVALID = "aria-invalid:border-danger";
/** The left and the right panel: one raised surface each. */
const PANEL = "min-w-0 space-y-4 rounded-card border border-line bg-surface-card p-4 sm:p-5";

const SALESPERSON_HINT = "Tên nhân viên (thông tin ghi chú, chưa liên kết tài khoản).";

/** Links a field to its message: `aria-invalid` and `aria-describedby` (the error, else the hint). */
function fieldProps(id: string, error?: string, hint?: string) {
  return {
    "aria-invalid": error ? (true as const) : undefined,
    "aria-describedby": error ? `${id}-error` : hint ? `${id}-hint` : undefined,
  };
}

// ─── Validation ──────────────────────────────────────────────────────────────

const PHONE_RE = /^0\d{9}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_DOB = new Date("1900-01-01");

function validateForm(
  fields: FormFields,
): Record<string, string> {
  const errors: Record<string, string> = {};

  if (!fields.name.trim()) {
    errors.name = "Họ và tên là bắt buộc (1-200 ký tự).";
  } else if (fields.name.trim().length > 200) {
    errors.name = "Họ và tên không được vượt quá 200 ký tự.";
  }

  if (fields.phone && !PHONE_RE.test(fields.phone)) {
    errors.phone = "Số điện thoại phải là 10 chữ số bắt đầu bằng 0.";
  }

  if (fields.email && !EMAIL_RE.test(fields.email)) {
    errors.email = "Email không hợp lệ.";
  }

  if (fields.dateOfBirth) {
    const dob = new Date(fields.dateOfBirth);
    const today = new Date();
    today.setHours(23, 59, 59, 999);
    if (dob < MIN_DOB) {
      errors.dateOfBirth = "Ngày sinh phải từ năm 1900 trở đi.";
    } else if (dob > today) {
      errors.dateOfBirth = "Ngày sinh không được ở tương lai.";
    }
  }

  return errors;
}

// ─── Form state ──────────────────────────────────────────────────────────────

interface FormFields {
  type: string;
  groupId: string;
  name: string;
  code: string; // create only
  phone: string;
  email: string;
  dateOfBirth: string;
  gender: string;
  cardCode: string;
  province3: string;
  district3: string;
  ward3: string;
  province2: string;
  ward2: string;
  address: string;
  facebook: string;
  referrerId: string;
  referrerDisplay: string; // display text for the referrer picker
  salesperson: string; // plain text, stored as null
  companyName: string;
  taxCode: string;
  companyAddress: string;
  idCard: string;
  note: string;
  tags: string[];
}

function initialFieldsFromDetail(d: CustomerDetail): FormFields {
  return {
    type: d.type,
    groupId: d.groupId ?? "",
    name: d.name,
    code: d.code,
    phone: d.phone ?? "",
    email: d.email ?? "",
    dateOfBirth: d.dateOfBirth ?? "",
    gender: d.gender ?? "",
    cardCode: d.cardCode ?? "",
    province3: d.province3 ?? "",
    district3: d.district3 ?? "",
    ward3: d.ward3 ?? "",
    province2: d.province2 ?? "",
    ward2: d.ward2 ?? "",
    address: d.address ?? "",
    facebook: d.facebook ?? "",
    referrerId: d.referrerId ?? "",
    referrerDisplay: d.referrerName
      ? `${d.referrerCode ?? ""} — ${d.referrerName}`.trim()
      : "",
    salesperson: d.salespersonName ?? "",
    companyName: d.companyName ?? "",
    taxCode: d.taxCode ?? "",
    companyAddress: d.companyAddress ?? "",
    idCard: d.idCard ?? "",
    note: d.note ?? "",
    tags: d.tags ?? [],
  };
}

function emptyFields(): FormFields {
  return {
    type: "retail",
    groupId: "",
    name: "",
    code: "",
    phone: "",
    email: "",
    dateOfBirth: "",
    gender: "",
    cardCode: "",
    province3: "",
    district3: "",
    ward3: "",
    province2: "",
    ward2: "",
    address: "",
    facebook: "",
    referrerId: "",
    referrerDisplay: "",
    salesperson: "",
    companyName: "",
    taxCode: "",
    companyAddress: "",
    idCard: "",
    note: "",
    tags: [],
  };
}

// ─── Main component ───────────────────────────────────────────────────────────

export function CustomerForm({ initialData, customerId }: CustomerFormProps) {
  const router = useRouter();
  const client = useApiClient();
  const isEdit = !!customerId;

  const [fields, setFields] = useState<FormFields>(
    initialData ? initialFieldsFromDetail(initialData) : emptyFields(),
  );
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Tag input
  const [tagInput, setTagInput] = useState("");

  // Referrer search
  const [referrerSearch, setReferrerSearch] = useState(
    initialData?.referrerName
      ? `${initialData.referrerCode ?? ""} — ${initialData.referrerName}`.trim()
      : "",
  );
  const [referrerResults, setReferrerResults] = useState<CustomerListItem[]>([]);
  const [referrerLoading, setReferrerLoading] = useState(false);
  const [showReferrerDropdown, setShowReferrerDropdown] = useState(false);
  const referrerTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Groups list
  const { data: groupsData } = useApiResource<CustomerGroupsResponse>(
    (c) => listCustomerGroups(c),
    "customer-groups",
  );
  const groups: CustomerGroup[] = groupsData?.items ?? [];

  function setField<K extends keyof FormFields>(key: K, value: FormFields[K]) {
    setFields((prev) => ({ ...prev, [key]: value }));
    if (fieldErrors[key]) {
      setFieldErrors((prev) => {
        const copy = { ...prev };
        delete copy[key];
        return copy;
      });
    }
  }

  // ── Referrer search (debounced) ──────────────────────────────────────────
  const searchReferrer = useCallback(
    (q: string) => {
      if (q.length < 2) {
        setReferrerResults([]);
        setShowReferrerDropdown(false);
        return;
      }
      setReferrerLoading(true);
      listCustomers(client, { q, pageSize: "10" })
        .then((res: CustomerListPage) => {
          const results = isEdit
            ? res.items.filter((r) => r.id !== customerId)
            : res.items;
          setReferrerResults(results);
          setShowReferrerDropdown(true);
        })
        .catch(() => {
          setReferrerResults([]);
        })
        .finally(() => setReferrerLoading(false));
    },
    [client, customerId, isEdit],
  );

  function handleReferrerInput(value: string) {
    setReferrerSearch(value);
    if (!value) {
      setField("referrerId", "");
      setField("referrerDisplay", "");
      setReferrerResults([]);
      setShowReferrerDropdown(false);
    }
    if (referrerTimerRef.current) clearTimeout(referrerTimerRef.current);
    referrerTimerRef.current = setTimeout(() => searchReferrer(value), 300);
  }

  function handleSelectReferrer(item: CustomerListItem) {
    setField("referrerId", item.id);
    setField("referrerDisplay", `${item.code} — ${item.name}`);
    setReferrerSearch(`${item.code} — ${item.name}`);
    setReferrerResults([]);
    setShowReferrerDropdown(false);
  }

  // ── Tag input ────────────────────────────────────────────────────────────
  function handleTagKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if ((e.key === "Enter" || e.key === ",") && tagInput.trim()) {
      e.preventDefault();
      const tag = tagInput.trim().replace(/,$/, "");
      if (tag && !fields.tags.includes(tag) && fields.tags.length < 20) {
        setField("tags", [...fields.tags, tag]);
      }
      setTagInput("");
    }
  }

  function removeTag(tag: string) {
    setField("tags", fields.tags.filter((t) => t !== tag));
  }

  // ── Submit ───────────────────────────────────────────────────────────────
  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const validationErrors = validateForm(fields);
    if (Object.keys(validationErrors).length > 0) {
      setFieldErrors(validationErrors);
      return;
    }
    setFieldErrors({});
    setSubmitError(null);
    setSubmitting(true);

    try {
      if (isEdit && customerId) {
        const body: CustomerUpdateRequest = {
          type: fields.type || undefined,
          name: fields.name.trim() || undefined,
          groupId: fields.groupId || null,
          phone: fields.phone.trim() || null,
          email: fields.email.trim() || null,
          dateOfBirth: fields.dateOfBirth || null,
          gender: fields.gender || null,
          cardCode: fields.cardCode.trim() || null,
          province3: fields.province3.trim() || null,
          district3: fields.district3.trim() || null,
          ward3: fields.ward3.trim() || null,
          province2: fields.province2.trim() || null,
          ward2: fields.ward2.trim() || null,
          address: fields.address.trim() || null,
          facebook: fields.facebook.trim() || null,
          referrerId: fields.referrerId || null,
          salespersonId: null, // plain text field, no UUID, backend ignores
          companyName: fields.companyName.trim() || null,
          taxCode: fields.taxCode.trim() || null,
          companyAddress: fields.companyAddress.trim() || null,
          idCard: fields.idCard.trim() || null,
          note: fields.note.trim() || null,
          tags: fields.tags.length > 0 ? fields.tags : [],
        };
        await updateCustomer(client, customerId, body);
      } else {
        const body: CustomerCreateRequest = {
          type: fields.type || undefined,
          name: fields.name.trim() || undefined,
          code: fields.code.trim() || null,
          groupId: fields.groupId || null,
          phone: fields.phone.trim() || null,
          email: fields.email.trim() || null,
          dateOfBirth: fields.dateOfBirth || null,
          gender: fields.gender || null,
          cardCode: fields.cardCode.trim() || null,
          province3: fields.province3.trim() || null,
          district3: fields.district3.trim() || null,
          ward3: fields.ward3.trim() || null,
          province2: fields.province2.trim() || null,
          ward2: fields.ward2.trim() || null,
          address: fields.address.trim() || null,
          facebook: fields.facebook.trim() || null,
          referrerId: fields.referrerId || null,
          salespersonId: null, // plain text field, no UUID, backend ignores
          companyName: fields.companyName.trim() || null,
          taxCode: fields.taxCode.trim() || null,
          companyAddress: fields.companyAddress.trim() || null,
          idCard: fields.idCard.trim() || null,
          note: fields.note.trim() || null,
          tags: fields.tags.length > 0 ? fields.tags : [],
        };
        await createCustomer(client, body);
      }
      router.push("/customers");
    } catch (err) {
      const ae = err as ApiError;
      if (ae.status === 400 || ae.status === 409) {
        const serverErrors = ae.problem?.errors ?? {};
        if (Object.keys(serverErrors).length > 0) {
          const mapped: Record<string, string> = {};
          for (const [field, messages] of Object.entries(serverErrors)) {
            mapped[field] = Array.isArray(messages) ? messages[0] : String(messages);
          }
          setFieldErrors(mapped);
        } else {
          setSubmitError(ae.problem?.title ?? "Có lỗi xảy ra.");
        }
      } else {
        setSubmitError(ae.message ?? "Có lỗi xảy ra. Vui lòng thử lại.");
      }
    } finally {
      setSubmitting(false);
    }
  }

  const groupOptions = [
    { value: "", label: "— Không chọn nhóm —" },
    ...groups.map((g) => ({ value: g.id, label: g.name })),
  ];

  const genderOptions = [
    { value: "", label: "— Không chọn —" },
    { value: "male", label: "Nam" },
    { value: "female", label: "Nữ" },
    { value: "other", label: "Khác" },
  ];

  const today = new Date().toISOString().slice(0, 10);

  const referrerListOpen = showReferrerDropdown && referrerResults.length > 0;

  const codeHint = isEdit
    ? "Không thể thay đổi mã sau khi tạo."
    : "Để trống để tự động tạo.";

  return (
    <PageContainer
      title={isEdit ? "Sửa khách hàng" : "Thêm khách hàng mới"}
      breadcrumbs={[
        { label: "Khách hàng", href: "/customers" },
        { label: isEdit ? "Sửa" : "Thêm mới" },
      ]}
    >
      <form
        onSubmit={(e) => void handleSubmit(e)}
        noValidate
        className="flex flex-col gap-4"
      >
        {submitError && <Alert variant="error">{submitError}</Alert>}

        <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
          {/* ── Left panel ── */}
          <div className={cn(PANEL, "flex-1")}>
            {/* Loại khách */}
            <fieldset className="min-w-0">
              <legend className={LABEL}>
                Loại khách
                <span aria-hidden="true" className="ml-1 text-danger">
                  *
                </span>
              </legend>
              <div className="flex flex-wrap gap-x-6">
                {[
                  { value: "retail", label: "Khách lẻ" },
                  { value: "wholesale", label: "Khách buôn" },
                ].map((opt) => (
                  <label
                    key={opt.value}
                    className="inline-flex min-h-row cursor-pointer items-center gap-2 text-base text-text"
                  >
                    <input
                      type="radio"
                      name="type"
                      value={opt.value}
                      checked={fields.type === opt.value}
                      onChange={() => setField("type", opt.value)}
                      className="size-4 accent-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1"
                    />
                    {opt.label}
                  </label>
                ))}
              </div>
            </fieldset>

            {/* Nhóm khách hàng */}
            <FormField label="Nhóm khách hàng" htmlFor="field-group" error={fieldErrors.groupId}>
              <Select
                id="field-group"
                options={groupOptions}
                value={fields.groupId}
                onChange={(v) => setField("groupId", v as string)}
                className={INVALID}
                {...fieldProps("field-group", fieldErrors.groupId)}
              />
            </FormField>

            {/* Họ và tên */}
            <FormField
              label="Họ và tên"
              required
              htmlFor="field-name"
              error={fieldErrors.name}
            >
              <Input
                id="field-name"
                value={fields.name}
                onChange={(e) => setField("name", e.target.value)}
                maxLength={200}
                aria-required="true"
                className={INVALID}
                {...fieldProps("field-name", fieldErrors.name)}
              />
            </FormField>

            {/* Mã khách hàng */}
            <FormField
              label="Mã khách hàng"
              htmlFor="field-code"
              hint={codeHint}
              error={fieldErrors.code}
            >
              <Input
                id="field-code"
                value={fields.code}
                readOnly={isEdit}
                onChange={(e) => {
                  if (!isEdit) setField("code", e.target.value);
                }}
                maxLength={50}
                className={cn(INVALID, isEdit && "bg-surface-raised text-text-2")}
                aria-readonly={isEdit}
                {...fieldProps("field-code", fieldErrors.code, codeHint)}
              />
            </FormField>

            {/* Số điện thoại */}
            <FormField
              label="Số điện thoại"
              htmlFor="field-phone"
              error={fieldErrors.phone}
            >
              <Input
                id="field-phone"
                value={fields.phone}
                onChange={(e) => setField("phone", e.target.value)}
                maxLength={10}
                placeholder="0xxxxxxxxx"
                className={INVALID}
                {...fieldProps("field-phone", fieldErrors.phone)}
              />
            </FormField>

            {/* Email */}
            <FormField label="Email" htmlFor="field-email" error={fieldErrors.email}>
              <Input
                id="field-email"
                value={fields.email}
                onChange={(e) => setField("email", e.target.value)}
                maxLength={200}
                className={INVALID}
                {...fieldProps("field-email", fieldErrors.email)}
              />
            </FormField>

            {/* Ngày sinh — native date input (the shared Input has no date type). `inputClasses()`
                keeps the focus ring on every Tab stop of the date control (P-4). */}
            <FormField
              label="Ngày sinh"
              htmlFor="field-dob"
              error={fieldErrors.dateOfBirth}
            >
              <input
                id="field-dob"
                type="date"
                value={fields.dateOfBirth}
                onChange={(e) => setField("dateOfBirth", e.target.value)}
                min="1900-01-01"
                max={today}
                className={inputClasses("md", INVALID)}
                {...fieldProps("field-dob", fieldErrors.dateOfBirth)}
              />
            </FormField>

            {/* Giới tính */}
            <FormField label="Giới tính" htmlFor="field-gender" error={fieldErrors.gender}>
              <Select
                id="field-gender"
                options={genderOptions}
                value={fields.gender}
                onChange={(v) => setField("gender", v as string)}
                className={INVALID}
                {...fieldProps("field-gender", fieldErrors.gender)}
              />
            </FormField>

            {/* Địa chỉ 3 cấp */}
            <fieldset className="min-w-0">
              <legend className={LABEL}>Địa chỉ 3 cấp</legend>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                <div>
                  <label htmlFor="field-province3" className="sr-only">
                    Tỉnh/Thành phố
                  </label>
                  <Input
                    id="field-province3"
                    placeholder="Tỉnh/TP"
                    value={fields.province3}
                    onChange={(e) => setField("province3", e.target.value)}
                    maxLength={200}
                  />
                </div>
                <div>
                  <label htmlFor="field-district3" className="sr-only">
                    Quận/Huyện
                  </label>
                  <Input
                    id="field-district3"
                    placeholder="Quận/Huyện"
                    value={fields.district3}
                    onChange={(e) => setField("district3", e.target.value)}
                    maxLength={200}
                  />
                </div>
                <div>
                  <label htmlFor="field-ward3" className="sr-only">
                    Phường/Xã
                  </label>
                  <Input
                    id="field-ward3"
                    placeholder="Phường/Xã"
                    value={fields.ward3}
                    onChange={(e) => setField("ward3", e.target.value)}
                    maxLength={200}
                  />
                </div>
              </div>
            </fieldset>

            {/* Địa chỉ 2 cấp */}
            <fieldset className="min-w-0">
              <legend className={LABEL}>Địa chỉ 2 cấp</legend>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <div>
                  <label htmlFor="field-province2" className="sr-only">
                    Tỉnh/Thành phố
                  </label>
                  <Input
                    id="field-province2"
                    placeholder="Tỉnh/TP"
                    value={fields.province2}
                    onChange={(e) => setField("province2", e.target.value)}
                    maxLength={200}
                  />
                </div>
                <div>
                  <label htmlFor="field-ward2" className="sr-only">
                    Phường/Xã
                  </label>
                  <Input
                    id="field-ward2"
                    placeholder="Phường/Xã"
                    value={fields.ward2}
                    onChange={(e) => setField("ward2", e.target.value)}
                    maxLength={200}
                  />
                </div>
              </div>
            </fieldset>

            {/* Địa chỉ */}
            <FormField label="Địa chỉ" htmlFor="field-address" error={fieldErrors.address}>
              <Input
                id="field-address"
                value={fields.address}
                onChange={(e) => setField("address", e.target.value)}
                maxLength={500}
                className={INVALID}
                {...fieldProps("field-address", fieldErrors.address)}
              />
            </FormField>

            {/* Facebook */}
            <FormField label="Facebook" htmlFor="field-facebook" error={fieldErrors.facebook}>
              <Input
                id="field-facebook"
                value={fields.facebook}
                onChange={(e) => setField("facebook", e.target.value)}
                maxLength={500}
                className={INVALID}
                {...fieldProps("field-facebook", fieldErrors.facebook)}
              />
            </FormField>

            {/* Khách giới thiệu */}
            <FormField
              label="Khách giới thiệu"
              htmlFor="field-referrer"
              error={fieldErrors.referrerId}
            >
              <div className="relative">
                <Input
                  id="field-referrer"
                  value={referrerSearch}
                  onChange={(e) => handleReferrerInput(e.target.value)}
                  placeholder="Tìm theo tên hoặc mã..."
                  aria-autocomplete="list"
                  aria-controls={referrerListOpen ? "field-referrer-list" : undefined}
                  className={INVALID}
                  {...fieldProps("field-referrer", fieldErrors.referrerId)}
                />
                {referrerLoading && (
                  <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-text-2">
                    Đang tìm...
                  </span>
                )}
                {/* A list of buttons: an option that holds a button is not valid ARIA (axe
                    nested-interactive), and each result is a Tab stop as before. */}
                {referrerListOpen && (
                  <ul
                    id="field-referrer-list"
                    aria-label="Kết quả tìm kiếm khách giới thiệu"
                    className="absolute left-0 top-full z-(--layer-dropdown) mt-1 max-h-48 w-full overflow-y-auto rounded-control border border-line bg-surface-card p-1 shadow-float"
                  >
                    {referrerResults.map((item) => (
                      <li key={item.id}>
                        <button
                          type="button"
                          className="block w-full rounded-sm px-3 py-2 text-left text-base text-text transition-colors duration-(--dur-hover) ease-ui hover:bg-surface-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
                          onClick={() => handleSelectReferrer(item)}
                        >
                          <span className="font-mono text-xs text-text-2">
                            {item.code}
                          </span>
                          {" — "}
                          <span className="wrap-anywhere">{item.name}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </FormField>

            {/* Nhân viên bán hàng (plain text, no users endpoint) */}
            <FormField
              label="Nhân viên bán hàng"
              htmlFor="field-salesperson"
              hint={SALESPERSON_HINT}
            >
              <Input
                id="field-salesperson"
                value={fields.salesperson}
                onChange={(e) => setField("salesperson", e.target.value)}
                maxLength={200}
                placeholder="Tên nhân viên bán hàng"
                {...fieldProps("field-salesperson", undefined, SALESPERSON_HINT)}
              />
            </FormField>
          </div>

          {/* ── Right panel ── */}
          <div className={cn(PANEL, "w-full lg:w-80 lg:shrink-0")}>
            {/* Tên công ty */}
            <FormField
              label="Tên công ty"
              htmlFor="field-company-name"
              error={fieldErrors.companyName}
            >
              <Input
                id="field-company-name"
                value={fields.companyName}
                onChange={(e) => setField("companyName", e.target.value)}
                maxLength={200}
                className={INVALID}
                {...fieldProps("field-company-name", fieldErrors.companyName)}
              />
            </FormField>

            {/* Mã số thuế */}
            <FormField
              label="Mã số thuế"
              htmlFor="field-tax-code"
              error={fieldErrors.taxCode}
            >
              <Input
                id="field-tax-code"
                value={fields.taxCode}
                onChange={(e) => setField("taxCode", e.target.value)}
                maxLength={20}
                className={INVALID}
                {...fieldProps("field-tax-code", fieldErrors.taxCode)}
              />
            </FormField>

            {/* Địa chỉ công ty */}
            <FormField
              label="Địa chỉ công ty"
              htmlFor="field-company-address"
              error={fieldErrors.companyAddress}
            >
              <Input
                id="field-company-address"
                value={fields.companyAddress}
                onChange={(e) => setField("companyAddress", e.target.value)}
                maxLength={500}
                className={INVALID}
                {...fieldProps("field-company-address", fieldErrors.companyAddress)}
              />
            </FormField>

            {/* Căn cước */}
            <FormField
              label="Căn cước"
              htmlFor="field-id-card"
              error={fieldErrors.idCard}
            >
              <Input
                id="field-id-card"
                value={fields.idCard}
                onChange={(e) => setField("idCard", e.target.value)}
                maxLength={20}
                className={INVALID}
                {...fieldProps("field-id-card", fieldErrors.idCard)}
              />
            </FormField>

            {/* Ghi chú */}
            <FormField label="Ghi chú" htmlFor="field-note" error={fieldErrors.note}>
              <textarea
                id="field-note"
                value={fields.note}
                onChange={(e) => setField("note", e.target.value)}
                maxLength={2000}
                rows={4}
                className={inputClasses("md", cn("h-auto py-2", INVALID))}
                {...fieldProps("field-note", fieldErrors.note)}
              />
            </FormField>

            {/* Nhãn (tags) */}
            <div>
              <label htmlFor="field-tag-input" className={LABEL}>
                Nhãn
              </label>
              {fields.tags.length > 0 && (
                <div className="mb-2 flex flex-wrap gap-2">
                  {fields.tags.map((tag) => (
                    // Chip in the look of the shared Tag. The shared Tag names its remove button
                    // "Xoá <label>" with a 12 px target; here the name stays "Xóa nhãn <tag>" (VC-16)
                    // and the target is 24 x 24 (WCAG 2.5.8).
                    <span
                      key={tag}
                      className="inline-flex min-h-6 max-w-full items-center rounded-sm bg-accent-subtle pl-2 text-xs font-medium text-accent-ink"
                    >
                      <span className="min-w-0 wrap-anywhere">{tag}</span>
                      <button
                        type="button"
                        aria-label={`Xóa nhãn ${tag}`}
                        onClick={() => removeTag(tag)}
                        className="inline-flex size-6 shrink-0 items-center justify-center rounded-sm text-accent-ink transition-colors duration-(--dur-hover) ease-ui hover:opacity-70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        <X aria-hidden="true" strokeWidth={1.5} className="size-3" />
                      </button>
                    </span>
                  ))}
                </div>
              )}
              <Input
                id="field-tag-input"
                value={tagInput}
                onChange={(e) => setTagInput(e.target.value)}
                onKeyDown={handleTagKeyDown}
                placeholder="Nhập nhãn rồi nhấn Enter..."
                aria-label="Thêm nhãn"
                aria-describedby="field-tag-input-hint"
                maxLength={50}
              />
              <p id="field-tag-input-hint" className="mt-1 text-xs text-text-2">
                Nhấn Enter hoặc dấu phẩy để thêm nhãn.
              </p>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex flex-wrap gap-3">
          <Button type="submit" variant="primary" loading={submitting}>
            Lưu
          </Button>
          <Button
            type="button"
            variant="secondary"
            disabled={submitting}
            onClick={() => router.push("/customers")}
          >
            Huỷ
          </Button>
        </div>
      </form>
    </PageContainer>
  );
}

// ─── Helper component ─────────────────────────────────────────────────────────

function FormField({
  label,
  required = false,
  hint,
  error,
  htmlFor,
  children,
}: {
  label: string;
  required?: boolean;
  hint?: string;
  error?: string;
  htmlFor: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label htmlFor={htmlFor} className={LABEL}>
        {label}
        {required && (
          <span aria-hidden="true" className="ml-1 text-danger">
            *
          </span>
        )}
      </label>
      {children}
      {hint && !error && (
        <p id={`${htmlFor}-hint`} className="mt-1 text-xs text-text-2">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${htmlFor}-error`} role="alert" className="mt-1 text-xs text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
