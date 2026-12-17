"use client";

/**
 * useDepotFilter — consume the shared depot/store selection context.
 *
 * NOTE: returns a disabled default state when called outside DepotFilterProvider
 * rather than throwing. This is necessary because AppShell renders TopBar
 * outside the (protected)/layout.tsx DepotFilterProvider. Any component that
 * relies on depot filtering should be used inside DepotFilterProvider.
 * The disabled state has status="error" and an empty setDepotId (no-op).
 */
import { useContext } from "react";
import { DepotFilterContext, type DepotFilterContextValue } from "./DepotFilterProvider";

const DEFAULT_STATE: DepotFilterContextValue = {
  depotId: null,
  setDepotId: () => {
    // no-op: not inside a DepotFilterProvider
  },
  depots: [],
  status: "error",
};

export function useDepotFilter(): DepotFilterContextValue {
  const ctx = useContext(DepotFilterContext);
  if (ctx === null) {
    // Not inside a DepotFilterProvider — return a safe disabled default.
    // This can happen in AppShell's TopBar which renders outside the
    // (protected)/layout.tsx DepotFilterProvider context.
    return DEFAULT_STATE;
  }
  return ctx;
}
