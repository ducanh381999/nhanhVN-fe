import React from "react";

export interface TagProps {
  label: string;
  onRemove?: () => void;
  variant?: "default" | "primary";
  className?: string;
}

const variantClasses: Record<NonNullable<TagProps["variant"]>, string> = {
  default: "bg-gray-100 text-gray-700",
  primary: "bg-primary-100 text-primary-700",
};

export function Tag({
  label,
  onRemove,
  variant = "default",
  className = "",
}: TagProps) {
  return (
    <span
      className={[
        "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium",
        variantClasses[variant],
        className,
      ]
        .filter(Boolean)
        .join(" ")}
    >
      {label}
      {onRemove && (
        <button
          type="button"
          aria-label={`Xoá ${label}`}
          onClick={onRemove}
          className="ml-0.5 inline-flex items-center hover:opacity-70 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-current rounded-full"
        >
          <span aria-hidden="true" className="text-xs leading-none">
            ×
          </span>
        </button>
      )}
    </span>
  );
}
