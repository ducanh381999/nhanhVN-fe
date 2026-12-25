"use client";

import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input, inputClasses } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import type { SupplierStatus, SupplierType } from "./types";

export interface SupplierFilterValues {
  code: string;
  name: string;
  createdFrom: string;
  createdTo: string;
  phone: string;
  createdBy: string;
  type: SupplierType | "";
  status: SupplierStatus | "";
}

export const EMPTY_FILTERS: SupplierFilterValues = {
  code: "",
  name: "",
  createdFrom: "",
  createdTo: "",
  phone: "",
  createdBy: "",
  type: "",
  status: "",
};

const TYPE_OPTIONS = [
  { value: "", label: "Tất cả" },
  { value: "individual", label: "Cá nhân" },
  { value: "business", label: "Doanh nghiệp" },
];
const STATUS_OPTIONS = [
  { value: "", label: "Tất cả" },
  { value: "active", label: "Đang giao dịch" },
  { value: "inactive", label: "Ngừng giao dịch" },
];

/** Every filter has a visible label tied to its control by `for` (VS-03). */
function Field({ label, htmlFor, children }: { label: string; htmlFor: string; children: React.ReactNode }) {
  return (
    <div className="min-w-36 flex-1">
      <label htmlFor={htmlFor} className="mb-1 block text-sm font-medium text-text-2">
        {label}
      </label>
      {children}
    </div>
  );
}

export function SupplierFilters({ onApply }: { onApply: (values: SupplierFilterValues) => void }) {
  const [v, setV] = useState<SupplierFilterValues>(EMPTY_FILTERS);
  const set = <K extends keyof SupplierFilterValues>(k: K, value: SupplierFilterValues[K]) =>
    setV((prev) => ({ ...prev, [k]: value }));

  function apply() {
    onApply({
      ...v,
      code: v.code.trim(),
      name: v.name.trim(),
      createdBy: v.createdBy.trim(),
    });
  }

  return (
    <form
      className="flex flex-wrap items-end gap-3"
      role="search"
      aria-label="Bộ lọc nhà cung cấp"
      onSubmit={(e) => {
        e.preventDefault();
        apply();
      }}
    >
      <Field label="ID" htmlFor="sf-code">
        <Input id="sf-code" value={v.code} maxLength={100} onChange={(e) => set("code", e.target.value)} />
      </Field>
      <Field label="Nhà cung cấp" htmlFor="sf-name">
        <Input id="sf-name" value={v.name} maxLength={100} onChange={(e) => set("name", e.target.value)} />
      </Field>
      {/*
        The two date inputs use the shared `inputClasses()`: its `focus-within:` twins keep the ring
        on every Tab stop of a native date input, the calendar-icon stop included (BUG-018, P-4).
      */}
      <Field label="Ngày từ" htmlFor="sf-from">
        <input
          id="sf-from"
          type="date"
          className={inputClasses("md")}
          value={v.createdFrom}
          max={v.createdTo || undefined}
          onChange={(e) => set("createdFrom", e.target.value)}
        />
      </Field>
      <Field label="Ngày đến" htmlFor="sf-to">
        <input
          id="sf-to"
          type="date"
          className={inputClasses("md")}
          value={v.createdTo}
          min={v.createdFrom || undefined}
          onChange={(e) => set("createdTo", e.target.value)}
        />
      </Field>
      <Field label="Số điện thoại" htmlFor="sf-phone">
        <Input
          id="sf-phone"
          value={v.phone}
          inputMode="numeric"
          maxLength={10}
          onChange={(e) => set("phone", e.target.value.replace(/\D/g, ""))}
        />
      </Field>
      <Field label="Người tạo" htmlFor="sf-by">
        <Input id="sf-by" value={v.createdBy} maxLength={100} onChange={(e) => set("createdBy", e.target.value)} />
      </Field>
      <Field label="Loại" htmlFor="sf-type">
        <Select id="sf-type" options={TYPE_OPTIONS} value={v.type} onChange={(x) => set("type", x as SupplierType | "")} />
      </Field>
      <Field label="Trạng thái" htmlFor="sf-status">
        <Select
          id="sf-status"
          options={STATUS_OPTIONS}
          value={v.status}
          onChange={(x) => set("status", x as SupplierStatus | "")}
        />
      </Field>
      <Button type="submit" variant="secondary">
        Lọc
      </Button>
    </form>
  );
}
