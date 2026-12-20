"use client";

import React, { useState } from "react";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import type { CategoryItem, ReferenceItem } from "./types";

export interface ProductFiltersProps {
  /** Applied search text; copied into the box again whenever `revision` changes. */
  q: string;
  revision: number;
  onOpenDrawer: () => void;
  onSearch: (q: string) => void;
  onCategoryChange: (categoryId: string) => void;
  onBrandChange: (brandId: string) => void;
  categoryId: string;
  brandId: string;
  categories: CategoryItem[];
  brands: ReferenceItem[];
  categoriesStatus: "loading" | "success" | "error";
  brandsStatus: "loading" | "success" | "error";
}

export function ProductFilters({
  q,
  revision,
  onOpenDrawer,
  onSearch,
  onCategoryChange,
  onBrandChange,
  categoryId,
  brandId,
  categories,
  brands,
  categoriesStatus,
  brandsStatus,
}: ProductFiltersProps) {
  const [inputValue, setInputValue] = useState(q);
  const [seenRevision, setSeenRevision] = useState(revision);
  if (revision !== seenRevision) {
    setSeenRevision(revision);
    setInputValue(q);
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    onSearch(inputValue.trim());
  }

  // A category opened from SCR-024 may be inactive, hence missing from EP-009 (ADR-024 D-12).
  const unknownSelected =
    categoryId !== "" &&
    categoriesStatus === "success" &&
    !categories.some((c) => c.id === categoryId);
  const categoryOptions = [
    { value: "", label: "Tất cả danh mục" },
    ...(unknownSelected ? [{ value: categoryId, label: "Danh mục đã ngừng hoạt động" }] : []),
    ...categories.map((c) => ({ value: c.id, label: c.name })),
  ];

  const brandOptions = [
    { value: "", label: "Tất cả thương hiệu" },
    ...brands.map((b) => ({ value: b.id, label: b.name })),
  ];

  return (
    <form
      role="search"
      className="flex flex-wrap items-end gap-3"
      onSubmit={handleSubmit}
    >
      {/* Text search */}
      <div className="flex flex-1 min-w-48 max-w-sm items-end gap-2">
        <div className="flex-1">
          <label htmlFor="product-search" className="sr-only">
            Tìm theo tên, mã, mã vạch
          </label>
          <Input
            id="product-search"
            type="search"
            placeholder="Tìm theo tên, mã, mã vạch"
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            maxLength={100}
            aria-label="Tìm theo tên, mã, mã vạch"
          />
        </div>
        <Button type="submit" variant="primary" size="md">
          Tìm
        </Button>
      </div>

      {/* Category filter */}
      <div className="min-w-40">
        <label htmlFor="category-filter" className="sr-only">
          Danh mục
        </label>
        {categoriesStatus === "error" ? (
          <Select
            options={[{ value: "", label: "Không tải được" }]}
            value=""
            disabled
            aria-label="Danh mục"
          />
        ) : (
          <Select
            options={categoryOptions}
            value={categoryId}
            onChange={(v) => onCategoryChange(v as string)}
            disabled={categoriesStatus === "loading"}
            aria-label="Danh mục"
          />
        )}
      </div>

      {/* Brand filter */}
      <div className="min-w-40">
        <label htmlFor="brand-filter" className="sr-only">
          Thương hiệu
        </label>
        {brandsStatus === "error" ? (
          <Select
            options={[{ value: "", label: "Không tải được" }]}
            value=""
            disabled
            aria-label="Thương hiệu"
          />
        ) : (
          <Select
            options={brandOptions}
            value={brandId}
            onChange={(v) => onBrandChange(v as string)}
            disabled={brandsStatus === "loading"}
            aria-label="Thương hiệu"
          />
        )}
      </div>

      <Button type="button" variant="secondary" size="md" onClick={onOpenDrawer}>
        Lọc
      </Button>
    </form>
  );
}
