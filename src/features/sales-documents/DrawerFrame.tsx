"use client";

/**
 * DrawerFrame: the modal surface shared by the list filter drawers (ADR-037 D-2, extracted from
 * FilterDrawer without a change of output). It owns what must be fixed once: the right-hand panel,
 * the Tab trap, focus returning to the control that opened it, the rule that an open option list
 * consumes the first Escape, the close button, the scrolling body and the footer slot. What goes
 * in the body and the footer, and what "Lọc" does, belongs to the caller.
 *
 * It is mounted only while the drawer is open, so closing discards whatever the caller kept in state.
 */
import React, { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { ModalSurface } from "@/components/ui/dialog";
import { IconButton } from "@/components/ui/icon-button";

export interface DrawerFrameProps {
  /** The dialog name, for example "Tìm kiếm". */
  title: string;
  /** Close icon or Escape (not while an option list is open). */
  onClose: () => void;
  /** The body and the footer sit in one form, so the submit button of the footer submits it. */
  onSubmit: (e: React.FormEvent) => void;
  /** Tailwind max-width class of the panel; the default is the width of the sales-invoice drawer. */
  widthClass?: string;
  /** The scrolling body. */
  children: React.ReactNode;
  /** The buttons under the body; they stay in view while the body scrolls. */
  footer: React.ReactNode;
}

const FOCUSABLE =
  'button:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

/** The panel is wide, but the body scrolls and the footer stays (AC-021-28). */
function panelClass(widthClass: string): string {
  return (
    `inset-y-0 right-0 flex h-full w-full ${widthClass} flex-col overflow-hidden rounded-l-panel border-l border-line bg-surface-card p-5 shadow-modal ` +
    "data-[state=open]:animate-drawer-in data-[state=closed]:animate-drawer-out"
  );
}

export function DrawerFrame({ title, onClose, onSubmit, widthClass = "max-w-5xl", children, footer }: DrawerFrameProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  // Read while rendering, before the first field takes focus: the control that opened the drawer.
  const [opener] = useState<HTMLElement | null>(() =>
    typeof document === "undefined" ? null : (document.activeElement as HTMLElement | null),
  );

  // Focus goes back to the opener as soon as the drawer unmounts.
  useEffect(
    () => () => {
      if (opener?.isConnected) opener.focus({ preventScroll: true });
    },
    [opener],
  );

  // On the document, so Tab stays inside even when focus has left the panel.
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      const panel = panelRef.current;
      if (e.key !== "Tab" || !panel) return;
      const items = Array.from(panel.querySelectorAll<HTMLElement>(FOCUSABLE));
      const first = items[0];
      const last = items[items.length - 1];
      if (!first || !last) return;
      const active = document.activeElement;
      const outside = !panel.contains(active);
      if (e.shiftKey && (active === first || outside)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && (active === last || outside)) {
        e.preventDefault();
        first.focus();
      }
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, []);

  // An open option list consumes the first Escape.
  function requestClose() {
    if (panelRef.current?.querySelector('[role="combobox"][aria-expanded="true"]')) return;
    onClose();
  }

  return (
    <ModalSurface title={title} onClose={requestClose} contentClassName={panelClass(widthClass)}>
      <div ref={panelRef} className="mt-3 flex min-h-0 flex-1 flex-col">
        <div className="absolute right-4 top-4">
          <IconButton
            aria-label="Đóng bộ lọc"
            onClick={onClose}
            icon={<X aria-hidden="true" strokeWidth={1.5} className="size-5" />}
          />
        </div>
        <form onSubmit={onSubmit} noValidate className="flex min-h-0 flex-1 flex-col">
          <div className="flex-1 overflow-y-auto border-t border-line px-1 py-5">{children}</div>
          <div className="flex items-center justify-between border-t border-line pt-4">{footer}</div>
        </form>
      </div>
    </ModalSurface>
  );
}
