"use client";

import React from "react";
import { ModalSurface, type DialogProps } from "./dialog";

export type DrawerProps = DialogProps;

const DRAWER_CLASS =
  "inset-y-0 right-0 flex h-full w-full max-w-md flex-col overflow-y-auto rounded-l-panel border-l border-line bg-surface-card p-5 shadow-modal " +
  "data-[state=open]:animate-drawer-in data-[state=closed]:animate-drawer-out";

/**
 * Side panel from the right edge, on the same Radix dialog as Dialog: portal, inert page
 * behind, scroll lock, focus trap, Escape, focus return to the opener. Same props as Dialog;
 * the title is required and names the panel.
 */
export function Drawer(props: DrawerProps) {
  return <ModalSurface {...props} contentClassName={DRAWER_CLASS} />;
}
