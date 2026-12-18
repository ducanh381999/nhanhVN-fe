import React from "react";
import Link from "next/link";

/** One tab only: "Danh mục nội bộ" is intentionally not rendered (AC-019-11). */
export function CategorySectionTabs() {
  return (
    <nav aria-label="Danh mục" className="flex border-b border-gray-200">
      <Link
        href="/products/categories"
        aria-current="page"
        className="border-b-2 border-primary-600 px-4 py-2 text-sm font-medium text-primary-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500"
      >
        Danh mục sản phẩm
      </Link>
    </nav>
  );
}
