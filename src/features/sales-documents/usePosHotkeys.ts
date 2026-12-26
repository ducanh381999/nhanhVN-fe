"use client";

/**
 * Hotkeys of SCR-031 (AC-021-82): F3 search, F4 phone, F6 invoice discount, F8 Khách thanh toán,
 * F9 save. The browser's own action for these keys (F3 find, F6 address bar) is suppressed only while
 * the screen is mounted and enabled, and never while a dialog is open or for a held key.
 */
import { useEffect, useRef } from "react";

export interface PosHotkeyHandlers {
  onSearch: () => void;
  onPhone?: () => void;
  onDiscount: () => void;
  onPaid: () => void;
  onSave: () => void;
}

const KEYS: Record<string, keyof PosHotkeyHandlers> = {
  F3: "onSearch",
  F4: "onPhone",
  F6: "onDiscount",
  F8: "onPaid",
  F9: "onSave",
};

export function usePosHotkeys(handlers: PosHotkeyHandlers, enabled = true): void {
  const ref = useRef(handlers);
  useEffect(() => {
    ref.current = handlers;
  });

  useEffect(() => {
    if (!enabled) return;
    function onKey(e: KeyboardEvent) {
      const name = KEYS[e.key];
      if (!name || e.ctrlKey || e.metaKey || e.altKey) return;
      // A dialog (leave confirmation) owns the keyboard.
      if (document.querySelector('[role="dialog"], [role="alertdialog"]')) return;
      const handler = ref.current[name];
      if (!handler) return;
      e.preventDefault();
      if (e.repeat) return; // a held F9 must not save twice (AC-021-78)
      handler();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [enabled]);
}
