import React, { useId } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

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
  /** Lets a visible `<label htmlFor>` name the select; the generated id stays the default. */
  id?: string;
  "aria-label"?: string;
  /** Id of the element that describes the select, such as its error message. */
  "aria-describedby"?: string;
  "aria-invalid"?: React.AriaAttributes["aria-invalid"];
}

const sizeClasses: Record<NonNullable<SelectProps["size"]>, string> = {
  sm: "h-row-compact text-sm px-2 pr-8",
  md: "h-row text-base px-3 pr-8",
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
  id: idProp,
  "aria-label": ariaLabel,
  "aria-describedby": ariaDescribedBy,
  "aria-invalid": ariaInvalid,
}: SelectProps) {
  const generatedId = useId();
  const id = idProp ?? generatedId;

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
        aria-describedby={ariaDescribedBy}
        aria-invalid={ariaInvalid}
        className={cn(
          "w-full appearance-none rounded-control border border-line-strong bg-surface-card text-text",
          "outline-none transition-colors duration-(--dur-hover) ease-ui",
          "focus:border-ring focus:ring-1 focus:ring-ring",
          "disabled:cursor-not-allowed disabled:bg-surface-raised disabled:text-text-3",
          sizeClasses[size],
          className,
        )}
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
        <ChevronDown
          aria-hidden="true"
          strokeWidth={1.5}
          className="pointer-events-none absolute right-2 top-1/2 size-4 -translate-y-1/2 text-text-3"
        />
      )}
    </div>
  );
}
