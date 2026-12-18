import React from "react";

export interface AppShellProps {
  children: React.ReactNode;
}

/**
 * AppShell — the full-page layout shell for authenticated screens.
 * Renders a flex column that holds children.
 * (protected)/layout.tsx renders TopBar + horizontal menu + <main> as children inside
 * DepotFilterProvider, so <main> lives at the right level of the landmark tree.
 *
 * Layout: flex-col h-screen overflow-hidden (no global scroll; regions scroll independently).
 */
export function AppShell({ children }: AppShellProps) {
  return (
    <div className="flex h-screen flex-col overflow-hidden">
      {/* TopBar + menu + main are provided by (protected)/layout.tsx */}
      <div className="flex flex-1 flex-col overflow-hidden">{children}</div>
    </div>
  );
}
