import React from "react";
import { cn } from "@/lib/utils";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "destructive";
export type ButtonSize = "sm" | "md" | "lg";

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  className?: string;
  /** React 19 passes ref as a prop; forwarded to the button through ...rest. */
  ref?: React.Ref<HTMLButtonElement>;
}

const baseClasses =
  "inline-flex items-center justify-center rounded-control font-medium transition-colors duration-(--dur-hover) ease-ui " +
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 " +
  "motion-safe:active:scale-98 disabled:cursor-not-allowed disabled:opacity-50";

const variantClasses: Record<ButtonVariant, string> = {
  primary: "bg-accent text-accent-text hover:bg-accent-hover",
  secondary:
    "border border-line-strong bg-surface-card text-text hover:bg-surface-raised",
  ghost: "bg-transparent text-text-2 hover:bg-surface-raised hover:text-text",
  destructive: "bg-danger text-white hover:bg-danger-hover",
};

const sizeClasses: Record<ButtonSize, string> = {
  sm: "h-row-compact px-3 text-sm gap-2",
  md: "h-row px-4 text-base gap-2",
  lg: "h-10 px-5 text-base gap-2",
};

/**
 * Class string of a button. Use it for a link or any element that must look like a Button
 * (one look for one element, AC-007-15): `<Link className={buttonClasses("primary")}>`.
 */
export function buttonClasses(
  variant: ButtonVariant = "primary",
  size: ButtonSize = "md",
  className?: string,
): string {
  return cn(baseClasses, variantClasses[variant], sizeClasses[size], className);
}

export function Button({
  variant = "primary",
  size = "md",
  loading = false,
  leftIcon,
  rightIcon,
  className = "",
  disabled,
  children,
  ...rest
}: ButtonProps) {
  // With a visible label the spinner is decoration, so the name stays the label only (F-173).
  const hasChildren = React.Children.toArray(children).length > 0;
  return (
    <button
      {...rest}
      disabled={disabled ?? loading}
      aria-busy={loading && hasChildren ? true : rest["aria-busy"]}
      className={buttonClasses(variant, size, className)}
    >
      {loading ? (
        <span
          {...(hasChildren ? { "aria-hidden": true } : { role: "status", "aria-label": "Đang xử lý" })}
          data-essential-motion
          className="inline-block size-4 animate-spin rounded-full border-2 border-current border-t-transparent"
        />
      ) : (
        leftIcon
      )}
      {children}
      {!loading && rightIcon}
    </button>
  );
}
