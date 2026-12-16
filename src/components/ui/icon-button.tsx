"use client";

import React from "react";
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
    "bg-transparent text-gray-600 hover:bg-gray-100 hover:text-gray-900 focus-visible:ring-gray-400",
  outline:
    "border border-gray-300 bg-white text-gray-600 hover:bg-gray-50 hover:text-gray-900 focus-visible:ring-gray-400",
};

const sizeClasses: Record<NonNullable<IconButtonProps["size"]>, string> = {
  sm: "h-7 w-7",
  md: "h-8 w-8",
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
      className={[
        "inline-flex items-center justify-center rounded transition-colors",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-1",
        "disabled:cursor-not-allowed disabled:opacity-50",
        variantClasses[variant],
        sizeClasses[size],
        className,
      ]
        .filter(Boolean)
        .join(" ")}
    >
      {icon}
    </button>
  );

  if (tooltip) {
    return <Tooltip content={tooltip}>{btn}</Tooltip>;
  }

  return btn;
}
