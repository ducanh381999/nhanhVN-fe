"use client";

/** "+" beside Thương hiệu: create a brand from a name (EP-054, BR-059, AC-020-29). */
import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { ApiError } from "@/lib/api/client";
import { useApiClient } from "@/lib/api/use-api-client";
import { TextField } from "./fields";
import { createBrand } from "./product-write-api";
import type { PickerOption } from "./types";

const NAME_MESSAGE = "Vui lòng nhập tên thương hiệu (tối đa 100 ký tự).";

export interface BrandQuickAddDialogProps {
  onCreated: (brand: PickerOption) => void;
  onClose: () => void;
}

export function BrandQuickAddDialog({ onCreated, onClose }: BrandQuickAddDialogProps) {
  const client = useApiClient();
  const [name, setName] = useState("");
  const [error, setError] = useState<string | undefined>(undefined);
  const [saving, setSaving] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (saving) return;
    const trimmed = name.trim();
    if (!trimmed || trimmed.length > 100) {
      setError(NAME_MESSAGE);
      return;
    }
    setError(undefined);
    setSaving(true);
    try {
      const brand = await createBrand(client, trimmed);
      onCreated({ id: brand.id, name: brand.name });
    } catch (err) {
      const field = err instanceof ApiError ? err.problem?.errors?.name?.[0] : undefined;
      setError(field ?? "Không thể thêm thương hiệu. Vui lòng thử lại.");
      setSaving(false);
    }
  }

  return (
    <Dialog title="Thêm thương hiệu" onClose={onClose} dismissable={!saving}>
      <form onSubmit={(e) => void submit(e)} noValidate className="mt-3 space-y-4">
        <TextField id="brand-name" label="Tên thương hiệu" required value={name} onChange={setName} error={error} />
        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" disabled={saving} onClick={onClose}>
            Hủy
          </Button>
          <Button type="submit" loading={saving}>
            Thêm
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
