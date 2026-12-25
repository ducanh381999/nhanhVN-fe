"use client";

import React from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";
import { Tooltip } from "@/components/ui/tooltip";

export interface StoreSelectorOption {
  value: string;
  label: string;
}

export interface StoreSelectorProps {
  value: string;
  options: StoreSelectorOption[];
  onChange: (v: string) => void;
  disabled?: boolean;
  /**
   * Optional hint shown as a tooltip on the select (for example when the store list failed to
   * load). The select is the only host-element child of the Tooltip, so it is the trigger and
   * the focused control carries aria-describedby (F-161).
   */
  hint?: string;
  className?: string;
}

export function StoreSelector({
  value,
  options,
  onChange,
  disabled = false,
  hint,
  className = "",
}: StoreSelectorProps) {
  const select = (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      disabled={disabled}
      aria-label="Chọn cửa hàng"
      className={cn(
        "h-row w-full min-w-0 appearance-none rounded-control border border-line-strong bg-surface-card",
        "pl-3 pr-8 text-base text-text outline-none transition-colors duration-(--dur-hover) ease-ui",
        "focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring",
        "disabled:cursor-not-allowed disabled:bg-surface-raised disabled:text-text-3",
      )}
    >
      {options.map((opt) => (
        <option key={opt.value} value={opt.value}>
          {opt.label}
        </option>
      ))}
    </select>
  );

  return (
    <div className={cn("relative inline-flex w-48 max-w-full items-center", className)}>
      {hint ? <Tooltip content={hint}>{select}</Tooltip> : select}
      <ChevronDown
        aria-hidden="true"
        strokeWidth={1.5}
        className="pointer-events-none absolute right-2 top-1/2 size-4 -translate-y-1/2 text-text-3"
      />
    </div>
  );
}
