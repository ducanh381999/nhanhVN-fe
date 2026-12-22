"use client";

/**
 * Logout button — calls useAuth().logout() on click.
 * EP-005 POST /api/v1/auth/logout.
 * Disables itself while the logout request is in flight.
 */
import React, { useState } from "react";
import { useAuth } from "./useAuth";
import { buttonClasses } from "@/components/ui/button";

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
      className={buttonClasses("secondary", "sm", "shrink-0 whitespace-nowrap")}
    >
      {pending ? "Đang đăng xuất..." : "Đăng xuất"}
    </button>
  );
}
