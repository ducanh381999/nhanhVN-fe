"use client";

import React, { createContext, useContext, useEffect, useRef, useState } from "react";

interface MenuContextValue {
  /** Close the menu and return focus to the trigger. */
  close: () => void;
}
const MenuContext = createContext<MenuContextValue | null>(null);

export interface MenuTriggerProps {
  ref: React.RefObject<HTMLButtonElement | null>;
  type: "button";
  "aria-haspopup": "menu";
  "aria-expanded": boolean;
  onClick: () => void;
  onKeyDown: (e: React.KeyboardEvent<HTMLButtonElement>) => void;
}

export interface MenuProps {
  /** Renders the trigger; spread the given props onto a button element. */
  trigger: (props: MenuTriggerProps) => React.ReactNode;
  /** Width and other classes of the popup panel. */
  panelClassName?: string;
  children: React.ReactNode;
}

const ITEM_SELECTOR = '[role="menuitem"]:not([disabled]):not([aria-disabled="true"])';

/**
 * Popup action menu. Arrow Up/Down, Home and End move between items, Escape closes and
 * returns focus to the trigger, Tab closes, an outside click closes. Opening with the
 * keyboard (Enter, Space, Arrow Down) focuses the first enabled item.
 */
export function Menu({ trigger, panelClassName = "w-44", children }: MenuProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function onDoc(e: MouseEvent) {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, [open]);

  // Move focus into the panel on open: the first enabled item, else the panel itself.
  useEffect(() => {
    if (!open) return;
    const first = panelRef.current?.querySelector<HTMLElement>(ITEM_SELECTOR);
    (first ?? panelRef.current)?.focus();
  }, [open]);

  function close() {
    setOpen(false);
    triggerRef.current?.focus();
  }

  function onPanelKeyDown(e: React.KeyboardEvent<HTMLDivElement>) {
    const items = Array.from(panelRef.current?.querySelectorAll<HTMLElement>(ITEM_SELECTOR) ?? []);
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
      case "Escape":
        e.preventDefault();
        close();
        return;
      case "Tab":
        setOpen(false);
        return;
      default:
        return;
    }
    e.preventDefault();
    next?.focus();
  }

  const triggerProps: MenuTriggerProps = {
    ref: triggerRef,
    type: "button",
    "aria-haspopup": "menu",
    "aria-expanded": open,
    onClick: () => setOpen((o) => !o),
    onKeyDown: (e) => {
      if (e.key === "Escape") setOpen(false);
      else if (e.key === "ArrowDown" && !open) {
        e.preventDefault();
        setOpen(true);
      }
    },
  };

  return (
    <MenuContext.Provider value={{ close }}>
      <div ref={rootRef} className="relative inline-block text-left">
        {trigger(triggerProps)}
        {open && (
          <div
            ref={panelRef}
            role="menu"
            tabIndex={-1}
            onKeyDown={onPanelKeyDown}
            className={`absolute right-0 z-20 mt-1 rounded border border-gray-200 bg-white py-1 shadow-md outline-none ${panelClassName}`}
          >
            {children}
          </div>
        )}
      </div>
    </MenuContext.Provider>
  );
}

const ITEM_CLASS =
  "block w-full px-3 py-2 text-left text-sm hover:bg-gray-100 focus-visible:bg-gray-100 focus-visible:outline-none disabled:cursor-not-allowed disabled:text-gray-400 disabled:hover:bg-transparent";

export interface MenuItemProps extends Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, "role" | "type"> {
  className?: string;
}

/** Menu action. Closes the menu (focus back to the trigger) before running onClick. */
export function MenuItem({ onClick, className = "", ...rest }: MenuItemProps) {
  const ctx = useContext(MenuContext);
  if (!ctx) throw new Error("MenuItem must be used within Menu");
  return (
    <button
      {...rest}
      type="button"
      role="menuitem"
      tabIndex={-1}
      className={`${ITEM_CLASS} ${className || "text-gray-800"}`}
      onClick={(e) => {
        ctx.close();
        onClick?.(e);
      }}
    />
  );
}

/** Classes for a link used as a menu item: add role="menuitem" and tabIndex={-1} to it. */
export const MENU_ITEM_CLASS = `${ITEM_CLASS} text-gray-800`;
