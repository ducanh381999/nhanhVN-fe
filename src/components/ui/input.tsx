import React, { useId } from "react";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

export interface InputProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, "size"> {
  type?: "text" | "search" | "password" | "email" | "tel" | "number";
  leftIcon?: React.ReactNode;
  clearable?: boolean;
  size?: "sm" | "md";
  onClear?: () => void;
  className?: string;
  /** React 19 passes ref as a prop; forwarded to the input element. */
  ref?: React.Ref<HTMLInputElement>;
}

const sizeClasses: Record<NonNullable<InputProps["size"]>, string> = {
  sm: "h-row-compact text-sm px-3",
  md: "h-row text-base px-3",
};

/** Look of a text field; shared with the combobox input so both read the same. */
export function inputClasses(size: NonNullable<InputProps["size"]> = "md", className?: string): string {
  return cn(
    "w-full rounded-control border border-line-strong bg-surface-card text-text outline-none",
    "transition-colors duration-(--dur-hover) ease-ui placeholder:text-text-3",
    "focus:border-ring focus:ring-1 focus:ring-ring",
    // A native date input has a last Tab stop (the calendar icon) where focus sits in the browser's
    // shadow tree: `:focus` stops matching, `:focus-within` still does (P-4). For a single-stop input
    // the two are the same, so no other field changes.
    "focus-within:border-ring focus-within:ring-1 focus-within:ring-ring",
    "disabled:cursor-not-allowed disabled:bg-surface-raised disabled:text-text-3",
    sizeClasses[size],
    className,
  );
}

export function Input({
  type = "text",
  leftIcon,
  clearable = false,
  size = "md",
  onClear,
  className = "",
  value,
  ref,
  ...rest
}: InputProps) {
  const id = useId();

  return (
    <div className="relative inline-flex w-full items-center">
      {leftIcon && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute left-3 flex text-text-3"
        >
          {leftIcon}
        </span>
      )}
      <input
        id={id}
        ref={ref}
        type={type}
        value={value}
        {...rest}
        className={inputClasses(
          size,
          cn(leftIcon ? "pl-9" : "", clearable && value ? "pr-9" : "", className),
        )}
      />
      {clearable && value && (
        <button
          type="button"
          aria-label="Xoá"
          onClick={onClear}
          className="absolute right-2 flex rounded-sm text-text-3 hover:text-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <X aria-hidden="true" strokeWidth={1.5} className="size-4" />
        </button>
      )}
    </div>
  );
}
