"use client";

/**
 * DepotFilterProvider — provides the shared store/depot selection context.
 * Loads the depot list from EP-012 once on mount.
 * ADR-020: in-memory selection; reload resets to "Tất cả cửa hàng" (null).
 */
import React, { createContext, useEffect, useState } from "react";
import type { DepotItem } from "./depots-api";
import { listDepots } from "./depots-api";
import { useApiClient } from "@/lib/api/use-api-client";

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
  const client = useApiClient();
  const [depotId, setDepotIdRaw] = useState<string | null>(null);
  const [depots, setDepots] = useState<DepotItem[]>([]);
  const [status, setStatus] = useState<"loading" | "success" | "error">(
    "loading",
  );

  useEffect(() => {
    let cancelled = false;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setStatus("loading");

    listDepots(client)
      .then((res) => {
        if (cancelled) return;
        setDepots(res.items);
        setStatus("success");
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        // Log for debugging; don't crash — the selector falls back to "Tất cả"
        console.warn("[DepotFilterProvider] Failed to load depots:", err instanceof Error ? err.message : err);
        setStatus("error");
      });

    return () => {
      cancelled = true;
    };
  }, [client]);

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
