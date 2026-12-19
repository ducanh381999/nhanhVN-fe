/**
 * EP-050 — upload one category image or icon (multipart), categories-api.md v1.
 * The file stays unattached until a category save references its id (ADR-024 D-7).
 */
import type { ApiClient } from "@/lib/api/client";

import type { components } from "@/lib/api/schema";

type Schemas = components["schemas"];

export type CategoryFileKind = NonNullable<Schemas["CategoryFileUploadForm"]["kind"]>;

/** kind and contentType are precise in the schema; sizeBytes is narrowed (generator widens int32). */
export type CategoryFile = Omit<Schemas["CategoryFileDto"], "sizeBytes"> & {
  sizeBytes: number;
};

export function uploadCategoryFile(client: ApiClient, kind: CategoryFileKind, file: File): Promise<CategoryFile> {
  const form = new FormData();
  form.append("kind", kind);
  form.append("file", file);
  return client.requestForm<CategoryFile>("/api/v1/category-files", form);
}
