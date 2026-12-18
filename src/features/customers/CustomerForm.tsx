"use client";

/**
 * CustomerForm — SCR-018 (add + edit).
 * EP-020 (create), EP-022 (update), EP-023 (groups), EP-019 (referrer search).
 * AC-017-6..15.
 */
import React, { useCallback, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { PageContainer } from "@/components/layout/page-container";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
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

  return (
    <PageContainer
      title={isEdit ? "Sửa khách hàng" : "Thêm khách hàng mới"}
      breadcrumbs={[
        { label: "Khách hàng", href: "/customers" },
        { label: isEdit ? "Sửa" : "Thêm mới" },
      ]}
    >
      <form onSubmit={(e) => void handleSubmit(e)} noValidate>
        {submitError && (
          <div
            role="alert"
            className="mb-4 rounded border border-danger-200 bg-danger-50 px-4 py-2 text-sm text-danger-700"
          >
            {submitError}
          </div>
        )}

        <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
          {/* ── Left panel ── */}
          <div className="flex-1 space-y-4">
            {/* Loại khách */}
            <fieldset>
              <legend className="mb-1 text-sm font-medium text-gray-700">
                Loại khách{" "}
                <span aria-hidden="true" className="text-danger-500">
                  *
                </span>
              </legend>
              <div className="flex gap-4">
                {[
                  { value: "retail", label: "Khách lẻ" },
                  { value: "wholesale", label: "Khách buôn" },
                ].map((opt) => (
                  <label
                    key={opt.value}
                    className="flex items-center gap-2 text-sm cursor-pointer"
                  >
                    <input
                      type="radio"
                      name="type"
                      value={opt.value}
                      checked={fields.type === opt.value}
                      onChange={() => setField("type", opt.value)}
                      className="accent-primary-600"
                    />
                    {opt.label}
                  </label>
                ))}
              </div>
            </fieldset>

            {/* Nhóm khách hàng */}
            <FormField label="Nhóm khách hàng" error={fieldErrors.groupId}>
              <Select
                options={groupOptions}
                value={fields.groupId}
                onChange={(v) => setField("groupId", v as string)}
                aria-label="Nhóm khách hàng"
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
              />
            </FormField>

            {/* Mã khách hàng */}
            <FormField
              label="Mã khách hàng"
              htmlFor="field-code"
              hint={
                isEdit
                  ? "Không thể thay đổi mã sau khi tạo."
                  : "Để trống để tự động tạo."
              }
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
                className={isEdit ? "bg-gray-50 text-gray-500" : ""}
                aria-readonly={isEdit}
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
              />
            </FormField>

            {/* Email */}
            <FormField label="Email" htmlFor="field-email" error={fieldErrors.email}>
              <Input
                id="field-email"
                value={fields.email}
                onChange={(e) => setField("email", e.target.value)}
                maxLength={200}
              />
            </FormField>

            {/* Ngày sinh — plain date input (Input component only supports text/search) */}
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
                className="w-full h-9 rounded border border-gray-300 bg-white px-3 text-sm outline-none transition-colors focus:border-primary-500 focus:ring-1 focus:ring-primary-500"
              />
            </FormField>

            {/* Giới tính */}
            <FormField label="Giới tính" error={fieldErrors.gender}>
              <Select
                options={genderOptions}
                value={fields.gender}
                onChange={(v) => setField("gender", v as string)}
                aria-label="Giới tính"
              />
            </FormField>

            {/* Địa chỉ 3 cấp */}
            <fieldset>
              <legend className="mb-1 text-sm font-medium text-gray-700">
                Địa chỉ 3 cấp
              </legend>
              <div className="grid grid-cols-3 gap-2">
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
            <fieldset>
              <legend className="mb-1 text-sm font-medium text-gray-700">
                Địa chỉ 2 cấp
              </legend>
              <div className="grid grid-cols-2 gap-2">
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
              />
            </FormField>

            {/* Facebook */}
            <FormField label="Facebook" htmlFor="field-facebook" error={fieldErrors.facebook}>
              <Input
                id="field-facebook"
                value={fields.facebook}
                onChange={(e) => setField("facebook", e.target.value)}
                maxLength={500}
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
                  aria-expanded={showReferrerDropdown}
                />
                {referrerLoading && (
                  <span className="absolute right-2 top-1/2 -translate-y-1/2 text-xs text-gray-400">
                    Đang tìm...
                  </span>
                )}
                {showReferrerDropdown && referrerResults.length > 0 && (
                  <ul
                    role="listbox"
                    aria-label="Kết quả tìm kiếm khách giới thiệu"
                    className="absolute top-full left-0 z-10 mt-1 max-h-48 w-full overflow-y-auto rounded border border-gray-200 bg-white shadow-md"
                  >
                    {referrerResults.map((item) => (
                      <li
                        key={item.id}
                        role="option"
                        aria-selected={fields.referrerId === item.id}
                      >
                        <button
                          type="button"
                          className="block w-full px-3 py-2 text-left text-sm hover:bg-gray-50"
                          onClick={() => handleSelectReferrer(item)}
                        >
                          <span className="font-mono text-xs text-gray-500">
                            {item.code}
                          </span>
                          {" — "}
                          {item.name}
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
              hint="Tên nhân viên (thông tin ghi chú, chưa liên kết tài khoản)."
            >
              <Input
                id="field-salesperson"
                value={fields.salesperson}
                onChange={(e) => setField("salesperson", e.target.value)}
                maxLength={200}
                placeholder="Tên nhân viên bán hàng"
              />
            </FormField>
          </div>

          {/* ── Right panel ── */}
          <div className="w-full lg:w-80 space-y-4">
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
              />
            </FormField>

            {/* Ghi chú */}
            <div>
              <label
                htmlFor="field-note"
                className="mb-1 block text-sm font-medium text-gray-700"
              >
                Ghi chú
              </label>
              <textarea
                id="field-note"
                value={fields.note}
                onChange={(e) => setField("note", e.target.value)}
                maxLength={2000}
                rows={4}
                className="w-full rounded border border-gray-300 px-3 py-2 text-sm outline-none transition-colors focus:border-primary-500 focus:ring-1 focus:ring-primary-500"
              />
            </div>

            {/* Nhãn (tags) */}
            <div>
              <span className="mb-1 block text-sm font-medium text-gray-700">
                Nhãn
              </span>
              <div className="flex flex-wrap gap-1 mb-2">
                {fields.tags.map((tag) => (
                  <span
                    key={tag}
                    className="inline-flex items-center gap-1 rounded-full bg-primary-100 px-2 py-0.5 text-xs font-medium text-primary-700"
                  >
                    {tag}
                    <button
                      type="button"
                      aria-label={`Xóa nhãn ${tag}`}
                      onClick={() => removeTag(tag)}
                      className="text-primary-500 hover:text-primary-700 focus-visible:outline-none"
                    >
                      ✕
                    </button>
                  </span>
                ))}
              </div>
              <Input
                id="field-tag-input"
                value={tagInput}
                onChange={(e) => setTagInput(e.target.value)}
                onKeyDown={handleTagKeyDown}
                placeholder="Nhập nhãn rồi nhấn Enter..."
                aria-label="Thêm nhãn"
                maxLength={50}
              />
              <p className="mt-1 text-xs text-gray-400">
                Nhấn Enter hoặc dấu phẩy để thêm nhãn.
              </p>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="mt-6 flex gap-3">
          <Button
            type="submit"
            variant="primary"
            loading={submitting}
            className="bg-green-600 hover:bg-green-700 focus-visible:ring-green-500 disabled:bg-green-300"
          >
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
  htmlFor?: string;
  children: React.ReactNode;
}) {
  const errorId = `error-${label.replace(/\s+/g, "-").toLowerCase()}`;

  return (
    <div>
      <label
        htmlFor={htmlFor}
        className="mb-1 block text-sm font-medium text-gray-700"
      >
        {label}
        {required && (
          <span aria-hidden="true" className="ml-1 text-danger-500">
            *
          </span>
        )}
      </label>
      {children}
      {hint && !error && (
        <p className="mt-0.5 text-xs text-gray-400">{hint}</p>
      )}
      {error && (
        <p id={errorId} role="alert" className="mt-0.5 text-xs text-danger-600">
          {error}
        </p>
      )}
    </div>
  );
}
