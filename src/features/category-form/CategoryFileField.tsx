"use client";

/**
 * CategoryFileField — "Ảnh" / "Icon" with "Chọn file" (BR-037, AC-019-42..46).
 * A chosen file is uploaded at once through EP-050; the returned id is kept in the form
 * and sent on Lưu. A failed upload leaves the previous value unchanged (AC-019-43).
 */
import React, { useEffect, useId, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { ApiError } from "@/lib/api/client";
import { useApiClient } from "@/lib/api/use-api-client";
import { CategoryThumbnail } from "@/features/categories/CategoryThumbnail";
import { uploadCategoryFile, type CategoryFileKind } from "./category-files-api";

const ACCEPTED_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_BYTES: Record<CategoryFileKind, number> = { image: 2_097_152, icon: 524_288 };
const SIZE_MESSAGE: Record<CategoryFileKind, string> = {
  image: "Ảnh tối đa 2 MB.",
  icon: "Icon tối đa 512 KB.",
};
const TYPE_MESSAGE = "Chỉ chấp nhận ảnh JPEG, PNG hoặc WebP.";

/** Early client check; the server result stays authoritative. Returns a message or null. */
export function checkCategoryFile(kind: CategoryFileKind, file: File): string | null {
  if (!ACCEPTED_TYPES.includes(file.type)) return TYPE_MESSAGE;
  if (file.size > MAX_BYTES[kind]) return SIZE_MESSAGE[kind];
  return null;
}

function uploadErrorMessage(err: unknown): string {
  if (err instanceof ApiError) {
    if (err.status === 413) return "Tệp quá lớn.";
    const first = err.problem?.errors?.file?.[0];
    if (err.status === 400 && first) return first;
    if (err.status === 400) {
      const any = Object.values(err.problem?.errors ?? {})[0]?.[0];
      if (any) return any;
    }
  }
  return "Không tải được tệp. Vui lòng thử lại.";
}

export interface CategoryFileFieldProps {
  kind: CategoryFileKind;
  label: string;
  fileId: string | null;
  /** Alt text of the preview, e.g. "Ảnh Nước hoa". */
  alt: string;
  onChange: (fileId: string | null) => void;
  /** Server error from the save (`imageFileId` / `iconFileId`). */
  error?: string;
}

export function CategoryFileField({ kind, label, fileId, alt, onChange, error }: CategoryFileFieldProps) {
  const uid = useId();
  const client = useApiClient();
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [preview, setPreview] = useState<string | null>(null);

  // Revoke a local preview URL when it is replaced or the field unmounts.
  useEffect(() => {
    return () => {
      if (preview) URL.revokeObjectURL(preview);
    };
  }, [preview]);

  async function handleFile(file: File) {
    const early = checkCategoryFile(kind, file);
    if (early) {
      setLocalError(early);
      return;
    }
    setLocalError(null);
    setUploading(true);
    try {
      const saved = await uploadCategoryFile(client, kind, file);
      setPreview(typeof URL.createObjectURL === "function" ? URL.createObjectURL(file) : null);
      onChange(saved.id);
    } catch (err) {
      setLocalError(uploadErrorMessage(err));
    } finally {
      setUploading(false);
    }
  }

  const shownError = localError ?? error ?? null;
  const hasValue = fileId !== null;

  return (
    <div>
      <span id={`${uid}-label`} className="mb-1 block text-sm font-medium text-text-2">
        {label}
      </span>
      <div className="flex flex-wrap items-center gap-3">
        {/* No border on the box: the preview image and the thumbnail draw their own hairline. */}
        <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-control bg-surface-raised">
          {preview ? (
            // eslint-disable-next-line @next/next/no-img-element -- local blob: preview
            <img src={preview} alt={alt} className="h-16 w-16 rounded-sm border border-line object-cover" />
          ) : (
            <CategoryThumbnail fileId={fileId} alt={alt} className="h-16 w-16" />
          )}
        </div>
        <input
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          aria-label={`Tệp ${label}`}
          aria-describedby={shownError ? `${uid}-error` : undefined}
          tabIndex={-1}
          className="sr-only"
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = ""; // allow choosing the same file again
            if (file) void handleFile(file);
          }}
        />
        <Button
          type="button"
          variant="secondary"
          size="sm"
          loading={uploading}
          aria-label={`Chọn file ${label}`}
          onClick={() => inputRef.current?.click()}
        >
          Chọn file
        </Button>
        {hasValue && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={uploading}
            aria-label={`Xóa ${label}`}
            onClick={() => {
              setPreview(null);
              setLocalError(null);
              onChange(null);
            }}
          >
            Xóa
          </Button>
        )}
      </div>
      {shownError && (
        <p id={`${uid}-error`} role="alert" className="mt-1 wrap-anywhere text-xs text-danger">
          {shownError}
        </p>
      )}
    </div>
  );
}
