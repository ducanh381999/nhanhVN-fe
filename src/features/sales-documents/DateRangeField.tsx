"use client";

import React, { useId } from "react";
import { inputClasses } from "@/components/ui/input";

export interface DateRange {
  /** Business dates, "YYYY-MM-DD". */
  from: string;
  to: string;
}

export interface DateRangeFieldProps {
  label: string;
  value: DateRange;
  onChange: (next: DateRange) => void;
  /** Message shown under the field; the field is marked invalid while it is set. */
  error?: string;
}

/** Two date inputs under one group label (Thời gian). The browser shows the dates in its locale. */
export function DateRangeField({ label, value, onChange, error }: DateRangeFieldProps) {
  const errorId = useId();
  const invalid = error !== undefined;
  const common = {
    type: "date" as const,
    "aria-invalid": invalid || undefined,
    "aria-describedby": invalid ? errorId : undefined,
    className: inputClasses("md", "w-40"),
  };

  return (
    <fieldset className="min-w-0">
      <legend className="mb-1 text-sm font-medium text-text-2">{label}</legend>
      <div className="flex items-center gap-2">
        <input
          {...common}
          aria-label={`${label}: từ ngày`}
          value={value.from}
          onChange={(e) => onChange({ ...value, from: e.target.value })}
        />
        <span aria-hidden="true" className="text-text-3">
          -
        </span>
        <input
          {...common}
          aria-label={`${label}: đến ngày`}
          value={value.to}
          onChange={(e) => onChange({ ...value, to: e.target.value })}
        />
      </div>
      {invalid && (
        <p id={errorId} role="alert" className="mt-1 text-sm text-danger">
          {error}
        </p>
      )}
    </fieldset>
  );
}
