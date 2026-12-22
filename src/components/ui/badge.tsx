import React from "react";
import { cn } from "@/lib/utils";

export interface BadgeProps {
  variant?: "default" | "success" | "warning" | "error" | "info";
  dot?: boolean;
  size?: "sm" | "md";
  className?: string;
  children: React.ReactNode;
}

const variantClasses: Record<NonNullable<BadgeProps["variant"]>, string> = {
  default: "bg-surface-raised text-text-2",
  success: "bg-success-tint text-success",
  warning: "bg-warning-tint text-warning",
  error: "bg-danger-tint text-danger",
  info: "bg-accent-subtle text-accent-ink",
};

const dotColors: Record<NonNullable<BadgeProps["variant"]>, string> = {
  default: "bg-text-3",
  success: "bg-success",
  warning: "bg-warning",
  error: "bg-danger",
  info: "bg-accent",
};

const sizeClasses: Record<NonNullable<BadgeProps["size"]>, string> = {
  sm: "px-2 py-0.5 text-xs",
  md: "px-2 py-1 text-sm",
};

export function Badge({
  variant = "default",
  dot = false,
  size = "sm",
  className = "",
  children,
}: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-sm font-medium",
        variantClasses[variant],
        sizeClasses[size],
        className,
      )}
    >
      {dot && (
        <span
          aria-hidden="true"
          className={cn("size-2 rounded-full", dotColors[variant])}
        />
      )}
      {children}
    </span>
  );
}
