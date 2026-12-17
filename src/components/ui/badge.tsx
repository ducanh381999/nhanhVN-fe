import React from "react";

export interface BadgeProps {
  variant?: "default" | "success" | "warning" | "error" | "info";
  dot?: boolean;
  size?: "sm" | "md";
  className?: string;
  "aria-label"?: string;
  children: React.ReactNode;
}

const variantClasses: Record<NonNullable<BadgeProps["variant"]>, string> = {
  default: "bg-gray-100 text-gray-700",
  success: "bg-success-100 text-success-700",
  warning: "bg-warning-100 text-warning-700",
  error: "bg-danger-100 text-danger-700",
  info: "bg-primary-100 text-primary-700",
};

const dotColors: Record<NonNullable<BadgeProps["variant"]>, string> = {
  default: "bg-gray-500",
  success: "bg-success-500",
  warning: "bg-warning-500",
  error: "bg-danger-500",
  info: "bg-primary-500",
};

const sizeClasses: Record<NonNullable<BadgeProps["size"]>, string> = {
  sm: "px-1.5 py-0.5 text-xs",
  md: "px-2 py-0.5 text-sm",
};

export function Badge({
  variant = "default",
  dot = false,
  size = "sm",
  className = "",
  "aria-label": ariaLabel,
  children,
}: BadgeProps) {
  return (
    <span
      aria-label={ariaLabel}
      className={[
        "inline-flex items-center gap-1 rounded-full font-medium",
        variantClasses[variant],
        sizeClasses[size],
        className,
      ]
        .filter(Boolean)
        .join(" ")}
    >
      {dot && (
        <span
          aria-hidden="true"
          className={["h-1.5 w-1.5 rounded-full", dotColors[variant]].join(" ")}
        />
      )}
      {children}
    </span>
  );
}
