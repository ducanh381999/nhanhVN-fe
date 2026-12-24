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

### Declared exceptions

| # | Item | Disposition |
|---|---|---|
| E-1 | BUG-019: `src/components/SiteHeader.tsx:20-46` uses `gray-*` classes. It is used only by `tests/unit/auth/current-user.test.tsx`; no screen renders it | Declared exception until T-271 (technical-design 23.11). Removal needs its own PO approval (D10-2). No code change in T-278 |
| E-2 | F-173: `Button` with `loading` and a label hides the spinner from assistive tech and sets `aria-busy`; without a label the spinner keeps `role="status"` | Closed by T-278; one listed test expectation changed (`shared-components.test.tsx`) |
| E-3 | F-174 / BUG-016: `vitest.config.ts` `maxWorkers: 4` | Cause: not reproduced deterministically; intermittent; not a worker-count effect. Host (12 CPUs): `--maxWorkers=11` failed 3 of 3 with "failed to find the current suite" for all 45 files; `npm test` (4 workers) right after a `next build` failed 2 of 2; minutes later `--maxWorkers=6/8/10/11` and `npm test` all passed; one single-file run failed once with "Cannot read properties of undefined (reading 'config')" and passed on rerun. No stray vitest process. `maxWorkers: 4` is kept only as a mitigation, not proven to be the fix. With it, `npm test` passed 3 of 3 (45 files, 624/624). Recommendation for the tech-lead: check the vite cache `node_modules/.vite` and `.vitest-cache`, antivirus scanning, and concurrent builds (`next build` running or just finished) |

### Open findings

| # | Finding | Owner |
|---|---|---|
| O-1 | ~~`tailwind-merge` does not know the custom tokens `rounded-control`, `h-row`, `shadow-float` and similar.~~ Closed by T-278 (F-170): `cn()` uses `extendTailwindMerge` with the radius, shadow and spacing tokens; unit tests in `tests/unit/lib/utils.test.ts`. Run NOT VERIFIED until the Orchestrator's `npm test` | closed (T-278) |
| O-2 | `src/components/layout/sidebar.tsx` hard-codes `z-40` and `z-50` for the nav bar and its flyouts | T-254 |
| O-3 | Unused `checkbox`, `toggle`, `tag`, `icon-button` stay as debt (ADR-026) | tech-lead |
| O-4 | Type scale and `body` background reach unrefreshed screens now; responsive and axe over every route, and the PO look review, are open | Orchestrator, tester |
| O-5 | Browser and run evidence for everything marked NOT VERIFIED | Orchestrator |

## 3. Shell (`src/components/layout/`, T-254, HO-195)

Direction: design-direction v1 section 4 (quiet chrome, active item = raised surface plus hairline, open dropdown at elevation 2, top bar 56). Passes in Unslop order. From code only: no screenshot and no browser run by the author, so every visual result is NOT VERIFIED until the Orchestrator's e2e run and the PO look review.

| # | Item | Result | Resolution | Status |
|---|---|---|---|---|
| S-1 | Spacing | Top bar `min-h-14` (56), `py-2`, `gap-x-4`; menu row 40 (`py-1` around 32 px items), items `h-row-compact`, 4 px between, dropdown rows 32 high and 2 apart; page container 24 edge (16 below 640), `gap-4` | Done; no one-off value, no arbitrary class | CONFIRMED by reading |
| S-2 | Colour | `bg-surface-chrome`, `border-line`, `text-text`, `text-text-2`, `text-text-3`; no `gray-*`, `primary-*`, `green-*`, hex or `bg-white` left in the layout files except `store-selector` options (native) | Done | CONFIRMED by search of the layout folder |
| S-3 | Accent use | The accent appears only as the focus ring and the dropdown action button (`buttonClasses("primary","sm")`, was a hand-built green link). The active menu item is not tinted | Done (tell 3) | CONFIRMED |
| S-4 | Icons | `ChevronDown` replaces the `▾` glyph in the store selector (AC-007-9) and the hand-drawn SVG chevrons in the menu; `Plus` replaces the `+ ` prefix of the action; `ChevronRight` replaces the `/` breadcrumb glyph. 16 px, stroke 1.5, `text-text-3`, `aria-hidden` | Done (tell 2) | CONFIRMED |
| S-5 | Copy | No wording, route or `nav-config.ts` change (AC-007-24). The action keeps its label; only the glyph prefix is gone | Done | CONFIRMED |
| S-6 | Type | Brand: 16 / 500, `text-text` (was bold blue, tell 4). Menu items 14 / 400; page title 24 / 500; no bold, no uppercase | Done | CONFIRMED |
| S-7 | Layout | Real app proportions kept; content capped at 1600 (`max-w-400`), left-aligned. Top bar wraps below 640: selector takes its own row, so nothing scrolls the page sideways. Dropdown spans the bar width below 640 and hangs under its trigger from 640; flyouts open in the flow below 640 | Done | CONFIRMED by reading; width checks NOT VERIFIED (shell.spec.ts) |
| S-8 | Details | Control and panel radius 8 (`rounded-control`), menu rows 4 (`rounded-sm`), elevation 2 for the dropdown (`shadow-float`, hairline), hover and focus-visible states in the palette, ring from `--ring` | Done | CONFIRMED |
| S-9 | Motion | Named transitions only (`transition-colors`, `--dur-hover`, `ease-ui`); no `transition-all`, no loop. Reduced motion handled by the global rule | Done | CONFIRMED by reading; `expectNoMotion` NOT VERIFIED |
| S-10 | Layers (O-2, F-164) | `z-40` becomes `z-(--layer-nav)`, `z-50` becomes `z-(--layer-dropdown)` (local to the bar). Nav bar 40 < row menu 45 < modal 50 | Done | CONFIRMED by reading; computed value checked in shell.spec.ts, NOT VERIFIED |
| S-11 | F-1: axe `aria-prohibited-attr` on `.rounded-full` | Cause: `Avatar` renders a `span` with `aria-label` and no role. `Avatar` is in `ui/` (out of scope), so the top bar wraps it in `aria-hidden` (it is decoration) and the username is always in the text (`sr-only` below 1280, visible from 1280) | Fixed in the shell. Recommended for the T-253 owner: give `Avatar` `role="img"` when it carries the label, so other users are safe | Fixed; axe run NOT VERIFIED |
| S-12 | F-2: 98 px overflow at 360 | Cause (from code): fixed 192 px selector plus brand plus avatar plus logout on one non-wrapping row. Fixed by wrapping (S-7); `min-w-0` on the page container. The measured source of the overflow was not reproduced by the author | Fixed by design; the width run is the evidence, NOT VERIFIED | NOT VERIFIED |
| S-13 | F-161: tooltip host | `StoreSelector` takes a `hint` prop and puts the `Tooltip` inside itself, so the `<select>` is the single host-element child and the trigger; `aria-describedby` is on the focused select. Same tooltip text | Fixed; unit test updated | NOT VERIFIED in a browser |
| S-14 | Logout button | `features/auth/LogoutButton.tsx` still uses `gray-600`, `rounded`, `focus:ring-gray-500`; it is outside this task's files | Open: T-255 or the auth module task | open |
| S-15 | Visuals | No image, gradient, glow, emoji or decoration added | n/a | CONFIRMED |

### Open findings (shell)

| # | Finding | Owner |
|---|---|---|
| O-6 | `LogoutButton` (S-14) is not on tokens | auth module task |
| O-7 | ~~`Avatar` should carry `role="img"` with its label (S-11).~~ Closed by T-278 (F-171): the initials variant has `role="img"` and `aria-label`; the image variant uses `alt`. Workaround no longer needed; `top-bar.tsx` keeps its `aria-hidden` wrapper as decoration (the name is shown next to it); removal is optional and belongs to a task that owns `top-bar.tsx` | closed (T-278) |
| O-8 | PO look review of the shell (top bar, menu, dropdown) and the e2e run of `tests/e2e/shell.spec.ts` | Orchestrator, PO |
| O-10 | The supplier table (473 px) overflows the page by about 90 px at 360. Module content, owned by T-268; the shell passes at 360, 768 and 1280. `shell.spec.ts` therefore checks the shell regions only, and `wave1.spec.ts` still catches the page-level overflow | T-268 |
| O-9 | The brand has no mark: the PO may want one (wordmark only, per Unslop) | PO |

## 4. Login screen and logout button (`src/features/auth/`, T-255, HO-196)

Direction: design-direction v1 (login: centred card on the page surface, accent primary button, shared Input, Button, Alert). From code only: no screenshot and no browser run by the author, so visual items are NOT VERIFIED until the Orchestrator's e2e run and the PO look review.

| # | Item | Result | Resolution | Status |
|---|---|---|---|---|
| L-1 | Spacing | Card `p-6`, `sm:p-8`; title `mb-6`; fields `mb-4`, password `mb-6`; label to input `mb-1`; error `mb-4` / `mt-1`; page `px-4 py-8`. Steps 4, 8, 16, 24, 32 only | Done | CONFIRMED by reading |
| L-2 | Colour | `bg-surface-page`, `bg-surface-card`, `border-line`, `text-text`, `text-danger`; no `gray-*`, `blue-*`, `red-*`, hex or `bg-white`. Accent only on the one primary button | Done | CONFIRMED by search of the two files |
| L-3 | Icons | Error icon comes from the shared `Alert` (lucide, `aria-hidden`); no glyph | Done | CONFIRMED |
| L-4 | Copy (AC-007-24) | Title, labels, field messages, 401 / 400 / network messages and button texts unchanged | Done | CONFIRMED by diff reading |
| L-5 | Type | Title 24 / 500 (was 24 / 600, centred); labels 14 / 500; field errors 14 (was 12) so they stay readable | Done | CONFIRMED |
| L-6 | Layout | Card `max-w-sm` centred on the page surface; the document is now a `main` landmark (the login route is outside `(protected)`, so no second `main`) | Done | CONFIRMED by reading; widths 360, 768, 1280 NOT VERIFIED (login.spec.ts) |
| L-7 | Details | Card radius 12 with hairline and no shadow (no elevation needed at rest); controls 36 high, radius 8; invalid state sets `border-danger` through `aria-invalid:` | Done | CONFIRMED |
| L-8 | Shared set (AC-007-15, -27) | Both fields: native `input` with `inputClasses()` (same look as the shared `Input`, which has no `ref` prop and no password type; the form reads values through refs). Submit: shared `Button` with its loading spinner. Error: shared `Alert` | Done (typecheck failure on `ref` fixed after the host run) | CONFIRMED |
| L-14 | Unslop copy pass against the installed skill | The skill asks for no trailing period on short strings; the field and error messages end with a period. AC-007-24 freezes the approved wording, so they stay | Recorded, not changed | open for PO |
| L-15 | Unslop checklist items read against the installed SKILL.md | Weights 400/500 only (title 500, labels 500); sentence case; no emoji, gradient, glow or colour shadow; one icon set (Alert's lucide); radii nested (card 12, controls 8); focus ring present; motion limited to named colour transitions; one primary action, no secondary | Pass from code | CONFIRMED by reading; render NOT VERIFIED |
| L-16 | frontend-patterns (installed) | Nothing to adopt or fix: the form keeps the inline zod validation and the typed auth hook (ADR-006 precedence); no fetch, no new dependency, no class error boundary | n/a | CONFIRMED |
| L-9 | Motion | Named transitions from the shared components; spinner is essential motion; reduced motion handled by the global rule | Done | CONFIRMED by reading; `expectNoMotion` NOT VERIFIED |
| L-10 | Focus (AC-007-28) | Input ring from `inputClasses()`, button ring from `buttonClasses()`; focus moves to the password after a failed login (unchanged) | Done | CONFIRMED by reading; `expectVisibleFocus` NOT VERIFIED |
| L-11 | Alert wrapper | The old always-present `role="alert"` region is removed: the shared `Alert` is `role="alert"` and is rendered only on error, so one alert, not two nested | Done; one existing unit assertion adjusted (see report) | CONFIRMED |
| L-12 | S-14 / O-6 logout button | `LogoutButton` uses `buttonClasses("secondary", "sm", "shrink-0 whitespace-nowrap")`: 32 px high, ring, tokens; no `gray-*`. Wording and behaviour unchanged | Fixed | CONFIRMED by reading; fit at 360 in the top bar is checked by `shell.spec.ts`, NOT VERIFIED |
| L-13 | Visuals | No image, gradient, glow, emoji or decoration | n/a | CONFIRMED |

### Open findings (login)

| # | Finding | Owner |
|---|---|---|
| O-11 | ~~Shared `Input` has no `ref` prop and accepts only `text` and `search`.~~ Closed by T-278 (F-172): `ref` prop and `type` text, search, password, email, tel, number added; `inputClasses()` unchanged. `LoginForm` stays on native inputs (no churn) | closed (T-278) |
| O-12 | e2e and unit runs, and the PO look review of the login screen | Orchestrator, PO |

## 5. Dashboard (`src/features/dashboard/`, T-258, HO-202)

Direction: design-direction v1 (section 6 rows 5 and 11, the chart moment, P-8). Skills read: unslop SKILL.md and `references/signs.md` from the installed plugin (version folder 7b01aa91a3f0), frontend-patterns from `.agents/skills/frontend-patterns/SKILL.md`. From code only: the author ran no build, test or browser, so every visual item reads from code and the host runs are NOT VERIFIED. Layout stays as today (OQ-279-2) and card titles stay as the code has them (OQ-279-3). The planner's visual-AC list (change-log CHG-003, V-01..V-29) is the regression floor.

| # | Item | Result | Resolution | Status |
|---|---|---|---|---|
| D-1 | Card surface (AC-007-15, -16) | `DashboardCard`: `rounded-card border border-line bg-surface-card`, no shadow at rest, header `px-5 py-3` with hairline, body `p-5`, title 16 / 500 (was 14 / 600). Header wraps (`flex-wrap`) so the controls do not push the page wider at 360 | Done | CONFIRMED by reading; render NOT VERIFIED |
| D-2 | Shared states (AC-007-27, V-28) | Loading: shared `SkeletonRows` (status "Đang tải", 3 rows at 36); the `Spinner` import is gone. Error: shared `Alert` (error, lucide icon) with the same message text and the "Thử lại" button as its action. Empty and unavailable: shared `EmptyState`, wording unchanged (V-27) | Done | CONFIRMED; unit assertions kept |
| D-3 | Revenue chart colours (direction row 5) | Six hex literals removed. The channel with the most revenue in the period (computed from the same data) takes `bg-accent`; the other channels take `bg-text`, `bg-text/80`, `bg-text/65`, `bg-text/55` in order (each at least 3:1 on the card by hand calculation). No red, no hue for a channel | Done; deviation from V-06 colour families recorded in the report | CONFIRMED by reading; 3:1 NOT VERIFIED (hand calculation) |
| D-4 | Revenue chart details (direction row 11) | Inline `height: 120` becomes `h-30` (same 120 px); bar width `w-3` (12) and `min-h-0.5` as classes; group width and container `minWidth` inline styles removed (`w-max`, `min-w-10`); muted grid hairlines (`border-line`) behind the bars; axis, X labels and legend at 12 px, `text-text-3` / `text-text-2`; Y and X labels in mono with tabular figures (F-181, T-280; was sans); the plot (axes, bars, grid) is `aria-hidden` and the legend plus the screen-reader table carry the data (F-184); legend swatches `size-3`, lead channel in `text-text` weight 500; bar radius 4 | Done | CONFIRMED by reading |
| D-5 | Chart kept as is (V-06, V-07, V-08) | Chart type, series set and order, data, `formatCompactVnd` Y labels (5 ticks), `dd/mm` X labels, bar `title` text and the screen-reader table unchanged | Done | CONFIRMED by diff reading |
| D-6 | Tables (V-01, V-20, V-22, V-24) | Summary and Top products use the shared `Th`, `Td`, `Tr`: 36 px rows, sentence case 13 / 500 headers (was 12 / 600), figures right-aligned in mono with tabular figures, codes in mono, hairline row borders, total row weight 500 (was 600). Columns, order, wording, "—" cells and number formats unchanged | Done | CONFIRMED |
| D-7 | Change badge (V-02, V-03) | Shared `Badge` success and error unchanged, "+" prefix from `formatSignedPercent`; zero stays plain text | Done | CONFIRMED |
| D-8 | Key figures | Inventory values 28 / 32, weight 500, tabular (`text-3xl font-medium tabular-nums`); label 13 secondary; no box, icon, sparkline or mini bar added (Unslop: stat cards are numbers). The old grey tile box and 14 / 600 value are gone. Tiles wrap in a row (`flex-wrap`, `min-w-48`, `break-words`) so a long VND figure does not overflow at 360 or in the half-width card | Done; width at 1280 NOT VERIFIED | CONFIRMED by reading |
| D-9 | Order status list (V-11..V-13, V-29) | Rows 32 high with hairline dividers; share in muted mono tabular text and count link in mono (F-181, T-280; were sans); count link in `text-accent-ink` with hover underline and a focus ring; link target and wording unchanged | Done | CONFIRMED |
| D-10 | Icons | The card files carry no emoji or glyph; the only icons are the shared Alert and Select icons (lucide, 16, stroke 1.5). The em dash "—" for a null value is data, kept (V-24). No icon added to a stat tile or a title (V-10 and V-21 icons are ASSUMPTION rows and not in the code today) | Done | CONFIRMED |
| D-11 | Copy (AC-007-24) | No string changed. Short strings with a trailing period ("Cần phân hệ đơn hàng (chưa triển khai).", "Không tải được dữ liệu.") stay because V-27 and AC-007-24 freeze the wording | Recorded, not changed | open for PO (same as L-14) |
| D-12 | Motion | No new motion. The only animation is the shared Skeleton pulse under `motion-safe:`; transitions on the link are named (`transition-colors`); the reduced-motion rule covers the rest | Done | CONFIRMED by reading; `expectNoMotion` NOT VERIFIED |
| D-13 | Focus (AC-007-28) | Selects and links keep their rings; no `outline-none` without a ring in the folder | Done | CONFIRMED by search; `expectVisibleFocus` NOT VERIFIED |
| D-14 | Spacing | Steps 4, 8, 12, 16, 20, 24 only; 2 px nudges: bar gap `gap-0.5`, `min-h-0.5`; one 6 px centring offset (`-mt-1.5` with `h-33` on the Y axis, so each label centres on its grid line) | Done | CONFIRMED |
| D-16 | `sr-only` on a table (T-281, F-182) | `sr-only` (absolute, 1 px, clipped) does not constrain an element with `display: table`: the chart's screen-reader table kept its natural width (490 px) and widened the page by 166 px at 360. `sr-only` now sits on a wrapping `div`; the table, caption and cells are unchanged. Rule: never put `sr-only` on a `<table>`, wrap it | Done | host e2e rerun passed (T-282, `qa/test-results/T-282-group3-delta.md`) |
| D-15 | Layout | Unchanged: 1 column, 2 columns from 1280, Summary, Revenue and Top products full width (OQ-279-2). No sidebar added | Done | CONFIRMED |

### Token search (technical-design 23.6, T-258 scope: `src/features/dashboard/`)

| Pattern | Hits | Disposition |
|---|---|---|
| Hex colour `#[0-9a-fA-F]{3,8}\b` | 0 | none (the six hex literals of `RevenueChart.tsx` are gone) |
| Raw palette utilities (`bg-gray-*`, `text-red-*`, `white`, `black` and the rest of the list) | 0 | none |
| Inline `style={{` | 1 (`RevenueChart.tsx`, bar height) | Exception: the bar height is the data value in percent and cannot be a class. Colour, width and the old `height: 120` are no longer inline |
| Arbitrary values `-\[...\]` | 0 | none |
| `transition-all`, `animate-` | 0 | none |
| `outline-none` without a ring (F-175) | 1 (`OrderStatusCard.tsx` link: `focus-visible:outline-none` with `focus-visible:ring-2 focus-visible:ring-ring` on the same element) | Exception: the ring replaces the outline |
| `text-primary-300`, `-400`, `-500` (F-175) | 0 | none (also 0 for any `primary-*` and `danger-(200\|300\|600\|800)`) |

The searches ran with the Grep tool, not a shell. Whether the built CSS emits `bg-text/80` style opacity utilities from the `--color-text` alias is NOT VERIFIED (build).

### Unslop `references/signs.md` walk (F-180)

| Group | Result |
|---|---|
| Surfaces and color | No gradient, glow, colored shadow, wash, neon border or glass. One neutral surface, hairline `border-line`; accent used for the lead series and the order links only. Pass |
| Type | Weights 400 and 500 only (the 600 headers, title and total row are gone); sentence case headers; no negative tracking; no italic; figures tabular and one format (existing formatters). Figures in the tables, the chart axes and the order-status list are mono; the inventory key figures stay sans (T-280, F-181; the earlier text that called the chart and list figures mono was wrong until then). Pass |
| Icons | No emoji, one icon set (lucide through shared components). Pass |
| Spacing | On the 4 px grid; equal rows share a height (36 table, 32 list); padding 20 in every card. Pass, with the 2 px and 6 px nudges listed in D-14 |
| Copy | No greeting, no exclamation mark, no hype word, no unverifiable claim. Trailing periods on two frozen strings (D-11), and the Summary "%" header and "+12%" badges that do not name their comparison period (O-18). Pass with recorded exceptions |
| Components | One chart is the largest item and leads with one accent series (axis labels now mono, T-280); the rest are tables and a list of different kinds, no sparklines or mini bars on stats, no rainbow bars, no uppercase labels. Cards are not all equal (full width, half width). Logo not in scope. Pass |
| Landing pages and heroes | Not applicable (app screen) |
| Visuals | No image, blob or decoration; the chart is the one moment. Pass |
| Motion | Only the shared skeleton pulse under `motion-safe`; no `transition-all`, no hover scale, no entrance. Pass |
| Right to left | Not applicable (vi, left to right) |
| Template look | Neutral graphite page with a teal accent from the approved direction; the chart gives the screen its own moment. Not a finding |

### Open findings (dashboard)

| # | Finding | Owner |
|---|---|---|
| O-13 | V-06 colour families (Admin green, Bán lẻ violet, Shopee red or orange) are ASSUMPTION rows from the reference screenshots and conflict with the approved lead-series direction (P-8). Series stay distinct by shade and by the legend, the bar title and the screen-reader table; the PO may prefer hues per channel | PO |
| O-14 | With more than five channels the neutral steps repeat (four steps plus the lead). Legend order and tooltips still name every bar | tech-lead, PO |
| O-15 | V-12 asks for a blue link; the approved accent is teal and the link colour was already teal after T-253 (`primary-600`). No further change | PO |
| O-16 | V-10 (gear icon in the chart header), V-21 (icons on the inventory tiles), V-15 and V-17 (sidebar items), V-19 (wallet tiles) are reference observations that the code does not have; not added (behaviour or scope change, AC-007-23) | PO |
| O-18 | F-186: the Summary header "%" and the badges such as "+12%" do not say what they compare to (previous period). Recorded, wording frozen by AC-007-24. The "%" wording goes to the planner with Q-1 for the PO | planner, PO |
| O-19 | Found by the T-280 stubbed-data e2e test (host run): axe `scrollable-region-focusable` (serious) at 360 px on the `overflow-x-auto` wrappers of the Summary and Top products tables. Fixed in T-280: each wrapper is `role="region"`, `tabIndex={0}`, `aria-label` = the table caption wording already in the code ("Tổng quan doanh thu theo kênh", "Top sản phẩm bán chạy"; no new visible text), with the shared ring (`focus-visible:ring-2 ring-ring`, AC-007-28). The chart bars wrapper is inside the aria-hidden plot and axe did not flag it; left as is. Unit test `dashboard-scroll-regions.test.tsx` added | fixed, host rerun passed (T-282, `qa/test-results/T-282-group3-delta.md`) |
| O-17 | Unit, lint, typecheck, build, e2e runs and the PO look review (waived as a start condition) | Orchestrator, PO |

## 6. Product list (`src/features/products/`, T-261, HO-211)

Direction: design-direction v1, technical-design v10 section 23 (rows for SCR-005 and SCR-028, section 23.8 module rules), ADR-027 D-4 (the filter drawer moves onto the shared drawer surface). Skills read: unslop SKILL.md and `references/signs.md` from the installed plugin (version folder 7b01aa91a3f0), frontend-patterns from `.agents/skills/frontend-patterns/SKILL.md`. From code only: the author could run no build, test, git command or browser in this task, so every visual item reads from code and the host runs are NOT VERIFIED. The visual-AC floor VL-01..VL-23 (change-log CHG-003) is the regression list; columns, order, wording, number formats and the page size of 20 are unchanged.

| # | Item | Result | Resolution | Status |
|---|---|---|---|---|
| PR-1 | Table surface and rows (AC-007-15, -16, VL-01) | Seven columns in the same order (Mã, Tên, Thương hiệu, Tồn, Giá vốn, Giá bán, Trạng thái) on the shared `Th`, `Td`, `Tr`: header 36 high, sentence case 14 / 500 (was uppercase), hairline row borders, hover on `surface-raised`. Data and skeleton rows are one height, 56 (`h-14`: a 40 px thumbnail plus 8 above and below). Container `rounded-card border border-line bg-surface-card`, no shadow | Done | CONFIRMED by reading; render NOT VERIFIED |
| PR-2 | Figures and codes (VL-20, VL-22) | Stock and both prices right-aligned in mono with tabular figures (`Td numeric`); product code mono (`Td code`); barcode mono 12. `formatPrice` and the exact-amount path are untouched (amounts above 2^53 keep every digit) | Done | CONFIRMED; exact-money unit test unchanged |
| PR-3 | Scroll region (F-193, AC-007-28, module rule c) | The table sits in `div role="region" tabIndex={0} aria-label="Danh sách sản phẩm"` (loading: "Danh sách sản phẩm (đang tải)") with the shared ring (`focus-visible:ring-2 ring-ring`) and `relative` (see PR-19). The `<table>` keeps a caption with the same words (`sr-only` is on the caption, never on the table, D-16). The shared `Table` cannot give its container a role or a tab stop, so its container classes are repeated in `ProductTable.tsx`; the shared change P-1 is held for PO approval | Done | CONFIRMED; Tab reach and axe NOT VERIFIED (host e2e) |
| PR-4 | Name cell | 40 px thumbnail `rounded-control` (placeholder `bg-surface-raised`), name link `text-accent-ink` weight 500 with hover underline and ring (was `text-primary-600`), barcode 12 mono `text-text-3` (was `text-gray-400`). Long names and unbroken strings wrap with `wrap-anywhere`; the name column has `min-w-60` so the table scrolls inside its region at 360 rather than the page | Done | CONFIRMED; overflow NOT VERIFIED |
| PR-5 | Badges (AC-007-17, VL-02) | Shared `Badge`: "Đang bán" success, "Ngừng bán" default, stock 0 or below error with the spoken prefix "Hết hàng: " kept (`sr-only` span); a positive figure is plain text, not a badge. Colour always comes with words | Done | CONFIRMED; unit test `product-list-restyle.test.tsx` |
| PR-6 | States (AC-007-18, VL-23) | Loading: five rows of shared `Tr`, `Td`, `Skeleton`, table `aria-busy`. Error: shared `Alert` (error) with the same message, a "Thử lại" button as its action and the trace id line. Empty: shared `EmptyState` with a line icon (SearchX, 20 px, hidden from assistive tech), same title. No wording changed | Done | CONFIRMED |
| PR-7 | "Thêm mới" (AC-007-15, OQ-285-3) | Same label, same place, still a link to `/products/new`; `buttonClasses("primary")` so it takes the accent (was `bg-green-700`). The handoff keeps the plain-button form; it did not become a split button or a menu | Done | CONFIRMED; colour NOT VERIFIED (host e2e checks `rgb(15, 118, 110)`) |
| PR-8 | Scope line | `text-sm text-text-2` with the depot name `text-text` weight 500 (was `text-xs text-gray-500`, see PR-14) | Done | CONFIRMED |
| PR-9 | Inline filters, pagination | `ProductFilters.tsx`, `ReferenceFilterField.tsx` and the shared `RangePagination` already use shared `Input`, `Select`, `Button` and `Combobox` with tokens; no change | Not touched | CONFIRMED by the token search |
| PR-10 | Filter drawer on the shared modal surface (ADR-027 D-4, AC-007-19) | `ProductFilterDrawer` renders inside `ModalSurface`: portal, inert page behind, scroll lock, focus trap, Escape, focus return to the opener. The shared `Drawer` is fixed at `max-w-md` and the three field columns need `max-w-5xl`, so the surface is used with the Drawer classes at that width (`rounded-l-panel`, `border-line`, `bg-surface-card`, `shadow-modal`, `drawer-in` and `drawer-out`). Escape still lets an open option list take the first press (checked before closing). A document-level Tab handler stays for the BUG-011 case (focus outside the panel after a blank click) | Done | CONFIRMED by reading; behaviour NOT VERIFIED (host unit run) |
| PR-11 | Drawer fields (AC-007-16, VL-15) | Field order is unchanged and the grid is three columns from `lg`, two from `sm` to below `lg` (`sm:max-lg:grid-cols-2 lg:grid-cols-3`, see PR-20), one below; "Cửa hàng", "ID", "Tên, mã sản phẩm", then "Danh mục" under "Cửa hàng" and so on. Text fields use the shared `Input`, selects the shared `Select`, dates a native date input with `inputClasses()` (the shared `Input` has no date type), invalid ranges `aria-invalid:border-danger` with the message in `text-danger` | Done | CONFIRMED; layout NOT VERIFIED (host e2e) |
| PR-12 | Drawer chrome | Tabs "Tất cả bộ lọc" (active: accent underline, weight 500, ring) and "Bộ lọc hay dùng (Chưa hỗ trợ)" (disabled, `text-text-3`); close is the shared `IconButton` with a lucide X (was the glyph "✕"); footer "Lọc" and "Xóa bộ lọc" are shared `Button`, "Xóa bộ lọc" last in tab order | Done | CONFIRMED |
| PR-13 | Copy (AC-007-24) | No string changed. One visible addition: the shared surface titles the panel with an `h3` "Bộ lọc sản phẩm", the words the dialog already used as its accessible name. It cannot be hidden without editing `ui/dialog.tsx` (out of scope). Recorded as a deviation for the PO | Recorded | open for PO |
| PR-14 | F-169 contrast (AC-007-18) | The four failing nodes were not reproduced in a browser. By calculation the failing text in the old code was: the barcode line (`text-gray-400` on white, about 2.4:1), the scope line and its depot name (`text-gray-500` on the `#f6f6f7` page, about 4.4:1). All text now uses `text-text`, `text-text-2`, `text-text-3`, `text-accent-ink` or the badge pairs, which the token contrast test covers (4.5:1 on page, card and raised) | Done by tokens | CONFIRMED by calculation; axe at 1280 NOT VERIFIED (host e2e) |
| PR-15 | Icons | No emoji or glyph left (the "✕" is an icon now). Icons come from lucide through the shared components, stroke 1.5, 16 to 20 px | Done | CONFIRMED |
| PR-16 | Spacing | Steps 4, 8, 12, 16, 20, 24 and 32 only (`gap-2`, `gap-3`, `gap-y-4`, `p-5`, `py-6`, `gap-x-8` between the drawer columns); equal rows share a height | Done | CONFIRMED |
| PR-17 | Motion | The drawer and its overlay use the shared `animate-drawer-in`, `animate-drawer-out` and fade through `data-[state]`; the reduced-motion rule removes them. No `transition-all`, no hover scale, no entrance on the table | Done | CONFIRMED; `expectNoMotion` NOT VERIFIED (host e2e) |
| PR-18 | Focus (AC-007-28) | Name links, the table region, tabs and the close button carry `focus-visible:ring-2 ring-ring`; fields and buttons use their shared rings. No `outline-none` without a ring in the folder | Done | CONFIRMED by search; `expectVisibleFocus` NOT VERIFIED |
| PR-19 | `sr-only` inside an overflow container (found by the host e2e run: page overflow of 77 px at 360 with the stubbed list) | `sr-only` is `position: absolute`. An `overflow-x-auto` element clips an absolutely positioned descendant only when it is that descendant's containing block, which needs the element to be positioned. Three `span.sr-only` ("Hết hàng: ") inside table cells at x 428..437 sat outside the 328 px region's clip and widened the document. The region now has `relative`, so the spans scroll inside it. Rule: an `overflow-*` wrapper that holds `sr-only` or other absolutely positioned content needs `relative` (or another positioning). Checked: `ProductTable.tsx` is the only `overflow-x-auto` in `src/features/products/`; the drawer's scroller is the Radix content, which is `fixed`, so it already is the containing block | Fixed in `ProductTable.tsx`; guarded by a unit assertion on the class | host e2e rerun NOT VERIFIED |
| PR-20 | Drawer showed two columns at 1280 (found by the host e2e run: ID at x 784.5, Tên mã sản phẩm at x 277) | The field order in the DOM and the grid classes are the same as before T-261 (`sm:grid-cols-2 lg:grid-cols-3`), so the earlier drawer had the same fault. Cause, read from `node_modules/tailwindcss/dist/lib.js`: Tailwind sorts breakpoint variants with the unit first (`px` before `rem`), and `globals.css` defines `lg`, `xl`, `2xl` in px while `sm` and `md` keep their rem defaults, so the `lg:` rules are emitted before the `sm:` rules and `sm:grid-cols-2` wins at 1280. Fix: the two ranges no longer overlap, `sm:max-lg:grid-cols-2 lg:grid-cols-3`, so the order of the rules does not matter. A unit assertion on the classes and an e2e check of x positions at 1280, 768 and 360 guard it | Fixed in `ProductFilterDrawer.tsx`; root cause in `globals.css` goes to tech-lead (O-27) | host e2e rerun NOT VERIFIED |
| PR-21 | Calendar icon of the two date inputs had no focus ring (T-286, host e2e Tab-stop check; AC-007-28) | A native date input has four Tab stops: day, month, year, then the calendar-picker icon. On the first three the input matches `:focus` and shows the ring of `inputClasses`; on the icon, focus sits in the browser's shadow tree, the input no longer matches `:focus`, and the icon draws no outline of its own, while `:focus-within` stays true. The two date inputs in `ProductFilterDrawer.tsx` now also carry `focus-within:border-ring focus-within:ring-1 focus-within:ring-ring`, plus `aria-invalid:focus-within:border-danger` so an invalid range keeps its red border over the focus border. The shared `inputClasses` has the same gap and was not touched (outside T-261 and T-286; routed by the Orchestrator to the tech-lead) | Fixed in `ProductFilterDrawer.tsx` | host e2e rerun NOT VERIFIED |

### Token search (technical-design 23.6, T-261 scope: `src/features/products/`)

| Pattern | Hits | Disposition |
|---|---|---|
| Hex colour `#[0-9a-fA-F]{3,8}\b` | 0 | none |
| Raw palette utilities (`bg`, `text`, `border`, `ring`, `fill`, `stroke`, `outline`, `divide`, `placeholder`, `from`, `to`, `via`, `shadow`, `accent`, `caret`, `decoration` with `slate`, `gray`, `zinc`, `neutral`, `stone`, `red` ... `rose`, `white`, `black`) | 0 | none |
| Arbitrary values `-\[...\]` | 2 | `ProductFilterDrawer.tsx` line 58: `data-[state=open]:animate-drawer-in` and `data-[state=closed]:animate-drawer-out` are variants, not arbitrary values, the same classes as the shared `Drawer`. `filter-state.ts`: the UUID regular expression in code, not a class. Exceptions |
| Inline `style={{` | 0 | none |
| `primary-*`, `danger-(200\|300\|600\|800)`, `transition-all`, `shadow-sm` to `shadow-xl` | 0 | none |
| `animate-` | 1 | Same line as the first exception: the shared drawer enter and exit animations, removed under reduced motion by `globals.css` |
| `outline-none` without a ring (F-175) | 3 | `ProductFilterDrawer.tsx` `TAB_RING`, the `ProductTable.tsx` scroll region and the name link: each is `focus-visible:outline-none` with `focus-visible:ring-2 focus-visible:ring-ring` in the same class string. Exceptions: the ring replaces the outline |
| `text-primary-300`, `-400`, `-500` (F-175) | 0 | none |

The searches ran with the Grep tool, not a shell, after the last edit of the folder.

### Unslop `references/signs.md` walk (module rule b)

| Group | Result |
|---|---|
| Surfaces and color | No gradient, glow, colored shadow, wash, neon border or glass. White card surface on a graphite page, hairline borders, one accent (teal) for the header action, the name link and the active tab. The drawer shadow is the shared `shadow-modal`. Pass |
| Type | Weights 400 and 500 only; sentence case headers (the uppercase 600 header is gone); no negative tracking, no italic; codes, barcodes and figures mono with tabular numbers, one format (`formatPrice`, `formatVnd`). Pass |
| Icons | No emoji or glyph (the drawer close "✕" is now a lucide icon). One icon set, stroke 1.5, no icon in a coloured tile. Pass |
| Spacing | On the 4 px grid; the 56 px row and the 40 px thumbnail follow the 8 px rhythm; equal rows share a height. Pass |
| Copy | No greeting, exclamation mark, hype word or unverifiable claim; wording frozen by AC-007-24. The drawer heading is the existing dialog name made visible (PR-13). The error line "Không tải được danh sách sản phẩm." keeps its trailing period because AC-007-24 freezes the wording (same as D-11). Pass with recorded exceptions |
| Components | A table, a filter bar and a drawer: different kinds, no card grid, no identical tiles, no pill-for-everything (three badge kinds, each with words). Native select and date field keep the platform control inside shared styling. Pass |
| Landing pages and heroes | Not applicable (app screen) |
| Visuals | No image beyond the product thumbnails (data), no blob, no decoration. Pass |
| Motion | Only the shared drawer and overlay motion and the 120 ms colour transitions of the shared controls; reduced motion removes them. No hover scale, no entrance on the table. Pass |
| Right to left | Not applicable (vi, left to right) |
| Template look | Neutral graphite page with the approved teal accent; a dense data table with a left-aligned name column and right-aligned figures reads as a product tool, not a template. Not a finding |

### Open findings (product list)

| # | Finding | Owner |
|---|---|---|
| O-20 | The filter drawer shows an `h3` "Bộ lọc sản phẩm" that the old drawer had only as an accessible name (PR-13). Hiding it needs a change in `ui/dialog.tsx` (for example a visually hidden title option), outside T-261. The PO may accept the visible heading | PO, tech-lead |
| O-21 | The shared `Drawer` is fixed at `max-w-md`, so the three-column filter drawer uses `ModalSurface` with its own width class. A `size` prop on `Drawer` would remove the copied class string | tech-lead |
| O-22 | The shared `Select` takes no `id` or `aria-describedby`. In the drawer each select is named by `aria-label` and the visible text above it is decoration (clicking it does not focus the select), and the depot error line is still `role="alert"` but no longer linked to its select by `aria-describedby` | tech-lead |
| O-23 | The shared `Table` container takes no role or tab stop, so `ProductTable` repeats its container classes (PR-3). The shared change P-1 is held for PO approval; when it lands the repeat can go | PO, tech-lead |
| O-24 | The list item DTO (`ProductListItemDto`) has no tags field, so "many tags" cannot be shown or stubbed on this screen. No field was invented | planner |
| O-25 | The four F-169 nodes were found by calculation, not by axe in a browser. The stubbed e2e axe check at 360, 768 and 1280 is the confirmation | Orchestrator (host e2e) |
| O-27 | `globals.css` mixes px (`--breakpoint-lg`, `-xl`, `-2xl`) and rem (Tailwind defaults for `sm`, `md`). Tailwind then emits `lg:`, `xl:` and `2xl:` rules before `sm:` and `md:` rules, so on the same property a smaller breakpoint wins at a large width (PR-20). Fix at the root by giving every breakpoint the same unit (outside T-261: `globals.css` is a T-253 file). I searched only `grid-cols-*` in `src/`: the other uses pair a breakpoint with the base class and do not conflict. Other properties (padding, gap, flex direction, display) were not searched | tech-lead |
| O-26 | Unit, lint, typecheck, build and e2e runs, and the PO look review, NOT VERIFIED. Tests likely to need a look in the host run: the BUG-011 drawer cases (the "on the backdrop" locator changed, see the report), the opener-focus assertions and the Escape-with-open-list case | Orchestrator, PO |

## 7. Product detail and form (`src/features/product-detail/`, `src/features/product-form/`, T-262, HO-213)

Direction: design-direction v1, technical-design v10 section 23 (rows for SCR-026 and SCR-027, section 23.8 module rules), ADR-027 D-4 (the detail modal moves onto the shared modal surface). Skills read: react-frontend, frontend-patterns (`.claude/skills/` and `.agents/skills/frontend-patterns/SKILL.md`), the project unslop adapter and the installed Unslop `SKILL.md`, `references/signs.md` and `references/tokens.md` (plugin version folder 7b01aa91a3f0). From code only: the author could run no build, test, git command or browser in this task, so every visual item reads from code and the host runs are NOT VERIFIED. The visual-AC floor VD-01..VD-23 (change-log CHG-003) is the regression list; field order, option sets, wording, number and date formats are unchanged. Routes the e2e spec measures (none measured by the author): `/products` with the detail modal open, `/products/{id}`, `/products/{id}/edit`, `/products/new`, and the brand quick-add dialog (F-169 flagged no detail or form route).

| # | Item | Result | Resolution | Status |
|---|---|---|---|---|
| PD-1 | Detail modal on the shared modal surface (ADR-027 D-4, AC-007-19) | `ProductDetailModal` was a hand-built overlay (`fixed inset-0 bg-black/40`, `rounded`, `shadow-lg`, own focus code). It now renders inside `ModalSurface`: portal, shared `bg-scrim` backdrop, inert page, scroll lock, focus trap, Escape (closes the "Thao tác" menu first, then the modal), focus return. Panel classes follow the shared Dialog (`rounded-panel border border-line bg-surface-card shadow-modal`, `animate-dialog-in` and `animate-dialog-out` through `data-[state]`), window `h-9/10 w-19/20 max-w-5xl` (was `90vh`, `95vw`), fullscreen `inset-0 h-full w-full rounded-none`. The document-level Tab handler stays for the BUG-011 case and is scoped to the dialog element; the opener is captured while rendering and focused again on unmount (T-261 pattern) | Done | CONFIRMED by reading; behaviour NOT VERIFIED (host unit and e2e) |
| PD-2 | Dialog name and title (recorded deviation) | The shared surface titles the dialog with an `h3`. It is visually hidden (`*:data-[slot=dialog-title]:sr-only` on the panel) so the header row keeps the layout of the PO image: link icon and name, fullscreen, close. The accessible name of the dialog is now "Chi tiết sản phẩm" (words the view already used as its fallback title); it was the product name through `aria-labelledby` on the name link | Recorded | open for PO (O-28) |
| PD-3 | Header row (VD-01, AC-007-16) | `border-b border-line bg-surface-card`, name `text-lg font-medium text-text` with `wrap-anywhere`; the name link is `text-accent-ink` with a lucide `ExternalLink` (was the glyph "↗"), hover underline and ring, "(mở trang mới)" kept as `sr-only` text. Fullscreen and close are the shared `IconButton` with lucide `Maximize`, `Minimize` and `X` (were "⛶" and "✕"), names "Phóng to", "Thu nhỏ", "Đóng" and their `title` kept | Done | CONFIRMED by reading |
| PD-4 | Tabs, detail and form (AC-007-17, -18) | Active tab: accent underline, weight 500, `text-text`; others `text-text-2` with hover `text-text`; the five unsupported detail tabs and the form's disabled tabs stay `aria-disabled` or `disabled`, keep their `title` "Chưa hỗ trợ", their "(Chưa hỗ trợ)" `sr-only` text, their order and tab order, and read `text-text-3`. Ring is `focus-visible:ring-2 ring-inset ring-ring` (the old tabs had `primary-500`). Underline overlaps the strip border (`-mb-px`) | Done | CONFIRMED; axe NOT VERIFIED |
| PD-5 | "Thao tác" menu trigger | Shared `Button` secondary small with a lucide `ChevronDown` (was a hand-built bordered button with "▾"); the menu panel and its one item "Sửa" are the shared `Menu`, unchanged | Done | CONFIRMED |
| PD-6 | Info tab (VD-02..VD-08, AC-007-17) | Cards `rounded-card border border-line bg-surface-card`, 16 padding (20 from `sm`); section headings 16 / 500; each pair is a muted label (`text-text-2`) and a value `font-medium text-text`; codes, barcode, parent code, date, weight and amounts in the mono face with tabular figures; the margin note `font-normal text-text-2`; unset values stay empty (no placeholder text, as the old tests require); `min-w-0 wrap-anywhere` on every value so a long name or an unbroken string wraps inside the card. Supplier link `text-accent-ink` with hover underline and ring | Done | CONFIRMED; wrapping NOT VERIFIED (host e2e) |
| PD-7 | Status badge (AC-007-17) | Shared `Badge` in the info family for all three statuses, as before (the old code used `variant="info"`). The list uses success and default for the same field (O-29) | Kept, finding raised | open for PO |
| PD-8 | Labels on the detail | Shared `Tag` chips (no remove button) inside the `region` "Nhãn" list; `max-w-full wrap-anywhere` added for a long label | Done | CONFIRMED |
| PD-9 | Stock tab region (module rule c, AC-007-28, F-193) | The scroll wrapper is `div role="region" tabIndex={0} aria-label="Tồn kho theo cửa hàng"` (the words of the existing caption) with `relative overflow-x-auto rounded-card border border-line bg-surface-card` and the shared ring; `relative` for the reason in PR-19. The `<table>` is never `sr-only`; only its caption is. Cells are the shared `Th`, `Td`, `Tr` (36 high rows, muted 13 px header sentence case, quantities right-aligned in mono with tabular figures, store name as a row header). `ui/table.tsx` is untouched; its container classes are repeated here for the reason in O-23 | Done | CONFIRMED by reading; Tab reach, ring and axe NOT VERIFIED (host e2e) |
| PD-10 | Stock tab states (AC-007-18) | Service: shared `EmptyState` (lucide `PackageX`) "Không quản lý tồn kho". No rows: `EmptyState` (lucide `Warehouse`) "Chưa có tồn kho". Stores loading: `SkeletonRows` (was a lone `Spinner`). Store list failed: shared `Alert` (error) with the same sentence, rows with figures still listed. Wording unchanged | Done | CONFIRMED |
| PD-11 | Image tab (AC-007-18) | Card `rounded-card`; picture `rounded-control object-contain`; loading `Spinner`; failed: `Alert` (error) "Không tải được ảnh" with a secondary small "Thử lại" button as its action; none: `EmptyState` (lucide `ImageOff`) "Chưa có ảnh". No broken image is ever shown (unchanged) | Done | CONFIRMED |
| PD-12 | Load error (AC-007-18, AC-007-24) | `ProductLoadError` uses the shared `Alert` (error, `role="alert"`) in both cases. Not found: "Không tìm thấy sản phẩm" with the link "Quay lại danh sách sản phẩm" as its action, in `buttonClasses("secondary", "sm")` (still a link to `/products`). Other: the message, the trace line in mono 12 and a "Thử lại" button | Done | CONFIRMED |
| PD-13 | Detail page frame | `rounded-card border border-line bg-surface-card` around the view; breadcrumb and container are the shared `PageContainer` | Done | CONFIRMED |
| PD-14 | Form cards, groups, tabs (AC-007-17) | The four cards use `rounded-card border border-line bg-surface-card` with 16 padding (20 from `sm`); the group titles "Giá nhập", "Giá bán" and "Ảnh sản phẩm" are 16 / 500 (were 14 / 600). Layout is unchanged: one column, two from `lg` | Done | CONFIRMED; layout NOT VERIFIED (host e2e checks 1280 and 768) |
| PD-15 | Banners (AC-007-17, VD-17) | The "Thêm mới" confirmation is a shared `Alert` (success, `role="status"`); a failed save is an `Alert` (error) whose action is the existing "Thử lại" submit button; the "Vui lòng kiểm tra các trường được đánh dấu." summary is an `Alert` (error). The summary used to be a bare `role="alert"` paragraph; it now carries the icon and the tinted surface. Wording unchanged | Done | CONFIRMED |
| PD-16 | "Lưu" and the after-save choice (AC-007-15, -23) | "Lưu" is the plain shared primary `Button` (the `bg-green-700` overrides are gone), same label, same place, same busy and disabled rules, no icon added. The radios "Thêm mới" and "Danh sách sản phẩm" keep their order and default; `size-4 accent-accent`, a 36 high label as the click target, the shared ring on keyboard focus | Done | CONFIRMED; colour NOT VERIFIED (host e2e) |
| PD-17 | "+" buttons (VD-12, AC-007-16, -22) | The category link, the supplier link and the brand button, and "Thêm nhãn", are square 36 px shared secondary buttons (`Button`, or `buttonClasses` on a link) with a lucide `Plus`. The text "+" is gone; accessible names, `target="_blank"`, `rel` and `aria-haspopup="dialog"` are unchanged. `mt-6` lines the button up with the field under its label | Done | CONFIRMED |
| PD-18 | Field labels and errors (AC-007-17) | Label 13 / 500 `text-text-2` (shared `FIELD_LABEL`, the same as the Combobox label), required star `text-danger`, field error 12 `text-danger` with `role="alert"` and the existing id. New: a field with an error also gets the danger border (`aria-invalid:border-danger`, kept over the focus border); before, only the message was red | Done | CONFIRMED; the new border is an addition for the PO to see |
| PD-19 | Labels input (VD-20, AC-007-27) | Chips use the look of the shared `Tag` (`bg-surface-raised`, `text-text-2`, 12 / 500, `rounded-sm`) and wrap a long label. The remove button keeps its name "Xóa nhãn <nhãn>" and is 24 x 24 (the WCAG 2.5.8 target). Exception: the chip is built in `TagInput.tsx`, not with the shared `Tag`, because the shared remove button is named "Xoá <label>" (a different spelling and the wording is frozen) and its target is 12 x 12 (O-31) | Exception | recorded |
| PD-20 | Image field | The drop area is `rounded-control border border-dashed border-line-strong bg-surface-page` with `relative` (the `sr-only` file input is positioned inside it, PR-19); "Upload ảnh sản phẩm" keeps its ghost button in `text-accent-ink`; the help line is 13 `text-text-2` (was 12 `gray-500`, about 4.4:1 on the page tone) | Done | CONFIRMED |
| PD-21 | Brand quick-add dialog | Unchanged: it already uses the shared `Dialog`, `TextField` and `Button`. Escape, focus return to the "+" button and the error state are covered by a unit test and by the e2e spec | Not touched | CONFIRMED by the token search |
| PD-22 | Pickers | `ReferencePicker`, `ParentProductPicker` use the shared `Combobox` with tokens; `ProductEditScreen` and `ProductImage` hold no styling beyond a spinner wrapper | Not touched | CONFIRMED by the token search |
| PD-23 | Native controls with more than one Tab stop (module rule d) | None in these folders: no date, time, number, range or colour input. Money and number fields are text inputs with `inputMode`; the file input is `sr-only` with `tabIndex={-1}` and is opened by the upload button. So no `focus-within:` twin is needed (compare PR-21) | Not applicable | CONFIRMED by reading |
| PD-24 | Breakpoint overlap (module rule e, O-27) | No element carries two breakpoint classes for the same property. The form has `lg:grid-cols-2` on its outer grid only; the inner grids use `sm:grid-cols-2` and `sm:grid-cols-3` on other elements; the info tab has `md:grid-cols-3` and `md:col-span-2` on the outer grid and `sm:grid-cols-2` on the inner lists; padding is `p-4 sm:p-5`. No `sm:max-lg:` was needed | Done | CONFIRMED by search; measure at 1280, 768, 360 in the host e2e |
| PD-25 | Motion (AC-007-26) | The modal, its overlay and the brand dialog use the shared `animate-dialog-in`, `animate-dialog-out` and fade; the 120 ms colour transitions come from shared controls and the new tabs (`duration-(--dur-hover)`); reduced motion removes them. No `transition-all`, no hover scale | Done | CONFIRMED; `expectNoMotion` NOT VERIFIED (host e2e) |
| PD-26 | Focus (AC-007-28) | Name link, tabs, supplier link, stock region, chip remove buttons, radios, "+" buttons and "Thao tác" carry `focus-visible:ring-2 ring-ring` (shared controls their own ring). No `outline-none` without a ring | Done | CONFIRMED by search; `expectVisibleFocus` NOT VERIFIED |
| PD-27 | Existing tests | Every assertion in `tests/unit/product-detail/` and `tests/unit/product-form/` is unchanged. One locator changed in `product-detail.test.tsx` ("keeps the Tab trap and Esc after a click on the backdrop"): the backdrop is now the shared overlay (`[data-slot="dialog-overlay"]`), because `dialog.parentElement` is the body (pointer events off) once the modal is portalled, as in the drawer test of T-261. New tests: `product-detail-restyle.test.tsx`, `product-form-restyle.test.tsx`, `tests/e2e/products-detail-form.spec.ts` | Done | host unit and e2e runs NOT VERIFIED |

### Token search (technical-design 23.6, T-262 scope: `src/features/product-detail/`, `src/features/product-form/`)

| Pattern | Hits | Disposition |
|---|---|---|
| Hex colour `#[0-9a-fA-F]{3,8}\b` | 0 | none |
| Raw palette utilities (`bg`, `text`, `border`, `ring`, `fill`, `stroke`, `outline`, `divide`, `placeholder`, `from`, `to`, `via`, `shadow`, `accent`, `caret`, `decoration` with `slate`, `gray`, `zinc`, `neutral`, `stone`, `red` ... `rose`, with a 2 or 3 digit step) | 0 | none. Also no `gray-`, `green-`, `text-white` or `bg-white` anywhere in the two folders (the old tokens `gray-*`, `green-*`, `primary-*`, `danger-50`, `-200`, `-700` are all gone) |
| Arbitrary values `-\[...\]` | 3 lines | `ProductDetailModal.tsx` lines 23 and 24: `*:data-[slot=dialog-title]:sr-only`, `data-[state=open]:animate-dialog-in` and `data-[state=closed]:animate-dialog-out` are data-attribute variants, not arbitrary values, the same classes as the shared `Dialog`. `format.ts` line 41: the UUID regular expression in code, not a class. Exceptions |
| Inline `style={{` | 0 | none |
| `primary-*`, `danger-(200\|300\|600\|800)` (and any numbered danger step), `transition-all`, `shadow-sm` to `shadow-xl` | 0 | none |
| `animate-` | 1 | Line 24 of `ProductDetailModal.tsx`, the same line as the exception above: the shared dialog enter and exit animations, removed under reduced motion by `globals.css` |
| `outline-none` without a ring (F-175) | 7 | `ProductDetailView.tsx` (the tab base string and the name link), `ProductInfoTab.tsx` (supplier link), `ProductStockTab.tsx` (scroll region), `ProductForm.tsx` (the tab base string and the radio), `TagInput.tsx` (chip remove button): each is `focus-visible:outline-none` with `focus-visible:ring-2 focus-visible:ring-ring` in the same class string. Exceptions: the ring replaces the outline |
| `text-primary-300`, `-400`, `-500` (F-175) | 0 | none |
| Text glyphs as icons (`⛶ ✕ ↗ ▾ +` as button text) | 0 | none (all lucide) |

The searches ran with the Grep tool, not a shell, after the last edit of the two folders. The unit tests `Token hygiene of the product-detail folder` and `... product-form folder` repeat them on every run.

### Unslop `references/signs.md` walk (module rule b)

| Group | Result |
|---|---|
| Surfaces and color | No gradient, glow, colored shadow, wash, neon border or glass. White cards on a graphite page, hairline borders, one accent (teal) for the name link, the active tab, the supplier link and the primary "Lưu". The modal shadow is the shared `shadow-modal`; the green "Lưu" is gone. Pass |
| Type | Weights 400 and 500 only (the 600 group titles are gone); sentence case; no negative tracking, no italic; codes, barcode, dates and amounts mono with tabular numbers, formats unchanged (`formatAmount`, `formatCreatedAt`, `formatMargin`). Pass |
| Icons | No emoji or glyph left (the "↗", "⛶", "✕", "▾" and "+" are lucide icons now). One icon set, stroke 1.5, 16 to 20 px, none in a coloured tile. Pass |
| Spacing | On the 4 px grid (4, 8, 12, 16, 20, 24); equal rows share a height (36 for table rows, fields and buttons). Pass |
| Copy | No greeting, exclamation mark, hype word or unverifiable claim; wording frozen by AC-007-24. The hidden dialog title is an existing phrase ("Chi tiết sản phẩm"). Pass with the recorded exception PD-2 |
| Components | A detail view with tabs, a form with cards and a table: different kinds, no card grid, no identical tiles, no pill-for-everything (one status badge, label chips). Native select and radio keep the platform control inside shared styling. Pass |
| Landing pages and heroes | Not applicable (app screens) |
| Visuals | No image beyond the product picture (data), no blob, no decoration. Pass |
| Motion | Only the shared dialog and overlay motion and the 120 ms colour transitions; reduced motion removes them. No hover scale, no entrance on the tabs or the table. Pass |
| Right to left | Not applicable (vi, left to right) |
| Template look | A dense two-column product form and a label-and-value detail with a stock table read as an admin tool, not a template. Not a finding |

### Open findings (product detail and form)

| # | Finding | Owner |
|---|---|---|
| O-28 | The detail modal's accessible name changed from the product name to "Chi tiết sản phẩm" because the shared surface takes a fixed `title` string and the name is only known inside `ProductDetailView` (PD-2). To keep the old name, either the modal fetches the product itself, or `ModalSurface` accepts an element or an `aria-labelledby` target. The PO may accept the new name | PO, tech-lead |
| O-29 | The status badge is `info` for all three statuses on the detail (the old code), while the list shows "Đang bán" in success and "Ngừng bán" in default. One mapping for both screens needs a decision; this task did not change the detail | PO, tech-lead |
| O-30 | The shared `Select` takes no `id` or `aria-describedby`, so the form's select errors (type, status, VAT) are `role="alert"` paragraphs not linked to their select (same as O-22) | tech-lead |
| O-31 | The shared `Tag` names its remove button "Xoá <label>" and its target is 12 x 12, below 24 x 24 (WCAG 2.5.8, axe `target-size`). `TagInput.tsx` builds its own chip (PD-19). Nothing else uses `Tag` with `onRemove`. Fixing the shared component (name from a prop, a 24 px target) needs a change in `ui/tag.tsx`, outside T-262 | tech-lead |
| O-32 | The modal copies the `ModalSurface` class strings with its own size (window, fullscreen), as the filter drawer does (O-21). A `size` prop on the shared `Dialog` would remove the copy | tech-lead |
| O-33 | The stock tab repeats the container classes of the shared `Table` to give it a role and a tab stop (PD-9), as `ProductTable` does (O-23). Goes away with P-1 | PO, tech-lead |
| O-34 | Unit, lint, typecheck, build, `contract:check` and e2e runs, and the PO look review, NOT VERIFIED. Tests likely to need a look in the host run: the modal cases of `product-detail.test.tsx` (the "on the backdrop" locator changed), the opener-focus assertions, the Escape-with-open-menu case, the new class assertions in the two restyle tests (they depend on `tailwind-merge` keeping the classes named), and the e2e checks of the stock region at 360 and the fullscreen box | Orchestrator, PO |
