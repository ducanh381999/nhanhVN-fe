"use client";

/**
 * "Ảnh sản phẩm" (BR-050, AC-020-32..34). A chosen file is uploaded at once (EP-055); its id
 * is sent on Lưu. A failed upload leaves the previous image unchanged.
 */
import React, { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { ApiError } from "@/lib/api/client";
import { useApiClient } from "@/lib/api/use-api-client";
import { FieldError } from "./fields";
import { loadProductImageUrl } from "./product-image-cache";
import { uploadProductFile } from "./product-write-api";

const ACCEPTED_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_BYTES = 2_097_152;
const SIZE_MESSAGE = "Ảnh tối đa 2 MB.";

/** Early client check; the server checks the content and stays authoritative. */
export function checkProductImage(file: File): string | null {
  if (!ACCEPTED_TYPES.includes(file.type)) return "Chỉ chấp nhận ảnh JPEG, PNG hoặc WebP.";
  if (file.size === 0) return "Vui lòng chọn tệp.";
  if (file.size > MAX_BYTES) return SIZE_MESSAGE;
  return null;
}

function uploadErrorMessage(err: unknown): string {
  if (err instanceof ApiError) {
    if (err.status === 413) return SIZE_MESSAGE;
    const first = err.problem?.errors?.file?.[0];
    if (err.status === 400 && first) return first;
  }
  return "Không tải được tệp. Vui lòng thử lại.";
}

export interface ProductImageFieldProps {
  fileId: string | null;
  /** Legacy image address, shown only when there is no file. */
  imageUrl: string | null;
  onChange: (fileId: string | null) => void;
  onUploadingChange: (uploading: boolean) => void;
  error?: string;
}

export function ProductImageField({ fileId, imageUrl, onChange, onUploadingChange, error }: ProductImageFieldProps) {
  const client = useApiClient();
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [local, setLocal] = useState<{ id: string; url: string } | null>(null);
  const [stored, setStored] = useState<{ id: string; url: string } | null>(null);
  const [broken, setBroken] = useState<string | null>(null);
  const localUrl = local?.url;

  useEffect(() => {
    return () => {
      if (localUrl) URL.revokeObjectURL(localUrl);
    };
  }, [localUrl]);

  const needsFetch = fileId !== null && local?.id !== fileId;
  useEffect(() => {
    if (!needsFetch || !fileId) return;
    let cancelled = false;
    loadProductImageUrl(client, fileId)
      .then((url) => {
        if (!cancelled) setStored({ id: fileId, url });
      })
      .catch(() => {
        // The placeholder stays; a broken image is never shown.
      });
    return () => {
      cancelled = true;
    };
  }, [client, fileId, needsFetch]);

  async function handleFile(file: File) {
    const early = checkProductImage(file);
    if (early) {
      setLocalError(early);
      return;
    }
    setLocalError(null);
    setUploading(true);
    onUploadingChange(true);
    try {
      const saved = await uploadProductFile(client, file);
      setLocal({ id: saved.id, url: URL.createObjectURL(file) });
      onChange(saved.id);
    } catch (err) {
      setLocalError(uploadErrorMessage(err));
    } finally {
      setUploading(false);
      onUploadingChange(false);
    }
  }

  let preview: string | null = null;
  if (fileId === null) preview = imageUrl;
  else if (local?.id === fileId) preview = local.url;
  else if (stored?.id === fileId) preview = stored.url;

  const shownError = localError ?? error;
  const hasImage = fileId !== null || imageUrl !== null;

  return (
    <div>
      {/* `relative`: the file input below is sr-only (absolute), so it must sit inside this box. */}
      <div className="relative flex min-h-24 flex-wrap items-center justify-center gap-3 rounded-control border border-dashed border-line-strong bg-surface-page p-4">
        {preview && preview !== broken ? (
          // eslint-disable-next-line @next/next/no-img-element -- blob: preview or legacy address
          <img
            src={preview}
            alt="Ảnh sản phẩm đã chọn"
            className="size-20 rounded-control object-cover"
            onError={() => setBroken(preview)}
          />
        ) : (
          hasImage && <span className="text-sm text-text-2">Chưa xem được ảnh</span>
        )}
        <input
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          aria-label="Tệp ảnh sản phẩm"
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
          variant="ghost"
          loading={uploading}
          aria-describedby={shownError ? "product-image-error" : undefined}
          className="text-accent-ink hover:text-accent-ink"
          onClick={() => inputRef.current?.click()}
        >
          Upload ảnh sản phẩm
        </Button>
        {hasImage && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={uploading}
            onClick={() => {
              setLocal(null);
              setLocalError(null);
              onChange(null);
            }}
          >
            Xóa ảnh
          </Button>
        )}
      </div>
      <p className="mt-2 text-sm text-text-2">JPEG, PNG hoặc WebP, tối đa 2 MB.</p>
      <FieldError id="product-image-error" message={shownError} />
    </div>
  );
}
