import React from "react";
import { Sidebar } from "./sidebar";

export interface AppShellProps {
  children: React.ReactNode;
}

/**
 * AppShell — the full-page layout shell for authenticated screens.
 * Renders: fixed left Sidebar (w-64) + main content area (flex-1 overflow-auto).
 * TopBar is rendered by (protected)/layout.tsx inside DepotFilterProvider so the
 * store selector can read and write the depot filter context.
 *
 * Layout: flex-row h-screen overflow-hidden (no global scroll; regions scroll independently).
 */
export function AppShell({ children }: AppShellProps) {
  return (
    <div className="flex h-screen overflow-hidden">
      {/* Fixed left sidebar */}
      <Sidebar />

      {/* Main column: scrollable content */}
      <div className="flex flex-1 flex-col overflow-hidden">
        <main className="flex-1 overflow-auto">{children}</main>
      </div>
    </div>
  );
}
