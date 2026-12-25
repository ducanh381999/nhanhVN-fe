"use client";

import React from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";

export interface ConfirmDialogProps {
  title: string;
  message: string;
  confirmLabel: string;
  pending?: boolean;
  error?: string | null;
  onConfirm: () => void;
  onCancel: () => void;
}

/** Modal confirmation built on the shared Dialog (focus trap, Escape, focus restore). */
export function ConfirmDialog({
  title,
  message,
  confirmLabel,
  pending = false,
  error,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  return (
    <Dialog title={title} dismissable={!pending} onClose={onCancel}>
      {/* wrap-anywhere: a name with no space (60 characters or more) must not widen the dialog (BUG-027, P-1). */}
      <p className="mt-2 text-base text-text-2 wrap-anywhere">{message}</p>
      {error && (
        <Alert variant="error" className="mt-2">
          {error}
        </Alert>
      )}
      <div className="mt-4 flex justify-end gap-2">
        <Button variant="secondary" disabled={pending} onClick={onCancel}>
          Huỷ
        </Button>
        <Button variant="destructive" loading={pending} onClick={onConfirm}>
          {confirmLabel}
        </Button>
      </div>
    </Dialog>
  );
}
