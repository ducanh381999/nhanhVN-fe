"use client";

/** Supplier picker over EP-029 (suppliers-api.md "Frontend notes", AC-018-31). */
import React, { useState } from "react";
import { searchSuppliers } from "@/features/suppliers/suppliers-api";
import type { SupplierListItem } from "@/features/suppliers/types";
import { Combobox } from "./Combobox";
import { useLookup } from "./use-lookup";

export interface SupplierPickerProps {
  label?: string;
  required?: boolean;
  value: SupplierListItem | null;
  /** null when the user clears the text. */
  onChange: (supplier: SupplierListItem | null) => void;
  /** "active" for the add form; omitted on the list filter. */
  status?: "active";
  error?: string | null;
}

export function supplierOptionLabel(s: Pick<SupplierListItem, "name" | "phone">): string {
  return s.phone ? `${s.name} (${s.phone})` : s.name;
}

export function SupplierPicker({
  label = "Nhà cung cấp",
  required,
  value,
  onChange,
  status,
  error,
}: SupplierPickerProps) {
  const valueLabel = value ? supplierOptionLabel(value) : "";
  // The text shown follows the selection until the user types (derived, not synced by effect).
  const [typed, setTyped] = useState<string | null>(null);
  const [opened, setOpened] = useState(false);
  const text = typed ?? valueLabel;
  // Re-opening a picker that shows its selection lists everything, not just the match.
  const queryText = typed === null ? "" : typed.trim();

  const { items, loading, error: loadError } = useLookup<SupplierListItem>(
    opened,
    `${queryText}|${status ?? ""}`,
    async (client) =>
      (
        await searchSuppliers(client, {
          name: queryText || undefined,
          status,
          pageSize: 20,
          sort: "name",
        })
      ).items,
  );

  return (
    <Combobox<SupplierListItem>
      label={label}
      required={required}
      text={text}
      onTextChange={(t) => {
        setTyped(t);
        if (t === "" && value) onChange(null);
      }}
      onOpen={() => setOpened(true)}
      onBlurText={() => {
        setOpened(false);
        setTyped(null); // revert unfinished typing to the current selection
      }}
      items={items}
      loading={loading}
      loadError={loadError}
      emptyText="Không có nhà cung cấp phù hợp"
      getKey={(s) => s.id}
      getLabel={supplierOptionLabel}
      onSelect={(s) => {
        setTyped(null);
        onChange(s);
      }}
      error={error}
    />
  );
}
