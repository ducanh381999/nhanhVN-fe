"use client";

/**
 * Invoice tabs of SCR-031 (BR-091, AC-021-106..-108): "Hóa đơn n", "+" to open one, a close button on
 * each. The tab itself is the `role="tab"` button; the "x" is its pointer-only sibling (aria-hidden, not
 * a Tab stop, so the tablist owns only tabs); the keyboard closes the focused tab with Delete. Asking before a close with content, and the limit, are decided by the host.
 */
import React from "react";

const tabBase =
  "px-3 py-2 text-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
const tabOn = "-mb-px border-b-2 border-accent font-medium text-text";
const tabOff = "text-text-3 hover:text-text";
const iconButton =
  "rounded px-2 py-2 text-base text-text-3 hover:text-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed";

export interface PosTabItem {
  key: number;
  /** The visible text, e.g. "Hóa đơn 2". */
  name: string;
}

export interface PosTabsProps {
  label: string;
  tabs: PosTabItem[];
  activeKey: number;
  addLabel: string;
  closeLabel: string;
  /** Shown while the limit is reached and "+" was pressed. */
  limitMessage: string | null;
  tabId: (key: number) => string;
  panelId: (key: number) => string;
  onSelect: (key: number) => void;
  onAdd: () => void;
  onClose: (key: number) => void;
}

export function PosTabs(props: PosTabsProps) {
  const buttons = React.useRef(new Map<number, HTMLButtonElement>());

  /** WAI-ARIA tabs: arrows move between tabs (wrapping), Home and End jump to the ends; focus follows selection. */
  function onTabKeyDown(e: React.KeyboardEvent<HTMLButtonElement>, index: number) {
    const last = props.tabs.length - 1;
    let target: number;
    // Keyboard and screen reader users close the focused tab with Delete (the "x" is pointer-only).
    if (e.key === "Delete") {
      e.preventDefault();
      props.onClose(props.tabs[index].key);
      return;
    }
    if (e.key === "ArrowRight") target = index === last ? 0 : index + 1;
    else if (e.key === "ArrowLeft") target = index === 0 ? last : index - 1;
    else if (e.key === "Home") target = 0;
    else if (e.key === "End") target = last;
    else return;
    e.preventDefault();
    const next = props.tabs[target];
    if (!next) return;
    props.onSelect(next.key);
    buttons.current.get(next.key)?.focus();
  }

  return (
    <div className="flex flex-col gap-1">
      {/* The tablist owns only the tabs (axe aria-required-children); "+" sits beside it in this wrapper. */}
      <div className="flex flex-wrap items-center gap-1 border-b border-line">
      <div role="tablist" aria-label={props.label} className="flex flex-wrap items-center gap-1">
        {props.tabs.map((tab, index) => {
          const active = tab.key === props.activeKey;
          return (
            <div key={tab.key} role="presentation" className="flex items-center">
              <button
                type="button"
                role="tab"
                id={props.tabId(tab.key)}
                aria-selected={active}
                aria-controls={props.panelId(tab.key)}
                aria-keyshortcuts="Delete"
                tabIndex={active ? 0 : -1}
                className={`${tabBase} ${active ? tabOn : tabOff}`}
                ref={(el) => {
                  if (el) buttons.current.set(tab.key, el);
                  else buttons.current.delete(tab.key);
                }}
                onClick={() => props.onSelect(tab.key)}
                onKeyDown={(e) => onTabKeyDown(e, index)}
              >
                {tab.name}
              </button>
              <button
                type="button"
                aria-hidden="true"
                tabIndex={-1}
                data-close-tab={tab.key}
                aria-label={`${props.closeLabel} ${tab.name}`}
                className={iconButton}
                onClick={() => props.onClose(tab.key)}
              >
                <span>×</span>
              </button>
            </div>
          );
        })}
      </div>
        <button type="button" aria-label={props.addLabel} title={props.addLabel} className={iconButton} onClick={props.onAdd}>
          <span aria-hidden="true">+</span>
        </button>
      </div>
      {props.limitMessage && (
        <p role="alert" className="text-sm text-danger">
          {props.limitMessage}
        </p>
      )}
    </div>
  );
}
