"use client";

/**
 * Minimal placeholder site header.
 * Shows: app title | current username (from EP-006) | LogoutButton.
 * Full SCR-001 shell (navbar, sidebar) is T-022.
 *
 * F-09 fix: when useCurrentUser returns an error (network failure, 500 etc.),
 * show a "–" placeholder and always render LogoutButton so the user can still
 * log out even if /users/me is unavailable.
 */
import React from "react";
import { useCurrentUser } from "@/features/auth/useCurrentUser";
import { LogoutButton } from "@/features/auth/LogoutButton";

export function SiteHeader() {
  const { user, loading, error } = useCurrentUser();

  return (
    <header className="flex items-center justify-between border-b border-gray-200 bg-white px-6 py-3">
      <span className="text-base font-semibold text-gray-900">nhanhVN</span>

      <div className="flex items-center gap-3">
        {loading ? (
          <span
            role="status"
            aria-label="Đang tải thông tin người dùng"
            className="text-sm text-gray-400"
          >
            ...
          </span>
        ) : user ? (
          <>
            <span
              className="text-sm text-gray-700"
              aria-label={`Người dùng: ${user.username}`}
            >
              {user.username}
            </span>
            <LogoutButton />
          </>
        ) : error ? (
          <>
            {/* Error state: show placeholder but keep LogoutButton accessible */}
            <span
              className="text-sm text-gray-400"
              aria-label="Không thể tải thông tin người dùng"
            >
              –
            </span>
            <LogoutButton />
          </>
        ) : null}
      </div>
    </header>
  );
}
