import React from "react";
import { Button } from "@/components/ui/button";

export interface PaginationProps {
  page: number;
  pageSize: number;
  totalCount: number;
  onPageChange: (page: number) => void;
  className?: string;
}

export function Pagination({
  page,
  pageSize,
  totalCount,
  onPageChange,
  className = "",
}: PaginationProps) {
  if (totalCount === 0) return null;

  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));

  return (
    <nav
      aria-label="Phân trang"
      className={["flex items-center gap-3 text-sm text-gray-700", className]
        .filter(Boolean)
        .join(" ")}
    >
      <Button
        variant="secondary"
        size="sm"
        disabled={page <= 1}
        onClick={() => onPageChange(page - 1)}
        aria-label="Trang trước"
      >
        Trước
      </Button>

      <span className="tabular-nums">
        Trang {page} / {totalPages}
      </span>

      <span className="text-gray-400">{totalCount} kết quả</span>

      <Button
        variant="secondary"
        size="sm"
        disabled={page >= totalPages}
        onClick={() => onPageChange(page + 1)}
        aria-label="Trang sau"
      >
        Sau
      </Button>
    </nav>
  );
}
