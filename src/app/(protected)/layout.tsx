/**
 * Protected group layout — provides AuthGuard + DepotFilterProvider for all
 * routes under (protected)/.
 *
 * Note: TopBar is rendered here (inside DepotFilterProvider) so the store
 * selector can read and write the depot filter context.  AppShell also renders
 * a TopBar (outside the provider) which shows only the user block when no
 * DepotFilterProvider is in scope; this is an architectural limitation that
 * requires modifying app-shell.tsx in a future task (see T-169 report).
 */
import React from "react";
import { AuthGuard } from "@/features/auth/AuthGuard";
import { DepotFilterProvider } from "@/features/depot-filter/DepotFilterProvider";
import { TopBar } from "@/components/layout/top-bar";

export default function ProtectedLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <AuthGuard>
      <DepotFilterProvider>
        <TopBar />
        {children}
      </DepotFilterProvider>
    </AuthGuard>
  );
}
