import React from "react";
import { Sidebar } from "./sidebar";
import { TopBar } from "./top-bar";

export interface AppShellProps {
  children: React.ReactNode;
}

/**
 * AppShell — the full-page layout shell for authenticated screens.
 * Renders: fixed left Sidebar (w-64) + main content area (flex-1 overflow-auto).
 * TopBar is rendered inside the main column so it scrolls with page boundaries.
 *
 * Layout: flex-row h-screen overflow-hidden (no global scroll; regions scroll independently).
 */
export function AppShell({ children }: AppShellProps) {
  return (
    <div className="flex h-screen overflow-hidden">
      {/* Fixed left sidebar */}
      <Sidebar />

      {/* Main column: topbar + scrollable content */}
      <div className="flex flex-1 flex-col overflow-hidden">
        <TopBar />
        <main className="flex-1 overflow-auto">{children}</main>
      </div>
    </div>
  );
}
