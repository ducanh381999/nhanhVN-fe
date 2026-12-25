import React from "react";
import { cn } from "@/lib/utils";

/**
 * Table family: plain semantic elements with token classes (design-direction section 4).
 * Rows are 36 high (32 with `compact`), headers are 13px muted sentence case, figures use
 * `numeric` (right-aligned, mono, tabular) and codes use `code` (mono, tabular).
 * Cell content, sorting and selection behaviour stay with the screen.
 */

export interface TableProps extends React.TableHTMLAttributes<HTMLTableElement> {
  /**
   * Name of the scroll container: the wording of the table's caption. The container is a focusable
   * region, so a keyboard user can scroll a wide table (axe scrollable-region-focusable).
   */
  label: string;
  /** 32px rows instead of 36px. */
  compact?: boolean;
  /** Classes of the scroll container around the table (wide tables scroll inside it). */
  containerClassName?: string;
}

export function Table({ label, compact = false, containerClassName, className, ...rest }: TableProps) {
  return (
    <div
      role="region"
      tabIndex={0}
      aria-label={label}
      className={cn(
        // `relative`: sr-only text inside an overflow container is clipped only when the container
        // is its containing block; without it the hidden text can widen the page (PR-19, BUG-022).
        "relative overflow-x-auto rounded-card border border-line bg-surface-card",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        containerClassName,
      )}
    >
      <table
        data-compact={compact ? "true" : undefined}
        className={cn("group/table w-full text-sm text-text", className)}
        {...rest}
      />
    </div>
  );
}

export function THead({ className, ...rest }: React.HTMLAttributes<HTMLTableSectionElement>) {
  return <thead className={cn(className)} {...rest} />;
}

export function TBody({ className, ...rest }: React.HTMLAttributes<HTMLTableSectionElement>) {
  return <tbody className={cn(className)} {...rest} />;
}

export interface TrProps extends React.HTMLAttributes<HTMLTableRowElement> {
  /** Selected row: accent-subtle tint and a 2px accent bar at the row start. */
  selected?: boolean;
}

export function Tr({ selected = false, className, ...rest }: TrProps) {
  return (
    <tr
      data-selected={selected ? "true" : undefined}
      className={cn(
        "h-row border-b border-line last:border-b-0 hover:bg-surface-raised group-data-[compact=true]/table:h-row-compact",
        "data-[selected=true]:bg-accent-subtle",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
        className,
      )}
      {...rest}
    />
  );
}

export interface CellProps {
  /** Figures (quantity, money, percent): right-aligned, mono, tabular. */
  numeric?: boolean;
}

export function Th({
  numeric = false,
  scope = "col",
  className,
  ...rest
}: React.ThHTMLAttributes<HTMLTableCellElement> & CellProps) {
  return (
    <th
      scope={scope}
      className={cn(
        "bg-surface-page px-3 text-sm font-medium text-text-3",
        numeric ? "text-right" : "text-left",
        className,
      )}
      {...rest}
    />
  );
}

export function Td({
  numeric = false,
  code = false,
  className,
  ...rest
}: React.TdHTMLAttributes<HTMLTableCellElement> & CellProps & {
  /** Codes (SKU, document number): mono and tabular, left-aligned. */
  code?: boolean;
}) {
  return (
    <td
      className={cn(
        "px-3",
        numeric && "text-right font-mono tabular-nums",
        code && !numeric && "font-mono tabular-nums",
        className,
      )}
      {...rest}
    />
  );
}
