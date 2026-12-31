"use client";

/**
 * OrderFilterFieldControl: the label and the control of one drawer field (SCR-035, BR-147). The same
 * component draws a field on "Tất cả bộ lọc" and on "Bộ lọc hay dùng", from the same draft, so a value is
 * shared by the two tabs (BR-148, AC-023-49). The star and the row around it are the drawer's.
 *
 * A disabled field is a real disabled control with the hint "Chưa hỗ trợ" (as the title and as text for
 * screen readers) and holds no value, so nothing of it can reach a request (RT-3). The message of a wrong
 * value is shown at its own field and announced.
 */
import React, { useState } from "react";
import { CircleQuestionMark } from "lucide-react";
import { IconButton } from "@/components/ui/icon-button";
import { Input, inputClasses } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { ReferenceFilterField } from "@/features/products/ReferenceFilterField";
import type { ReferenceOption } from "@/features/sales-documents/sales-invoices-api";
import type { OrderDrawerDraft, OrderDrawerErrors } from "./order-filter-state";
import {
  UNSUPPORTED,
  type DisabledField as DisabledFieldDef,
  type OrderFilterField,
  type WorkingControl,
} from "./order-filter-fields";
import type { OrderStatusCatalogue } from "./OrderQuickFilterBar";
import { NativeSelect, StatusSelect } from "./StatusSelect";

export type SetDraft = <K extends keyof OrderDrawerDraft>(key: K, value: OrderDrawerDraft[K]) => void;

export interface ReferenceData {
  status: "loading" | "success" | "error";
  items: readonly ReferenceOption[];
}

/** The lists some fields choose from. The drawer reads each once when it opens. */
export interface OrderFilterFieldData {
  statuses: OrderStatusCatalogue;
  stores: ReferenceData;
  channels: ReferenceData;
  categories: ReferenceData;
  customerTags: ReferenceData;
}

export interface OrderFilterFieldControlProps {
  field: OrderFilterField;
  /** A unique id for the field's control in the page. */
  id: string;
  draft: OrderDrawerDraft;
  set: SetDraft;
  errors: OrderDrawerErrors;
  data: OrderFilterFieldData;
}

const LABEL = "mb-1 block text-sm font-medium text-text-2";
const ERROR = "mt-1 text-sm text-danger";
const NOTE = "mt-1 text-sm text-danger";
const noop = () => {};

function describedBy(...ids: (string | false | undefined)[]): string | undefined {
  const used = ids.filter((id): id is string => Boolean(id));
  return used.length > 0 ? used.join(" ") : undefined;
}

/** The sentence that tells a screen reader the field is off; the same words are the title. */
function UnsupportedNote({ id }: { id: string }) {
  return (
    <span id={id} className="sr-only">
      {UNSUPPORTED}
    </span>
  );
}

interface DateRangeInputsProps {
  id: string;
  label: string;
  from: string;
  to: string;
  onFrom?: (value: string) => void;
  onTo?: (value: string) => void;
  error?: string;
  disabled?: boolean;
}

/**
 * Two dates one under the other: a column of the drawer is about 260 px wide, too narrow for the two
 * fixed-width inputs of `DateRangeField`, which also lives in a folder this module does not edit.
 * The names are the ones of the quick bar ("Ngày tạo: từ ngày").
 */
function DateRangeInputs({ id, label, from, to, onFrom, onTo, error, disabled = false }: DateRangeInputsProps) {
  const errorId = `${id}-error`;
  const noteId = `${id}-note`;
  const common = {
    type: "date" as const,
    disabled,
    title: disabled ? UNSUPPORTED : undefined,
    "aria-invalid": error ? true : undefined,
    "aria-describedby": describedBy(error && errorId, disabled && noteId),
    className: inputClasses("md", "min-w-0 flex-1"),
  };
  return (
    <fieldset className="min-w-0">
      <legend className={LABEL}>{label}</legend>
      <div className="flex flex-col gap-2">
        <div className="flex items-center gap-2">
          <span aria-hidden="true" className="w-8 shrink-0 text-sm text-text-3">
            Từ
          </span>
          <input {...common} aria-label={`${label}: từ ngày`} value={from} readOnly={disabled} onChange={(e) => onFrom?.(e.target.value)} />
        </div>
        <div className="flex items-center gap-2">
          <span aria-hidden="true" className="w-8 shrink-0 text-sm text-text-3">
            Đến
          </span>
          <input {...common} aria-label={`${label}: đến ngày`} value={to} readOnly={disabled} onChange={(e) => onTo?.(e.target.value)} />
        </div>
      </div>
      {error && (
        <p id={errorId} role="alert" className={ERROR}>
          {error}
        </p>
      )}
      {disabled && <UnsupportedNote id={noteId} />}
    </fieldset>
  );
}

interface NumberRangeProps {
  id: string;
  label: string;
  hint: string;
  from: string;
  to: string;
  onFrom: (value: string) => void;
  onTo: (value: string) => void;
  error?: string;
}

/** Từ and Đến, whole numbers from 0; the help icon opens one line that says what the range counts. */
function NumberRange({ id, label, hint, from, to, onFrom, onTo, error }: NumberRangeProps) {
  const [helpOpen, setHelpOpen] = useState(false);
  const errorId = `${id}-error`;
  const hintId = `${id}-hint`;
  const common = {
    type: "text" as const,
    inputMode: "numeric" as const,
    autoComplete: "off",
    maxLength: 9,
    "aria-invalid": error ? true : undefined,
    "aria-describedby": describedBy(error && errorId),
    className: inputClasses("md", "min-w-0 flex-1"),
  };
  return (
    <fieldset className="min-w-0">
      <legend className={LABEL}>{label}</legend>
      <div className="flex items-center gap-2">
        <input {...common} placeholder="Từ" aria-label={`${label}: từ`} value={from} onChange={(e) => onFrom(e.target.value)} />
        <input {...common} placeholder="Đến" aria-label={`${label}: đến`} value={to} onChange={(e) => onTo(e.target.value)} />
        <IconButton
          aria-label={`Giải thích: ${label}`}
          aria-expanded={helpOpen}
          aria-controls={hintId}
          onClick={() => setHelpOpen((open) => !open)}
          icon={<CircleQuestionMark aria-hidden="true" strokeWidth={1.5} className="size-5" />}
        />
      </div>
      <p id={hintId} hidden={!helpOpen} className="mt-1 text-sm text-text-3">
        {hint}
      </p>
      {error && (
        <p id={errorId} role="alert" className={ERROR}>
          {error}
        </p>
      )}
    </fieldset>
  );
}

/** A field that has no data yet: visible, disabled, empty and never sent. */
function DisabledField({ field, id }: { field: DisabledFieldDef; id: string }) {
  const noteId = `${id}-note`;
  switch (field.control) {
    case "dateRange":
      return <DateRangeInputs id={id} label={field.label} from="" to="" disabled />;
    case "amount":
      // Tổng thu hộ: a comparison select and an amount (drawer image A).
      return (
        <fieldset className="min-w-0">
          <legend className={LABEL}>{field.label}</legend>
          <div className="flex gap-2">
            <div className="w-28 shrink-0">
              <NativeSelect disabled title={UNSUPPORTED} aria-label={`${field.label}: so sánh`} aria-describedby={noteId} value="" onChange={noop}>
                <option value="" />
              </NativeSelect>
            </div>
            <Input disabled readOnly title={UNSUPPORTED} aria-label={`${field.label}: số tiền`} aria-describedby={noteId} value="" />
          </div>
          <UnsupportedNote id={noteId} />
        </fieldset>
      );
    case "select":
      return (
        <>
          <label htmlFor={id} className={LABEL}>
            {field.label}
          </label>
          <NativeSelect id={id} disabled title={UNSUPPORTED} aria-describedby={noteId} value="" onChange={noop}>
            <option value="" />
          </NativeSelect>
          <UnsupportedNote id={noteId} />
        </>
      );
    case "greyed":
    case "text":
      return (
        <>
          <label htmlFor={id} className={LABEL}>
            {field.label}
          </label>
          <Input
            id={id}
            disabled
            readOnly
            title={UNSUPPORTED}
            aria-describedby={noteId}
            value=""
            data-greyed={field.control === "greyed" ? "" : undefined}
            className={field.control === "greyed" ? "bg-surface-raised text-text-3" : undefined}
          />
          <UnsupportedNote id={noteId} />
        </>
      );
  }
}

function ListNote({ id, status }: { id: string; status: ReferenceData["status"] }) {
  if (status !== "error") return null;
  return (
    <p id={id} role="alert" className={NOTE}>
      Không tải được danh sách.
    </p>
  );
}

function WorkingFieldControl({
  field,
  control,
  id,
  draft,
  set,
  errors,
  data,
}: OrderFilterFieldControlProps & { control: WorkingControl }) {
  const label = field.label;
  const errorId = `${id}-error`;
  const noteId = `${id}-note`;
  switch (control.kind) {
    case "dateRange":
      return (
        <DateRangeInputs
          id={id}
          label={label}
          from={draft[control.from]}
          to={draft[control.to]}
          onFrom={(v) => set(control.from, v)}
          onTo={(v) => set(control.to, v)}
          error={errors[control.error]}
        />
      );
    case "numberRange":
      return (
        <NumberRange
          id={id}
          label={label}
          hint={control.hint}
          from={draft[control.from]}
          to={draft[control.to]}
          onFrom={(v) => set(control.from, v)}
          onTo={(v) => set(control.to, v)}
          error={errors[control.error]}
        />
      );
    case "text": {
      // Only the ID has a message of its own; the other text fields take any text.
      const error = control.param === "number" ? errors.number : undefined;
      return (
        <>
          <label htmlFor={id} className={LABEL}>
            {label}
          </label>
          <Input
            id={id}
            autoComplete="off"
            maxLength={control.maxLength}
            inputMode={control.numeric ? "numeric" : undefined}
            value={draft[control.param]}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? errorId : undefined}
            onChange={(e) => set(control.param, e.target.value)}
          />
          {error && (
            <p id={errorId} role="alert" className={ERROR}>
              {error}
            </p>
          )}
        </>
      );
    }
    case "choice":
      return (
        <>
          <label htmlFor={id} className={LABEL}>
            {label}
          </label>
          <Select
            id={id}
            options={[{ value: "", label: "Tất cả" }, ...control.options]}
            value={draft[control.param]}
            onChange={(v) => set(control.param, String(v))}
          />
        </>
      );
    case "store":
      return (
        <>
          <label htmlFor={id} className={LABEL}>
            {label}
          </label>
          <Select
            id={id}
            aria-describedby={data.stores.status === "error" ? noteId : undefined}
            options={[{ value: "", label: "Tất cả cửa hàng" }, ...data.stores.items.map((d) => ({ value: d.id, label: d.name }))]}
            value={draft.depotId ?? ""}
            disabled={data.stores.status !== "success"}
            onChange={(v) => set("depotId", String(v) === "" ? null : String(v))}
          />
          <ListNote id={noteId} status={data.stores.status} />
        </>
      );
    case "status": {
      const failed = data.statuses.load === "error";
      return (
        <>
          <label htmlFor={id} className={LABEL}>
            {label}
          </label>
          <StatusSelect
            id={id}
            value={draft.status}
            load={data.statuses.load}
            items={data.statuses.items}
            aria-describedby={failed ? noteId : undefined}
            onChange={(v) => set("status", v)}
          />
          {failed && (
            <p id={noteId} className={NOTE}>
              Không tải được danh sách trạng thái.{" "}
              <button
                type="button"
                className="underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                onClick={data.statuses.retry}
              >
                Tải lại trạng thái
              </button>
            </p>
          )}
        </>
      );
    }
    case "channel":
      return (
        <>
          <label htmlFor={id} className={LABEL}>
            {label}
          </label>
          <Select
            id={id}
            aria-describedby={data.channels.status === "error" ? noteId : undefined}
            options={[{ value: "", label: "Tất cả" }, ...data.channels.items.map((c) => ({ value: c.id, label: c.name }))]}
            value={draft.channelId}
            disabled={data.channels.status !== "success"}
            onChange={(v) => set("channelId", String(v))}
          />
          <ListNote id={noteId} status={data.channels.status} />
        </>
      );
    case "category":
      return (
        <ReferenceFilterField
          label={label}
          value={draft.categoryId}
          onChange={(v) => set("categoryId", v)}
          items={[...data.categories.items]}
          status={data.categories.status}
        />
      );
    case "customerTag":
      return (
        <ReferenceFilterField
          label={label}
          value={draft.customerTag}
          onChange={(v) => set("customerTag", v)}
          items={[...data.customerTags.items]}
          status={data.customerTags.status}
        />
      );
  }
}

export function OrderFilterFieldControl(props: OrderFilterFieldControlProps) {
  const { field } = props;
  if (field.support === "disabled") return <DisabledField field={field} id={props.id} />;
  return <WorkingFieldControl {...props} control={field.control} />;
}
