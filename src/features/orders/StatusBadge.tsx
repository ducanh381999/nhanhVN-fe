import React from "react";
import { ChevronDown } from "lucide-react";
import { Badge, type BadgeProps } from "@/components/ui/badge";

type Variant = NonNullable<BadgeProps["variant"]>;

const UNSUPPORTED = "Chưa hỗ trợ";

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
}

/**
 * The status cell content: a badge with the status name and a chevron. In O1 the chevron is a disabled
 * button titled "Chưa hỗ trợ" (BR-124, AC-023-68); O2 turns it into the status menu.
 */
export function StatusBadge({ status, name, orderNumber }: StatusBadgeProps) {
  return (
    <Badge variant={statusVariant(status)}>
      {name}
      <button
        type="button"
        disabled
        title={UNSUPPORTED}
        aria-label={`Đổi trạng thái đơn hàng ${String(orderNumber)}`}
        className="inline-flex items-center rounded-sm disabled:cursor-not-allowed"
      >
        <ChevronDown aria-hidden="true" strokeWidth={1.5} className="size-3.5" />
      </button>
    </Badge>
  );
}
