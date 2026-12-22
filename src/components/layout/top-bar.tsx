"use client";

/**
 * TopBar — the header bar rendered by (protected)/layout.tsx inside DepotFilterProvider.
 * Shows: brand | StoreSelector | Avatar + username + logout.
 *
 * Layout (design-direction section 4): 56 px high from 640 px up, on the chrome surface with a
 * hairline below. Below 640 px the bar wraps: brand and user on the first row, the store
 * selector on its own full-width row, so nothing scrolls the page sideways (F-2).
 *
 * Uses useDepotFilter() for the store selector. Always called inside
 * DepotFilterProvider (layout.tsx ensures this); throws if not.
 *
 * Uses useCurrentUser() for the user display block (same rules as SiteHeader).
 */
import React from "react";
import { useCurrentUser } from "@/features/auth/useCurrentUser";
import { LogoutButton } from "@/features/auth/LogoutButton";
import { Avatar } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";
import { StoreSelector } from "./store-selector";
import { useDepotFilter } from "@/features/depot-filter/useDepotFilter";

export interface TopBarProps {
  className?: string;
}

export function TopBar({ className = "" }: TopBarProps) {
  const { user, loading: userLoading } = useCurrentUser();
  const { depotId, setDepotId, depots, status: depotStatus } =
    useDepotFilter();

  // Build selector options: "Tất cả cửa hàng" + each depot
  const selectorOptions = [
    { value: "", label: "Tất cả cửa hàng" },
    ...depots.map((d) => ({ value: d.id, label: d.name })),
  ];

  // Convert null ↔ "" (the "all stores" sentinel value)
  const selectorValue = depotId ?? "";

  function handleStoreChange(v: string) {
    setDepotId(v === "" ? null : v);
  }

  const hasDepotError = depotStatus === "error";

  return (
    <header
      className={cn(
        "flex min-h-14 shrink-0 flex-wrap items-center gap-x-4 gap-y-2 border-b border-line bg-surface-chrome px-4 py-2 sm:px-6",
        className,
      )}
    >
      {/* Brand: the product name in the main family, no mark */}
      <span className="mr-auto min-w-0 truncate text-lg font-medium text-text">nhanhVN</span>

      {/* Store selector: its own row below 640 px, in line from there */}
      <StoreSelector
        value={selectorValue}
        options={selectorOptions}
        onChange={handleStoreChange}
        disabled={depotStatus === "loading"}
        hint={hasDepotError ? "Không tải được danh sách cửa hàng" : undefined}
        className="order-last w-full sm:order-none sm:w-48"
      />

      {userLoading ? (
        <span
          role="status"
          aria-label="Đang tải người dùng"
          className="text-sm text-text-3"
        >
          …
        </span>
      ) : user ? (
        <div className="flex items-center gap-2">
          {/* Decorative: the name is rendered as text next to it (F-1) */}
          <span aria-hidden="true" className="inline-flex">
            <Avatar name={user.username} size="sm" />
          </span>
          <span className="sr-only text-sm text-text-2 xl:not-sr-only">
            {user.username}
          </span>
          <LogoutButton />
        </div>
      ) : (
        <div className="flex items-center gap-2">
          <span className="text-sm text-text-3">–</span>
          <LogoutButton />
        </div>
      )}
    </header>
  );
}
