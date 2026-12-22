/**
 * Protected group layout — provides AuthGuard + DepotFilterProvider for all
 * routes under (protected)/.
 *
 * TopBar is rendered here (inside DepotFilterProvider) so the store selector
 * can read and write the depot filter context.  <main> wraps only the page
 * children so that the landmark tree is correct: one <header> (banner) above
 * one <main>, neither nested inside the other.
 */
import React from "react";
import { AuthGuard } from "@/features/auth/AuthGuard";
import { DepotFilterProvider } from "@/features/depot-filter/DepotFilterProvider";
import { TopBar } from "@/components/layout/top-bar";
import { Sidebar } from "@/components/layout/sidebar";
import { TooltipProvider } from "@/components/ui/tooltip";

export default function ProtectedLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <AuthGuard>
      <DepotFilterProvider>
        <TooltipProvider>
          <TopBar />
          <Sidebar />
          <main className="flex-1 overflow-auto">{children}</main>
        </TooltipProvider>
      </DepotFilterProvider>
    </AuthGuard>
  );
}
