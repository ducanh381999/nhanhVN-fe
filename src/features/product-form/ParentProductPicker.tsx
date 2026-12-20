"use client";

/** "Sản phẩm cha": EP-007 parentChildMode=parent (BR-043, AC-020-14, -15). */
import React, { useState } from "react";
import { listProducts } from "@/features/products/products-api";
import { Combobox } from "@/features/supplier-products/Combobox";
import { useLookup } from "@/features/supplier-products/use-lookup";
import type { ParentOption } from "./types";

export interface ParentProductPickerProps {
  value: ParentOption | null;
  onChange: (value: ParentOption | null) => void;
  /** The product being edited; it cannot be its own parent. */
  excludeId?: string;
  error?: string;
}

const optionLabel = (p: ParentOption) => (p.code ? `${p.name} (${p.code})` : p.name);

export function ParentProductPicker({ value, onChange, excludeId, error }: ParentProductPickerProps) {
  const [typed, setTyped] = useState<string | null>(null);
  const [opened, setOpened] = useState(false);
  const query = (typed ?? "").trim();

  const { items, loading, error: loadError } = useLookup<ParentOption>(opened, query, async (client) =>
    (await listProducts(client, { parentChildMode: "parent", q: query || undefined, pageSize: 20 })).items
      .filter((p) => p.id !== excludeId)
      .map((p) => ({ id: p.id, name: p.name, code: p.code })),
  );

  return (
    <Combobox<ParentOption>
      label="Sản phẩm cha"
      text={typed ?? (value ? optionLabel(value) : "")}
      onTextChange={(t) => {
        setTyped(t);
        if (t === "" && value) onChange(null);
      }}
      onOpen={() => setOpened(true)}
      onBlurText={() => {
        setOpened(false);
        setTyped(null);
      }}
      items={items}
      loading={loading}
      loadError={loadError}
      emptyText="Không có sản phẩm phù hợp"
      getKey={(p) => p.id}
      getLabel={optionLabel}
      onSelect={(p) => {
        setTyped(null);
        onChange(p);
      }}
      error={error}
    />
  );
}
