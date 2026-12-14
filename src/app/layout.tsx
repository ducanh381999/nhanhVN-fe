/**
 * Root layout — wraps every route in AuthProvider.
 * Minimal: full shell (SCR-001 navbar, sidebar) is T-022.
 */
import type { Metadata } from "next";
import { AuthProvider } from "@/features/auth/AuthProvider";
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
    <html lang="vi">
      <body>
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}
