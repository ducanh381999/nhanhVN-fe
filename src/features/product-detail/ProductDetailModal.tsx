"use client";

/**
 * SCR-027 over the product list: focus moves in, Tab stays inside, Esc closes, focus returns
 * to the opener, fullscreen toggle (AC-020-3, -49, -89). Not the shared `Dialog`: it has a
 * fixed narrow panel and a text-only title.
 */
import React, { useEffect, useId, useRef, useState } from "react";
import { ProductDetailView } from "./ProductDetailView";

const FOCUSABLE = 'a[href], button, input, select, textarea, [tabindex]';
const iconButtonClass =
  "inline-flex h-8 w-8 shrink-0 items-center justify-center rounded text-gray-600 hover:bg-gray-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500";

export interface ProductDetailModalProps {
  productId: string;
  onClose: () => void;
}

export function ProductDetailModal({ productId, onClose }: ProductDetailModalProps) {
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  const [fullscreen, setFullscreen] = useState(false);

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    panelRef.current?.focus();
    return () => opener?.focus?.();
  }, []);

  // On the document, so Esc still works when a focused "Thử lại" button has just been removed.
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.defaultPrevented) return; // the "Thao tác" menu already handled it
      if (e.key === "Escape") {
        onClose();
        return;
      }
      const panel = panelRef.current;
      if (e.key !== "Tab" || !panel) return;
      const items = Array.from(panel.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
        (el) => el.tabIndex >= 0 && !el.hasAttribute("disabled"),
      );
      if (items.length === 0) {
        e.preventDefault();
        return;
      }
      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement;
      const outside = !panel.contains(active);
      if (e.shiftKey && (active === first || active === panel || outside)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && (active === last || outside)) {
        e.preventDefault();
        first.focus();
      }
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const fullscreenLabel = fullscreen ? "Thu nhỏ" : "Phóng to";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className={`flex flex-col overflow-hidden bg-white shadow-lg outline-none ${
          fullscreen ? "h-full w-full" : "h-[90vh] w-[95vw] max-w-5xl rounded"
        }`}
      >
        <ProductDetailView
          productId={productId}
          modal={{
            titleId,
            onClose,
            controls: (
              <div className="flex gap-1">
                <button
                  type="button"
                  aria-label={fullscreenLabel}
                  title={fullscreenLabel}
                  onClick={() => setFullscreen((f) => !f)}
                  className={iconButtonClass}
                >
                  <span aria-hidden="true">⛶</span>
                </button>
                <button type="button" aria-label="Đóng" title="Đóng" onClick={onClose} className={iconButtonClass}>
                  <span aria-hidden="true">✕</span>
                </button>
              </div>
            ),
          }}
        />
      </div>
    </div>
  );
}
