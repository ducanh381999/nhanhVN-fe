"use client";

import React from "react";

export interface StoreSelectorProps {
  value: string;
  onChange: (value: string) => void;
  className?: string;
}

/** Hardcoded POC store list — Q3 confirmed PO decision (three-entity). */
const STORE_OPTIONS = [
  { value: "all", label: "Tất cả cửa hàng" },
  { value: "nhanhn", label: "nhanhVN" },
  { value: "matbao", label: "Mắt Bão" },
  { value: "tayson", label: "Tây Sơn" },
] as const;

export function StoreSelector({
  value,
  onChange,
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
        aria-label="Chọn cửa hàng"
        className={[
          "w-48 appearance-none rounded border border-gray-300 bg-white",
          "py-1.5 pl-2 pr-7 text-sm text-gray-700",
          "focus:border-primary-500 focus:outline-none focus:ring-1 focus:ring-primary-500",
        ].join(" ")}
      >
        {STORE_OPTIONS.map((opt) => (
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
