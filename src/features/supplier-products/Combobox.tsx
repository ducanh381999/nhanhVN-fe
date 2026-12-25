"use client";

/**
 * Presentational ARIA combobox (editable, list autocomplete). The parent owns
 * the text, the options and the fetching; this component owns open state,
 * the active option and keyboard handling. Option text is rendered as text.
 */
import React, { useId, useState } from "react";
import { inputClasses } from "@/components/ui/input";
import { cn } from "@/lib/utils";

export interface ComboboxProps<T> {
  label: string;
  required?: boolean;
  text: string;
  onTextChange: (text: string) => void;
  /** Called when the input gains focus or the user types (parent starts loading). */
  onOpen?: () => void;
  /** Called when the input loses focus. */
  onBlurText?: () => void;
  items: T[];
  loading?: boolean;
  loadError?: boolean;
  disabled?: boolean;
  placeholder?: string;
  emptyText: string;
  getKey: (item: T) => string;
  getLabel: (item: T) => string;
  onSelect: (item: T) => void;
  error?: string | null;
}

export function Combobox<T>({
  label,
  required,
  text,
  onTextChange,
  onOpen,
  onBlurText,
  items,
  loading,
  loadError,
  disabled,
  placeholder,
  emptyText,
  getKey,
  getLabel,
  onSelect,
  error,
}: ComboboxProps<T>) {
  const uid = useId();
  const inputId = `${uid}-input`;
  const listId = `${uid}-list`;
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);

  const expanded = open && !disabled;
  const activeId = expanded && active >= 0 && active < items.length ? `${uid}-opt-${active}` : undefined;

  function choose(item: T) {
    setOpen(false);
    setActive(-1);
    onSelect(item);
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (!expanded) {
        setOpen(true);
        onOpen?.();
        return;
      }
      setActive((a) => (items.length === 0 ? -1 : (a + 1) % items.length));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      if (expanded) setActive((a) => (items.length === 0 ? -1 : a <= 0 ? items.length - 1 : a - 1));
    } else if (e.key === "Enter") {
      if (expanded && active >= 0 && active < items.length) {
        e.preventDefault();
        choose(items[active]);
      }
    } else if (e.key === "Escape") {
      if (expanded) {
        e.preventDefault();
        setOpen(false);
        setActive(-1);
      }
    }
  }

  return (
    <div className="relative">
      <label htmlFor={inputId} className="mb-1 block text-sm font-medium text-text-2">
        {label}
        {required && (
          <span aria-hidden="true" className="ml-1 text-danger">
            *
          </span>
        )}
      </label>
      <input
        id={inputId}
        role="combobox"
        type="text"
        autoComplete="off"
        aria-expanded={expanded}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={activeId}
        aria-required={required ? "true" : undefined}
        aria-invalid={error ? "true" : undefined}
        aria-describedby={error ? `${uid}-error` : undefined}
        disabled={disabled}
        placeholder={placeholder}
        value={text}
        onChange={(e) => {
          setOpen(true);
          setActive(-1);
          onTextChange(e.target.value);
          onOpen?.();
        }}
        onFocus={() => {
          setOpen(true);
          onOpen?.();
        }}
        onClick={() => {
          if (!open) {
            setOpen(true);
            onOpen?.();
          }
        }}
        onBlur={() => {
          setOpen(false);
          setActive(-1);
          onBlurText?.();
        }}
        onKeyDown={onKeyDown}
        className={inputClasses("md")}
      />
      <ul
        id={listId}
        role="listbox"
        aria-label={label}
        hidden={!expanded}
        className="absolute z-(--layer-dropdown) mt-1 max-h-60 w-full overflow-auto rounded-control border border-line bg-surface-card p-1 text-base shadow-float"
      >
        {expanded && loading && (
          <li role="presentation" className="px-3 py-2 text-text-3">
            Đang tải...
          </li>
        )}
        {expanded && !loading && loadError && (
          <li role="presentation" className="px-3 py-2 text-danger">
            Không tải được danh sách.
          </li>
        )}
        {expanded && !loading && !loadError && items.length === 0 && (
          <li role="presentation" className="px-3 py-2 text-text-3">
            {emptyText}
          </li>
        )}
        {expanded &&
          !loading &&
          !loadError &&
          items.map((item, i) => (
            <li
              key={getKey(item)}
              id={`${uid}-opt-${i}`}
              role="option"
              aria-selected={i === active}
              // mousedown (not click) so the input's blur does not close the list first.
              onMouseDown={(e) => {
                e.preventDefault();
                choose(item);
              }}
              onMouseEnter={() => setActive(i)}
              className={cn(
                "cursor-pointer rounded-sm px-3 py-1.5 text-text",
                i === active && "bg-accent-subtle",
              )}
            >
              {getLabel(item)}
            </li>
          ))}
      </ul>
      {error && (
        <p id={`${uid}-error`} role="alert" className="mt-1 text-xs text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
