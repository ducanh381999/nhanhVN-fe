import React from "react";
import { cn } from "@/lib/utils";

/**
 * Loading placeholders at the real row height so nothing jumps when data arrives.
 * The soft pulse runs only under `motion-safe:` (P-6); with reduced motion the block is static.
 */

/** One block. Give it a size with `className` (for example `h-4 w-24`). */
export function Skeleton({ className }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn("block rounded-control bg-surface-raised motion-safe:animate-pulse", className)}
    />
  );
}

export interface SkeletonRowsProps {
  rows?: number;
  /** Accessible name of the status region. Existing wording of the app. */
  label?: string;
  className?: string;
}

/** A stack of row-height blocks for a list or panel, announced once as a status region. */
export function SkeletonRows({ rows = 5, label = "Đang tải", className }: SkeletonRowsProps) {
  return (
    <div role="status" aria-label={label} className={cn("flex flex-col gap-2", className)}>
      {Array.from({ length: rows }, (_, i) => (
        <Skeleton key={i} className="h-row w-full" />
      ))}
    </div>
  );
}

export interface SkeletonTableRowsProps {
  rows?: number;
  columns: number;
}

/** Placeholder `<tr>` rows for a Table body; the screen provides the status announcement. */
export function SkeletonTableRows({ rows = 5, columns }: SkeletonTableRowsProps) {
  return (
    <>
      {Array.from({ length: rows }, (_, r) => (
        <tr key={r} aria-hidden="true" className="h-row border-b border-line last:border-b-0">
          {Array.from({ length: columns }, (_, c) => (
            <td key={c} className="px-3">
              <Skeleton className="h-4 w-full" />
            </td>
          ))}
        </tr>
      ))}
    </>
  );
}
