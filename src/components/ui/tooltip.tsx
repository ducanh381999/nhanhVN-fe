"use client";

import React, { useState } from "react";
import { cn } from "@/lib/utils";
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
  /** Classes of the trigger: the wrapper span, or the single child element itself (F-166). */
  className?: string;
}

/**
 * Tooltip on Radix: opens on hover and on keyboard focus inside the wrapper, Escape
 * dismisses it, and the trigger is linked to it with aria-describedby. Placement flips
 * when there is no room.
 */
export function Tooltip({ content, placement = "top", children, className }: TooltipProps) {
  const [open, setOpen] = useState(false);

  // One enabled host element (button, a, ...): it is the trigger itself, so the focused
  // control carries aria-describedby. A disabled element gets no mouse events and a
  // component may not forward props or a ref, so those keep the wrapper span.
  const single =
    React.isValidElement<{ disabled?: boolean; className?: string }>(children) &&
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
          // className lands on the child, so it works the same on both paths.
          className ? (
            React.cloneElement(children as React.ReactElement<{ className?: string }>, {
              className: cn((children as React.ReactElement<{ className?: string }>).props.className, className),
            })
          ) : (
            (children as React.ReactElement)
          )
        ) : (
          <span className={cn("relative inline-flex", className)}>{children}</span>
        )}
      </TooltipTrigger>
      <TooltipContent
        side={placement}
        className={cn(
          "whitespace-nowrap rounded-control bg-text px-2 py-1 text-sm text-surface-page shadow-float",
          "data-[state=delayed-open]:animate-tip-in data-[state=instant-open]:animate-tip-in data-[state=closed]:animate-tip-out",
        )}
        arrowClassName="fill-text"
      >
        {content}
      </TooltipContent>
    </TooltipRoot>
  );
}
