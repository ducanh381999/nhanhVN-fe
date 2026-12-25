/**
 * Root layout — wraps every route in AuthProvider and MockProvider.
 * AppShell (sidebar) is applied to all routes EXCEPT /login.
 * T-096: added MockProvider (MSW) and conditional AppShell.
 */
import type { Metadata } from "next";
import { AuthProvider } from "@/features/auth/AuthProvider";
import { MockProvider } from "@/lib/mock/MockProvider";
import { ConditionalAppShell } from "@/components/layout/conditional-app-shell";
import { plexMono, plexSans } from "./fonts/fonts";
import "./globals.css";

export const metadata: Metadata = {
  title: "nhanhVN",
  description: "nhanhVN management system",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="vi" className={`${plexSans.variable} ${plexMono.variable}`}>
      <body>
        <AuthProvider>
          <MockProvider>
            <ConditionalAppShell>{children}</ConditionalAppShell>
          </MockProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
