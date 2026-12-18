"use client";

/**
 * CategoryForm — SCR-025 (add + edit). EP-042 (create), EP-043 (update), EP-049 (parents),
 * EP-050 (files). AC-019-10, -12..28, -42..49, -53. technical-design §21.4.
 */
import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { PageContainer } from "@/components/layout/page-container";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { createCategory, updateCategory } from "@/features/categories/categories-api";
import { CATEGORY_STATUS_LABELS, type CategoryDetail, type CategoryStatus } from "@/features/categories/types";
import type { ApiError } from "@/lib/api/client";
import { useApiClient } from "@/lib/api/use-api-client";
import { CategoryFileField } from "./CategoryFileField";
import { ParentPicker, parentLabel } from "./ParentPicker";
import { RichTextEditor } from "./RichTextEditor";
import { TagInput } from "./TagInput";
import { toFormValues, toWriteBody, validateCategory, type CategoryFormValues } from "./validation";

export interface CategoryFormProps {
  /** Present in edit mode (EP-041 → EP-043); absent in create mode (EP-042). */
  initialData?: CategoryDetail;
}

const LIST_PATH = "/products/categories";
const STATUS_OPTIONS = (Object.keys(CATEGORY_STATUS_LABELS) as CategoryStatus[]).map((value) => ({
  value,
  label: CATEGORY_STATUS_LABELS[value],
}));
const SHOW_ON_HOME_OPTIONS = [
  { value: "no", label: "Không" },
  { value: "yes", label: "Có" },
];
const FIELD_KEYS = new Set<string>([
  "name",
  "code",
  "parentId",
  "status",
  "showOnHome",
  "displayOrder",
  "description",
  "tags",
  "metaTitle",
  "metaDescription",
  "metaKeywords",
  "imageFileId",
  "iconFileId",
  "contentHtml",
]);

/** "tags[0]" → "tags"; keeps only keys that belong to a field of this form. */
function fieldKey(raw: string): string | null {
  const key = raw.replace(/\[\d+\]$/, "");
  const normalized = key.charAt(0).toLowerCase() + key.slice(1);
  return FIELD_KEYS.has(normalized) ? normalized : null;
}

const cardClass = "rounded border border-gray-200 bg-white p-4 space-y-4";
const textareaClass =
  "w-full rounded border border-gray-300 px-3 py-2 text-sm outline-none focus:border-primary-500 focus:ring-1 focus:ring-primary-500";

export function CategoryForm({ initialData }: CategoryFormProps) {
  const router = useRouter();
  const client = useApiClient();
  const isEdit = !!initialData;
  const [values, setValues] = useState<CategoryFormValues>(() => toFormValues(initialData));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  function set<K extends keyof CategoryFormValues>(key: K, value: CategoryFormValues[K]) {
    setValues((p) => ({ ...p, [key]: value }));
    setErrors((p) => {
      if (!p[key]) return p;
      const c = { ...p };
      delete c[key];
      return c;
    });
  }

  async function handleSubmit(ev: React.FormEvent) {
    ev.preventDefault();
    if (submitting) return;
    const v = validateCategory(values);
    if (Object.keys(v).length > 0) {
      setErrors(v);
      return;
    }
    setErrors({});
    setSubmitError(null);
    setSubmitting(true);
    try {
      const body = toWriteBody(values);
      if (initialData) await updateCategory(client, initialData.id, body);
      else await createCategory(client, body);
      router.push(LIST_PATH);
    } catch (err) {
      const ae = err as ApiError;
      const server = ae.problem?.errors;
      const mapped: Record<string, string> = {};
      let unmapped: string | null = null;
      if ((ae.status === 400 || ae.status === 409) && server) {
        for (const [k, msgs] of Object.entries(server)) {
          const message = Array.isArray(msgs) ? msgs[0] : String(msgs);
          const key = fieldKey(k);
          if (key) mapped[key] = mapped[key] ?? message;
          else unmapped = unmapped ?? message;
        }
      }
      setErrors(mapped);
      // AC-019-53: anything that is not a field error is shown as a generic message; input is kept.
      setSubmitError(
        Object.keys(mapped).length > 0 && !unmapped ? null : (unmapped ?? "Không thể lưu danh mục. Vui lòng thử lại."),
      );
    } finally {
      setSubmitting(false);
    }
  }

  function text(
    key: "name" | "code" | "displayOrder" | "metaTitle" | "metaKeywords",
    label: string,
    opts: { required?: boolean; inputMode?: "numeric" } = {},
  ) {
    const id = `cat-${key}`;
    const err = errors[key];
    return (
      <div>
        <label htmlFor={id} className="mb-1 block text-sm font-medium text-gray-700">
          {label}
          {opts.required && (
            <span aria-hidden="true" className="ml-1 text-danger-600">
              *
            </span>
          )}
        </label>
        <Input
          id={id}
          value={values[key]}
          // No maxLength: over-long text is reported by the validation message, not silently cut.
          inputMode={opts.inputMode}
          aria-required={opts.required ? "true" : undefined}
          aria-invalid={err ? "true" : undefined}
          aria-describedby={err ? `${id}-error` : undefined}
          onChange={(e) => set(key, e.target.value)}
        />
        {err && (
          <p id={`${id}-error`} role="alert" className="mt-0.5 text-xs text-danger-600">
            {err}
          </p>
        )}
      </div>
    );
  }

  function area(key: "description" | "metaDescription", label: string) {
    const id = `cat-${key}`;
    const err = errors[key];
    return (
      <div>
        <label htmlFor={id} className="mb-1 block text-sm font-medium text-gray-700">
          {label}
        </label>
        <textarea
          id={id}
          rows={3}
          value={values[key]}
          aria-invalid={err ? "true" : undefined}
          aria-describedby={err ? `${id}-error` : undefined}
          onChange={(e) => set(key, e.target.value)}
          className={textareaClass}
        />
        {err && (
          <p id={`${id}-error`} role="alert" className="mt-0.5 text-xs text-danger-600">
            {err}
          </p>
        )}
      </div>
    );
  }

  return (
    <PageContainer
      title={isEdit ? "Sửa danh mục" : "Thêm danh mục"}
      breadcrumbs={[{ label: "Danh mục", href: LIST_PATH }, { label: isEdit ? "Sửa" : "Thêm mới" }]}
    >
      <form onSubmit={(e) => void handleSubmit(e)} noValidate>
        {submitError && (
          <div role="alert" className="mb-4 rounded border border-danger-200 bg-danger-50 px-4 py-2 text-sm text-danger-700">
            {submitError}
          </div>
        )}
        <div className="grid gap-4 lg:grid-cols-2">
          <section aria-labelledby="cat-card-info" className={cardClass}>
            <div className="flex items-center justify-between gap-3">
              <h3 id="cat-card-info" className="text-base font-semibold text-gray-900">
                Thông tin
              </h3>
              <div className="w-44">
                <Select
                  aria-label="Trạng thái"
                  options={STATUS_OPTIONS}
                  value={values.status}
                  onChange={(v) => set("status", v as CategoryStatus)}
                />
              </div>
            </div>
            {text("name", "Tên", { required: true })}
            {text("code", "Mã", { required: true })}
            <ParentPicker
              value={values.parentId}
              initialLabel={parentLabel(initialData?.parentName ?? null, initialData?.parentStatus ?? null)}
              excludeId={initialData?.id}
              onChange={(id) => set("parentId", id)}
              error={errors.parentId}
            />
            <div>
              <span aria-hidden="true" className="mb-1 block text-sm font-medium text-gray-700">
                Hiển thị trang chủ
              </span>
              <Select
                aria-label="Hiển thị trang chủ"
                options={SHOW_ON_HOME_OPTIONS}
                value={values.showOnHome ? "yes" : "no"}
                onChange={(v) => set("showOnHome", v === "yes")}
              />
            </div>
            {text("displayOrder", "Thứ tự", { inputMode: "numeric" })}
            {area("description", "Mô tả")}
            <TagInput label="Tag website" tags={values.tags} onChange={(t) => set("tags", t)} error={errors.tags} />
          </section>

          <div className="space-y-4">
            <section aria-labelledby="cat-card-meta" className={cardClass}>
              <h3 id="cat-card-meta" className="text-base font-semibold text-gray-900">
                Meta tag
              </h3>
              {text("metaTitle", "Tiêu đề trang")}
              {area("metaDescription", "Mô tả trang")}
              {text("metaKeywords", "Từ khóa trang")}
            </section>

            <section aria-labelledby="cat-card-image" className={cardClass}>
              <h3 id="cat-card-image" className="text-base font-semibold text-gray-900">
                Ảnh
              </h3>
              <CategoryFileField
                kind="image"
                label="Ảnh"
                alt={`Ảnh ${values.name.trim()}`.trim()}
                fileId={values.imageFileId}
                onChange={(id) => set("imageFileId", id)}
                error={errors.imageFileId}
              />
              <CategoryFileField
                kind="icon"
                label="Icon"
                alt={`Icon ${values.name.trim()}`.trim()}
                fileId={values.iconFileId}
                onChange={(id) => set("iconFileId", id)}
                error={errors.iconFileId}
              />
            </section>
          </div>
        </div>

        <section aria-labelledby="cat-card-content" className={`${cardClass} mt-4`}>
          <h3 id="cat-card-content" className="text-base font-semibold text-gray-900">
            Mô tả chi tiết
          </h3>
          <RichTextEditor
            value={values.contentHtml}
            onChange={(html) => set("contentHtml", html)}
            invalid={!!errors.contentHtml}
            describedBy={errors.contentHtml ? "cat-contentHtml-error" : undefined}
          />
          {errors.contentHtml && (
            <p id="cat-contentHtml-error" role="alert" className="text-xs text-danger-600">
              {errors.contentHtml}
            </p>
          )}
        </section>

        <div className="mt-6 flex gap-3">
          <Button
            type="submit"
            loading={submitting}
            className="bg-green-700 hover:bg-green-800 focus-visible:ring-green-600 disabled:bg-green-300"
          >
            Lưu
          </Button>
          <Button type="button" variant="secondary" disabled={submitting} onClick={() => router.push(LIST_PATH)}>
            Hủy
          </Button>
        </div>
      </form>
    </PageContainer>
  );
}
