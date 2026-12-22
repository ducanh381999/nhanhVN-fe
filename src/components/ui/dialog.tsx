"use client";

import React, { useRef, useState } from "react";
import {
  Dialog as DialogRoot,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "./primitives/dialog";

export interface DialogProps {
  title: string;
  /** Called on Escape. Not called while `dismissable` is false (for example while saving). */
  onClose: () => void;
  dismissable?: boolean;
  /** Optional text linked to the dialog with aria-describedby. */
  description?: string;
  children: React.ReactNode;
}

/**
 * Modal dialog on Radix: rendered in a portal, the page behind is inert and does not
 * scroll, focus moves in on open, Tab / Shift+Tab stay inside, Escape closes, and focus
 * returns to the opener on unmount. A click outside never closes it.
 */
export function Dialog({ title, onClose, dismissable = true, description, children }: DialogProps) {
  const contentRef = useRef<HTMLDivElement>(null);
  // Radix returns focus only to its own Dialog.Trigger; this Dialog is opened by any control.
  const [opener] = useState<{ element: HTMLElement | null; menuTriggerId: string | null }>(() => {
    if (typeof document === "undefined") return { element: null, menuTriggerId: null };
    const element = document.activeElement as HTMLElement | null;
    // Opened from a menu item: that item unmounts when the menu closes. Radix labels the
    // menu with its trigger's id, so remember the trigger as the fallback target.
    const menuTriggerId = element?.closest('[role="menu"]')?.getAttribute("aria-labelledby") ?? null;
    return { element, menuTriggerId };
  });

  return (
    <DialogRoot open>
      <DialogContent
        ref={contentRef}
        overlayClassName="bg-black/40"
        // Without a description, tell Radix there is none (it warns otherwise).
        {...(description ? {} : { "aria-describedby": undefined })}
        onOpenAutoFocus={(e) => {
          // Keep the existing behaviour: the panel itself takes focus first.
          e.preventDefault();
          // The event is dispatched on the panel; fall back to the ref.
          ((e.currentTarget as HTMLElement | null) ?? contentRef.current)?.focus();
        }}
        onCloseAutoFocus={(e) => {
          e.preventDefault();
          const target = opener.element?.isConnected
            ? opener.element
            : opener.menuTriggerId
              ? document.getElementById(opener.menuTriggerId)
              : null;
          target?.focus({ preventScroll: true });
        }}
        onEscapeKeyDown={(e) => {
          e.preventDefault();
          if (dismissable) onClose();
        }}
        onPointerDownOutside={(e) => e.preventDefault()}
        onInteractOutside={(e) => e.preventDefault()}
        className="left-1/2 top-1/2 w-full max-w-sm -translate-x-1/2 -translate-y-1/2 rounded bg-white p-5 shadow-lg"
      >
        <DialogTitle asChild>
          <h3 className="text-base font-semibold text-gray-900">{title}</h3>
        </DialogTitle>
        {description && (
          <DialogDescription className="mt-1 text-sm text-gray-600">{description}</DialogDescription>
        )}
        {children}
      </DialogContent>
    </DialogRoot>
  );
}
