"use client";

/**
 * useDepotFilter — consume the shared depot/store selection context.
 *
 * Must be used inside DepotFilterProvider; throws a clear error otherwise
 * (HO-062 §C). TopBar is rendered by (protected)/layout.tsx which wraps
 * in DepotFilterProvider, so this never fires in the normal app flow.
 */
import { useContext } from "react";
import { DepotFilterContext, type DepotFilterContextValue } from "./DepotFilterProvider";

export function useDepotFilter(): DepotFilterContextValue {
  const ctx = useContext(DepotFilterContext);
  if (ctx === null) {
    throw new Error(
      "useDepotFilter must be used inside a DepotFilterProvider. " +
        "Wrap the component tree with <DepotFilterProvider>.",
    );
  }
  return ctx;
}
