import React from "react";
import Link from "next/link";
import { cn } from "@/lib/utils";

const TABS = [
  { href: "/products/suppliers", label: "Nhà cung cấp" },
  { href: "/products/supplier-products", label: "Sản phẩm nhà cung cấp" },
];

// Same strip as the product and customer tabs: the accent underline marks the open tab, it overlaps
// the strip's own border (-mb-px), and the ring is inset so neither is clipped (VS-01).
const TAB_BASE =
  "-mb-px whitespace-nowrap rounded-t-control border-b-2 px-4 py-2 text-base transition-colors duration-(--dur-hover) ease-ui " +
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring";
const TAB_ACTIVE = "border-accent font-medium text-text";
const TAB_IDLE = "border-transparent text-text-2 hover:text-text";

/** Two route-based tabs of the "Nhà cung cấp" section (technical-design §20.4). */
export function SupplierSectionTabs({
  active,
}: {
  active: "suppliers" | "supplier-products";
}) {
  return (
    <nav aria-label="Nhà cung cấp" className="flex flex-wrap border-b border-line">
      {TABS.map((tab, i) => {
        const isActive = (i === 0) === (active === "suppliers");
        return (
          <Link
            key={tab.href}
            href={tab.href}
            aria-current={isActive ? "page" : undefined}
            className={cn(TAB_BASE, isActive ? TAB_ACTIVE : TAB_IDLE)}
          >
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}
