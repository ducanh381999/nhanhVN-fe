"use client";

/** Labelled inputs of SCR-026 with their field error. */
import React, { useState } from "react";
import { Input } from "@/components/ui/input";
import { Select, type SelectOption } from "@/components/ui/select";
import { formatMoney } from "./validation";

export function FieldError({ id, message }: { id?: string; message?: string | null }) {
  if (!message) return null;
  return (
    <p id={id} role="alert" className="mt-0.5 text-xs text-danger-600">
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
      <label htmlFor={id} className="mb-1 block text-sm font-medium text-gray-700">
        {label}
        {required && (
          <span aria-hidden="true" className="ml-1 text-danger-600">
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
  return (
    <div>
      {!hideLabel && (
        <span aria-hidden="true" className="mb-1 block text-sm font-medium text-gray-700">
          {label}
          {required && <span className="ml-1 text-danger-600">*</span>}
        </span>
      )}
      <Select
        aria-label={ariaLabel ?? label}
        options={options}
        value={value}
        disabled={disabled}
        onChange={(v) => onChange(v as string)}
      />
      <FieldError message={error} />
    </div>
  );
}
