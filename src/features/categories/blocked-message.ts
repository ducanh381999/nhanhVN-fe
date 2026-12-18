/**
 * Formats a 409 CategoryDeleteBlocked body (categories-api "Frontend notes"):
 * one line per blocked item, then the hint to deactivate instead.
 */
import { ApiError } from "@/lib/api/client";
import type { CategoryBlockedItem } from "./types";

export const DELETE_HINT = 'Hãy dùng "Ngừng hoạt động" thay vì xóa.';

const fmt = new Intl.NumberFormat("vi-VN");

export function formatBlockedLines(blocked: CategoryBlockedItem[]): string[] {
  const lines = blocked.map((b) => {
    const parts: string[] = [];
    if (Number(b.productCount) > 0) parts.push(`${fmt.format(Number(b.productCount))} sản phẩm`);
    if (Number(b.childCount) > 0) parts.push(`${fmt.format(Number(b.childCount))} danh mục con`);
    return `${b.name}: đang có ${parts.join(" và ")}`;
  });
  return [...lines, DELETE_HINT];
}

/** Returns the message lines for a delete failure (blocked list or generic text). */
export function deleteErrorLines(e: unknown): string[] {
  if (e instanceof ApiError && e.status === 409) {
    const blocked = (e.problem as unknown as { blocked?: CategoryBlockedItem[] }).blocked;
    if (Array.isArray(blocked) && blocked.length > 0) return formatBlockedLines(blocked);
  }
  return [e instanceof ApiError && e.message ? e.message : "Có lỗi xảy ra. Vui lòng thử lại."];
}
