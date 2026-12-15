"use client";

/**
 * Home page — protected, redirects unauthenticated users to /login.
 * Shows a minimal placeholder until the full SCR-001 shell is built (T-022).
 * ASSUMPTION: "dashboard" = "/" until a /dashboard route exists (handoff assumption).
 */
import { AuthGuard } from "@/features/auth/AuthGuard";
import { SiteHeader } from "@/components/SiteHeader";

export default function HomePage() {
  return (
    <AuthGuard>
      <div className="flex min-h-screen flex-col">
        <SiteHeader />
        <main className="flex flex-1 items-center justify-center p-6">
          <p className="text-gray-600">
            Chào mừng đến nhanhVN. Các tính năng đang được phát triển.
          </p>
        </main>
      </div>
    </AuthGuard>
  );
}
