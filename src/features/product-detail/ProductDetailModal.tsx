"use client";

/**
 * SCR-027 over the product list on the shared modal surface (Radix, ADR-026/027): focus moves
 * in, Tab stays inside, Esc closes, focus returns to the opener, fullscreen toggle (AC-020-3,
 * -49, -89). The panel is large, not the narrow shared Dialog, and its visible header is the
 * product name link of ProductDetailView, so the shared title is read by screen readers only.
 */
import React, { useEffect, useRef, useState } from "react";
import { Maximize, Minimize, X } from "lucide-react";
import { ModalSurface } from "@/components/ui/dialog";
import { IconButton } from "@/components/ui/icon-button";
import { cn } from "@/lib/utils";
import { ProductDetailView } from "./ProductDetailView";

const FOCUSABLE = 'a[href], button, input, select, textarea, [tabindex]';

/**
 * The look of a shared Dialog, but large. The shared title (an h3) is visually hidden: the
 * header row shows the product name as a link instead (PO image, AC-007-19).
 */
const PANEL_CLASS =
  "flex flex-col overflow-hidden border border-line bg-surface-card shadow-modal *:data-[slot=dialog-title]:sr-only " +
  "data-[state=open]:animate-dialog-in data-[state=closed]:animate-dialog-out";
const WINDOW_CLASS = "left-1/2 top-1/2 h-9/10 w-19/20 max-w-5xl -translate-x-1/2 -translate-y-1/2 rounded-panel";
const FULLSCREEN_CLASS = "inset-0 h-full w-full rounded-none";

export interface ProductDetailModalProps {
  productId: string;
  onClose: () => void;
}

export function ProductDetailModal({ productId, onClose }: ProductDetailModalProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  const [fullscreen, setFullscreen] = useState(false);
  // Read while rendering, before focus moves in: the control that opened the modal.
  const [opener] = useState<HTMLElement | null>(() =>
    typeof document === "undefined" ? null : (document.activeElement as HTMLElement | null),
  );

  // Focus goes back to the opener as soon as the modal unmounts (the shared surface does it
  // again on a timer, which is what a browser shows).
  useEffect(
    () => () => {
      if (opener?.isConnected) opener.focus({ preventScroll: true });
    },
    [opener],
  );

  // On the document, so the Tab trap still works when focus has left the modal (BUG-011).
  // Esc is the shared surface's: it closes the "Thao tác" menu first, then the modal.
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key !== "Tab") return;
      const dialog = panelRef.current?.closest<HTMLElement>('[role="dialog"]');
      if (!dialog) return;
      const items = Array.from(dialog.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
        (el) => el.tabIndex >= 0 && !el.hasAttribute("disabled"),
      );
      if (items.length === 0) {
        e.preventDefault();
        return;
      }
      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement;
      const outside = !dialog.contains(active);
      if (e.shiftKey && (active === first || active === dialog || outside)) {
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

  const fullscreenLabel = fullscreen ? "Thu nhỏ" : "Phóng to";
  const FullscreenIcon = fullscreen ? Minimize : Maximize;

  return (
    <ModalSurface
      title="Chi tiết sản phẩm"
      onClose={onClose}
      contentClassName={cn(PANEL_CLASS, fullscreen ? FULLSCREEN_CLASS : WINDOW_CLASS)}
    >
      <div ref={panelRef} className="flex min-h-0 flex-1 flex-col">
        <ProductDetailView
          productId={productId}
          modal={{
            onClose,
            controls: (
              <div className="flex shrink-0 gap-1">
                <IconButton
                  aria-label={fullscreenLabel}
                  title={fullscreenLabel}
                  onClick={() => setFullscreen((f) => !f)}
                  icon={<FullscreenIcon aria-hidden="true" strokeWidth={1.5} className="size-4" />}
                />
                <IconButton
                  aria-label="Đóng"
                  title="Đóng"
                  onClick={onClose}
                  icon={<X aria-hidden="true" strokeWidth={1.5} className="size-4" />}
                />
              </div>
            ),
          }}
        />
      </div>
    </ModalSurface>
  );
}
