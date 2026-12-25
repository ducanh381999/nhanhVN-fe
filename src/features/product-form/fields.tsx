"use client";

/** Labelled inputs of SCR-026 with their field error. */
import React, { useId, useState } from "react";
import { Input } from "@/components/ui/input";
import { Select, type SelectOption } from "@/components/ui/select";
import { formatMoney } from "./validation";

/** Label above a field: 13 / 500, secondary text. The shared Combobox label reads the same. */
export const FIELD_LABEL = "mb-1 block text-sm font-medium text-text-2";

/**
 * Square "+" button beside a picker or the label field: the shared secondary Button (or
 * `buttonClasses` on a link), 36 wide to match the 36 high fields. The caller adds `mt-6` where
 * the field has a label above it (label line 20 plus 4 below it).
 */
export const ADD_BUTTON_CLASS = "w-row shrink-0 px-0";

export function FieldError({ id, message }: { id?: string; message?: string | null }) {
  if (!message) return null;
  return (
    <p id={id} role="alert" className="mt-1 text-xs text-danger">
      {message}
    </p>
  );
}

export interface TextFieldProps {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  required?: boolean;
  error?: string;
  disabled?: boolean;
  placeholder?: string;
  inputMode?: "numeric" | "decimal";
  onFocus?: () => void;
  onBlur?: () => void;
}

export function TextField({ id, label, value, onChange, required, error, ...rest }: TextFieldProps) {
  return (
    <div>
      <label htmlFor={id} className={FIELD_LABEL}>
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
        // No maxLength: over-long text is reported by the validation message, not silently cut.
        aria-required={required ? "true" : undefined}
        aria-invalid={error ? "true" : undefined}
        aria-describedby={error ? `${id}-error` : undefined}
        // The shared Input paints the focus border; an invalid field keeps its danger border over it.
        className="aria-invalid:border-danger"
        onChange={(e) => onChange(e.target.value)}
        {...rest}
      />
      <FieldError id={`${id}-error`} message={error} />
    </div>
  );
}

/** Shows "2.200.000" when not being edited; the typed text is what gets validated. */
export function MoneyField(props: Omit<TextFieldProps, "inputMode" | "onFocus" | "onBlur">) {
  const [focused, setFocused] = useState(false);
  return (
    <TextField
      {...props}
      value={focused ? props.value : formatMoney(props.value)}
      inputMode="numeric"
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
    />
  );
}

export interface SelectFieldProps {
  label: string;
  /** Accessible name when the visible label is shared or hidden. */
  ariaLabel?: string;
  hideLabel?: boolean;
  required?: boolean;
  options: SelectOption[];
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  error?: string | null;
}

export function SelectField({
  label,
  ariaLabel,
  hideLabel,
  required,
  options,
  value,
  onChange,
  disabled,
  error,
}: SelectFieldProps) {
  const uid = useId();
  const id = `${uid}-select`;
  const errorId = `${id}-error`;
  return (
    <div>
      {!hideLabel && (
        <span aria-hidden="true" className={FIELD_LABEL}>
          {label}
          {required && <span className="ml-1 text-danger">*</span>}
        </span>
      )}
      <Select
        id={id}
        aria-label={ariaLabel ?? label}
        aria-invalid={error ? "true" : undefined}
        aria-describedby={error ? errorId : undefined}
        // Same invalid look as TextField: the danger border (PD-18), extended to selects by the PO.
        className="aria-invalid:border-danger"
        options={options}
        value={value}
        disabled={disabled}
        onChange={(v) => onChange(v as string)}
      />
      <FieldError id={errorId} message={error} />
    </div>
  );
}
