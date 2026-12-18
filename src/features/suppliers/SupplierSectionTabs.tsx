import React from "react";
import Link from "next/link";

const TABS = [
  { href: "/products/suppliers", label: "Nhà cung cấp" },
  { href: "/products/supplier-products", label: "Sản phẩm nhà cung cấp" },
];

/** Two route-based tabs of the "Nhà cung cấp" section (technical-design §20.4). */
export function SupplierSectionTabs({
  active,
}: {
  active: "suppliers" | "supplier-products";
}) {
  return (
    <nav aria-label="Nhà cung cấp" className="flex border-b border-gray-200">
      {TABS.map((tab, i) => {
        const isActive = (i === 0) === (active === "suppliers");
        return (
          <Link
            key={tab.href}
            href={tab.href}
            aria-current={isActive ? "page" : undefined}
            className={[
              "border-b-2 px-4 py-2 text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500",
              isActive
                ? "border-primary-600 text-primary-700"
                : "border-transparent text-gray-600 hover:text-gray-900",
            ].join(" ")}
          >
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}
