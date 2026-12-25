"use client";

import React from "react";
import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from "lucide-react";
import { buttonClasses } from "@/components/ui/button";

export interface RangePaginationProps {
  page: number;
  pageSize: number;
  totalCount: number;
  onPageChange: (page: number) => void;
}

const fmt = new Intl.NumberFormat("vi-VN");

/** "1 - 50 / 1.604" counter with first/previous/next/last buttons. */
export function RangePagination({
  page,
  pageSize,
  totalCount,
  onPageChange,
}: RangePaginationProps) {
  const lastPage = Math.max(1, Math.ceil(totalCount / pageSize));
  const empty = totalCount === 0;
  const from = empty ? 0 : (page - 1) * pageSize + 1;
  const to = empty ? 0 : Math.min(page * pageSize, totalCount);
  const atFirst = empty || page <= 1;
  const atLast = empty || page >= lastPage;

  // Same look as the shared secondary small Button; the icons carry no text, the aria-label names the control.
  const btn = buttonClasses("secondary", "sm", "min-w-8 px-2");
  const icon = "size-4";

  return (
    <div className="flex items-center justify-end gap-1" role="group" aria-label="Phân trang">
      <span className="mr-2 font-mono text-sm tabular-nums text-text-2" aria-live="polite">
        {empty ? "0 / 0" : `${fmt.format(from)} - ${fmt.format(to)} / ${fmt.format(totalCount)}`}
      </span>
      <button type="button" className={btn} aria-label="Trang đầu" disabled={atFirst} onClick={() => onPageChange(1)}>
        <ChevronsLeft aria-hidden="true" strokeWidth={1.5} className={icon} />
      </button>
      <button type="button" className={btn} aria-label="Trang trước" disabled={atFirst} onClick={() => onPageChange(page - 1)}>
        <ChevronLeft aria-hidden="true" strokeWidth={1.5} className={icon} />
      </button>
      <button type="button" className={btn} aria-label="Trang sau" disabled={atLast} onClick={() => onPageChange(page + 1)}>
        <ChevronRight aria-hidden="true" strokeWidth={1.5} className={icon} />
      </button>
      <button type="button" className={btn} aria-label="Trang cuối" disabled={atLast} onClick={() => onPageChange(lastPage)}>
        <ChevronsRight aria-hidden="true" strokeWidth={1.5} className={icon} />
      </button>
    </div>
  );
}
