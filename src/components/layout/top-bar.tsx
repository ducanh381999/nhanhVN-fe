"use client";

/**
 * TopBar — the horizontal header bar inside AppShell.
 * Shows: page title (left) | StoreSelector (centre-right) | Avatar + username (right).
 *
 * Extends SiteHeader behaviour: uses useCurrentUser for the user display.
 * Decision OQ-FE-096-1: SiteHeader.tsx exists at src/components/SiteHeader.tsx
 * but covers a minimal auth-only purpose (title + user + logout).  TopBar is the
 * new full-featured shell header; both coexist and can be consolidated later.
 */
import React, { useState } from "react";
import { useCurrentUser } from "@/features/auth/useCurrentUser";
import { LogoutButton } from "@/features/auth/LogoutButton";
import { Avatar } from "@/components/ui/avatar";
import { StoreSelector } from "./store-selector";

export interface TopBarProps {
  title?: string;
  children?: React.ReactNode;
  className?: string;
}

export function TopBar({ title, children, className = "" }: TopBarProps) {
  const { user, loading } = useCurrentUser();
  const [store, setStore] = useState("all");

  return (
    <header
      className={[
        "flex h-14 shrink-0 items-center justify-between border-b border-gray-200 bg-white px-4 gap-4",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
    >
      {/* Left: page title */}
      <div className="flex items-center gap-2 min-w-0">
        {title && (
          <h1 className="truncate text-sm font-semibold text-gray-900">
            {title}
          </h1>
        )}
        {children}
      </div>

      {/* Right: store selector + user */}
      <div className="flex shrink-0 items-center gap-3">
        <StoreSelector value={store} onChange={setStore} />

        {loading ? (
          <span
            role="status"
            aria-label="Đang tải người dùng"
            className="text-sm text-gray-400"
          >
            ...
          </span>
        ) : user ? (
          <div className="flex items-center gap-2">
            <Avatar name={user.username} size="sm" />
            <span className="hidden text-sm text-gray-700 xl:block">
              {user.username}
            </span>
            <LogoutButton />
          </div>
        ) : (
          <LogoutButton />
        )}
      </div>
    </header>
  );
}
