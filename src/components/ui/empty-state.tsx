import React from "react";
import { cn } from "@/lib/utils";

export interface EmptyStateProps {
  /** A 20px line icon (lucide, `className="size-5"`); rendered muted and hidden from assistive tech. */
  icon?: React.ReactNode;
  title: string;
  description?: string;
  actions?: React.ReactNode[];
  className?: string;
}

export function EmptyState({
  icon,
  title,
  description,
  actions,
  className = "",
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center gap-3 py-12 text-center",
        className,
      )}
    >
      {icon && (
        <span aria-hidden="true" className="flex size-5 items-center justify-center text-text-3">
          {icon}
        </span>
      )}
      <p className="text-base font-medium text-text">{title}</p>
      {description && (
        <p className="max-w-sm text-sm text-text-2">{description}</p>
      )}
      {actions && actions.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-2">
          {actions.map((action, i) => (
            <React.Fragment key={i}>{action}</React.Fragment>
          ))}
        </div>
      )}
    </div>
  );
}
