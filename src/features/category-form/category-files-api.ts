/**
 * EP-050 — upload one category image or icon (multipart), categories-api.md v1.
 * The file stays unattached until a category save references its id (ADR-024 D-7).
 */
import type { ApiClient } from "@/lib/api/client";

export type CategoryFileKind = "image" | "icon";

export interface CategoryFile {
  id: string;
  kind: CategoryFileKind;
  contentType: "image/jpeg" | "image/png" | "image/webp";
  sizeBytes: number;
}

export function uploadCategoryFile(client: ApiClient, kind: CategoryFileKind, file: File): Promise<CategoryFile> {
  const form = new FormData();
  form.append("kind", kind);
  form.append("file", file);
  return client.requestForm<CategoryFile>("/api/v1/category-files", form);
}
