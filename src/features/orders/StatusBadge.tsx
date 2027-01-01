"use client";

import React, { useRef } from "react";
import { ChevronDown } from "lucide-react";
import { Badge, type BadgeProps } from "@/components/ui/badge";
import { Menu, MenuItem } from "@/components/ui/menu";
import type { OrderNextStatus } from "./types";

type Variant = NonNullable<BadgeProps["variant"]>;

/**
 * Colour of each status code (ASSUMPTION A-3, technical-design §26.5; 54 and 55 are CONFIRMED).
 * The name is always written, so colour is never the only signal. Statuses not listed, including
 * a code that a later phase adds, read as "default".
 */
const VARIANT_BY_CODE: Record<number, Variant> = {
  54: "success",
  60: "success",
  55: "warning",
  57: "warning",
  73: "warning",
  56: "info",
  42: "info",
  40: "info",
  43: "info",
  59: "info",
  68: "error",
  61: "error",
  63: "default",
  64: "default",
  58: "default",
  71: "default",
  74: "default",
  72: "default",
};

export function statusVariant(code: number | string): Variant {
  return VARIANT_BY_CODE[Number(code)] ?? "default";
}

export interface StatusBadgeProps {
  /** ADR-022 status code. */
  status: number | string;
  /** The status name as the list response gives it. */
  name: string;
  /** The order ID shown in the row; it names the chevron for a screen reader. */
  orderNumber: number | string;
  /** `nextStatuses` of the order: the menu draws exactly these, in this order (ADR-039). */
  nextStatuses: readonly OrderNextStatus[];
  /** An entry of the menu was chosen. Nothing changes until the dialog is confirmed. */
  onSelect: (next: OrderNextStatus) => void;
}

const CHEVRON_CLASS =
  "inline-flex items-center rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed";

/**
 * The status cell content: a badge with the status name and a chevron that opens the status menu
 * (BR-124, AC-023-78). With no next status the chevron is a disabled button (AC-023-79).
 */
export function StatusBadge({ status, name, orderNumber, nextStatuses, onSelect }: StatusBadgeProps) {
  const chevronRef = useRef<HTMLButtonElement>(null);
  const label = `Đổi trạng thái đơn hàng ${String(orderNumber)}`;

  /**
   * The chevron takes the focus before the dialog opens, so the dialog records it as the control to return
   * to. Left on the chosen item, it would record an element that is removed when the menu finishes closing.
   */
  function select(next: OrderNextStatus) {
    chevronRef.current?.focus();
    onSelect(next);
  }
  const icon = <ChevronDown aria-hidden="true" strokeWidth={1.5} className="size-3.5" />;
  return (
    <Badge variant={statusVariant(status)}>
      {name}
      {nextStatuses.length === 0 ? (
        <button type="button" disabled aria-label={label} className={CHEVRON_CLASS}>
          {icon}
        </button>
      ) : (
        <Menu
          panelClassName="w-48"
          trigger={(props) => (
            <button {...props} ref={chevronRef} aria-label={label} className={`${CHEVRON_CLASS} cursor-pointer`}>
              {icon}
            </button>
          )}
        >
          {nextStatuses.map((next) => (
            <MenuItem key={String(next.status)} onClick={() => select(next)}>
              {next.statusName}
            </MenuItem>
          ))}
        </Menu>
      )}
    </Badge>
  );
}
