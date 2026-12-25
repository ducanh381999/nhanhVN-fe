"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronDown, ChevronRight, Plus } from "lucide-react";
import { buttonClasses } from "@/components/ui/button";
import { cn } from "@/lib/utils";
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
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

const ICON = "size-4 shrink-0 text-text-3";

/**
 * Dropdown panel at elevation 2 (hairline + --shadow-float). From 640 px it hangs under its
 * trigger; below that it spans the bar width (the trigger item is not positioned) so it can
 * never run past the viewport edge (F-2). Its layer is local to the bar, which itself sits
 * below the row-menu layer and the modal layer.
 */
const PANEL =
  "z-(--layer-dropdown) rounded-control border border-line bg-surface-card p-1 shadow-float";
const ROW =
  "flex h-row-compact w-full items-center justify-between gap-3 rounded-sm px-3 text-left text-base text-text-2 transition-colors duration-(--dur-hover) ease-ui hover:bg-surface-raised hover:text-text";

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
          className={cn(ROW, FOCUS_RING)}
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
        className={cn(ROW, FOCUS_RING)}
      >
        {child.label}
        <ChevronRight aria-hidden="true" strokeWidth={1.5} className={ICON} />
      </Link>
      {/* Below 640 px the flyout opens in the flow (indented); from 640 px beside its row. */}
      <ul
        role="list"
        className={cn(
          "hidden flex-col gap-0.5 pl-3 group-focus-within/sub:flex group-hover/sub:flex",
          "sm:absolute sm:left-full sm:top-0 sm:ml-1 sm:min-w-56 sm:pl-1",
          "sm:rounded-control sm:border sm:border-line sm:bg-surface-card sm:shadow-float",
          "sm:z-(--layer-dropdown)",
        )}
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
 * Quiet chrome: the active item is a raised surface with a hairline (design-direction
 * section 4), the open dropdown sits at elevation 2.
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
      className={cn(
        "relative z-(--layer-nav) shrink-0 border-b border-line bg-surface-chrome",
        className,
      )}
    >
      <nav ref={navRef} aria-label="Điều hướng chính" className="px-2 sm:px-4">
        <ul role="list" className="flex flex-wrap items-center gap-1 py-1">
          {items.map((item) => {
            const active = item.active ?? isItemActive(pathname, item);
            const open = openLabel === item.label;
            const triggerClass = cn(
              "inline-flex h-row-compact items-center gap-1 whitespace-nowrap rounded-control border px-3 text-base transition-colors duration-(--dur-hover) ease-ui",
              FOCUS_RING,
              active || open
                ? "border-line bg-surface-raised text-text"
                : "border-transparent text-text-2 hover:bg-surface-raised hover:text-text",
            );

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
                className="shrink-0 sm:relative"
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
                  <ChevronDown aria-hidden="true" strokeWidth={1.5} className={ICON} />
                </button>

                {open && (
                  <div
                    className={cn(
                      PANEL,
                      "absolute inset-x-2 top-full max-h-96 overflow-y-auto",
                      "sm:inset-x-auto sm:left-0 sm:max-h-none sm:min-w-56 sm:overflow-visible",
                    )}
                  >
                    <ul role="list" className="flex flex-col gap-0.5">
                      {item.children.map((child) => (
                        <ChildRow
                          key={child.href}
                          child={child}
                          onNavigate={close}
                        />
                      ))}
                    </ul>
                    {item.action && (
                      <div className="px-1 pb-1 pt-2">
                        <Link
                          href={item.action.href}
                          onClick={close}
                          className={buttonClasses("primary", "sm", "w-full")}
                        >
                          <Plus aria-hidden="true" strokeWidth={1.5} className="size-4" />
                          {item.action.label}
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
