"use client";

/**
 * CustomerQuickPanel: the Khách hàng tab of SCR-031 (BR-076, AC-021-67..-73). The cashier sells without
 * a customer, loads one by phone (F4, EP-019 exact match, then EP-021) or creates one with "Lưu khách hàng"
 * (EP-020, REQ-017 rules BR-002..BR-008). A loaded customer is read-only. Typed data that is neither loaded
 * nor saved blocks Lưu in `PosScreen` (AC-021-72). The form rules of `CustomerForm` (full page) are
 * restated here on purpose (ADR-030 D-2); this file imports only the customer API and types. Phone and name
 * are never logged.
 */
import React, { useCallback, useEffect, useId, useRef, useState } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input, inputClasses } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { ApiError } from "@/lib/api/client";
import { useApiClient } from "@/lib/api/use-api-client";
import { createCustomer, getCustomer, listCustomerGroups, listCustomers } from "@/features/customers/customers-api";
import type { CustomerCreateRequest, CustomerDetail, CustomerGroup } from "@/features/customers/types";
import { businessToday } from "@/lib/format/date";
import { formatBusinessDate } from "./format";
import type { CustomerDraft, CustomerFieldKey, CustomerSlice } from "./pos-state";

const PHONE_RE = /^0\d{9}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_TAGS = 20;
const MAX_TAG_LENGTH = 50;

/** Text of the customer tab; it names no sales channel. */
export const CUSTOMER_TEXT = {
  phone: "Số điện thoại (F4)",
  phoneInvalid: "Số điện thoại phải là 10 chữ số bắt đầu bằng 0.",
  phoneUsed: "Số điện thoại đã được sử dụng.",
  loadExisting: "Tải khách hàng đã có",
  looking: "Đang tìm khách hàng",
  notFound: "Chưa có khách hàng với số này. Nhập họ và tên rồi chọn Lưu khách hàng.",
  lookupFailed: "Không tìm được khách hàng.",
  retry: "Thử lại",
  name: "Họ và tên",
  nameRequired: "Họ và tên là bắt buộc (1-200 ký tự).",
  cardCode: "Mã thẻ",
  group: "Nhóm",
  groupNone: "Không chọn nhóm",
  groupsFailed: "Không tải được danh sách nhóm.",
  tags: "Nhãn",
  tagsHint: "Cách nhau bằng dấu phẩy.",
  tagsInvalid: "Tối đa 20 nhãn, mỗi nhãn tối đa 50 ký tự.",
  level: "Cấp độ khách hàng",
  source: "Nguồn khách hàng",
  address: "Địa chỉ",
  email: "Email",
  emailInvalid: "Email không hợp lệ.",
  facebook: "Facebook",
  note: "Ghi chú khách hàng",
  save: "Lưu khách hàng",
  saving: "Đang lưu khách hàng",
  saveFailed: "Không lưu được khách hàng. Dữ liệu đã nhập được giữ lại.",
  clear: "Xóa thông tin khách hàng",
  loaded: "Khách hàng của hóa đơn",
  empty: "—",
  // Wholesale customer tab (AC-022-42).
  gender: "Giới tính",
  genderNone: "Không chọn",
  genderMale: "Nam",
  genderFemale: "Nữ",
  genderOther: "Khác",
  dateOfBirth: "Ngày sinh",
  dateOfBirthPast: "Ngày sinh phải từ năm 1900 trở đi.",
  dateOfBirthFuture: "Ngày sinh không được ở tương lai.",
  dateOfBirthBad: "Ngày sinh không hợp lệ.",
  address3: "Tỉnh/Thành phố - Quận/Huyện - Phường/Xã",
  province3: "Tỉnh/Thành phố",
  district3: "Quận/Huyện",
  ward3: "Phường/Xã",
  contractDate: "Ngày ký hợp đồng",
  contractNumber: "Số PO - Hợp đồng",
} as const;

const GENDER_LABELS: Record<string, string> = {
  male: CUSTOMER_TEXT.genderMale,
  female: CUSTOMER_TEXT.genderFemale,
  other: CUSTOMER_TEXT.genderOther,
};

/** The two invoice fields of a contract; they sit in the customer tab but belong to the invoice (AC-022-46). */
export interface ContractFieldsProps {
  number: string;
  /** `yyyy-MM-dd` or "". */
  date: string;
  /** Latest business date the input accepts (`yyyy-MM-dd`). */
  maxDate: string;
  dateRef: React.Ref<HTMLInputElement>;
  onNumber: (value: string) => void;
  /** `bad`: the input reports `validity.badInput`, its empty value is not "no date". */
  onDate: (value: string, bad: boolean) => void;
  numberError?: string;
  dateError?: string;
}

type Lookup = "idle" | "loading" | "notFound" | "error";
type FieldErrors = Partial<Record<keyof CustomerDraft, string>>;

export interface CustomerQuickPanelProps {
  /** Shown while no customer data is typed (the channel's wording). */
  hint: string;
  /** "Chưa hỗ trợ" of the channel's wording. */
  unsupported: string;
  customer: CustomerSlice;
  /** `type` of a created customer (customers-api `CustomerType`). */
  customerType: string;
  phoneRef: React.Ref<HTMLInputElement>;
  onField: (field: keyof CustomerDraft, value: string) => void;
  onLoaded: (customer: CustomerDetail) => void;
  onClear: () => void;
  /** Fields of the tab in order (AC-022-42); absent = the built default set. */
  customerFields?: CustomerFieldKey[];
  /** Contract fields of the invoice; absent = not shown. */
  contract?: ContractFieldsProps;
  /** Server or save-time error on the customer of the invoice (`customerId`, AC-022-48). */
  customerError?: string;
}

function splitTags(text: string): string[] {
  const out: string[] = [];
  for (const raw of text.split(",")) {
    const tag = raw.trim();
    if (tag !== "" && !out.includes(tag)) out.push(tag);
  }
  return out;
}

/** BR-002..BR-008 checks that the server repeats; the server stays the authority. */
function validateDraft(d: CustomerDraft): FieldErrors {
  const e: FieldErrors = {};
  const name = d.name.trim();
  if (name === "" || name.length > 200) e.name = CUSTOMER_TEXT.nameRequired;
  if (!PHONE_RE.test(d.phone.trim())) e.phone = CUSTOMER_TEXT.phoneInvalid;
  if (d.email.trim() !== "" && !EMAIL_RE.test(d.email.trim())) e.email = CUSTOMER_TEXT.emailInvalid;
  const tags = splitTags(d.tags);
  if (tags.length > MAX_TAGS || tags.some((t) => t.length > MAX_TAG_LENGTH)) e.tags = CUSTOMER_TEXT.tagsInvalid;
  if (d.dateOfBirth !== "") {
    if (d.dateOfBirth < "1900-01-01") e.dateOfBirth = CUSTOMER_TEXT.dateOfBirthPast;
    else if (d.dateOfBirth > businessToday()) e.dateOfBirth = CUSTOMER_TEXT.dateOfBirthFuture;
  }
  return e;
}

function orNull(v: string): string | null {
  const t = v.trim();
  return t === "" ? null : t;
}

export function CustomerQuickPanel(props: CustomerQuickPanelProps) {
  const { hint, unsupported, customer, customerType, phoneRef, onField, onLoaded, onClear } = props;
  const { customerFields, contract, customerError } = props;
  const client = useApiClient();
  const { draft, loaded } = customer;
  const ids = { phone: useId(), group: useId(), level: useId(), source: useId(), gender: useId(), dob: useId() };
  const dobRef = useRef<HTMLInputElement>(null);

  const [lookup, setLookup] = useState<Lookup>("idle");
  const [phoneError, setPhoneError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [phoneTaken, setPhoneTaken] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [groups, setGroups] = useState<CustomerGroup[]>([]);
  const [groupsFailed, setGroupsFailed] = useState(false);
  // A newer lookup or a clear makes an older answer stale; the phone last looked up is not asked twice.
  const seq = useRef(0);
  const lastLookup = useRef<string | null>(null);
  const savingRef = useRef(false);

  useEffect(() => {
    let cancelled = false;
    listCustomerGroups(client)
      .then((res) => {
        if (!cancelled) setGroups(res.items);
      })
      .catch(() => {
        if (!cancelled) setGroupsFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [client]);

  useEffect(() => {
    const counter = seq;
    return () => {
      counter.current += 1;
    };
  }, []);

  const runLookup = useCallback(
    async (phone: string) => {
      const run = ++seq.current;
      lastLookup.current = phone;
      setLookup("loading");
      try {
        const page = await listCustomers(client, { phone, pageSize: "5" });
        if (run !== seq.current) return;
        const match = page.items.find((i) => i.phone === phone);
        if (!match) {
          setLookup("notFound");
          return;
        }
        const detail = await getCustomer(client, match.id);
        if (run !== seq.current) return;
        setLookup("idle");
        setPhoneTaken(false);
        setFieldErrors({});
        setSaveError(null);
        onLoaded(detail);
      } catch {
        if (run !== seq.current) return;
        lastLookup.current = null;
        setLookup("error");
      }
    },
    [client, onLoaded],
  );

  const changePhone = (value: string) => {
    const phone = value.replace(/\D/g, "").slice(0, 10);
    onField("phone", phone);
    setPhoneError(null);
    setPhoneTaken(false);
    setFieldErrors((f) => ({ ...f, phone: undefined }));
    if (phone !== lastLookup.current) {
      seq.current += 1;
      setLookup("idle");
    }
    if (PHONE_RE.test(phone) && phone !== lastLookup.current) void runLookup(phone);
  };

  const blurPhone = () => {
    const phone = draft.phone.trim();
    if (phone === "") return;
    if (!PHONE_RE.test(phone)) {
      setPhoneError(CUSTOMER_TEXT.phoneInvalid);
      return;
    }
    if (phone !== lastLookup.current) void runLookup(phone);
  };

  const change = (field: keyof CustomerDraft, value: string) => {
    onField(field, value);
    setFieldErrors((f) => ({ ...f, [field]: undefined }));
    setSaveError(null);
  };

  const clear = () => {
    seq.current += 1;
    lastLookup.current = null;
    setLookup("idle");
    setPhoneError(null);
    setPhoneTaken(false);
    setFieldErrors({});
    setSaveError(null);
    onClear();
  };

  const saveCustomer = async () => {
    if (savingRef.current) return;
    const errors = validateDraft(draft);
    // A half-typed date reads as empty; it must be refused, not saved as "no date".
    if (dobRef.current?.validity.badInput) errors.dateOfBirth = CUSTOMER_TEXT.dateOfBirthBad;
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      if (errors.phone) setPhoneError(errors.phone);
      return;
    }
    setFieldErrors({});
    setSaveError(null);
    const body: CustomerCreateRequest = {
      type: customerType,
      name: draft.name.trim(),
      phone: draft.phone.trim(),
      cardCode: orNull(draft.cardCode),
      groupId: draft.groupId === "" ? null : draft.groupId,
      email: orNull(draft.email),
      address: orNull(draft.address),
      facebook: orNull(draft.facebook),
      note: orNull(draft.note),
      tags: splitTags(draft.tags),
      // Wholesale fields: left out when empty, so the default request stays as it was.
      ...(orNull(draft.gender) ? { gender: orNull(draft.gender) } : {}),
      ...(draft.dateOfBirth !== "" ? { dateOfBirth: draft.dateOfBirth } : {}),
      ...(orNull(draft.province3) ? { province3: orNull(draft.province3) } : {}),
      ...(orNull(draft.district3) ? { district3: orNull(draft.district3) } : {}),
      ...(orNull(draft.ward3) ? { ward3: orNull(draft.ward3) } : {}),
    };
    savingRef.current = true;
    setSaving(true);
    try {
      const created = await createCustomer(client, body);
      setPhoneTaken(false);
      onLoaded(created);
    } catch (err) {
      if (err instanceof ApiError && (err.status === 409 || err.status === 400) && err.problem.errors) {
        const mapped: FieldErrors = {};
        for (const [path, messages] of Object.entries(err.problem.errors)) {
          if (path in draft) mapped[path as keyof CustomerDraft] = messages[0] ?? "";
        }
        if (err.status === 409 && err.problem.errors.phone) {
          // BR-003: the phone belongs to another customer; no duplicate is created, the existing one can be loaded.
          mapped.phone = CUSTOMER_TEXT.phoneUsed;
          setPhoneTaken(true);
        }
        if (Object.keys(mapped).length > 0) setFieldErrors(mapped);
        else setSaveError(CUSTOMER_TEXT.saveFailed);
      } else {
        setSaveError(CUSTOMER_TEXT.saveFailed);
      }
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  const phoneMessage = phoneError ?? fieldErrors.phone ?? null;

  /** One editable field of a channel's own field set (AC-022-42), by key. */
  function renderField(key: CustomerFieldKey): React.ReactNode {
    switch (key) {
      case "phone":
        return null;
      case "cardCode":
        return (
          <TextField key={key} label={CUSTOMER_TEXT.cardCode} value={draft.cardCode} maxLength={50} error={fieldErrors.cardCode} onChange={(v) => change("cardCode", v)} />
        );
      case "source":
        return <ReadOnlyField key={key} id={ids.source} label={CUSTOMER_TEXT.source} value={unsupported} disabled />;
      case "name":
        return (
          <TextField key={key} label={CUSTOMER_TEXT.name} value={draft.name} maxLength={200} required error={fieldErrors.name} onChange={(v) => change("name", v)} />
        );
      case "tags":
        return (
          <TextField key={key} label={CUSTOMER_TEXT.tags} hint={CUSTOMER_TEXT.tagsHint} value={draft.tags} error={fieldErrors.tags} onChange={(v) => change("tags", v)} />
        );
      case "group":
        return (
          <div key={key} className="flex flex-col gap-1">
            <label htmlFor={ids.group} className="text-sm font-medium text-text-2">
              {CUSTOMER_TEXT.group}
            </label>
            <Select
              id={ids.group}
              options={[{ value: "", label: CUSTOMER_TEXT.groupNone }, ...groups.map((g) => ({ value: g.id, label: g.name }))]}
              value={draft.groupId}
              onChange={(v) => change("groupId", v as string)}
            />
            {groupsFailed && <p className="text-xs text-text-2">{CUSTOMER_TEXT.groupsFailed}</p>}
          </div>
        );
      case "address":
        return (
          <TextField key={key} label={CUSTOMER_TEXT.address} value={draft.address} maxLength={500} error={fieldErrors.address} onChange={(v) => change("address", v)} />
        );
      case "gender":
        return (
          <div key={key} className="flex flex-col gap-1">
            <label htmlFor={ids.gender} className="text-sm font-medium text-text-2">
              {CUSTOMER_TEXT.gender}
            </label>
            <Select
              id={ids.gender}
              options={[
                { value: "", label: CUSTOMER_TEXT.genderNone },
                { value: "male", label: CUSTOMER_TEXT.genderMale },
                { value: "female", label: CUSTOMER_TEXT.genderFemale },
                { value: "other", label: CUSTOMER_TEXT.genderOther },
              ]}
              value={draft.gender}
              onChange={(v) => change("gender", v as string)}
            />
            {fieldErrors.gender && (
              <p role="alert" className="text-xs text-danger">
                {fieldErrors.gender}
              </p>
            )}
          </div>
        );
      case "dateOfBirth":
        return (
          <div key={key} className="flex flex-col gap-1">
            <label htmlFor={ids.dob} className="text-sm font-medium text-text-2">
              {CUSTOMER_TEXT.dateOfBirth}
            </label>
            <input
              id={ids.dob}
              ref={dobRef}
              type="date"
              min="1900-01-01"
              max={businessToday()}
              value={draft.dateOfBirth}
              aria-invalid={fieldErrors.dateOfBirth ? true : undefined}
              aria-describedby={fieldErrors.dateOfBirth ? `${ids.dob}-error` : undefined}
              className={inputClasses("md", "aria-invalid:border-danger")}
              onChange={(e) => change("dateOfBirth", e.target.value)}
            />
            {fieldErrors.dateOfBirth && (
              <p id={`${ids.dob}-error`} role="alert" className="text-xs text-danger">
                {fieldErrors.dateOfBirth}
              </p>
            )}
          </div>
        );
      case "address3":
        return (
          <fieldset key={key} className="flex min-w-0 flex-col gap-1 sm:col-span-2">
            <legend className="mb-1 text-sm font-medium text-text-2">{CUSTOMER_TEXT.address3}</legend>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              {(["province3", "district3", "ward3"] as const).map((f) => (
                <div key={f} className="flex flex-col gap-1">
                  <Input
                    aria-label={CUSTOMER_TEXT[f]}
                    placeholder={CUSTOMER_TEXT[f]}
                    value={draft[f]}
                    maxLength={200}
                    autoComplete="off"
                    aria-invalid={fieldErrors[f] ? true : undefined}
                    className="aria-invalid:border-danger"
                    onChange={(e) => change(f, e.target.value)}
                  />
                  {fieldErrors[f] && (
                    <p role="alert" className="text-xs text-danger">
                      {fieldErrors[f]}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </fieldset>
        );
      case "email":
        return (
          <TextField key={key} label={CUSTOMER_TEXT.email} value={draft.email} maxLength={200} error={fieldErrors.email} onChange={(v) => change("email", v)} />
        );
      case "note":
        return (
          <TextField key={key} label={CUSTOMER_TEXT.note} value={draft.note} maxLength={2000} error={fieldErrors.note} onChange={(v) => change("note", v)} />
        );
    }
  }

  return (
    <div className="flex flex-col gap-3 py-2">
      {loaded === null && !Object.values(draft).some((v) => v.trim() !== "") && (
        <p className="text-sm text-text-2">{hint}</p>
      )}
      {customerError && (
        <p role="alert" className="text-sm text-danger">
          {customerError}
        </p>
      )}

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="flex flex-col gap-1">
          <label htmlFor={ids.phone} className="text-sm font-medium text-text-2">
            {CUSTOMER_TEXT.phone}
          </label>
          <Input
            id={ids.phone}
            ref={phoneRef}
            type="tel"
            inputMode="numeric"
            autoComplete="off"
            maxLength={10}
            placeholder="0xxxxxxxxx"
            value={loaded ? (loaded.phone ?? "") : draft.phone}
            readOnly={loaded !== null}
            onChange={(e) => changePhone(e.target.value)}
            onBlur={blurPhone}
            aria-invalid={phoneMessage ? true : undefined}
            aria-describedby={phoneMessage ? `${ids.phone}-error` : undefined}
            className="aria-invalid:border-danger"
          />
          {phoneMessage && (
            <p id={`${ids.phone}-error`} role="alert" className="text-xs text-danger">
              {phoneMessage}
            </p>
          )}
          {lookup === "loading" && (
            <p role="status" className="text-xs text-text-2">
              {CUSTOMER_TEXT.looking}
            </p>
          )}
          {lookup === "notFound" && <p className="text-xs text-text-2">{CUSTOMER_TEXT.notFound}</p>}
          {lookup === "error" && (
            <div className="flex items-center gap-2">
              <span role="alert" className="text-xs text-danger">
                {CUSTOMER_TEXT.lookupFailed}
              </span>
              <Button variant="secondary" size="sm" onClick={() => void runLookup(draft.phone.trim())}>
                {CUSTOMER_TEXT.retry}
              </Button>
            </div>
          )}
          {phoneTaken && (
            <div>
              <Button variant="secondary" size="sm" onClick={() => void runLookup(draft.phone.trim())}>
                {CUSTOMER_TEXT.loadExisting}
              </Button>
            </div>
          )}
        </div>

        {customerFields ? (
          loaded ? (
            <LoadedFieldsView customer={loaded} fields={customerFields} sourceId={ids.source} unsupported={unsupported} />
          ) : (
            <>{customerFields.filter((k) => k !== "phone").map(renderField)}</>
          )
        ) : loaded ? (
          <LoadedView customer={loaded} levelId={ids.level} sourceId={ids.source} unsupported={unsupported} />
        ) : (
          <>
            <TextField
              label={CUSTOMER_TEXT.name}
              value={draft.name}
              maxLength={200}
              required
              error={fieldErrors.name}
              onChange={(v) => change("name", v)}
            />
            <TextField
              label={CUSTOMER_TEXT.cardCode}
              value={draft.cardCode}
              maxLength={50}
              error={fieldErrors.cardCode}
              onChange={(v) => change("cardCode", v)}
            />
            <div className="flex flex-col gap-1">
              <label htmlFor={ids.group} className="text-sm font-medium text-text-2">
                {CUSTOMER_TEXT.group}
              </label>
              <Select
                id={ids.group}
                options={[{ value: "", label: CUSTOMER_TEXT.groupNone }, ...groups.map((g) => ({ value: g.id, label: g.name }))]}
                value={draft.groupId}
                onChange={(v) => change("groupId", v as string)}
              />
              {groupsFailed && <p className="text-xs text-text-2">{CUSTOMER_TEXT.groupsFailed}</p>}
            </div>
            <TextField
              label={CUSTOMER_TEXT.tags}
              hint={CUSTOMER_TEXT.tagsHint}
              value={draft.tags}
              error={fieldErrors.tags}
              onChange={(v) => change("tags", v)}
            />
            <TextField
              label={CUSTOMER_TEXT.email}
              value={draft.email}
              maxLength={200}
              error={fieldErrors.email}
              onChange={(v) => change("email", v)}
            />
            <TextField
              label={CUSTOMER_TEXT.facebook}
              value={draft.facebook}
              maxLength={500}
              error={fieldErrors.facebook}
              onChange={(v) => change("facebook", v)}
            />
            <TextField
              label={CUSTOMER_TEXT.address}
              value={draft.address}
              maxLength={500}
              error={fieldErrors.address}
              onChange={(v) => change("address", v)}
            />
            <TextField
              label={CUSTOMER_TEXT.note}
              value={draft.note}
              maxLength={2000}
              error={fieldErrors.note}
              onChange={(v) => change("note", v)}
            />
            <ReadOnlyField id={ids.level} label={CUSTOMER_TEXT.level} value={CUSTOMER_TEXT.empty} />
            <ReadOnlyField id={ids.source} label={CUSTOMER_TEXT.source} value={unsupported} disabled />
          </>
        )}
      </div>

      {contract && <ContractFields {...contract} />}

      {saveError && <Alert variant="error">{saveError}</Alert>}

      <div className="flex flex-wrap gap-2">
        {loaded === null && (
          <Button variant="primary" size="sm" loading={saving} disabled={saving} onClick={() => void saveCustomer()}>
            {CUSTOMER_TEXT.save}
          </Button>
        )}
        {(loaded !== null || Object.values(draft).some((v) => v.trim() !== "")) && (
          <Button variant="secondary" size="sm" disabled={saving} onClick={clear}>
            {CUSTOMER_TEXT.clear}
          </Button>
        )}
      </div>
    </div>
  );
}

function TextField(props: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  maxLength?: number;
  required?: boolean;
  hint?: string;
  error?: string;
}) {
  const id = useId();
  const { label, value, onChange, maxLength, required, hint, error } = props;
  const describedBy = error ? `${id}-error` : hint ? `${id}-hint` : undefined;
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-sm font-medium text-text-2">
        {label}
        {required && (
          <span aria-hidden="true" className="ml-1 text-danger">
            *
          </span>
        )}
      </label>
      <Input
        id={id}
        value={value}
        maxLength={maxLength}
        autoComplete="off"
        aria-required={required ? true : undefined}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className="aria-invalid:border-danger"
        onChange={(e) => onChange(e.target.value)}
      />
      {hint && !error && (
        <p id={`${id}-hint`} className="text-xs text-text-2">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} role="alert" className="text-xs text-danger">
          {error}
        </p>
      )}
    </div>
  );
}

/**
 * Ngày ký hợp đồng and Số PO - Hợp đồng (AC-022-46, -49, -50). A date input reports an impossible or
 * half-typed date as an empty value; `onDate` passes `validity.badInput` so the screen can refuse it.
 */
function ContractFields(props: ContractFieldsProps) {
  const dateId = useId();
  const numberId = useId();
  const { number, date, maxDate, dateRef, onNumber, onDate, numberError, dateError } = props;
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <div className="flex flex-col gap-1">
        <label htmlFor={dateId} className="text-sm font-medium text-text-2">
          {CUSTOMER_TEXT.contractDate}
        </label>
        <input
          id={dateId}
          ref={dateRef}
          type="date"
          max={maxDate}
          value={date}
          aria-invalid={dateError ? true : undefined}
          aria-describedby={dateError ? `${dateId}-error` : undefined}
          className={inputClasses("md", "aria-invalid:border-danger")}
          onChange={(e) => onDate(e.target.value, e.target.validity.badInput)}
        />
        {dateError && (
          <p id={`${dateId}-error`} role="alert" className="text-xs text-danger">
            {dateError}
          </p>
        )}
      </div>
      <div className="flex flex-col gap-1">
        <label htmlFor={numberId} className="text-sm font-medium text-text-2">
          {CUSTOMER_TEXT.contractNumber}
        </label>
        <Input
          id={numberId}
          value={number}
          autoComplete="off"
          aria-invalid={numberError ? true : undefined}
          aria-describedby={numberError ? `${numberId}-error` : undefined}
          className="aria-invalid:border-danger"
          onChange={(e) => onNumber(e.target.value)}
        />
        {numberError && (
          <p id={`${numberId}-error`} role="alert" className="text-xs text-danger">
            {numberError}
          </p>
        )}
      </div>
    </div>
  );
}

/** The loaded customer of a channel with its own field set, read-only (gender, birth date and address included). */
function LoadedFieldsView(props: {
  customer: CustomerDetail;
  fields: CustomerFieldKey[];
  sourceId: string;
  unsupported: string;
}) {
  const { customer: c, fields, sourceId, unsupported } = props;
  const value = (key: CustomerFieldKey): string | null => {
    switch (key) {
      case "cardCode":
        return c.cardCode;
      case "name":
        return c.name;
      case "tags":
        return c.tags.length > 0 ? c.tags.join(", ") : null;
      case "group":
        return c.groupName;
      case "address":
        return c.address;
      case "gender":
        return c.gender ? (GENDER_LABELS[c.gender] ?? c.gender) : null;
      case "dateOfBirth":
        return c.dateOfBirth ? formatBusinessDate(c.dateOfBirth.slice(0, 10)) : null;
      case "address3": {
        const parts = [c.province3, c.district3, c.ward3].filter((p): p is string => !!p);
        return parts.length > 0 ? parts.join(" - ") : null;
      }
      case "email":
        return c.email;
      case "note":
        return c.note;
      default:
        return null;
    }
  };
  const labels: Partial<Record<CustomerFieldKey, string>> = {
    cardCode: CUSTOMER_TEXT.cardCode,
    name: CUSTOMER_TEXT.name,
    tags: CUSTOMER_TEXT.tags,
    group: CUSTOMER_TEXT.group,
    address: CUSTOMER_TEXT.address,
    gender: CUSTOMER_TEXT.gender,
    dateOfBirth: CUSTOMER_TEXT.dateOfBirth,
    address3: CUSTOMER_TEXT.address3,
    email: CUSTOMER_TEXT.email,
    note: CUSTOMER_TEXT.note,
  };
  const rows = fields.filter((k) => labels[k] !== undefined);
  return (
    <>
      <dl aria-label={CUSTOMER_TEXT.loaded} className="grid gap-2 sm:col-span-2 sm:grid-cols-2">
        {rows.map((k) => (
          <div key={k} className="flex min-w-0 flex-col">
            <dt className="text-sm font-medium text-text-2">{labels[k]}</dt>
            <dd className="wrap-anywhere text-base text-text">{value(k) ?? CUSTOMER_TEXT.empty}</dd>
          </div>
        ))}
      </dl>
      {fields.includes("source") && (
        <ReadOnlyField id={sourceId} label={CUSTOMER_TEXT.source} value={unsupported} disabled />
      )}
    </>
  );
}

function ReadOnlyField(props: { id: string; label: string; value: string; disabled?: boolean }) {
  const { id, label, value, disabled } = props;
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-sm font-medium text-text-2">
        {label}
      </label>
      <Input id={id} value={value} readOnly={!disabled} disabled={disabled} onChange={() => undefined} />
    </div>
  );
}

/** The loaded customer, read-only (AC-021-68); Cấp độ read-only, Nguồn khách hàng off (AC-021-73). */
function LoadedView(props: { customer: CustomerDetail; levelId: string; sourceId: string; unsupported: string }) {
  const { customer: c, levelId, sourceId, unsupported } = props;
  const rows: [string, string][] = [
    [CUSTOMER_TEXT.name, c.name],
    [CUSTOMER_TEXT.cardCode, c.cardCode ?? CUSTOMER_TEXT.empty],
    [CUSTOMER_TEXT.group, c.groupName ?? CUSTOMER_TEXT.empty],
    [CUSTOMER_TEXT.tags, c.tags.length > 0 ? c.tags.join(", ") : CUSTOMER_TEXT.empty],
    [CUSTOMER_TEXT.address, c.address ?? CUSTOMER_TEXT.empty],
    [CUSTOMER_TEXT.email, c.email ?? CUSTOMER_TEXT.empty],
    [CUSTOMER_TEXT.facebook, c.facebook ?? CUSTOMER_TEXT.empty],
    [CUSTOMER_TEXT.note, c.note ?? CUSTOMER_TEXT.empty],
  ];
  return (
    <>
      <dl aria-label={CUSTOMER_TEXT.loaded} className="grid gap-2 sm:col-span-2 sm:grid-cols-2">
        {rows.map(([label, value]) => (
          <div key={label} className="flex min-w-0 flex-col">
            <dt className="text-sm font-medium text-text-2">{label}</dt>
            <dd className="wrap-anywhere text-base text-text">{value}</dd>
          </div>
        ))}
      </dl>
      <ReadOnlyField id={levelId} label={CUSTOMER_TEXT.level} value={c.level ?? CUSTOMER_TEXT.empty} />
      <ReadOnlyField id={sourceId} label={CUSTOMER_TEXT.source} value={unsupported} disabled />
    </>
  );
}
