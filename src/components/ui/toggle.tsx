"use client";

import React, { useId } from "react";
import { cn } from "@/lib/utils";

export interface ToggleProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  size?: "sm" | "md";
  disabled?: boolean;
  label?: string;
  className?: string;
}

const trackSize: Record<NonNullable<ToggleProps["size"]>, string> = {
  sm: "h-4 w-7",
  md: "h-5 w-9",
};

const thumbSize: Record<NonNullable<ToggleProps["size"]>, string> = {
  sm: "size-3 translate-x-0.5",
  md: "size-3.5 translate-x-0.5",
};

const thumbCheckedOffset: Record<NonNullable<ToggleProps["size"]>, string> = {
  sm: "translate-x-3.5",
  md: "translate-x-5",
};

export function Toggle({
  checked,
  onChange,
  size = "md",
  disabled = false,
  label,
  className = "",
}: ToggleProps) {
  const id = useId();

  return (
    <label
      htmlFor={id}
      className={cn(
        "inline-flex items-center gap-2 select-none",
        disabled ? "cursor-not-allowed opacity-50" : "cursor-pointer",
        className,
      )}
    >
      {/* visually hidden native checkbox — keeps keyboard/screen-reader support; `peer` carries its focus to the track */}
      <input
        id={id}
        type="checkbox"
        role="switch"
        aria-checked={checked}
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
        className="peer sr-only"
      />
      <span
        aria-hidden="true"
        className={cn(
          "relative inline-flex shrink-0 items-center rounded-full transition-colors duration-(--dur-hover) ease-ui",
          "peer-focus-visible:ring-2 peer-focus-visible:ring-ring peer-focus-visible:ring-offset-1",
          trackSize[size],
          checked ? "bg-accent" : "bg-line-strong",
        )}
      >
        <span
          className={cn(
            "inline-block rounded-full bg-surface-card shadow-sm transition-transform duration-(--dur-hover) ease-ui",
            thumbSize[size],
            checked && thumbCheckedOffset[size],
          )}
        />
      </span>
      {label && <span className="text-base text-text-2">{label}</span>}
    </label>
  );
}
