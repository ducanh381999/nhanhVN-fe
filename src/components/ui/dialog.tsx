"use client";

import React, { useEffect, useId, useRef } from "react";

export interface DialogProps {
  title: string;
  /** Called on Escape. Not called while `dismissable` is false (for example while saving). */
  onClose: () => void;
  dismissable?: boolean;
  children: React.ReactNode;
}

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * Modal dialog: focus moves in on open, Tab / Shift+Tab stay inside, Escape closes,
 * and focus returns to the opener on unmount.
 */
export function Dialog({ title, onClose, dismissable = true, children }: DialogProps) {
  const titleId = useId();
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    ref.current?.focus();
    return () => opener?.focus?.();
  }, []);

  function onKeyDown(e: React.KeyboardEvent<HTMLDivElement>) {
    if (e.key === "Escape") {
      if (dismissable) onClose();
      return;
    }
    if (e.key !== "Tab") return;
    const panel = ref.current;
    if (!panel) return;
    const items = Array.from(panel.querySelectorAll<HTMLElement>(FOCUSABLE));
    if (items.length === 0) {
      e.preventDefault();
      return;
    }
    const first = items[0];
    const last = items[items.length - 1];
    const active = document.activeElement;
    if (e.shiftKey && (active === first || active === panel)) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && active === last) {
      e.preventDefault();
      first.focus();
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        onKeyDown={onKeyDown}
        className="w-full max-w-sm rounded bg-white p-5 shadow-lg outline-none"
      >
        <h3 id={titleId} className="text-base font-semibold text-gray-900">
          {title}
        </h3>
        {children}
      </div>
    </div>
  );
}
