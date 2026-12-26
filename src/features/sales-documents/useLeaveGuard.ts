"use client";

/**
 * Leave guard of SCR-031 (AC-021-81, technical-design §24.6). While `active`:
 *  - closing or reloading the tab asks the browser's own confirmation (`beforeunload`);
 *  - a click on an in-app link is stopped in the capture phase and `pending` holds its target until
 *    the user confirms (the App Router has no route-change event to intercept).
 * `confirm()` lets the same link through by clicking it again; `cancel()` drops it.
 * The browser back button is not covered (documented limit).
 */
import { useCallback, useEffect, useRef, useState } from "react";

export interface LeaveGuard {
  /** The href waiting for the user's answer, or null. */
  pending: string | null;
  confirm: () => void;
  cancel: () => void;
}

function internalTarget(a: HTMLAnchorElement): boolean {
  const href = a.getAttribute("href");
  if (!href || href.startsWith("#")) return false;
  if (a.hasAttribute("download")) return false;
  if (a.target && a.target !== "_self") return false;
  const url = new URL(a.href, window.location.href);
  if (url.origin !== window.location.origin) return false;
  return url.pathname + url.search !== window.location.pathname + window.location.search;
}

export function useLeaveGuard(active: boolean): LeaveGuard {
  const [pending, setPending] = useState<string | null>(null);
  const anchorRef = useRef<HTMLAnchorElement | null>(null);
  const bypassRef = useRef(false);

  useEffect(() => {
    if (!active) return;
    function onBeforeUnload(e: BeforeUnloadEvent) {
      e.preventDefault();
      e.returnValue = "";
    }
    function onClick(e: MouseEvent) {
      if (bypassRef.current || e.defaultPrevented) return;
      if (e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
      const a = e.target instanceof Element ? e.target.closest("a[href]") : null;
      if (!(a instanceof HTMLAnchorElement) || !internalTarget(a)) return;
      e.preventDefault();
      e.stopPropagation();
      anchorRef.current = a;
      setPending(a.getAttribute("href"));
    }
    window.addEventListener("beforeunload", onBeforeUnload);
    document.addEventListener("click", onClick, true);
    return () => {
      window.removeEventListener("beforeunload", onBeforeUnload);
      document.removeEventListener("click", onClick, true);
    };
  }, [active]);

  const confirm = useCallback(() => {
    const a = anchorRef.current;
    anchorRef.current = null;
    setPending(null);
    if (!a) return;
    bypassRef.current = true;
    try {
      a.click();
    } finally {
      bypassRef.current = false;
    }
  }, []);

  const cancel = useCallback(() => {
    anchorRef.current = null;
    setPending(null);
  }, []);

  return { pending, confirm, cancel };
}
