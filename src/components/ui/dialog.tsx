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

const OVERLAY_CLASS =
  "bg-scrim data-[state=open]:animate-fade-in data-[state=closed]:animate-fade-out";

const DIALOG_CLASS =
  "left-1/2 top-1/2 w-full max-w-sm -translate-x-1/2 -translate-y-1/2 rounded-panel border border-line bg-surface-card p-5 shadow-modal " +
  "data-[state=open]:animate-dialog-in data-[state=closed]:animate-dialog-out";

/**
 * Shared modal surface of Dialog and Drawer (not a public component): the Radix behaviour
 * and the focus handling live here once, the position and look come from `contentClassName`.
 */
export function ModalSurface({
  title,
  onClose,
  dismissable = true,
  description,
  children,
  contentClassName,
}: DialogProps & { contentClassName: string }) {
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
        overlayClassName={OVERLAY_CLASS}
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
        className={contentClassName}
      >
        <DialogTitle asChild>
          <h3 className="text-lg font-medium text-text">{title}</h3>
        </DialogTitle>
        {description && (
          <DialogDescription className="mt-1 text-sm text-text-2">{description}</DialogDescription>
        )}
        {children}
      </DialogContent>
    </DialogRoot>
  );
}

/**
 * Modal dialog on Radix: rendered in a portal, the page behind is inert and does not
 * scroll, focus moves in on open, Tab / Shift+Tab stay inside, Escape closes, and focus
 * returns to the opener on unmount. A click outside never closes it.
 */
export function Dialog(props: DialogProps) {
  return <ModalSurface {...props} contentClassName={DIALOG_CLASS} />;
}
