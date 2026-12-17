"use client";

/**
 * Client-side route guard (ADR-015 b; AC-016-9).
 *
 * Usage — protected route:
 *   <AuthGuard>
 *     <ProtectedContent />
 *   </AuthGuard>
 *
 * Usage — public route that should redirect authenticated users:
 *   <AuthGuard publicOnly>
 *     <LoginForm />
 *   </AuthGuard>
 *
 * - While status==="checking": renders a neutral loading state (no protected content).
 * - Protected route + status==="unauthenticated": redirects to /login; renders nothing.
 * - Protected route + status==="authenticated": renders children.
 * - publicOnly + status==="authenticated": redirects to /; renders nothing.
 * - publicOnly + status==="unauthenticated": renders children.
 *
 * NOTE: This is a client-side guard only. It cannot replace server-side auth
 * on the backend (ADR-015 h). It prevents rendering protected content in the
 * browser before confirming a valid stored token.
 */
import React, { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "./useAuth";

interface AuthGuardProps {
  children: React.ReactNode;
  /** When true, authenticated users are redirected away (e.g. /login page). */
  publicOnly?: boolean;
}

export function AuthGuard({ children, publicOnly = false }: AuthGuardProps) {
  const { status } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (status === "checking") return;

    if (!publicOnly && status === "unauthenticated") {
      router.replace("/login");
    } else if (publicOnly && status === "authenticated") {
      router.replace("/");
    }
  }, [status, publicOnly, router]);

  // While resolving from localStorage: show neutral loading state.
  // No protected content is rendered until auth is confirmed.
  if (status === "checking") {
    return (
      <div
        role="status"
        aria-label="Đang tải..."
        aria-busy="true"
        className="flex min-h-screen items-center justify-center"
      >
        <span className="sr-only">Đang tải...</span>
      </div>
    );
  }

  // Protected route: do not render children while redirecting.
  if (!publicOnly && status === "unauthenticated") {
    return null;
  }

  // Public-only route: do not render children while redirecting.
  if (publicOnly && status === "authenticated") {
    return null;
  }

  return <>{children}</>;
}
