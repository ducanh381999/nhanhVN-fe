"use client";

import React from "react";
import Link from "next/link";

export interface NavItem {
  icon: React.ReactNode;
  label: string;
  href: string;
  active?: boolean;
}

export interface SidebarProps {
  items?: NavItem[];
  collapsed?: boolean;
  className?: string;
}

/** Default nav items — placeholder labels per handoff spec. */
const DEFAULT_ITEMS: NavItem[] = [
  { icon: "⊞", label: "Tổng quan", href: "/" },
  { icon: "📋", label: "Đơn hàng", href: "/orders" },
  { icon: "📦", label: "Sản phẩm", href: "/products" },
  { icon: "🏭", label: "Kho", href: "/warehouse" },
  { icon: "👤", label: "Khách hàng", href: "/customers" },
  { icon: "📊", label: "Báo cáo", href: "/reports" },
  { icon: "⚙️", label: "Cài đặt", href: "/settings" },
];

export function Sidebar({
  items = DEFAULT_ITEMS,
  collapsed = false,
  className = "",
}: SidebarProps) {
  return (
    <aside
      aria-label="Điều hướng chính"
      className={[
        "flex h-full flex-col border-r border-gray-200 bg-white transition-all",
        collapsed ? "w-16" : "w-64",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
    >
      {/* Logo area */}
      <div
        className={[
          "flex h-14 shrink-0 items-center border-b border-gray-200 px-4",
          collapsed ? "justify-center" : "",
        ].join(" ")}
      >
        {collapsed ? (
          <span
            aria-label="nhanhVN"
            className="text-lg font-bold text-primary-600"
          >
            N
          </span>
        ) : (
          <span className="text-base font-bold text-primary-600">nhanhVN</span>
        )}
      </div>

      {/* Nav items */}
      <nav className="flex-1 overflow-y-auto py-2">
        <ul role="list" className="space-y-0.5 px-2">
          {items.map((item) => (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={item.active ? "page" : undefined}
                className={[
                  "flex items-center gap-3 rounded-md px-2 py-2 text-sm font-medium transition-colors",
                  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500",
                  item.active
                    ? "bg-primary-50 text-primary-700"
                    : "text-gray-600 hover:bg-gray-100 hover:text-gray-900",
                  collapsed ? "justify-center" : "",
                ]
                  .filter(Boolean)
                  .join(" ")}
              >
                <span aria-hidden={!collapsed} className="shrink-0 text-base">
                  {item.icon}
                </span>
                {!collapsed && <span>{item.label}</span>}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </aside>
  );
}
