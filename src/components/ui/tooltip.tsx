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

  // One enabled host element (button, a, ...): it is the trigger itself, so the focused
  // control carries aria-describedby. A disabled element gets no mouse events and a
  // component may not forward props or a ref, so those keep the wrapper span.
  const single =
    React.isValidElement<{ disabled?: boolean }>(children) &&
    typeof children.type === "string" &&
    !children.props.disabled;

  // Radix opens on pointer move after a delay; mouse enter/leave opens at once,
  // as the previous implementation did.
  const hoverHandlers = {
    onMouseEnter: () => setOpen(true),
    onMouseLeave: () => setOpen(false),
  };

  return (
    <TooltipRoot open={open} onOpenChange={setOpen}>
      <TooltipTrigger asChild {...hoverHandlers}>
        {single ? (
          (children as React.ReactElement)
        ) : (
          <span className={["relative inline-flex", className].filter(Boolean).join(" ")}>
            {children}
          </span>
        )}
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
