"use client";

/**
 * StatusSelect: the Trạng thái quick filter (BR-115, AC-023-21). A native `<select>` with the 18
 * statuses of EP-027 in lifecycle order under their 7 group labels. `components/ui/select` draws a
 * flat option list and has no groups (technical-design §26.5), so this one is local to the module
 * and is styled like it.
 */
import React from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";
import type { OrderStatusItem } from "./types";

/** The classes of `components/ui/select` at its default size, for a native select of this module. */
const SELECT_CLASSES =
  "h-row w-full appearance-none rounded-control border border-line-strong bg-surface-card px-3 pr-8 text-base text-text " +
  "outline-none transition-colors duration-(--dur-hover) ease-ui focus:border-ring focus:ring-1 focus:ring-ring " +
  "disabled:cursor-not-allowed disabled:bg-surface-raised disabled:text-text-3";

/** A native select with the chevron of `Select`; `title` is kept on the select itself so a disabled one still shows its hint. */
export function NativeSelect({ className, children, ...rest }: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <div className="relative inline-flex w-full">
      <select {...rest} className={cn(SELECT_CLASSES, className)}>
        {children}
      </select>
      <ChevronDown
        aria-hidden="true"
        strokeWidth={1.5}
        className="pointer-events-none absolute right-2 top-1/2 size-4 -translate-y-1/2 text-text-3"
      />
    </div>
  );
}

export interface StatusGroupItems {
  key: string;
  name: string;
  items: OrderStatusItem[];
}

/** Groups in the order they first appear; the statuses keep the order of the answer (ADR-022 lifecycle). */
export function groupStatuses(items: readonly OrderStatusItem[]): StatusGroupItems[] {
  const groups = new Map<string, StatusGroupItems>();
  for (const item of items) {
    const found = groups.get(item.group);
    if (found) found.items.push(item);
    else groups.set(item.group, { key: item.group, name: item.groupName, items: [item] });
  }
  return [...groups.values()];
}

export interface StatusSelectProps {
  id: string;
  /** A status code as text; "" = all statuses. */
  value: string;
  onChange: (value: string) => void;
  /** State of the request of the 18 statuses (EP-027). The select is usable only on "success". */
  load: "loading" | "success" | "error";
  items: readonly OrderStatusItem[];
  "aria-describedby"?: string;
}

export function StatusSelect({ id, value, onChange, load, items, "aria-describedby": describedBy }: StatusSelectProps) {
  if (load !== "success") {
    return (
      <NativeSelect id={id} value="" disabled aria-describedby={describedBy} onChange={() => {}}>
        <option value="">{load === "loading" ? "Đang tải…" : "Không tải được"}</option>
      </NativeSelect>
    );
  }
  return (
    <NativeSelect id={id} value={value} aria-describedby={describedBy} onChange={(e) => onChange(e.target.value)}>
      <option value="">Tất cả trạng thái</option>
      {groupStatuses(items).map((group) => (
        <optgroup key={group.key} label={group.name}>
          {group.items.map((item) => (
            <option key={String(item.code)} value={String(item.code)}>
              {item.name}
            </option>
          ))}
        </optgroup>
      ))}
    </NativeSelect>
  );
}
