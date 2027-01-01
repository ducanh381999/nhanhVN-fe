/**
 * The words and the error rules of a status change (EP-067; technical-design §27.5; wording ASSUMPTION B-1).
 * The effect of a move is the server's `stockEffect`: no transition table or stock rule is copied here.
 */
import { ApiError } from "@/lib/api/client";
import { toNumber } from "@/lib/format/number";
import { formatAmount } from "@/features/sales-documents/format";
import type { OrderListItem, OrderStockEffect, OrderStockError } from "./types";

/** The sentence of the effect on the stock; `none` has no sentence. `depotName` is the order's store. */
export function effectSentence(effect: OrderStockEffect, depotName: string): string | null {
  switch (effect) {
    case "none":
      return null;
    case "hold":
      return `Hệ thống sẽ giữ tồn cho đơn hàng tại ${depotName}.`;
    case "release":
      return "Hệ thống sẽ trả tồn: số hàng của đơn được tính lại vào Có thể bán.";
    case "transfer":
      return "Phần giữ tồn chuyển sang cửa hàng được chọn. Hệ thống không chuyển hàng giữa các cửa hàng.";
    case "ship":
      return "Số hàng của đơn chuyển từ Tạm giữ sang Đang giao hàng.";
    case "issue":
      return `Hệ thống sẽ xuất kho: Tồn tại ${depotName} giảm theo số lượng của đơn.`;
    case "restore":
      return `Hệ thống sẽ hoàn kho: hàng được trả lại ${depotName}.`;
  }
}

/** A move from 60 to 63 with money received says it is not refunded, for every channel (AC-023-95, ASSUMPTION B-2). */
export function unrefundedSentence(order: OrderListItem, targetStatus: number): string | null {
  if (Number(order.status) !== 60 || targetStatus !== 63) return null;
  const received = toNumber(order.totalAmount) - toNumber(order.balanceAmount);
  return received > 0 ? `Số tiền đã thu ${formatAmount(received)} đ sẽ không được hệ thống hoàn lại.` : null;
}

export type StatusChangeFailure =
  /** The list is out of date: nothing to confirm any more, reload at once. */
  | { kind: "stale"; message: string }
  /** The move cannot be made: nothing to confirm, reload when the dialog closes. */
  | { kind: "refused"; message: string }
  /** Not enough stock: one line per short product; the dialog stays. */
  | { kind: "stock"; lines: string[] }
  /** Nothing else is known to be wrong: the confirm button is the retry. */
  | { kind: "retry"; message: string; traceId?: string };

const BUSY = "Hệ thống đang bận, vui lòng thử lại.";
const FAILED = "Không đổi được trạng thái đơn hàng. Vui lòng thử lại.";

type ProblemExtras = { code?: string; stockErrors?: OrderStockError[] };

/** One row of the table "After the answer" of technical-design §27.5 for each failure of EP-067. */
export function classifyStatusChangeError(err: unknown): StatusChangeFailure {
  if (!(err instanceof ApiError)) return { kind: "retry", message: FAILED };
  const problem = err.problem as ApiError["problem"] & ProblemExtras;
  if (err.status === 404) return { kind: "stale", message: "Đơn hàng không còn tồn tại." };
  if (err.status === 409 && problem.code === "orderChanged") {
    return { kind: "stale", message: "Đơn hàng đã được thay đổi. Danh sách sẽ được tải lại." };
  }
  if (err.status === 409 && problem.code === "conflict") return { kind: "retry", message: BUSY };
  if (
    (err.status === 409 && problem.code === "requestMismatch") ||
    (err.status === 422 && problem.code === "transitionNotAllowed")
  ) {
    return { kind: "refused", message: "Không thể chuyển trạng thái này." };
  }
  if (err.status === 422 && problem.code === "stockInsufficient") {
    const lines = (problem.stockErrors ?? []).map(
      (s) => `${s.productName}: cần ${formatAmount(s.requested)}, có ${formatAmount(s.available)}`,
    );
    return { kind: "stock", lines };
  }
  // A network failure has no answer and so no trace id; its message already says what to check.
  if (err.status === 0) return { kind: "retry", message: err.message };
  return { kind: "retry", message: FAILED, traceId: problem.traceId || undefined };
}
