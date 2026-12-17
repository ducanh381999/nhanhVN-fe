"use client";

import React from "react";

export interface StoreSelectorOption {
  value: string;
  label: string;
}

export interface StoreSelectorProps {
  value: string;
  options: StoreSelectorOption[];
  onChange: (v: string) => void;
  disabled?: boolean;
  className?: string;
}

export function StoreSelector({
  value,
  options,
  onChange,
  disabled = false,
  className = "",
}: StoreSelectorProps) {
  return (
    <div
      className={[
        "relative inline-flex items-center gap-1.5",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
    >
      <span aria-hidden="true" className="text-gray-400 text-sm">
        🏪
      </span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        disabled={disabled}
        aria-label="Chọn cửa hàng"
        className={[
          "w-48 appearance-none rounded border border-gray-300 bg-white",
          "py-1.5 pl-2 pr-7 text-sm text-gray-700",
          "focus:border-primary-500 focus:outline-none focus:ring-1 focus:ring-primary-500",
          "disabled:bg-gray-50 disabled:text-gray-400 disabled:cursor-not-allowed",
        ].join(" ")}
      >
        {options.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>
      <span
        aria-hidden="true"
        className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 text-xs"
      >
        ▾
      </span>
    </div>
  );
}
