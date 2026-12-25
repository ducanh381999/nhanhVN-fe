"use client";

import React from "react";
import { cn } from "@/lib/utils";
import { Tooltip } from "./tooltip";

export interface IconButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  icon: React.ReactNode;
  size?: "sm" | "md";
  variant?: "ghost" | "outline";
  tooltip?: string;
  className?: string;
}

const variantClasses: Record<
  NonNullable<IconButtonProps["variant"]>,
  string
> = {
  ghost:
    "bg-transparent text-text-2 hover:bg-surface-raised hover:text-text",
  outline:
    "border border-line-strong bg-surface-card text-text-2 hover:bg-surface-raised hover:text-text",
};

const sizeClasses: Record<NonNullable<IconButtonProps["size"]>, string> = {
  sm: "size-7",
  md: "size-8",
};

export function IconButton({
  icon,
  size = "md",
  variant = "ghost",
  tooltip,
  className = "",
  ...rest
}: IconButtonProps) {
  const btn = (
    <button
      type="button"
      {...rest}
      className={cn(
        "inline-flex items-center justify-center rounded-control transition-colors duration-(--dur-hover) ease-ui",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1",
        "disabled:cursor-not-allowed disabled:opacity-50",
        variantClasses[variant],
        sizeClasses[size],
        className,
      )}
    >
      {icon}
    </button>
  );

  if (tooltip) {
    return <Tooltip content={tooltip}>{btn}</Tooltip>;
  }

  return btn;
}
