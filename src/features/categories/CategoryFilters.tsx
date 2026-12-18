"use client";

import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export interface CategoryFilterValues {
  name: string;
  code: string;
}

export const EMPTY_CATEGORY_FILTERS: CategoryFilterValues = { name: "", code: "" };

export function CategoryFilters({ onApply }: { onApply: (values: CategoryFilterValues) => void }) {
  const [v, setV] = useState<CategoryFilterValues>(EMPTY_CATEGORY_FILTERS);

  return (
    <form
      role="search"
      aria-label="Bộ lọc danh mục"
      className="flex flex-wrap items-end gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        onApply({ name: v.name.trim(), code: v.code.trim() });
      }}
    >
      <div className="min-w-48 flex-1">
        <label htmlFor="cf-name" className="mb-1 block text-xs font-medium text-gray-700">
          Tên
        </label>
        <Input id="cf-name" value={v.name} maxLength={100} onChange={(e) => setV({ ...v, name: e.target.value })} />
      </div>
      <div className="min-w-48 flex-1">
        <label htmlFor="cf-code" className="mb-1 block text-xs font-medium text-gray-700">
          Mã
        </label>
        <Input id="cf-code" value={v.code} maxLength={100} onChange={(e) => setV({ ...v, code: e.target.value })} />
      </div>
      <Button type="submit" variant="secondary">
        Lọc
      </Button>
    </form>
  );
}
