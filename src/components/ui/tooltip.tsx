"use client";

import React, { useState } from "react";
import {
  Tooltip as TooltipRoot,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "./primitives/tooltip";

/** Mount once near the app root; every Tooltip needs it (see the protected layout). */
export { TooltipProvider };

export interface TooltipProps {
  content: string;
  placement?: "top" | "bottom" | "left" | "right";
  children: React.ReactNode;
  className?: string;
}

/**
 * Tooltip on Radix: opens on hover and on keyboard focus inside the wrapper, Escape
 * dismisses it, and the trigger is linked to it with aria-describedby. Placement flips
 * when there is no room.
 */
export function Tooltip({ content, placement = "top", children, className = "" }: TooltipProps) {
  const [open, setOpen] = useState(false);

  return (
    <TooltipRoot open={open} onOpenChange={setOpen}>
      <TooltipTrigger asChild>
        <span
          className={["relative inline-flex", className].filter(Boolean).join(" ")}
          // Radix opens on pointer move after a delay; mouse enter/leave opens at once,
          // as the previous implementation did.
          onMouseEnter={() => setOpen(true)}
          onMouseLeave={() => setOpen(false)}
        >
          {children}
        </span>
      </TooltipTrigger>
      <TooltipContent
        side={placement}
        className="whitespace-nowrap rounded bg-gray-800 px-2 py-1 text-xs text-white"
        arrowClassName="fill-gray-800"
      >
        {content}
      </TooltipContent>
    </TooltipRoot>
  );
}
