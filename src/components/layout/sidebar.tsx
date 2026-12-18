"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  NAV_ITEMS,
  isItemActive,
  type NavChild,
  type NavItem,
} from "./nav-config";

export type { NavItem } from "./nav-config";

export interface SidebarProps {
  items?: NavItem[];
  className?: string;
}

const FOCUS_RING =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500";

function Chevron({ direction = "down" }: { direction?: "down" | "right" }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 12 12"
      className="h-3 w-3 shrink-0"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={direction === "down" ? "M3 4.5 6 7.5 9 4.5" : "M4.5 3 7.5 6 4.5 9"} />
    </svg>
  );
}

const PANEL =
  "z-50 min-w-56 rounded-lg border border-gray-200 bg-white py-1 shadow-lg";
const ROW =
  "flex w-full items-center justify-between gap-3 px-4 py-2 text-left text-sm text-gray-700 hover:bg-gray-100 hover:text-gray-900";

/** One dropdown row; rows with children open a flyout on hover/focus. */
function ChildRow({
  child,
  onNavigate,
}: {
  child: NavChild;
  onNavigate: () => void;
}) {
  const hasChildren = !!child.children?.length;

  if (!hasChildren) {
    return (
      <li>
        <Link
          href={child.href}
          onClick={onNavigate}
          className={[ROW, FOCUS_RING].join(" ")}
        >
          {child.label}
        </Link>
      </li>
    );
  }

  return (
    <li className="group/sub relative">
      <Link
        href={child.href}
        aria-haspopup="true"
        onClick={onNavigate}
        className={[ROW, FOCUS_RING].join(" ")}
      >
        {child.label}
        <Chevron direction="right" />
      </Link>
      <ul
        role="list"
        className={[
          PANEL,
          "absolute left-full top-0 ml-1 hidden group-focus-within/sub:block group-hover/sub:block",
        ].join(" ")}
      >
        {child.children!.map((grand) => (
          <ChildRow key={grand.href} child={grand} onNavigate={onNavigate} />
        ))}
      </ul>
    </li>
  );
}

/**
 * Main horizontal navigation, rendered below the TopBar (brand, store selector, user).
 * Items with children open a dropdown on hover, click or keyboard focus.
 * (Component keeps its historical name; it is no longer a vertical sidebar.)
 */
export function Sidebar({ items = NAV_ITEMS, className = "" }: SidebarProps) {
  const pathname = usePathname();
  const [openLabel, setOpenLabel] = useState<string | null>(null);
  const navRef = useRef<HTMLElement>(null);

  // Close on outside click or Escape.
  useEffect(() => {
    if (!openLabel) return;
    function onPointerDown(e: MouseEvent) {
      if (!navRef.current?.contains(e.target as Node)) setOpenLabel(null);
    }
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setOpenLabel(null);
    }
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [openLabel]);

  const close = () => setOpenLabel(null);

  return (
    <div
      className={[
        "relative z-40 shrink-0 border-b border-gray-200 bg-white",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
    >
      <nav ref={navRef} aria-label="Điều hướng chính" className="px-2">
        <ul role="list" className="flex flex-wrap items-center gap-1 py-1.5">
          {items.map((item) => {
            const active = item.active ?? isItemActive(pathname, item);
            const open = openLabel === item.label;
            const triggerClass = [
              "flex items-center gap-1 whitespace-nowrap rounded-md px-3 py-1.5 text-sm font-medium transition-colors",
              FOCUS_RING,
              active || open
                ? "bg-primary-50 text-primary-700"
                : "text-gray-700 hover:bg-gray-100 hover:text-gray-900",
            ].join(" ");

            if (!item.children?.length) {
              return (
                <li key={item.label} className="shrink-0">
                  <Link
                    href={item.href ?? "#"}
                    aria-current={active ? "page" : undefined}
                    onClick={close}
                    className={triggerClass}
                  >
                    {item.label}
                  </Link>
                </li>
              );
            }

            return (
              <li
                key={item.label}
                className="relative shrink-0"
                onMouseEnter={() => setOpenLabel(item.label)}
                onMouseLeave={() => setOpenLabel(null)}
              >
                <button
                  type="button"
                  aria-haspopup="true"
                  aria-expanded={open}
                  aria-current={active ? "page" : undefined}
                  onClick={() => setOpenLabel(open ? null : item.label)}
                  className={triggerClass}
                >
                  {item.label}
                  <Chevron />
                </button>

                {open && (
                  <div className={[PANEL, "absolute left-0 top-full"].join(" ")}>
                    <ul role="list">
                      {item.children.map((child) => (
                        <ChildRow
                          key={child.href}
                          child={child}
                          onNavigate={close}
                        />
                      ))}
                    </ul>
                    {item.action && (
                      <div className="px-3 pb-2 pt-1">
                        <Link
                          href={item.action.href}
                          onClick={close}
                          className={[
                            "block rounded-md bg-green-600 px-4 py-2 text-center text-sm font-medium text-white hover:bg-green-700",
                            FOCUS_RING,
                          ].join(" ")}
                        >
                          + {item.action.label}
                        </Link>
                      </div>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </nav>
    </div>
  );
}
