"use client";

/**
 * Logout button — calls useAuth().logout() on click.
 * EP-005 POST /api/v1/auth/logout.
 * Disables itself while the logout request is in flight.
 */
import React, { useState } from "react";
import { useAuth } from "./useAuth";

export function LogoutButton() {
  const { logout } = useAuth();
  const [pending, setPending] = useState(false);

  async function handleClick() {
    if (pending) return;
    setPending(true);
    try {
      await logout();
    } finally {
      // The logout() in AuthProvider always clears and redirects,
      // so the button is typically unmounted before this runs.
      setPending(false);
    }
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={pending}
      aria-busy={pending}
      className={[
        "rounded px-3 py-1 text-sm font-medium text-white",
        "bg-gray-600 hover:bg-gray-700",
        "focus:outline-none focus:ring-2 focus:ring-gray-500 focus:ring-offset-1",
        "transition-colors",
        pending ? "cursor-not-allowed opacity-70" : "",
      ]
        .filter(Boolean)
        .join(" ")}
    >
      {pending ? "Đang đăng xuất..." : "Đăng xuất"}
    </button>
  );
}
