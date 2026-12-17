"use client";

/**
 * ConditionalAppShell — wraps children in AppShell for all routes except /login.
 * The /login route must remain unshelved (no sidebar/topbar) so the login screen
 * renders full-page.  Uses usePathname (client component) to detect the route.
 */
import { usePathname } from "next/navigation";
import { AppShell } from "./app-shell";

export function ConditionalAppShell({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();

  if (pathname === "/login") {
    return <>{children}</>;
  }

  return <AppShell>{children}</AppShell>;
}
