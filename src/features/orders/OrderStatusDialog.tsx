"use client";

/**
 * OrderStatusDialog: confirms one status change of one order and sends it (EP-067; technical-design
 * §27.5; AC-023-81, 82, 95, 97, 98, 102, 104, 105).
 *
 * - It keeps its own copy of the order, so a reload of the list behind it cannot change its text.
 * - One `requestId` per opened dialog and chosen store, kept over retries (ADR-039).
 * - A ref locks the confirm action while a request runs: a second press sends nothing.
 */
import React, { useId, useRef, useState } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Select } from "@/components/ui/select";
import { useDepotFilter } from "@/features/depot-filter/useDepotFilter";
import { newRequestId } from "@/features/sales-documents/pos-api";
import { useApiClient } from "@/lib/api/use-api-client";
import {
  classifyStatusChangeError,
  effectSentence,
  unrefundedSentence,
  type StatusChangeFailure,
} from "./order-status-change";
import { changeOrderStatus } from "./orders-api";
import type { OrderListItem, OrderNextStatus } from "./types";

/** "Đổi kho hàng": the only move that names a target store (BR-138). */
const CHANGE_STORE_STATUS = 73;

export interface OrderStatusDialogProps {
  /** The order as it was when the status was chosen. */
  order: OrderListItem;
  /** The chosen entry of `order.nextStatuses`. */
  target: OrderNextStatus;
  /** Load the list again with the same filters, tab, sort and page. */
  onReload: () => void;
  onClose: () => void;
}

export function OrderStatusDialog({ order: openedOrder, target, onReload, onClose }: OrderStatusDialogProps) {
  const [order] = useState(openedOrder);
  const client = useApiClient();
  const { depots, status: depotsStatus } = useDepotFilter();
  const storeId = useId();
  const [targetDepotId, setTargetDepotId] = useState("");
  const [failure, setFailure] = useState<StatusChangeFailure | null>(null);
  const [sending, setSending] = useState(false);
  const sendingRef = useRef(false);
  const requestIds = useRef(new Map<string, string>());

  const targetStatus = Number(target.status);
  const changesStore = targetStatus === CHANGE_STORE_STATUS;
  const closed = failure?.kind === "stale" || failure?.kind === "refused";
  const description = [
    `Chuyển đơn hàng ${String(order.number)} sang trạng thái "${target.statusName}"?`,
    effectSentence(target.stockEffect, order.depotName),
    unrefundedSentence(order, targetStatus),
  ]
    .filter(Boolean)
    .join(" ");

  function requestIdFor(store: string): string {
    const known = requestIds.current.get(store);
    if (known) return known;
    const made = newRequestId();
    requestIds.current.set(store, made);
    return made;
  }

  async function confirm() {
    if (sendingRef.current || (changesStore && targetDepotId === "")) return;
    sendingRef.current = true;
    setSending(true);
    setFailure(null);
    try {
      await changeOrderStatus(client, order.id, {
        requestId: requestIdFor(targetDepotId),
        expectedStatus: Number(order.status),
        targetStatus,
        ...(changesStore ? { expectedDepotId: order.depotId, targetDepotId } : {}),
      });
      onReload();
      onClose();
    } catch (err) {
      const found = classifyStatusChangeError(err);
      setFailure(found);
      if (found.kind === "stale") onReload();
    } finally {
      sendingRef.current = false;
      setSending(false);
    }
  }

  function close() {
    if (failure?.kind === "refused") onReload();
    onClose();
  }

  return (
    <Dialog title="Đổi trạng thái đơn hàng" description={description} dismissable={!sending} onClose={close}>
      {changesStore && !closed && (
        <div className="mt-3">
          {depotsStatus === "error" ? (
            <Alert variant="error">Không tải được danh sách cửa hàng.</Alert>
          ) : (
            <>
              <label htmlFor={storeId} className="mb-1 block text-sm font-medium text-text-2">
                Cửa hàng mới
              </label>
              <Select
                id={storeId}
                placeholder="Chọn cửa hàng"
                options={depots.filter((d) => d.id !== order.depotId).map((d) => ({ value: d.id, label: d.name }))}
                value={targetDepotId}
                disabled={sending || depotsStatus !== "success"}
                onChange={(v) => {
                  setTargetDepotId(String(v));
                  // The message of the other store no longer applies.
                  setFailure(null);
                }}
              />
            </>
          )}
        </div>
      )}
      {failure && (
        <Alert variant="error" className="mt-3">
          {failure.kind === "stock" ? (
            <ul className="wrap-anywhere">
              {failure.lines.map((line, i) => (
                <li key={i}>{line}</li>
              ))}
            </ul>
          ) : (
            <p>{failure.message}</p>
          )}
          {failure.kind === "retry" && failure.traceId && (
            <p className="mt-1 font-mono text-xs text-text-2">Trace: {failure.traceId}</p>
          )}
        </Alert>
      )}
      <div className="mt-4 flex justify-end gap-2">
        <Button type="button" variant="secondary" disabled={sending} onClick={close}>
          {closed ? "Đóng" : "Huỷ"}
        </Button>
        {!closed && (
          <Button
            type="button"
            loading={sending}
            disabled={sending || (changesStore && targetDepotId === "")}
            onClick={confirm}
          >
            Xác nhận
          </Button>
        )}
      </div>
    </Dialog>
  );
}
