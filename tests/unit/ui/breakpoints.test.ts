/**
 * T-289 R-3 (O-27, AC-007-26): every breakpoint is in rem. Tailwind sorts media rules by width only
 * when they share a unit; the three px overrides in globals.css (lg, xl, 2xl) made the lg rules come
 * out before the rem-based sm and md rules. Tailwind's defaults (64rem, 80rem, 96rem) give the same
 * widths at the default root size, so globals.css declares none. This is a static check of the file
 * as text; the drawer columns at 1280 are measured by `tests/e2e/products-list.spec.ts`.
 */
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

/** Every `--breakpoint-*` declaration whose value is in px, as "name: value". Comments are ignored. */
function pxBreakpoints(source: string): string[] {
  const css = source.replace(/\/\*[\s\S]*?\*\//g, "");
  return [...css.matchAll(/(--breakpoint-\S+?)\s*:\s*([^;}]+)[;}]/g)]
    .filter(([, , value]) => /\d\s*px\b/i.test(value))
    .map(([, name, value]) => `${name}: ${value.trim()}`);
}

describe("breakpoints in globals.css", () => {
  it("declares no --breakpoint-* token in px", () => {
    const css = readFileSync(resolve(process.cwd(), "src/app/globals.css"), "utf8");
    expect(pxBreakpoints(css)).toEqual([]);
  });

  it("finds the three px lines this task removed (the check can fail)", () => {
    const before = `@theme {\n  --breakpoint-lg: 1024px;\n  --breakpoint-xl: 1280px;\n  --breakpoint-2xl: 1536px;\n}`;
    expect(pxBreakpoints(before)).toEqual([
      "--breakpoint-lg: 1024px",
      "--breakpoint-xl: 1280px",
      "--breakpoint-2xl: 1536px",
    ]);
  });

  it("lets a breakpoint in rem pass and ignores a px width written in a comment", () => {
    const css = `@theme {\n  /* desktop-first at 1280px+ */\n  --breakpoint-lg: 64rem;\n}`;
    expect(pxBreakpoints(css)).toEqual([]);
  });
});
