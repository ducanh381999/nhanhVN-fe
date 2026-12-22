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
  const [returnFocusTo] = useState<HTMLElement | null>(() =>
    typeof document === "undefined" ? null : (document.activeElement as HTMLElement | null),
  );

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
          if (returnFocusTo?.isConnected) returnFocusTo.focus({ preventScroll: true });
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
