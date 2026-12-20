"use client";

/**
 * ReferencePicker — Danh mục / Thương hiệu / Nhà cung cấp over EP-009..EP-011 (BR-055).
 * The list loads with the form (so a failure disables the picker, AC-020-40) and reloads
 * each time the picker is opened (AC-020-30).
 */
import React, { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Combobox } from "@/features/supplier-products/Combobox";
import { listBrands, listCategories, listSuppliers } from "@/features/products/products-api";
import type { ApiClient } from "@/lib/api/client";
import { useApiClient } from "@/lib/api/use-api-client";
import type { PickerOption } from "./types";

export type ReferenceKind = "category" | "brand" | "supplier";

const LOADERS: Record<ReferenceKind, (client: ApiClient) => Promise<{ items: PickerOption[] }>> = {
  category: listCategories,
  brand: listBrands,
  supplier: listSuppliers,
};

export interface ReferencePickerProps {
  kind: ReferenceKind;
  label: string;
  value: PickerOption | null;
  onChange: (value: PickerOption | null) => void;
  error?: string;
}

export function ReferencePicker({ kind, label, value, onChange, error }: ReferencePickerProps) {
  const client = useApiClient();
  const [list, setList] = useState<{ items: PickerOption[]; loading: boolean; failed: boolean }>({
    items: [],
    loading: true,
    failed: false,
  });
  const [reload, setReload] = useState(0);
  const openRef = useRef(false);
  // The text shown follows the selection until the user types.
  const [typed, setTyped] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    LOADERS[kind](client)
      .then((response) => {
        if (!cancelled) setList({ items: response.items ?? [], loading: false, failed: false });
      })
      .catch(() => {
        if (!cancelled) setList((s) => ({ items: s.items, loading: false, failed: true }));
      });
    return () => {
      cancelled = true;
    };
  }, [client, kind, reload]);

  const unavailable = list.failed && list.items.length === 0;
  const query = (typed ?? "").trim().toLowerCase();
  const items = query ? list.items.filter((i) => i.name.toLowerCase().includes(query)) : list.items;

  return (
    <div>
      <Combobox<PickerOption>
        label={label}
        text={typed ?? value?.name ?? ""}
        onTextChange={(t) => {
          setTyped(t);
          if (t === "" && value) onChange(null);
        }}
        onOpen={() => {
          if (openRef.current) return;
          openRef.current = true;
          setReload((n) => n + 1);
        }}
        onBlurText={() => {
          openRef.current = false;
          setTyped(null);
        }}
        items={items}
        loading={list.loading && list.items.length === 0}
        disabled={unavailable}
        emptyText="Không có mục phù hợp"
        getKey={(i) => i.id}
        getLabel={(i) => i.name}
        onSelect={(i) => {
          setTyped(null);
          onChange({ id: i.id, name: i.name });
        }}
        error={unavailable ? `Không tải được danh sách ${label.toLowerCase()}.` : error}
      />
      {unavailable && (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          aria-label={`Thử lại ${label}`}
          onClick={() => {
            setList({ items: [], loading: true, failed: false });
            setReload((n) => n + 1);
          }}
        >
          Thử lại
        </Button>
      )}
    </div>
  );
}
