import React from "react";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

export interface TagProps {
  label: string;
  onRemove?: () => void;
  variant?: "default" | "primary";
  className?: string;
}

const variantClasses: Record<NonNullable<TagProps["variant"]>, string> = {
  default: "bg-surface-raised text-text-2",
  primary: "bg-accent-subtle text-accent-ink",
};

export function Tag({
  label,
  onRemove,
  variant = "default",
  className = "",
}: TagProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-sm px-2 py-0.5 text-xs font-medium",
        variantClasses[variant],
        className,
      )}
    >
      {label}
      {onRemove && (
        <button
          type="button"
          aria-label={`Xoá ${label}`}
          onClick={onRemove}
          className="inline-flex items-center rounded-sm hover:opacity-70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <X aria-hidden="true" strokeWidth={1.5} className="size-3" />
        </button>
      )}
    </span>
  );
}
