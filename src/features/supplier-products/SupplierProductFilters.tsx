"use client";

import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { SupplierListItem } from "@/features/suppliers/types";
import { SupplierPicker } from "./SupplierPicker";

export interface SupplierProductFilterValues {
  supplierCode: string;
  supplier: SupplierListItem | null;
  repeated: boolean;
  parentOnly: boolean;
  product: string;
}

export const EMPTY_FILTERS: SupplierProductFilterValues = {
  supplierCode: "",
  supplier: null,
  repeated: false,
  parentOnly: false,
  product: "",
};

function Field({ label, htmlFor, children }: { label: string; htmlFor: string; children: React.ReactNode }) {
  return (
    <div className="min-w-40 flex-1">
      <label htmlFor={htmlFor} className="mb-1 block text-xs font-medium text-gray-700">
        {label}
      </label>
      {children}
    </div>
  );
}

export function SupplierProductFilters({
  onApply,
}: {
  onApply: (values: SupplierProductFilterValues) => void;
}) {
  const [v, setV] = useState<SupplierProductFilterValues>(EMPTY_FILTERS);
  const set = <K extends keyof SupplierProductFilterValues>(k: K, value: SupplierProductFilterValues[K]) =>
    setV((p) => ({ ...p, [k]: value }));

  const check = "h-4 w-4 rounded border-gray-300 text-primary-600 focus:ring-primary-500";

  return (
    <form
      className="flex flex-wrap items-end gap-3"
      role="search"
      aria-label="Bộ lọc sản phẩm nhà cung cấp"
      onSubmit={(e) => {
        e.preventDefault();
        onApply({ ...v, supplierCode: v.supplierCode.trim(), product: v.product.trim() });
      }}
    >
      <Field label="ID" htmlFor="spf-code">
        <Input id="spf-code" value={v.supplierCode} maxLength={100} onChange={(e) => set("supplierCode", e.target.value)} />
      </Field>
      <div className="min-w-56 flex-1">
        <SupplierPicker label="Nhà cung cấp" value={v.supplier} onChange={(s) => set("supplier", s)} />
      </div>
      <label className="flex h-9 items-center gap-2 text-sm text-gray-700">
        <input type="checkbox" className={check} checked={v.repeated} onChange={(e) => set("repeated", e.target.checked)} />
        Lặp
      </label>
      <label className="flex h-9 items-center gap-2 text-sm text-gray-700">
        <input type="checkbox" className={check} checked={v.parentOnly} onChange={(e) => set("parentOnly", e.target.checked)} />
        SP Cha
      </label>
      <Field label="Sản phẩm" htmlFor="spf-product">
        <Input id="spf-product" value={v.product} maxLength={100} onChange={(e) => set("product", e.target.value)} />
      </Field>
      <Button type="submit" variant="secondary">
        Lọc
      </Button>
    </form>
  );
}
