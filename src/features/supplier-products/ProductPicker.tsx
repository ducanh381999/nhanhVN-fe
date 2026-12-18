"use client";

/** Supplier-dependent product picker over EP-036 (AC-018-32..34, NFR-018-6). */
import React, { useState } from "react";
import { Combobox } from "./Combobox";
import { listSelectableProducts } from "./supplier-products-api";
import type { SelectableProduct } from "./types";
import { useLookup } from "./use-lookup";

export interface ProductPickerProps {
  supplierId: string | null;
  /** Product ids already in "Sản phẩm đã chọn"; hidden from the options. */
  excludeIds: ReadonlySet<string>;
  onSelect: (product: SelectableProduct) => void;
  /** Bump to reload the options (for example after a save). */
  reloadKey?: number;
}

export function productOptionLabel(p: SelectableProduct): string {
  return `${p.code} - ${p.name}`;
}

export function ProductPicker({ supplierId, excludeIds, onSelect, reloadKey = 0 }: ProductPickerProps) {
  const [text, setText] = useState("");
  const [opened, setOpened] = useState(false);
  const query = text.trim();

  const { items, loading, error } = useLookup<SelectableProduct>(
    opened && supplierId !== null,
    `${supplierId}|${query}|${reloadKey}`,
    async (client) =>
      (
        await listSelectableProducts(client, supplierId as string, {
          q: query || undefined,
          limit: 50,
        })
      ).items,
  );

  return (
    <Combobox<SelectableProduct>
      label="Sản phẩm"
      required
      text={text}
      onTextChange={setText}
      onOpen={() => setOpened(true)}
      onBlurText={() => setOpened(false)}
      items={items.filter((p) => !excludeIds.has(p.id))}
      loading={loading}
      loadError={error}
      disabled={supplierId === null}
      placeholder={supplierId === null ? "Chọn nhà cung cấp trước" : "Tìm theo tên, mã hoặc mã vạch"}
      emptyText="Không có sản phẩm phù hợp"
      getKey={(p) => p.id}
      getLabel={productOptionLabel}
      onSelect={(p) => {
        setText("");
        onSelect(p);
      }}
    />
  );
}
