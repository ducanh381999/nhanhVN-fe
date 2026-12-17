"use client";

import React, { useState } from "react";

export interface TooltipProps {
  content: string;
  placement?: "top" | "bottom" | "left" | "right";
  children: React.ReactNode;
  className?: string;
}

const placementClasses: Record<
  NonNullable<TooltipProps["placement"]>,
  { wrapper: string; arrow: string }
> = {
  top: {
    wrapper: "bottom-full left-1/2 mb-1.5 -translate-x-1/2",
    arrow:
      "top-full left-1/2 -translate-x-1/2 border-l-transparent border-r-transparent border-b-transparent border-t-gray-800",
  },
  bottom: {
    wrapper: "top-full left-1/2 mt-1.5 -translate-x-1/2",
    arrow:
      "bottom-full left-1/2 -translate-x-1/2 border-l-transparent border-r-transparent border-t-transparent border-b-gray-800",
  },
  left: {
    wrapper: "right-full top-1/2 mr-1.5 -translate-y-1/2",
    arrow:
      "left-full top-1/2 -translate-y-1/2 border-t-transparent border-b-transparent border-r-transparent border-l-gray-800",
  },
  right: {
    wrapper: "left-full top-1/2 ml-1.5 -translate-y-1/2",
    arrow:
      "right-full top-1/2 -translate-y-1/2 border-t-transparent border-b-transparent border-l-transparent border-r-gray-800",
  },
};

export function Tooltip({
  content,
  placement = "top",
  children,
  className = "",
}: TooltipProps) {
  const [visible, setVisible] = useState(false);

  return (
    <span
      className={["relative inline-flex", className].filter(Boolean).join(" ")}
      onMouseEnter={() => setVisible(true)}
      onMouseLeave={() => setVisible(false)}
      onFocus={() => setVisible(true)}
      onBlur={() => setVisible(false)}
    >
      {children}
      {visible && (
        <span
          role="tooltip"
          className={[
            "absolute z-50 whitespace-nowrap rounded bg-gray-800 px-2 py-1 text-xs text-white",
            placementClasses[placement].wrapper,
          ].join(" ")}
        >
          {content}
          <span
            aria-hidden="true"
            className={[
              "absolute h-0 w-0 border-4",
              placementClasses[placement].arrow,
            ].join(" ")}
          />
        </span>
      )}
    </span>
  );
}
