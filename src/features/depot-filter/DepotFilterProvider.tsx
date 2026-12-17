"use client";

/**
 * DepotFilterProvider — provides the shared store/depot selection context.
 * Loads the depot list from EP-012 via useApiResource.
 * ADR-020: in-memory selection; reload resets to "Tất cả cửa hàng" (null).
 */
import React, { createContext, useState } from "react";
import type { DepotItem } from "./depots-api";
import { listDepots } from "./depots-api";
import { useApiResource } from "@/lib/api/use-api-resource";

export interface DepotFilterContextValue {
  depotId: string | null;
  setDepotId: (id: string | null) => void;
  depots: DepotItem[];
  status: "loading" | "success" | "error";
}

export const DepotFilterContext =
  createContext<DepotFilterContextValue | null>(null);

export function DepotFilterProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [depotId, setDepotIdRaw] = useState<string | null>(null);

  const { status, data } = useApiResource(
    (client) => listDepots(client),
    JSON.stringify("depots"),
  );

  const depots: DepotItem[] = data?.items ?? [];

  function setDepotId(id: string | null) {
    // If the loaded list is known and the id is not in it, reset to null
    if (id !== null && status === "success" && !depots.some((d) => d.id === id)) {
      setDepotIdRaw(null);
      return;
    }
    setDepotIdRaw(id);
  }

  return (
    <DepotFilterContext.Provider value={{ depotId, setDepotId, depots, status }}>
      {children}
    </DepotFilterContext.Provider>
  );
}
