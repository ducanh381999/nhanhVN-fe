"use client";

/**
 * FavoriteStar: the star beside a drawer field that marks it "hay dùng" (BR-148, AC-023-44..53). A real
 * button, so Enter and Space toggle it; it is named "Đánh dấu bộ lọc hay dùng: <field>" and exposes its
 * state with `aria-pressed`. The marked star is filled, the other is an outline, so the state is never
 * told by colour alone.
 *
 * - `unavailable`: the favorites are loading or could not be loaded; the star is disabled.
 * - `unsupported`: the field is disabled and not marked, so it cannot be marked (BR-148). The star stays
 *   in the tab order with `aria-disabled` and a press does nothing. A marked disabled field is not
 *   `unsupported`: its star can be pressed to unmark it.
 * - `busy`: this star's own change is on its way to the server; the button is not disabled (that would
 *   drop focus), the hook ignores a second press until the call ends.
 */
import React from "react";
import { Star } from "lucide-react";
import { cn } from "@/lib/utils";
import { UNSUPPORTED } from "./order-filter-fields";

export interface FavoriteStarProps {
  /** The field's label. */
  label: string;
  marked: boolean;
  unavailable?: boolean;
  unsupported?: boolean;
  busy?: boolean;
  onToggle: () => void;
}

export function FavoriteStar({ label, marked, unavailable = false, unsupported = false, busy = false, onToggle }: FavoriteStarProps) {
  return (
    <button
      type="button"
      aria-label={`Đánh dấu bộ lọc hay dùng: ${label}`}
      aria-pressed={marked}
      aria-disabled={unsupported ? true : undefined}
      aria-busy={busy ? true : undefined}
      disabled={unavailable}
      title={unsupported ? UNSUPPORTED : undefined}
      onClick={() => {
        if (!unsupported) onToggle();
      }}
      className={cn(
        "inline-flex size-8 shrink-0 items-center justify-center rounded-control transition-colors duration-(--dur-hover) ease-ui",
        "hover:bg-surface-raised focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1",
        "disabled:cursor-not-allowed disabled:opacity-50 aria-disabled:cursor-not-allowed aria-disabled:opacity-50",
        marked ? "text-warning" : "text-text-3",
      )}
    >
      <Star aria-hidden="true" strokeWidth={1.5} className={cn("size-5", marked && "fill-current")} />
    </button>
  );
}
