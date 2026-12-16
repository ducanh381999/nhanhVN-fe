"use client";

import React, { useId } from "react";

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
  sm: "h-3 w-3 translate-x-0.5",
  md: "h-3.5 w-3.5 translate-x-0.5",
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
      className={[
        "inline-flex items-center gap-2 select-none",
        disabled
          ? "cursor-not-allowed opacity-50"
          : "cursor-pointer",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
    >
      {/* visually hidden native checkbox — keeps keyboard/screen-reader support */}
      <input
        id={id}
        type="checkbox"
        role="switch"
        aria-checked={checked}
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
        className="sr-only"
      />
      <span
        aria-hidden="true"
        className={[
          "relative inline-flex shrink-0 items-center rounded-full transition-colors",
          trackSize[size],
          checked ? "bg-primary-600" : "bg-gray-300",
        ].join(" ")}
      >
        <span
          className={[
            "inline-block rounded-full bg-white shadow transition-transform",
            thumbSize[size],
            checked ? thumbCheckedOffset[size] : "",
          ].join(" ")}
        />
      </span>
      {label && <span className="text-sm text-gray-700">{label}</span>}
    </label>
  );
}
