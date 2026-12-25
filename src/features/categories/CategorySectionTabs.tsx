import React from "react";
import Link from "next/link";
import { cn } from "@/lib/utils";

const TAB_BASE =
  "-mb-px whitespace-nowrap rounded-t-control border-b-2 px-4 py-2 text-base transition-colors duration-(--dur-hover) ease-ui " +
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring";
const TAB_ACTIVE = "border-accent font-medium text-text";

/** One tab only: "Danh mục nội bộ" is intentionally not rendered (AC-019-11). */
export function CategorySectionTabs() {
  return (
    <nav aria-label="Danh mục" className="flex flex-wrap border-b border-line">
      <Link href="/products/categories" aria-current="page" className={cn(TAB_BASE, TAB_ACTIVE)}>
        Danh mục sản phẩm
      </Link>
    </nav>
  );
}
