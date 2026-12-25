"use client";

/**
 * CategoryForm — SCR-025 (add + edit). EP-042 (create), EP-043 (update), EP-049 (parents),
 * EP-050 (files). AC-019-10, -12..28, -42..49, -53. technical-design §21.4.
 */
import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { PageContainer } from "@/components/layout/page-container";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input, inputClasses } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { cn } from "@/lib/utils";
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

const LABEL = "mb-1 block text-sm font-medium text-text-2";
/** Danger border on a field that has an error; it applies only while `aria-invalid` is set (PD-18). */
const INVALID = "aria-invalid:border-danger";
/** The four cards: one raised surface each, one padding. */
const CARD = "min-w-0 space-y-4 rounded-card border border-line bg-surface-card p-4 sm:p-5";
const CARD_HEADING = "text-lg font-medium text-text";

/** Links a field to its message: `aria-invalid` and `aria-describedby` while it has an error. */
function fieldProps(id: string, error?: string) {
  return {
    "aria-invalid": error ? (true as const) : undefined,
    "aria-describedby": error ? `${id}-error` : undefined,
  };
}

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={`${id}-error`} role="alert" className="mt-1 wrap-anywhere text-xs text-danger">
      {message}
    </p>
  );
}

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
        <label htmlFor={id} className={LABEL}>
          {label}
          {opts.required && (
            <span aria-hidden="true" className="ml-1 text-danger">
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
          className={INVALID}
          {...fieldProps(id, err)}
          onChange={(e) => set(key, e.target.value)}
        />
        <FieldError id={id} message={err} />
      </div>
    );
  }

  function area(key: "description" | "metaDescription", label: string) {
    const id = `cat-${key}`;
    const err = errors[key];
    return (
      <div>
        <label htmlFor={id} className={LABEL}>
          {label}
        </label>
        {/* The textarea takes the same focus pattern as the inputs: the shared `inputClasses()`. */}
        <textarea
          id={id}
          rows={3}
          value={values[key]}
          {...fieldProps(id, err)}
          onChange={(e) => set(key, e.target.value)}
          className={inputClasses("md", cn("h-auto py-2", INVALID))}
        />
        <FieldError id={id} message={err} />
      </div>
    );
  }

  return (
    <PageContainer
      title={isEdit ? "Sửa danh mục" : "Thêm danh mục"}
      breadcrumbs={[{ label: "Danh mục", href: LIST_PATH }, { label: isEdit ? "Sửa" : "Thêm mới" }]}
    >
      <form onSubmit={(e) => void handleSubmit(e)} noValidate className="flex flex-col gap-4">
        {submitError && <Alert variant="error">{submitError}</Alert>}
        <div className="grid gap-4 lg:grid-cols-2">
          <section aria-labelledby="cat-card-info" className={CARD}>
            <div className="flex items-center justify-between gap-3">
              <h3 id="cat-card-info" className={CARD_HEADING}>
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
              {/* A real label names the select (it was a hidden span plus an aria-label; the words are the same). */}
              <label htmlFor="cat-showOnHome" className={LABEL}>
                Hiển thị trang chủ
              </label>
              <Select
                id="cat-showOnHome"
                options={SHOW_ON_HOME_OPTIONS}
                value={values.showOnHome ? "yes" : "no"}
                onChange={(v) => set("showOnHome", v === "yes")}
              />
            </div>
            {text("displayOrder", "Thứ tự", { inputMode: "numeric" })}
            {area("description", "Mô tả")}
            <TagInput label="Tag website" tags={values.tags} onChange={(t) => set("tags", t)} error={errors.tags} />
          </section>

          <div className="min-w-0 space-y-4">
            <section aria-labelledby="cat-card-meta" className={CARD}>
              <h3 id="cat-card-meta" className={CARD_HEADING}>
                Meta tag
              </h3>
              {text("metaTitle", "Tiêu đề trang")}
              {area("metaDescription", "Mô tả trang")}
              {text("metaKeywords", "Từ khóa trang")}
            </section>

            <section aria-labelledby="cat-card-image" className={CARD}>
              <h3 id="cat-card-image" className={CARD_HEADING}>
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

        <section aria-labelledby="cat-card-content" className={CARD}>
          <h3 id="cat-card-content" className={CARD_HEADING}>
            Mô tả chi tiết
          </h3>
          <RichTextEditor
            value={values.contentHtml}
            onChange={(html) => set("contentHtml", html)}
            invalid={!!errors.contentHtml}
            describedBy={errors.contentHtml ? "cat-contentHtml-error" : undefined}
          />
          <FieldError id="cat-contentHtml" message={errors.contentHtml} />
        </section>

        <div className="flex flex-wrap gap-3">
          {/* "Lưu" was green and takes the accent (OQ-287-6). */}
          <Button type="submit" variant="primary" loading={submitting}>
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
