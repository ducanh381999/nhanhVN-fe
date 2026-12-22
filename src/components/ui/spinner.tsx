import React from "react";
import { cn } from "@/lib/utils";

export interface SpinnerProps {
  size?: "sm" | "md" | "lg";
  className?: string;
}

const sizeClasses: Record<NonNullable<SpinnerProps["size"]>, string> = {
  sm: "size-4 border-2",
  md: "size-6 border-2",
  lg: "size-8 border-4",
};

/** Loading indicator. Its rotation is essential motion and keeps running under reduced motion. */
export function Spinner({ size = "md", className = "" }: SpinnerProps) {
  return (
    <span
      role="status"
      aria-label="Đang tải"
      data-essential-motion
      className={cn(
        "inline-block animate-spin rounded-full border-line-strong border-t-accent",
        sizeClasses[size],
        className,
      )}
    />
  );
}
