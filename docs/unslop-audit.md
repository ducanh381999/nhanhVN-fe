Status: Draft   Version: 1   Date: 2026-12-22   Owner: frontend-dev
Approval history: (none yet; the tester and tech-lead review at T-256 and G5, the PO at the group look review)

# nhanhVN-fe Unslop audit

Audit of the REQ-007 v3 UI refresh, one section per module group (AC-007-8, AC-007-29). This file is created by T-253 (HO-194) with the sections Tokens and Shared components; each later module task appends only its own section.

Method: Unslop (Damir Sokolovsky, https://github.com/heydamir/unslop, CC-BY-4.0), skill folder `C:\Users\nduca\.claude\plugins\cache\heydamir\unslop\7b01aa91a3f0\skills\unslop\`, read by the Orchestrator-named path. Its scripts are not run (framework rule); the audit is from the code. No screenshot was taken in T-253 (the author could not run a browser), so every visual item reads "from code" and the PO look review remains open. The direction followed is `docs/design-direction.md` v1 (Approved 2026-12-22).

Labels: CONFIRMED (read from a file), NOT VERIFIED (needs the host build, test run or browser).

## 1. Tokens (`src/app/globals.css`, `src/app/fonts/`)

| # | Item | Result | Resolution | Status |
|---|---|---|---|---|
| T-1 | One token source (AC-007-6, -16) | Colour, type, radius, shadow, motion, layer and row values are declared only in `globals.css`: raw values in `:root`, aliases in `@theme inline`, scalars in `@theme` | Done | CONFIRMED by reading; build NOT VERIFIED |
| T-2 | Neutral ramp, three text roles | `--surface-page/chrome/card/raised`, `--line`, `--line-strong`, `--text`, `--text-2`, `--text-3` (design-direction 3.1) | Done | CONFIRMED |
| T-3 | Accent option A teal (P-1), AC-007-17 | `--accent #0f766e`, `--accent-hover`, `--accent-ink`, `--accent-text`, `--accent-subtle`, `--ring`. The placeholder blue `primary-50..900` is replaced in place by a teal ramp so existing consumers take the accent at once; `-600` and `-700` reach 4.5:1 on white | Done; ramp removed by T-271 | CONFIRMED; contrast NOT VERIFIED (test not run) |
| T-4 | Semantic colours | `--success`, `--warning`, `--danger` with tints. Success and warning text are darker than the direction's starting values (`#166534`, `#92400e`) because the starting values gave about 4.4:1 on their own 10% tint (hand calculation; P-12 allows darkening) | Done | CONFIRMED by hand calculation |
| T-5 | Muted text and control border | `--text-3` darkened from `#71717a` to `#63636c` (the start value gave about 4.5:1 on the page surface and 4.2:1 on the raised surface); `--line-strong` raised from 24% to 55% text alpha (24% gave about 1.7:1, the rule for a control border is 3:1). `--line` stays 10% because it is a decorative hairline | Done; deviation from the direction's numbers, within P-12 | CONFIRMED by hand calculation; test NOT RUN |
| T-6 | Undefined danger steps (Q-246-5, technical-design 23.1) | `danger-200`, `-300`, `-600`, `-800` defined in `@theme` (consumers: 37 lines in 16 files outside `ui/`). The `Button` destructive variant moves to the semantic `bg-danger` | Done; steps removed by T-271 when unused. Whether Tailwind 4 emitted nothing for them before (ASSUMPTION in 23.10) is not confirmed: needs the built CSS of the old commit | Done; ASSUMPTION open |
| T-7 | Type scale (ADR-027 D-2) | `--text-xs/sm/base/lg/2xl/3xl` override Tailwind's defaults in place with line heights (12/16, 13/20, 14/20, 16/24, 24/32, 28/32). One scale, no arbitrary pixel size in a shared component. Screens not yet refreshed shift (`text-sm` 14 to 13, `text-base` 16 to 14) | Done; PO look review and the responsive and axe run over every route are open | NOT VERIFIED |
| T-8 | Fonts (ADR-027 D-1, P-2) | `next/font/local` in `fonts.ts`: Plex Sans 400/500/600, Plex Mono 400/500, `display: "swap"`, variables `--font-plex-sans`, `--font-plex-mono`, applied on `<html>`. `--font-sans`/`--font-mono` read them. No package, no font service request. `adjustFontFallback` is off so each variable holds the Plex name only (the width check depends on it) | Done | CONFIRMED by reading; build NOT VERIFIED |
| T-9 | Vietnamese coverage (technical-design 23.5) | Part 1 source evidence is the Orchestrator's (IBM CSS declares U+0102-0103, U+1EA0-1EF9, U+20AB); part 2 is `tests/e2e/fonts.spec.ts` (width of the sample in `<Plex>, "Courier New"` against `<Plex>, Arial`, whole sample and each glyph, every weight, plus `document.fonts` loaded); part 3 is a specimen attachment `fonts-specimen.png` | Written, not run: the author cannot start a browser | NOT VERIFIED; the Orchestrator runs it. If it fails, stop and return to the PO (23.5) |
| T-10 | Sensitivity of the check | The deliberately failing sample is expressed as a passing test: with a non-existent family the same sample measures differently in the two fallbacks (whole sample and one glyph), proving a missing glyph would change the width. A CJK glyph was not used: both fallbacks reach the same system CJK font, so it would not differ | Done as a positive test, not a committed failing test | NOT VERIFIED (not run) |
| T-11 | Spacing | Heights 32/36/40 as `h-row-compact`, `h-row`, `h-10`; steps used are 4, 8, 12, 16, 20; two 2px nudges (badge `py-0.5`, table icon `mt-0.5`) | Done | CONFIRMED |
| T-12 | Radius | `--radius-control` 8, `--radius-card` 12, `--radius-panel` 16; checkbox, tag, badge and menu item use `rounded-sm` (4). Pills only for avatar, spinner and status dot | Done | CONFIRMED |
| T-13 | Elevation | `--shadow-float` (menu, tooltip, listbox) and `--shadow-modal` (dialog, drawer), neutral, no glow | Done | CONFIRMED |
| T-14 | Motion | One easing `--ease-ui`; durations 120/180/240 ms; named transitions only (`transition-colors`, no `transition-all`); Radix enter and exit through `data-[state]` keyframes (fade, menu rise 4, dialog rise 8, drawer slide 16); press scale 0.98 under `motion-safe` | Done | CONFIRMED by reading; rendering NOT VERIFIED |
| T-15 | Reduced motion (AC-007-28, F-4) | One `@media (prefers-reduced-motion: reduce)` rule sets `animation: none` and `transition-duration: 0s` on everything except `[data-essential-motion]` (Spinner and the Button loading spinner) | Done | CONFIRMED by reading; the E2E `expectNoMotion` run NOT VERIFIED |
| T-16 | Focus ring (AC-007-28, F-3) | Component rings use `ring-ring`. A zero-specificity base rule `:where(:focus-visible)` draws a 2px `--ring` outline on every tab stop that has no ring of its own, which covers native inputs such as `input#sf-from` and `input#sf-to` (the suppliers filter, restyled in its module task) | Done | CONFIRMED by reading; the `expectVisibleFocus` run NOT VERIFIED |
| T-17 | Layers (F-164) | `--layer-dropdown 30 < --layer-nav 40 < --layer-menu 45 < --layer-modal 50 < --layer-tooltip 60`, used as `z-(--layer-*)`. `components/layout` (T-254) still writes `z-40` and `z-50` literals for the nav bar and its flyouts; the nav bar value matches `--layer-nav` | Done for `ui/`; T-254 adopts the tokens | CONFIRMED |
| T-18 | Page defaults | `body` takes `--surface-page` and `--text`. This reaches every screen at once (white to a very light grey page, cards stay white) | Done; PO look review | NOT VERIFIED |
| T-19 | Dark mode | Not shipped (O-3, ADR-027 D-3); dark values stay in the design direction, not in CSS | Out of scope | n/a |

### Contrast pairs (AC-007-18)

`tests/unit/ui/token-contrast.test.ts` reads `globals.css` and fails below 4.5:1 for text and 3:1 for UI. The ratios below are hand calculations from the hex values and are not evidence; the test run is. Pairs: each of `--text`, `--text-2`, `--text-3` on `--surface-page`, `-chrome`, `-card`, `-raised` (lowest: `--text-3` on raised, about 5.2); `--accent-text` on `--accent` (about 5.5) and `--accent-hover`; `--accent` on the four surfaces (lowest: raised, about 4.8); `--accent-ink` on `--accent-subtle` over page, card and raised (about 6); `--success`, `--warning`, `--danger` on the card and on their own tint over card and page (lowest about 5.1); white on `--danger` (about 6.5); `--color-primary-600` and `-700` on white and white on them; white on `--color-danger-600` (about 4.8) and `-800`; and for 3:1: `--line-strong` and `--ring` on page, card and raised (lowest `--line-strong` on raised, about 3.8), `--accent` as a control fill on card. Status: NOT VERIFIED until the Orchestrator runs `npm test`.

### Token search (technical-design 23.6, scope of T-253)

Searched `src/components/ui/`, `Combobox.tsx`, `ConfirmDialog.tsx`, `RangePagination.tsx` with the four patterns.

| Pattern | Hits | Disposition |
|---|---|---|
| Hex colour `#[0-9a-fA-F]{3,8}\b` | 0 | none |
| Raw palette utilities (`bg-gray-*`, `text-red-*` and the rest of the list) | 0 | none |
| Inline `style={{` | 0 | none |
| Arbitrary values `-\[...\]` | 8 lines, all `data-[state=...]`, `data-[disabled]`, `data-[highlighted]`, `data-[selected=true]`, `group-data-[compact=true]` variants | Exception: these are attribute variants, not values; the visual value behind each sits in `globals.css` |
| Scale steps `danger-800` | 1 (`button.tsx` destructive hover) | Exception: a defined `@theme` step, replaced by T-271 when the interim steps go |
| `text-white` | 1 (`button.tsx` destructive label) | Exception: a named colour, white on `--danger` (tested pair) |

Open: the three feature files and `ui/` are clean; the rest of `src/` still has raw palette and hex hits (modules not yet refreshed, allowed by 23.6). Count of `danger-(200|300|600|800)` after this task: 42 lines in 18 files, of which 4 are the definitions in `globals.css`, 1 is `button.tsx`, and 37 lines in 16 files are consumers in modules not yet refreshed.

## 2. Shared components (`src/components/ui/`)

Pass order follows Unslop: spacing, colour, icons, copy, type, layout, details, visuals, motion.

| # | Item | Result | Resolution | Status |
|---|---|---|---|---|
| C-1 | Button | Variants on tokens (accent fill, secondary on card with `--line-strong`, ghost, destructive on `--danger`); heights 32/36/40, radius 8; focus ring; `buttonClasses(variant, size, className)` exported for links (tell 10) | Done | CONFIRMED |
| C-2 | Destructive button without a fill | `bg-danger-600` was undefined; now `bg-danger` | Fixed (T-6) | CONFIRMED by reading |
| C-3 | Input | Tokens, 36/32 high, ring on focus, `X` lucide icon for clear (was `✕` text), `inputClasses()` shared with the combobox | Done | CONFIRMED |
| C-4 | Select (native) | Tokens; `ChevronDown` replaces `▾` (AC-007-9), `aria-hidden` | Done | CONFIRMED |
| C-5 | Checkbox, Toggle | Tokens; Toggle's focus is shown on the track through `peer-focus-visible` (the input is `sr-only`, so it showed no ring before) | Done | CONFIRMED by reading |
| C-6 | Badge, Tag, Avatar | Tints from `--*-tint` and `--accent-subtle`, text from the semantic colours or `--accent-ink`; Badge and Tag radius 4 (no pills); Tag remove uses lucide `X` (was `×`); Avatar weight 500 (was 600) | Done | CONFIRMED |
| C-7 | Spinner | Tokens, no `border-[3px]` (large is `border-4`), `data-essential-motion` keeps it turning under reduced motion | Done | CONFIRMED |
| C-8 | EmptyState | The `text-5xl` glyph slot is a 20px muted `aria-hidden` slot; title weight 500 (was 600) | Done (tell 7) | CONFIRMED |
| C-9 | Pagination | Tokens only | Done | CONFIRMED |
| C-10 | IconButton | Tokens, ring | Done | CONFIRMED |
| C-11 | Dialog | Token surface (`rounded-panel`, `border-line`, `shadow-modal`, `--scrim` backdrop), enter and exit animation, title 16 / 500. Behaviour unchanged. The shared `ModalSurface` holds the Radix handling once | Done | CONFIRMED by reading; tests NOT RUN |
| C-12 | Drawer (new) | Right-side panel on the same Radix dialog, same props as Dialog, no package and no vendored file (ADR-027 D-4) | Done; consumers move in their module tasks (T-261, T-262, T-265) | NOT VERIFIED (unit tests written, not run) |
| C-13 | Menu | Panel on the `--layer-menu` layer instead of `z-20` (F-164), tokens, 32px items, enter and exit animation; item `className` now merges with the default colour through `cn()` instead of replacing it | Done | CONFIRMED by reading; stacking above the nav bar NOT VERIFIED in a browser |
| C-14 | Tooltip | `className` lands on the single child element (before: ignored) and on the wrapper span otherwise (F-166); surface `--text` with page-colour text, 13px, radius 8 | Done | CONFIRMED by reading |
| C-15 | Table family (new) | `Table`, `THead`, `TBody`, `Tr`, `Th`, `Td`: semantic elements, 36 (32 compact) rows, 13px muted 500 sentence-case headers, hairline rows, hover raised, selected tint with a 2px accent bar (`data-selected`), `numeric` and `code` mono tabular cells | Done; the six hand-built tables move in their module tasks | NOT VERIFIED (unit tests written, not run) |
| C-16 | Skeleton (new) | `Skeleton`, `SkeletonRows` (status region, "Đang tải"), `SkeletonTableRows`; pulse only under `motion-safe:` (P-6) | Done; the eight hand-built sites move in their module tasks | NOT VERIFIED |
| C-17 | Alert (new) | Error (`role="alert"`) and success or warning (`role="status"`) with a lucide icon, tint and optional title and action | Done; the hand-built copies move in their module tasks | NOT VERIFIED |
| C-18 | Cross-module `Combobox` | Input look from `inputClasses()`, listbox on `--layer-dropdown` with `shadow-float`, tokens for text and error | Done | CONFIRMED |
| C-19 | Cross-module `ConfirmDialog` | Message and the error in `Alert` (still `role="alert"`) | Done | CONFIRMED |
| C-20 | Cross-module `RangePagination` | Buttons share `buttonClasses("secondary", "sm")`; glyphs `« ‹ › »` become lucide chevrons (the `aria-label` names stay); the range text is mono and tabular | Done | CONFIRMED |
| C-21 | Copy (AC-007-24) | No wording changed; glyph removals keep the accessible names | Done | CONFIRMED by diff reading |
| C-22 | Visuals | No generated image, gradient, glow or emoji | n/a | CONFIRMED |

### Open findings

| # | Finding | Owner |
|---|---|---|
| O-1 | `tailwind-merge` does not know the custom tokens `rounded-control`, `h-row`, `shadow-float` and similar, so a caller class of the same group (`rounded-full`, `h-8`) does not remove them. No caller does this today (the 7 `Button className` overrides are `mt-3`). Fix: `extendTailwindMerge` in `src/lib/utils.ts`, outside T-253's file list | tech-lead to decide |
| O-2 | `src/components/layout/sidebar.tsx` hard-codes `z-40` and `z-50` for the nav bar and its flyouts | T-254 |
| O-3 | Unused `checkbox`, `toggle`, `tag`, `icon-button` stay as debt (ADR-026) | tech-lead |
| O-4 | Type scale and `body` background reach unrefreshed screens now; responsive and axe over every route, and the PO look review, are open | Orchestrator, tester |
| O-5 | Browser and run evidence for everything marked NOT VERIFIED | Orchestrator |
