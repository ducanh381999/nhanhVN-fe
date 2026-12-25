import { clsx, type ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

/**
 * tailwind-merge that knows the project's custom tokens (globals.css `@theme`), so a caller
 * class of the same group (`rounded-full`, `h-8`, `shadow-modal`) removes the token class.
 */
const twMerge = extendTailwindMerge({
  extend: {
    theme: {
      radius: ["control", "card", "panel"],
      shadow: ["float", "modal"],
      spacing: ["row", "row-compact"],
    },
  },
});

/** Joins class names and resolves conflicting Tailwind utilities (last wins). */
export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}
