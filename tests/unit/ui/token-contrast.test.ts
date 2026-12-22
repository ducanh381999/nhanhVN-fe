/**
 * AC-007-18 / technical-design 23.4: contrast proof for the design tokens. Reads
 * src/app/globals.css as text, composites translucent colours over their surface, and
 * computes the WCAG 2.x ratio. Text pairs need 4.5:1; UI borders, focus ring and the accent
 * as a control colour need 3:1. The pair list is copied into docs/unslop-audit.md.
 */
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const css = readFileSync(resolve(process.cwd(), "src/app/globals.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");

/** Every `--name: value;` declaration in the file (:root and @theme blocks). */
const vars = new Map<string, string>();
for (const m of css.matchAll(/(--[\w-]+)\s*:\s*([^;{}]+);/g)) vars.set(m[1], m[2].trim());

type Rgba = { r: number; g: number; b: number; a: number };

function parseColour(name: string): Rgba {
  const raw = vars.get(name);
  if (!raw) throw new Error(`token ${name} is not declared in globals.css`);
  const hex = raw.match(/^#([0-9a-f]{6})$/i);
  if (hex) {
    const n = parseInt(hex[1], 16);
    return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255, a: 1 };
  }
  const fn = raw.match(/^rgb\(\s*(\d+)\s+(\d+)\s+(\d+)\s*(?:\/\s*([\d.]+)\s*)?\)$/);
  if (fn) return { r: +fn[1], g: +fn[2], b: +fn[3], a: fn[4] === undefined ? 1 : +fn[4] };
  throw new Error(`token ${name} has an unsupported value: ${raw}`);
}

function over(fg: Rgba, bg: Rgba): Rgba {
  const a = fg.a;
  return {
    r: fg.r * a + bg.r * (1 - a),
    g: fg.g * a + bg.g * (1 - a),
    b: fg.b * a + bg.b * (1 - a),
    a: 1,
  };
}

function luminance(c: Rgba): number {
  const lin = (v: number) => {
    const s = v / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * lin(c.r) + 0.7152 * lin(c.g) + 0.0722 * lin(c.b);
}

function ratio(a: Rgba, b: Rgba): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

const WHITE: Rgba = { r: 255, g: 255, b: 255, a: 1 };

/** Colour of a token as painted on a surface (the surface can itself be a tint over another surface). */
function on(token: string, surface: Rgba): Rgba {
  return over(parseColour(token), surface);
}

const surfaces = ["--surface-page", "--surface-chrome", "--surface-card", "--surface-raised"] as const;
const card = parseColour("--surface-card");

const TEXT = 4.5;
const UI = 3;

interface Pair {
  name: string;
  fg: (surface: Rgba) => Rgba;
  bg: Rgba;
  min: number;
}

const pairs: Pair[] = [];

// Each text role on each surface.
for (const text of ["--text", "--text-2", "--text-3"]) {
  for (const s of surfaces) {
    const bg = parseColour(s);
    pairs.push({ name: `${text} on ${s}`, fg: (surface) => on(text, surface), bg, min: TEXT });
  }
}

// Accent: text on the accent fill, accent used as text or icon on surfaces, accent ink on its tint.
for (const fill of ["--accent", "--accent-hover"]) {
  pairs.push({ name: `--accent-text on ${fill}`, fg: () => parseColour("--accent-text"), bg: parseColour(fill), min: TEXT });
}
for (const s of surfaces) {
  pairs.push({ name: `--accent on ${s}`, fg: (surface) => on("--accent", surface), bg: parseColour(s), min: TEXT });
}
for (const s of ["--surface-page", "--surface-card", "--surface-raised"] as const) {
  const tinted = on("--accent-subtle", parseColour(s));
  pairs.push({ name: `--accent-ink on --accent-subtle over ${s}`, fg: () => parseColour("--accent-ink"), bg: tinted, min: TEXT });
}

// Semantic text on the card and on its own tint over card and page; white on the danger fill.
for (const k of ["success", "warning", "danger"]) {
  const fg = parseColour(`--${k}`);
  pairs.push({ name: `--${k} on --surface-card`, fg: () => fg, bg: card, min: TEXT });
  for (const s of ["--surface-card", "--surface-page"] as const) {
    pairs.push({
      name: `--${k} on --${k}-tint over ${s}`,
      fg: () => fg,
      bg: on(`--${k}-tint`, parseColour(s)),
      min: TEXT,
    });
  }
}
pairs.push({ name: "white on --danger", fg: () => WHITE, bg: parseColour("--danger"), min: TEXT });

// The interim primary ramp: steps 600 and 700 are used for text and fills on white.
for (const step of ["600", "700"]) {
  pairs.push({ name: `--color-primary-${step} on white`, fg: () => parseColour(`--color-primary-${step}`), bg: WHITE, min: TEXT });
  pairs.push({ name: `white on --color-primary-${step}`, fg: () => WHITE, bg: parseColour(`--color-primary-${step}`), min: TEXT });
}
pairs.push({ name: "white on --color-danger-600", fg: () => WHITE, bg: parseColour("--color-danger-600"), min: TEXT });
pairs.push({ name: "white on --color-danger-800", fg: () => WHITE, bg: parseColour("--color-danger-800"), min: TEXT });

// UI components: control border, focus ring and the accent as a control fill, against the surfaces they sit on.
for (const s of ["--surface-page", "--surface-card", "--surface-raised"] as const) {
  const bg = parseColour(s);
  pairs.push({ name: `--line-strong on ${s} (control border)`, fg: (surface) => on("--line-strong", surface), bg, min: UI });
  pairs.push({ name: `--ring on ${s} (focus indicator)`, fg: (surface) => on("--ring", surface), bg, min: UI });
}
pairs.push({ name: "--accent on --surface-card (control fill)", fg: () => parseColour("--accent"), bg: card, min: UI });

describe("design token contrast (AC-007-18)", () => {
  it.each(pairs.map((p) => [p.name, p] as const))("%s", (_name, p) => {
    const fg = p.fg(p.bg);
    const value = ratio(fg, p.bg);
    expect(value, `${p.name}: ${value.toFixed(2)}:1, needs ${p.min}:1`).toBeGreaterThanOrEqual(p.min);
  });

  it("checks the pairs the audit lists (guards against an empty list)", () => {
    expect(pairs.length).toBeGreaterThan(40);
  });
});

describe("token declarations", () => {
  it("defines the danger steps 200, 300, 600 and 800 that components use (Q-246-5)", () => {
    for (const step of ["200", "300", "600", "800"]) {
      expect(vars.has(`--color-danger-${step}`), `--color-danger-${step}`).toBe(true);
    }
  });

  it("keeps the menu layer above the nav bar and below the modal layer (F-164)", () => {
    const layer = (n: string) => Number(vars.get(`--layer-${n}`));
    expect(layer("nav")).toBeLessThan(layer("menu"));
    expect(layer("menu")).toBeLessThan(layer("modal"));
    expect(layer("modal")).toBeLessThan(layer("tooltip"));
  });

  it("declares the type scale, radius, shadow and row tokens", () => {
    for (const name of [
      "--text-xs", "--text-sm", "--text-base", "--text-lg", "--text-2xl", "--text-3xl",
      "--radius-control", "--radius-card", "--radius-panel",
      "--shadow-float", "--shadow-modal", "--spacing-row", "--ease-ui",
    ]) {
      expect(vars.has(name), name).toBe(true);
    }
  });

  it("removes animation and transition time under prefers-reduced-motion (AC-007-28)", () => {
    expect(css).toMatch(/@media \(prefers-reduced-motion: reduce\)[\s\S]*animation: none !important/);
    expect(css).toMatch(/@media \(prefers-reduced-motion: reduce\)[\s\S]*transition-duration: 0s !important/);
  });
});
