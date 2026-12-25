/**
 * T-271 P-2 (O-43, F-214): the shared Checkbox takes an optional `aria-label`, passed to the input,
 * so a table tick with no visible label ("Chọn tất cả", "Chọn <mã>") can use it instead of a copy of
 * its class string. A tick with a visible `label` keeps that name and gets no `aria-label` attribute.
 */
import { describe, it, expect, vi, afterEach } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import React from "react";
import { Checkbox } from "@/components/ui/checkbox";

afterEach(cleanup);

describe("Checkbox aria-label (O-43)", () => {
  it("finds a tick that has no visible label by its aria-label", () => {
    render(<Checkbox aria-label="Chọn SP-001" checked={false} onChange={() => undefined} />);
    const tick = screen.getByRole("checkbox", { name: "Chọn SP-001" });
    expect(tick.tagName).toBe("INPUT");
    expect(tick).toHaveAttribute("aria-label", "Chọn SP-001");
    expect(tick).not.toBeChecked();
  });

  it("reports the new state through onChange when the named tick is clicked", async () => {
    const onChange = vi.fn();
    render(<Checkbox aria-label="Chọn SP-001" checked={false} onChange={onChange} />);
    await userEvent.click(screen.getByRole("checkbox", { name: "Chọn SP-001" }));
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith(true);
  });

  it("shows and clears the indeterminate state of the named tick", () => {
    const { rerender } = render(<Checkbox aria-label="Chọn tất cả" checked={false} indeterminate onChange={() => undefined} />);
    const tick = screen.getByRole("checkbox", { name: "Chọn tất cả" }) as HTMLInputElement;
    expect(tick.indeterminate).toBe(true);
    rerender(<Checkbox aria-label="Chọn tất cả" checked={false} indeterminate={false} onChange={() => undefined} />);
    expect(tick.indeterminate).toBe(false);
  });

  it("keeps the named tick disabled while the table is loading", () => {
    render(<Checkbox aria-label="Chọn tất cả" checked={false} disabled onChange={() => undefined} />);
    expect(screen.getByRole("checkbox", { name: "Chọn tất cả" })).toBeDisabled();
  });

  it("keeps the visible label as the name and adds no aria-label attribute when none is given", () => {
    render(<Checkbox label="Lặp" checked={false} onChange={() => undefined} />);
    const tick = screen.getByRole("checkbox", { name: "Lặp" });
    expect(tick).not.toHaveAttribute("aria-label");
  });

  it("keeps the shared look: 16 px tick, accent colour, visible ring", () => {
    render(<Checkbox aria-label="Chọn SP-001" checked={false} onChange={() => undefined} />);
    expect(screen.getByRole("checkbox", { name: "Chọn SP-001" })).toHaveClass(
      "size-4",
      "accent-accent",
      "focus-visible:ring-2",
      "focus-visible:ring-ring",
    );
  });
});
