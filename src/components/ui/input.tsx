import React, { useId } from "react";

export interface InputProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, "size"> {
  type?: "text" | "search";
  leftIcon?: React.ReactNode;
  clearable?: boolean;
  size?: "sm" | "md";
  onClear?: () => void;
  className?: string;
}

const sizeClasses: Record<NonNullable<InputProps["size"]>, string> = {
  sm: "h-8 text-sm px-3",
  md: "h-9 text-sm px-3",
};

export function Input({
  type = "text",
  leftIcon,
  clearable = false,
  size = "md",
  onClear,
  className = "",
  value,
  ...rest
}: InputProps) {
  const id = useId();

  return (
    <div className="relative inline-flex w-full items-center">
      {leftIcon && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute left-2.5 flex text-gray-400"
        >
          {leftIcon}
        </span>
      )}
      <input
        id={id}
        type={type}
        value={value}
        {...rest}
        className={[
          "w-full rounded border border-gray-300 bg-white outline-none",
          "transition-colors placeholder:text-gray-400",
          "focus:border-primary-500 focus:ring-1 focus:ring-primary-500",
          "disabled:bg-gray-50 disabled:text-gray-400 disabled:cursor-not-allowed",
          sizeClasses[size],
          leftIcon ? "pl-8" : "",
          clearable && value ? "pr-8" : "",
          className,
        ]
          .filter(Boolean)
          .join(" ")}
      />
      {clearable && value && (
        <button
          type="button"
          aria-label="Xoá"
          onClick={onClear}
          className="absolute right-2 flex text-gray-400 hover:text-gray-600 focus-visible:outline-none"
        >
          ✕
        </button>
      )}
    </div>
  );
}
