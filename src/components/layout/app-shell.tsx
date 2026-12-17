import React from "react";
import { Sidebar } from "./sidebar";

export interface AppShellProps {
  children: React.ReactNode;
}

/**
 * AppShell — the full-page layout shell for authenticated screens.
 * Renders: fixed left Sidebar (w-64) + a flex column that holds children.
 * (protected)/layout.tsx renders TopBar + <main> as children inside
 * DepotFilterProvider, so <main> lives at the right level of the landmark tree.
 *
 * Layout: flex-row h-screen overflow-hidden (no global scroll; regions scroll independently).
 */
export function AppShell({ children }: AppShellProps) {
  return (
    <div className="flex h-screen overflow-hidden">
      {/* Fixed left sidebar */}
      <Sidebar />

      {/* Right column: TopBar + main are provided by (protected)/layout.tsx */}
      <div className="flex flex-1 flex-col overflow-hidden">{children}</div>
    </div>
  );
}
