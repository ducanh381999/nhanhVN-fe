"use client";

import React, { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "./primitives/dropdown-menu";

/**
 * Props to spread onto the trigger button. Radix adds the ref, aria-haspopup,
 * aria-expanded and the open/close handlers to the same element.
 */
export interface MenuTriggerProps {
  type: "button";
}

export interface MenuProps {
  /** Renders the trigger; spread the given props onto a button element. */
  trigger: (props: MenuTriggerProps) => React.ReactNode;
  /** Width and other classes of the popup panel. */
  panelClassName?: string;
  children: React.ReactNode;
}

const ITEM_SELECTOR = '[role="menuitem"]:not([data-disabled]):not([aria-disabled="true"])';

/**
 * Popup action menu on Radix: rendered in a portal and placed away from the viewport
 * edges. Arrow Up/Down, Home and End move between items, Escape closes and returns focus
 * to the trigger, Tab closes, an outside click closes. Opening with the keyboard (Enter,
 * Space, Arrow Down) focuses the first enabled item.
 */
export function Menu({ trigger, panelClassName = "w-44", children }: MenuProps) {
  const [open, setOpen] = useState(false);
  // Set by the ref callback once the panel is mounted; the effect below then moves focus.
  const [panel, setPanel] = useState<HTMLDivElement | null>(null);
  const wrapperRef = useRef<HTMLDivElement>(null);
  // Inside a modal dialog the page behind (body) is inert, so the panel is portaled into
  // that dialog instead of body; otherwise into body.
  const [container, setContainer] = useState<HTMLElement | null>(null);

  function onOpenChange(next: boolean) {
    if (next) setContainer(wrapperRef.current?.closest<HTMLElement>('[role="dialog"]') ?? null);
    setOpen(next);
  }

  // Radix 2.3.1 offers no open-focus prop on the menu content, so keep the existing
  // behaviour here: opening (mouse or keyboard) focuses the first enabled item, else the panel.
  useEffect(() => {
    if (!panel) return;
    const first = panel.querySelector<HTMLElement>(ITEM_SELECTOR);
    (first ?? panel).focus({ preventScroll: true });
  }, [panel]);

  // Links used as items (role="menuitem" on a Link) are not Radix items, so Radix does not
  // move focus to them. When any exist, handle the navigation keys over all menu items.
  function onKeyDownCapture(e: React.KeyboardEvent<HTMLDivElement>) {
    const panel = e.currentTarget;
    if (!panel.querySelector('[role="menuitem"]:not([data-radix-collection-item])')) return;
    const items = Array.from(panel.querySelectorAll<HTMLElement>(ITEM_SELECTOR));
    if (items.length === 0) return;
    const index = items.indexOf(document.activeElement as HTMLElement);
    let next: HTMLElement | undefined;
    switch (e.key) {
      case "ArrowDown":
        next = items[(index + 1) % items.length];
        break;
      case "ArrowUp":
        next = items[(index <= 0 ? items.length : index) - 1];
        break;
      case "Home":
        next = items[0];
        break;
      case "End":
        next = items[items.length - 1];
        break;
      default:
        return;
    }
    e.preventDefault();
    e.stopPropagation();
    next?.focus();
  }

  return (
    <DropdownMenu open={open} onOpenChange={onOpenChange} modal={false}>
      <div ref={wrapperRef} className="relative inline-block text-left">
        <DropdownMenuTrigger asChild>{trigger({ type: "button" })}</DropdownMenuTrigger>
      </div>
      <DropdownMenuContent
        ref={setPanel}
        container={container}
        align="end"
        loop
        onKeyDownCapture={onKeyDownCapture}
        onKeyDown={(e) => {
          if (e.key === "Tab") setOpen(false);
        }}
        // Stacking comes from the primitive (--layer-menu: above the nav bar, below modals; F-164).
        className={cn(
          "rounded-control border border-line bg-surface-card p-1 shadow-float",
          "data-[state=open]:animate-menu-in data-[state=closed]:animate-menu-out",
          panelClassName,
        )}
      >
        {children}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

const ITEM_CLASS =
  "block w-full cursor-pointer rounded-sm px-3 py-1.5 text-left text-base text-text hover:bg-surface-raised focus-visible:bg-surface-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring data-[disabled]:cursor-not-allowed data-[disabled]:text-text-3 data-[disabled]:hover:bg-transparent data-[highlighted]:bg-surface-raised";

export interface MenuItemProps
  extends Omit<React.ComponentPropsWithoutRef<typeof DropdownMenuItem>, "asChild" | "role"> {
  className?: string;
}

/** Menu action. Runs onClick, then Radix closes the menu and returns focus to the trigger. */
export function MenuItem({ className = "", children, disabled, ...rest }: MenuItemProps) {
  // A real <button disabled> keeps the native disabled state (toBeDisabled, no clicks).
  return (
    <DropdownMenuItem
      {...rest}
      asChild
      disabled={disabled}
      className={cn(ITEM_CLASS, className)}
    >
      <button type="button" disabled={disabled}>
        {children}
      </button>
    </DropdownMenuItem>
  );
}

/** Classes for a link used as a menu item: add role="menuitem" and tabIndex={-1} to it. */
export const MENU_ITEM_CLASS = ITEM_CLASS;
