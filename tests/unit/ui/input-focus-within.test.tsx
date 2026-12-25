/**
 * T-289 R-1 (P-4, AC-007-15, AC-007-28): `inputClasses()` carries the three `focus-within:` twins of
 * the three `focus:` classes. A native date input has a last Tab stop (the calendar icon) where
 * `:focus` stops matching and `:focus-within` still does, so the ring stays on every stop. jsdom has
 * no layout or focus-visible painting, so these tests check the class contract only; the ring on the
 * calendar-icon stop is measured by `tests/e2e/products-list.spec.ts`.
 */
import { describe, it, expect, afterEach } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import React from "react";
import { Input, inputClasses } from "@/components/ui/input";

afterEach(cleanup);

const FOCUS = ["focus:border-ring", "focus:ring-1", "focus:ring-ring"];
const FOCUS_WITHIN = ["focus-within:border-ring", "focus-within:ring-1", "focus-within:ring-ring"];

const tokens = (classes: string) => classes.split(/\s+/).filter(Boolean);

describe("inputClasses focus-within twins", () => {
  it.each(["sm", "md"] as const)("has the three focus: classes and the three focus-within: twins at size %s", (size) => {
    expect(tokens(inputClasses(size))).toEqual(expect.arrayContaining([...FOCUS, ...FOCUS_WITHIN]));
  });

  it("keeps both sets when the invalid border is passed", () => {
    const classes = tokens(inputClasses("md", "aria-invalid:border-danger"));
    expect(classes).toEqual(expect.arrayContaining([...FOCUS, ...FOCUS_WITHIN, "aria-invalid:border-danger"]));
  });

  it("keeps one copy when a caller repeats the twins (DATE_FOCUS in the product filter drawer)", () => {
    const classes = tokens(
      inputClasses(
        "md",
        "aria-invalid:border-danger focus-within:border-ring focus-within:ring-1 focus-within:ring-ring aria-invalid:focus-within:border-danger",
      ),
    );
    for (const twin of FOCUS_WITHIN) expect(classes.filter((c) => c === twin)).toHaveLength(1);
    expect(classes).toContain("aria-invalid:focus-within:border-danger");
  });

  it("is on the rendered Input, so every text field gets both sets", () => {
    render(<Input aria-label="Tên" />);
    expect(screen.getByLabelText("Tên")).toHaveClass(...FOCUS, ...FOCUS_WITHIN);
  });

  it("is on a native date input that uses inputClasses", () => {
    render(<input type="date" aria-label="Ngày tạo từ" className={inputClasses("md")} />);
    expect(screen.getByLabelText("Ngày tạo từ")).toHaveClass(...FOCUS, ...FOCUS_WITHIN);
  });
});
