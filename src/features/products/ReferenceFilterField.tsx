"use client";

/** Searchable single-choice filter over an active reference list (BR-055). */
import React, { useState } from "react";
import { Combobox } from "@/features/supplier-products/Combobox";
import type { ReferenceItem } from "./types";

export interface ReferenceFilterFieldProps {
  label: string;
  value: string;
  onChange: (id: string) => void;
  items: Pick<ReferenceItem, "id" | "name">[];
  status: "loading" | "success" | "error";
  /** Shown when the selected id is not in the list (for example inactive, ADR-024 D-12). */
  unknownLabel?: string;
}

const ALL = { id: "", name: "Tất cả" };

export function ReferenceFilterField({
  label,
  value,
  onChange,
  items,
  status,
  unknownLabel = "",
}: ReferenceFilterFieldProps) {
  // null = not typing: show the selected item's name and offer the whole list.
  const [typed, setTyped] = useState<string | null>(null);

  const selected = items.find((i) => i.id === value);
  const selectedName = value === "" ? "" : (selected?.name ?? (status === "success" ? unknownLabel : ""));
  const needle = (typed ?? "").trim().toLocaleLowerCase("vi");
  const matches = needle ? items.filter((i) => i.name.toLocaleLowerCase("vi").includes(needle)) : items;

  return (
    <Combobox
      label={label}
      text={status === "success" ? (typed ?? selectedName) : ""}
      placeholder={status === "loading" ? "Đang tải..." : "Tất cả"}
      disabled={status !== "success"}
      error={status === "error" ? "Không tải được danh sách." : null}
      items={needle ? matches : [ALL, ...matches]}
      emptyText="Không có kết quả"
      getKey={(i) => i.id}
      getLabel={(i) => i.name}
      onTextChange={(next) => {
        setTyped(next);
        if (next === "") onChange("");
      }}
      onBlurText={() => setTyped(null)}
      onSelect={(i) => {
        setTyped(null);
        onChange(i.id);
      }}
    />
  );
}
