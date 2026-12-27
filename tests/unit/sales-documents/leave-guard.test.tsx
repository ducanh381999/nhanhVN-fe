/**
 * useLeaveGuard (T-309): a confirmation before a tab close and before an in-app link is followed
 * while an invoice has lines (AC-021-81). Nothing is stored in either case.
 */
import React from "react";
import { afterEach, describe, it, expect, vi } from "vitest";
import userEvent from "@testing-library/user-event";
import { fireEvent, render, screen } from "../test-utils/render";
import { useLeaveGuard } from "@/features/sales-documents/useLeaveGuard";

function Host({ active }: { active: boolean }) {
  const guard = useLeaveGuard(active);
  return (
    <div>
      <a href="/sales/stores/retail">Danh sách</a>
      <a href="https://example.com/x">Ngoài</a>
      <a href="#top">Neo</a>
      <a href="/other" target="_blank">Tab mới</a>
      <p data-testid="pending">{guard.pending ?? "none"}</p>
      <button type="button" onClick={guard.confirm}>
        ok
      </button>
      <button type="button" onClick={guard.cancel}>
        no
      </button>
    </div>
  );
}

/** Records the link clicks that reach the page and stops jsdom from "navigating". */
function recordClicks() {
  const clicks: string[] = [];
  const onClick = (e: MouseEvent) => {
    const a = (e.target as Element).closest("a");
    if (a) {
      clicks.push(a.getAttribute("href") ?? "");
      e.preventDefault();
    }
  };
  document.addEventListener("click", onClick);
  return { clicks, stop: () => document.removeEventListener("click", onClick) };
}

let stop: (() => void) | null = null;
afterEach(() => stop?.());

describe("in-app links", () => {
  it("holds a click on an internal link and asks, without following it", async () => {
    const rec = recordClicks();
    stop = rec.stop;
    render(<Host active />);
    await userEvent.click(screen.getByRole("link", { name: "Danh sách" }));
    expect(screen.getByTestId("pending")).toHaveTextContent("/sales/stores/retail");
    expect(rec.clicks).toEqual([]);
  });

  it("follows the link once the user confirms", async () => {
    const rec = recordClicks();
    stop = rec.stop;
    render(<Host active />);
    await userEvent.click(screen.getByRole("link", { name: "Danh sách" }));
    await userEvent.click(screen.getByRole("button", { name: "ok" }));
    expect(rec.clicks).toEqual(["/sales/stores/retail"]);
    expect(screen.getByTestId("pending")).toHaveTextContent("none");
  });

  it("drops the link when the user cancels", async () => {
    const rec = recordClicks();
    stop = rec.stop;
    render(<Host active />);
    await userEvent.click(screen.getByRole("link", { name: "Danh sách" }));
    await userEvent.click(screen.getByRole("button", { name: "no" }));
    expect(rec.clicks).toEqual([]);
    expect(screen.getByTestId("pending")).toHaveTextContent("none");
  });

  it("does nothing while no invoice has lines", async () => {
    const rec = recordClicks();
    stop = rec.stop;
    render(<Host active={false} />);
    await userEvent.click(screen.getByRole("link", { name: "Danh sách" }));
    expect(rec.clicks).toEqual(["/sales/stores/retail"]);
    expect(screen.getByTestId("pending")).toHaveTextContent("none");
  });

  it("lets pass a link to another site, an anchor on the page, a new tab and a modified click", async () => {
    const rec = recordClicks();
    stop = rec.stop;
    render(<Host active />);
    await userEvent.click(screen.getByRole("link", { name: "Ngoài" }));
    await userEvent.click(screen.getByRole("link", { name: "Neo" }));
    await userEvent.click(screen.getByRole("link", { name: "Tab mới" }));
    fireEvent.click(screen.getByRole("link", { name: "Danh sách" }), { ctrlKey: true });
    expect(rec.clicks).toEqual(["https://example.com/x", "#top", "/other", "/sales/stores/retail"]);
    expect(screen.getByTestId("pending")).toHaveTextContent("none");
  });
});

describe("closing the tab", () => {
  it("asks the browser for a confirmation while active", () => {
    render(<Host active />);
    const e = new Event("beforeunload", { cancelable: true });
    window.dispatchEvent(e);
    expect(e.defaultPrevented).toBe(true);
  });

  it("does not ask while inactive, and stops after unmount", () => {
    const { rerender, unmount } = render(<Host active={false} />);
    const a = new Event("beforeunload", { cancelable: true });
    window.dispatchEvent(a);
    expect(a.defaultPrevented).toBe(false);
    rerender(<Host active />);
    unmount();
    const b = new Event("beforeunload", { cancelable: true });
    window.dispatchEvent(b);
    expect(b.defaultPrevented).toBe(false);
  });
});

describe("cleanup", () => {
  it("removes its listeners when it becomes inactive", () => {
    const spy = vi.spyOn(document, "removeEventListener");
    const { rerender } = render(<Host active />);
    rerender(<Host active={false} />);
    expect(spy).toHaveBeenCalledWith("click", expect.any(Function), true);
    spy.mockRestore();
  });
});
