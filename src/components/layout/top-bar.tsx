"use client";

/**
 * TopBar — the horizontal header bar rendered by (protected)/layout.tsx inside
 * DepotFilterProvider.
 * Shows: brand (left) | StoreSelector + Avatar + username + logout (right).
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

  return (
    <header
      className={[
        "flex h-14 shrink-0 items-center justify-between border-b border-gray-200 bg-white px-4 gap-4",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
    >
      {/* Left: brand */}
      <div className="flex items-center min-w-0">
        <span className="text-base font-bold text-primary-600">nhanhVN</span>
      </div>

      {/* Right: store selector + user info */}
      <div className="flex shrink-0 items-center gap-4">
        {hasDepotError ? (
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
