/**
 * usePosHotkeys (T-309): F3, F4, F6, F8 and F9 run their handler and suppress the browser's own
 * action; nothing runs while a dialog is open, for a held key or when the hook is off (AC-021-82).
 */
import React from "react";
import { describe, it, expect, vi } from "vitest";
import { fireEvent, render } from "../test-utils/render";
import { usePosHotkeys, type PosHotkeyHandlers } from "@/features/sales-documents/usePosHotkeys";

function Host({ handlers, enabled = true }: { handlers: PosHotkeyHandlers; enabled?: boolean }) {
  usePosHotkeys(handlers, enabled);
  return null;
}

const make = () => ({
  onSearch: vi.fn(),
  onPhone: vi.fn(),
  onDiscount: vi.fn(),
  onPaid: vi.fn(),
  onSave: vi.fn(),
});

/** `fireEvent` returns false when the event was cancelled. */
const press = (key: string, init: KeyboardEventInit = {}) => !fireEvent.keyDown(window, { key, ...init });

describe("usePosHotkeys", () => {
  it("runs the handler of each key and prevents the browser default", () => {
    const h = make();
    render(<Host handlers={h} />);
    expect(press("F3")).toBe(true);
    expect(press("F4")).toBe(true);
    expect(press("F6")).toBe(true);
    expect(press("F8")).toBe(true);
    expect(press("F9")).toBe(true);
    expect(h.onSearch).toHaveBeenCalledTimes(1);
    expect(h.onPhone).toHaveBeenCalledTimes(1);
    expect(h.onDiscount).toHaveBeenCalledTimes(1);
    expect(h.onPaid).toHaveBeenCalledTimes(1);
    expect(h.onSave).toHaveBeenCalledTimes(1);
  });

  it("leaves other keys alone", () => {
    const h = make();
    render(<Host handlers={h} />);
    expect(press("F5")).toBe(false);
    expect(press("a")).toBe(false);
    expect(press("F9", { ctrlKey: true })).toBe(false);
    expect(h.onSave).not.toHaveBeenCalled();
  });

  it("does not repeat a held key", () => {
    const h = make();
    render(<Host handlers={h} />);
    press("F9");
    press("F9", { repeat: true });
    press("F9", { repeat: true });
    expect(h.onSave).toHaveBeenCalledTimes(1);
  });

  it("is ignored while a dialog is open", () => {
    const h = make();
    render(
      <>
        <Host handlers={h} />
        <div role="dialog" aria-label="Rời khỏi hóa đơn?" />
      </>,
    );
    expect(press("F9")).toBe(false);
    expect(press("F3")).toBe(false);
    expect(h.onSave).not.toHaveBeenCalled();
    expect(h.onSearch).not.toHaveBeenCalled();
  });

  it("is off when disabled and after unmount", () => {
    const h = make();
    const { rerender, unmount } = render(<Host handlers={h} enabled={false} />);
    expect(press("F9")).toBe(false);
    rerender(<Host handlers={h} enabled />);
    expect(press("F9")).toBe(true);
    unmount();
    expect(press("F9")).toBe(false);
    expect(h.onSave).toHaveBeenCalledTimes(1);
  });

  it("does not suppress a key without a handler (F4 before the phone field exists)", () => {
    const h = { ...make(), onPhone: undefined };
    render(<Host handlers={h} />);
    expect(press("F4")).toBe(false);
  });

  it("always calls the latest handler", () => {
    const first = make();
    const second = make();
    const { rerender } = render(<Host handlers={first} />);
    rerender(<Host handlers={second} />);
    press("F9");
    expect(first.onSave).not.toHaveBeenCalled();
    expect(second.onSave).toHaveBeenCalledTimes(1);
  });
});
