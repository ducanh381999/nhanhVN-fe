import React, { useId } from "react";

export interface SelectOption {
  value: string;
  label: string;
}

export interface SelectProps {
  options: SelectOption[];
  value?: string | string[];
  onChange?: (value: string | string[]) => void;
  placeholder?: string;
  size?: "sm" | "md";
  multiple?: boolean;
  disabled?: boolean;
  className?: string;
  "aria-label"?: string;
}

const sizeClasses: Record<NonNullable<SelectProps["size"]>, string> = {
  sm: "h-8 text-sm px-2 pr-8",
  md: "h-9 text-sm px-3 pr-8",
};

export function Select({
  options,
  value,
  onChange,
  placeholder,
  size = "md",
  multiple = false,
  disabled = false,
  className = "",
  "aria-label": ariaLabel,
}: SelectProps) {
  const id = useId();

  function handleChange(e: React.ChangeEvent<HTMLSelectElement>) {
    if (!onChange) return;
    if (multiple) {
      const selected = Array.from(e.target.selectedOptions).map(
        (opt) => opt.value
      );
      onChange(selected);
    } else {
      onChange(e.target.value);
    }
  }

  const selectValue = multiple
    ? Array.isArray(value)
      ? value
      : value
      ? [value]
      : []
    : (value as string | undefined) ?? "";

  return (
    <div className="relative inline-flex w-full">
      <select
        id={id}
        multiple={multiple}
        disabled={disabled}
        value={selectValue}
        onChange={handleChange}
        aria-label={ariaLabel}
        className={[
          "w-full appearance-none rounded border border-gray-300 bg-white",
          "outline-none transition-colors",
          "focus:border-primary-500 focus:ring-1 focus:ring-primary-500",
          "disabled:bg-gray-50 disabled:text-gray-400 disabled:cursor-not-allowed",
          sizeClasses[size],
          className,
        ]
          .filter(Boolean)
          .join(" ")}
      >
        {placeholder && (
          <option value="" disabled>
            {placeholder}
          </option>
        )}
        {options.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>
      {!multiple && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-gray-400"
        >
          ▾
        </span>
      )}
    </div>
  );
}
