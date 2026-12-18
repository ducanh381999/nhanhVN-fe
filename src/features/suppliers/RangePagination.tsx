"use client";

import React from "react";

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

  const btn =
    "h-8 min-w-8 rounded border border-gray-300 bg-white px-2 text-sm text-gray-700 hover:bg-gray-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 disabled:cursor-not-allowed disabled:opacity-50";

  return (
    <div className="flex items-center justify-end gap-1" role="group" aria-label="Phân trang">
      <span className="mr-2 text-sm tabular-nums text-gray-700" aria-live="polite">
        {empty ? "0 / 0" : `${fmt.format(from)} - ${fmt.format(to)} / ${fmt.format(totalCount)}`}
      </span>
      <button type="button" className={btn} aria-label="Trang đầu" disabled={atFirst} onClick={() => onPageChange(1)}>
        «
      </button>
      <button type="button" className={btn} aria-label="Trang trước" disabled={atFirst} onClick={() => onPageChange(page - 1)}>
        ‹
      </button>
      <button type="button" className={btn} aria-label="Trang sau" disabled={atLast} onClick={() => onPageChange(page + 1)}>
        ›
      </button>
      <button type="button" className={btn} aria-label="Trang cuối" disabled={atLast} onClick={() => onPageChange(lastPage)}>
        »
      </button>
    </div>
  );
}
