"use client";

/**
 * TopBar — the horizontal header bar inside AppShell.
 * Shows: StoreSelector (left-centre) | Avatar + username + logout (right).
 *
 * Uses useDepotFilter() for the store selector. When rendered outside a
 * DepotFilterProvider (e.g. in AppShell for non-protected routes), useDepotFilter
 * returns a disabled default state and the selector is not shown.
 *
 * Uses useCurrentUser() for the user display block (same rules as SiteHeader).
 */
import React from "react";
import { useCurrentUser } from "@/features/auth/useCurrentUser";
import { LogoutButton } from "@/features/auth/LogoutButton";
import { Avatar } from "@/components/ui/avatar";
import { StoreSelector } from "./store-selector";
import { useDepotFilter } from "@/features/depot-filter/useDepotFilter";
import { Tooltip } from "@/components/ui/tooltip";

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
  // Only show depot selector when inside a DepotFilterProvider
  // (depots list or loading state is available, not the "not in provider" error default)
  const showDepotSelector = selectorOptions.length > 1 || depotStatus === "loading";

  return (
    <header
      className={[
        "flex h-14 shrink-0 items-center justify-between border-b border-gray-200 bg-white px-4 gap-4",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
    >
      {/* Left: store selector */}
      <div className="flex items-center gap-2 min-w-0">
        {hasDepotError && showDepotSelector ? (
          <Tooltip content="Không tải được danh sách cửa hàng">
            <StoreSelector
              value={selectorValue}
              options={selectorOptions}
              onChange={handleStoreChange}
              disabled={false}
            />
          </Tooltip>
        ) : (
          <StoreSelector
            value={selectorValue}
            options={selectorOptions}
            onChange={handleStoreChange}
            disabled={depotStatus === "loading"}
          />
        )}
      </div>

      {/* Right: user info */}
      <div className="flex shrink-0 items-center gap-3">
        {userLoading ? (
          <span
            role="status"
            aria-label="Đang tải người dùng"
            className="text-sm text-gray-400"
          >
            …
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
          <div className="flex items-center gap-2">
            <span className="text-sm text-gray-400">–</span>
            <LogoutButton />
          </div>
        )}
      </div>
    </header>
  );
}
