/**
 * Client-side validation and request mapping for SCR-025, mirroring CategoryWriteFields
 * (categories-api.md v1, BR-027..BR-029, BR-035, BR-038). The server stays authoritative.
 */
import type { CategoryDetail, CategoryStatus, CategoryWriteFields } from "@/features/categories/types";

export const CONTENT_MAX = 100_000;
export const TAG_MAX_COUNT = 20;
export const TAG_MAX_LENGTH = 50;

export interface CategoryFormValues {
  status: CategoryStatus;
  name: string;
  code: string;
  parentId: string | null;
  showOnHome: boolean;
  displayOrder: string;
  description: string;
  tags: string[];
  metaTitle: string;
  metaDescription: string;
  metaKeywords: string;
  imageFileId: string | null;
  iconFileId: string | null;
  /** HTML produced by the editor; "" when the editor is empty. */
  contentHtml: string;
}

/** Defaults for create (AC-019-10, AC-019-12) or the values of an existing category. */
export function toFormValues(d?: CategoryDetail): CategoryFormValues {
  return {
    status: d?.status ?? "active",
    name: d?.name ?? "",
    code: d?.code ?? "",
    parentId: d?.parentId ?? null,
    showOnHome: d?.showOnHome ?? false,
    displayOrder: d?.displayOrder === null || d?.displayOrder === undefined ? "" : String(d.displayOrder),
    description: d?.description ?? "",
    tags: d?.tags ?? [],
    metaTitle: d?.metaTitle ?? "",
    metaDescription: d?.metaDescription ?? "",
    metaKeywords: d?.metaKeywords ?? "",
    imageFileId: d?.imageFileId ?? null,
    iconFileId: d?.iconFileId ?? null,
    contentHtml: d?.contentHtml ?? "",
  };
}

/** Trim each tag, drop empties, remove duplicates ignoring case keeping the first spelling (AC-019-20). */
export function normalizeTags(tags: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of tags) {
    const tag = raw.trim();
    if (!tag) continue;
    const key = tag.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(tag);
  }
  return out;
}

const DISPLAY_ORDER_RE = /^\d{1,4}$/;

export function validateCategory(v: CategoryFormValues): Record<string, string> {
  const e: Record<string, string> = {};
  const name = v.name.trim();
  const code = v.code.trim();
  if (!name) e.name = "Tên danh mục là bắt buộc (1-200 ký tự).";
  else if (name.length > 200) e.name = "Tên không được vượt quá 200 ký tự.";
  if (!code) e.code = "Mã danh mục là bắt buộc (1-50 ký tự).";
  else if (code.length > 50) e.code = "Mã không được vượt quá 50 ký tự.";
  const order = v.displayOrder.trim();
  if (order && (!DISPLAY_ORDER_RE.test(order) || Number(order) > 9999)) {
    e.displayOrder = "Thứ tự phải là số nguyên từ 0 đến 9999.";
  }
  if (v.description.trim().length > 500) e.description = "Mô tả không được vượt quá 500 ký tự.";
  if (v.metaTitle.trim().length > 255) e.metaTitle = "Tiêu đề trang không được vượt quá 255 ký tự.";
  if (v.metaDescription.trim().length > 500) e.metaDescription = "Mô tả trang không được vượt quá 500 ký tự.";
  if (v.metaKeywords.trim().length > 255) e.metaKeywords = "Từ khóa trang không được vượt quá 255 ký tự.";
  const tags = normalizeTags(v.tags);
  if (tags.some((t) => t.length > TAG_MAX_LENGTH)) e.tags = `Mỗi tag tối đa ${TAG_MAX_LENGTH} ký tự.`;
  else if (tags.length > TAG_MAX_COUNT) e.tags = `Tối đa ${TAG_MAX_COUNT} tag.`;
  if (v.contentHtml.length > CONTENT_MAX) e.contentHtml = "Mô tả chi tiết vượt quá 100.000 ký tự.";
  return e;
}

export function toWriteBody(v: CategoryFormValues): CategoryWriteFields {
  const opt = (s: string) => s.trim() || null;
  const order = v.displayOrder.trim();
  return {
    name: v.name.trim(),
    code: v.code.trim(),
    parentId: v.parentId,
    status: v.status,
    showOnHome: v.showOnHome,
    displayOrder: order ? Number(order) : null,
    description: opt(v.description),
    tags: normalizeTags(v.tags),
    metaTitle: opt(v.metaTitle),
    metaDescription: opt(v.metaDescription),
    metaKeywords: opt(v.metaKeywords),
    imageFileId: v.imageFileId,
    iconFileId: v.iconFileId,
    contentHtml: v.contentHtml.trim() ? v.contentHtml : null,
  };
}
