"use client";

/**
 * DisplayOrderInput — inline "Thứ tự" (BR-032, EP-044).
 * Saves on blur or Enter only when the value changed. Empty clears; otherwise ^\d{1,4}$.
 * Invalid input shows a message, restores the previous value and sends nothing.
 * The "Đã lưu" confirmation is announced by the list screen (the row is replaced by the reload).
 */
import React, { useRef, useState } from "react";
import { ApiError } from "@/lib/api/client";

export const DISPLAY_ORDER_ERROR = "Thứ tự phải là số nguyên từ 0 đến 9999.";

export interface DisplayOrderInputProps {
  categoryName: string;
  value: number | null;
  /** Resolves when saved; rejects with the failure. */
  onSave: (value: number | null) => Promise<void>;
}

function saveErrorMessage(e: unknown): string {
  if (e instanceof ApiError) {
    const field = e.problem?.errors?.displayOrder?.[0];
    if (field) return field;
    if (e.message) return e.message;
  }
  return "Không lưu được thứ tự. Vui lòng thử lại.";
}

export function DisplayOrderInput({ categoryName, value, onSave }: DisplayOrderInputProps) {
  const original = value === null ? "" : String(value);
  const [text, setText] = useState(original);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const busy = useRef(false);

  async function commit() {
    if (busy.current) return;
    const trimmed = text.trim();
    if (trimmed === original) {
      setText(original);
      return;
    }
    if (trimmed !== "" && !/^\d{1,4}$/.test(trimmed)) {
      setMessage(DISPLAY_ORDER_ERROR);
      setText(original);
      return;
    }
    busy.current = true;
    setSaving(true);
    setMessage(null);
    try {
      await onSave(trimmed === "" ? null : Number(trimmed));
    } catch (e) {
      setMessage(saveErrorMessage(e));
      setText(original);
    } finally {
      busy.current = false;
      setSaving(false);
    }
  }

  return (
    <div>
      <input
        type="text"
        inputMode="numeric"
        maxLength={5}
        aria-label={`Thứ tự ${categoryName}`}
        aria-invalid={message ? true : undefined}
        value={text}
        disabled={saving}
        onChange={(e) => setText(e.target.value)}
        onBlur={() => void commit()}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            void commit();
          }
        }}
        className="h-8 w-20 rounded border border-gray-300 bg-white px-2 text-right text-sm tabular-nums outline-none focus:border-primary-500 focus:ring-1 focus:ring-primary-500 disabled:bg-gray-50 disabled:text-gray-400"
      />
      {message && (
        <p role="alert" className="mt-1 max-w-48 text-xs text-danger-600">
          {message}
        </p>
      )}
    </div>
  );
}
