"use client";

/**
 * DisplayOrderInput — inline "Thứ tự" (BR-032, EP-044).
 * Saves on blur or Enter only when the value changed. Empty clears; otherwise ^\d{1,4}$.
 * Invalid input shows a message, restores the previous value and sends nothing.
 * The "Đã lưu" confirmation is announced by the list screen (the row is replaced by the reload).
 */
import React, { useRef, useState } from "react";
import { inputClasses } from "@/components/ui/input";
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
        className={inputClasses("sm", "w-20 px-2 text-right tabular-nums aria-invalid:border-danger")}
      />
      {message && (
        <p role="alert" className="mt-1 max-w-48 wrap-anywhere text-xs text-danger">
          {message}
        </p>
      )}
    </div>
  );
}
