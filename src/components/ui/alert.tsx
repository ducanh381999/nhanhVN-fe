import React from "react";
import { CircleAlert, CircleCheck, TriangleAlert } from "lucide-react";
import { cn } from "@/lib/utils";

export type AlertVariant = "error" | "success" | "warning";

export interface AlertProps {
  variant?: AlertVariant;
  /** Optional bold first line; the message goes in `children`. */
  title?: string;
  children?: React.ReactNode;
  /** Optional action such as a retry button, shown after the message. */
  action?: React.ReactNode;
  className?: string;
}

const variantClasses: Record<AlertVariant, string> = {
  error: "border-danger/25 bg-danger-tint text-danger",
  success: "border-success/25 bg-success-tint text-success",
  warning: "border-warning/25 bg-warning-tint text-warning",
};

const icons = {
  error: CircleAlert,
  success: CircleCheck,
  warning: TriangleAlert,
} as const;

/**
 * Inline banner. An error is `role="alert"` (announced at once); success and warning are
 * `role="status"`. Colour always comes with an icon and words, never alone.
 */
export function Alert({ variant = "error", title, children, action, className }: AlertProps) {
  const Icon = icons[variant];
  return (
    <div
      role={variant === "error" ? "alert" : "status"}
      className={cn(
        "flex items-start gap-2 rounded-card border px-3 py-2 text-sm",
        variantClasses[variant],
        className,
      )}
    >
      <Icon aria-hidden="true" strokeWidth={1.5} className="mt-0.5 size-4 shrink-0" />
      <div className="min-w-0 flex-1">
        {title && <p className="font-medium">{title}</p>}
        {children && <div>{children}</div>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}
