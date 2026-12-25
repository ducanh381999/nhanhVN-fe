Status: Approved   Version: 2   Date: 2026-12-25   Owner: frontend-dev
Approval history: 2026-12-22 — PO — Approved — "Duyệt CHG-003 và design direction với mặc định" (accepts the document with the proposals marked as defaults: P-1 option A teal, P-2 IBM Plex Sans with Plex Mono, P-3 dense rows, P-4 dark mode not shipped at first, P-5 dashboard and products first, P-6..P-12 as written). Recorded by the Orchestrator. CHG-003 approved the same day; REQ-007 v3 and technical-design update still to be done. The Orchestrator appends the PO decision here; nobody edits earlier lines.
2026-12-25 — frontend-dev — v2 written (T-290, HO-219): §8.1 added; the v1 text is unchanged
2026-12-24 — PO — Approved — v2 (§8.1, O-20 and O-28 only): "Đồng ý, viết design v11 và giao task chung cho frontend-dev", the PO's reply to the Orchestrator's question that named the design-direction v2 amendment for O-20 and O-28. The approval was given before v2 was written; the Orchestrator checked the diff against HO-219 (8 insertions, 1 deletion: the header line, this history, the §8.1 block). The row R-NAMES is not approved. Recorded by the Orchestrator

# nhanhVN-fe design direction (proposal)

Task T-244, handoff HO-180. REQ-007 (AC-007-4, AC-007-6), ADR-026 D-5 and D-8, technical-design v8 section 12.
This is the one design direction document. It holds the Unslop direction, the frontend-design plan and the ui-ux-pro-max checks. Nothing here is styled or coded yet. After PO approval it is the brief that every styling task follows exactly.

Credits: Unslop by Damir Sokolovsky (https://github.com/heydamir/unslop, CC-BY-4.0). UI/UX Pro Max by Next Level Builder (MIT). frontend-design skill (Apache License 2.0). Their text is not copied here; the method is applied and token values are this document's own.

Labels: CONFIRMED (read from a file), ASSUMPTION, OPEN QUESTION (needs the PO). Interface wording stays as the approved requirements and today's screens set it (Vietnamese, `lang="vi"`); this document changes no wording.

## 1. What the product is and who uses it

| Item | Finding | Source |
|---|---|---|
| Product | CONFIRMED: a Vietnamese back-office web app for a trading business: products, batches, brands, categories, suppliers, stock movement, transfers, stocktakes, sales through stores and marketplaces (Shopee, TikTok, Lazada, Tiki, Facebook Shop), customers, and a dashboard of revenue by channel. | `src/components/layout/nav-config.ts`, `src/features/dashboard/*` |
| Users | ASSUMPTION: shop and warehouse staff and a manager, working at a desktop for long sessions, reading tables of figures all day. Desktop-first from 1280 px (PO decision Q2, `globals.css` breakpoints). | `globals.css`, REQ-007 actors |
| Main jobs | Find a record, read figures, enter or correct a record, act on a row (menu), switch the store scope. | features folders |
| Shell | CONFIRMED: a 56 px top bar (brand, store selector, user, logout) over a horizontal main menu with dropdowns and flyouts, "per PO-provided menu images". Content is lists with filters and tables, forms, a right-hand detail panel (customers), a modal (product detail), a filter drawer (products) and a dashboard of cards. | `top-bar.tsx`, `sidebar.tsx`, `nav-config.ts` |
| Tokens today | CONFIRMED: `globals.css` `@theme` has a blue `primary-*` scale labelled an ASSUMPTION placeholder, `success`, `warning`, `danger` scales, `--font-sans: Inter`, a radius scale and breakpoints. No semantic surface, text or border tokens. Components use Tailwind's default `gray-*` directly. | `globals.css` |
| Library | CONFIRMED (ADR-026, approved 2026-12-22): shadcn/ui sources on Radix for Dialog, Menu (DropdownMenu) and Tooltip only, as wrappers; other components stay hand-written and are restyled through tokens. No shadcn theme, no `init`. | ADR-026 D-1, D-4, D-5 |

## 2. Direction (Unslop five lines)

- **Product.** A back office where a Vietnamese trading business tracks stock, orders and money across its shops and marketplaces.
- **Character.** Exact, quick, plain-spoken. (Not "clean" or "modern".) Dense and legible rather than airy: people compare numbers for hours.
- **World.** The stockroom and the delivery slip: cartons, labels, ledger ruling, counted quantities. This sets a slightly warm accent and a mono face for codes and figures. Surfaces stay neutral graphite (a data app, hours of use).
- **Moments.** (1) The revenue-by-channel chart on the dashboard, drawn with care, one clear lead series. (2) Product images in the product list and detail (real content, already in `ProductImage`). Everything else is quiet.
- **Signature.** Codes and figures (SKU, document numbers, quantities, money) are set in the mono partner at the same size as the text beside them, right-aligned and tabular. One detail, used for every code and figure, nowhere else.

Frontend-design plan (one-sentence layout concept): keep the PO's top menu and the real app proportions; content is left-aligned, tables sit directly on the page surface under a page title and one primary action; the dashboard has one wide chart and narrower ranked lists, not equal cards.

```
+--------------------------------------------------------------+
| nhanhVN                       [Store v]   avatar  name  Exit |  56 top bar
+--------------------------------------------------------------+
| Tong quan  San pham v  Kho hang v  Kenh ban v  ...          |  40 menu
+--------------------------------------------------------------+
|  Page title                                  [Primary action]|
|  [filters ........................]                          |
|  +--------------------------------------------------------+  |
|  | header row (13 muted, sentence case)                   |  |  36 rows
|  | row ... row ... row                                     |  |
|  +--------------------------------------------------------+  |
|  pagination (right)                                          |
+--------------------------------------------------------------+
```

Review against the generic default (frontend-design step): a blue SaaS accent on white cards with uppercase table headers is the default this app has today; the plan replaces it with a teal-from-the-stockroom accent option, sentence-case headers, mono codes and a lead-series chart. The top menu is kept because the PO supplied it (see P-9).

## 3. Design tokens (proposal)

All values are starting values to be checked for contrast with a tool in the first styling task (approximate ratios are from the Tailwind palette values each hex is taken from or near; ASSUMPTION until measured). Names are semantic; components use only these (AC-007-6).

### 3.1 Neutral ramp (graphite, very low saturation)

| Role | Token | Light | Dark |
|---|---|---|---|
| Page background | `--surface-page` | #f6f6f7 | #131315 |
| Chrome (top bar, menu) | `--surface-chrome` | #ffffff | #0e0e10 |
| Card, table, panel | `--surface-card` | #ffffff | #18181b |
| Raised: hover row, input, active menu item | `--surface-raised` | #efeff1 | #222226 |
| Hairline | `--line` | text at 10% (rgba(24,24,27,0.10)) | text at 10% (rgba(236,236,238,0.10)) |
| Strong line (input border) | `--line-strong` | text at 24% | text at 24% |
| Text primary | `--text` | #18181b | #ececee |
| Text secondary | `--text-2` | #52525b | #a1a1aa |
| Text muted (meta, captions, icons only) | `--text-3` | #71717a | #8b8b93 |

Three text roles only. Muted text is never body text (about 4.5:1 on its surface, to be measured).

### 3.2 Accent: three options, PO chooses (OPEN QUESTION P-1)

The accent marks the primary action, the selected item, focus, and the one lead series in the chart. It covers a few percent of any screen. Surfaces never take its tint.

| Option | Idea | Light accent / hover / on-accent text | Dark accent / on-accent text | For | Against |
|---|---|---|---|---|---|
| A. Teal "stockroom label" (proposed) | A stock-label green-blue | #0f766e / #115e59 / white (about 5.5:1) | #2dd4bf / #052e2b | Continues what users see now: the create buttons are green in ten places (section 6), so the change is small. Avoids the generic blue SaaS look. | Close to the success green; mitigated by never using success as a fill and always pairing it with an icon and text. |
| B. Cobalt (keep today's placeholder family) | The current blue `primary-*`, narrowed to one shade | #1d4ed8 / #1e40af / white (about 6.7:1) | #60a5fa / #0b1220 | No migration of the brand colour; strong contrast. | It is the default dashboard blue; the least distinctive. |
| C. Carton amber | Kraft carton and packing tape | #b45309 / #92400e / white (about 5.0:1) | #f0a33a / #1a1204 | Most tied to the stockroom world. | Collides with the warning colour; needs the warning tone moved to a different hue. |

The tokens below are written for option A. B or C replaces only the five `--accent*` values.

| Token | Light (A) | Dark (A) |
|---|---|---|
| `--accent` | #0f766e | #2dd4bf |
| `--accent-hover` | #115e59 | #5eead4 |
| `--accent-text` (text on accent fill) | #ffffff | #052e2b |
| `--accent-subtle` (selected row tint, 8% of accent over surface) | accent at 8% | accent at 14% |
| `--ring` (focus ring) | #0f766e | #2dd4bf |

### 3.3 Semantic colours

Carry meaning only, always with an icon or words (never colour alone). Existing `success-*`, `warning-*`, `danger-*` scales stay in `@theme`; the semantic aliases point at them.

| Meaning | Text and icon, light | Text and icon, dark | Tint background (badge, banner) |
|---|---|---|---|
| Success | #15803d | #5bc58a | success at 10% |
| Warning | #b45309 | #e0a23a | warning at 10% |
| Danger | #b91c1c | #f0716f | danger at 10% |

### 3.4 Type

| Item | Proposal |
|---|---|
| Interface family | OPEN QUESTION P-2. Proposed: IBM Plex Sans, with IBM Plex Mono as the partner for codes and figures (the signature). Alternatives: Inter (keeps today's declared font), Be Vietnam Pro (drawn for Vietnamese). Every option must ship the Vietnamese subset; ASSUMPTION that Plex and Be Vietnam Pro have it, checked when loaded. |
| Loading | CONFIRMED problem: `--font-sans: Inter` is declared but no font is loaded (`app/layout.tsx` has no font import and `globals.css` has no `@font-face`), so users get the system fallback. The styling task loads the chosen family with `next/font` (self-hosted, no package, no runtime request to a font CDN), with the `vietnamese` and `latin` subsets, `display: swap`. |
| Weights | 400 and 500 only. 600 only for a rare emphasis. No 700. Hierarchy from size and colour. |
| Case | Sentence case everywhere. No uppercase tracked labels. No italic for emphasis. Letter spacing 0 under 16 px. |
| Numbers | Tabular figures everywhere (`tabular-nums`); money, quantities and percentages right-aligned in their column, in the mono partner. Number and money formats stay those of `src/lib/format/number.ts`; this document changes no format. |

| Use | Size / line height | Weight | Token |
|---|---|---|---|
| Meta, counts, codes in dense cells | 12 / 16 | 400 | `--text-xs` |
| Table cells, secondary text, captions | 13 / 20 | 400 | `--text-sm` |
| Body, form fields, menu items | 14 / 20 | 400, 500 for selected | `--text-base` |
| Section heading | 16 / 24 | 500 | `--text-lg` |
| Page title | 24 / 32 | 500 | `--text-2xl` |
| Dashboard key figure | 28 / 32, tabular | 500 | `--text-3xl` |

Note: the scale is declared once in `@theme` as `--text-*` tokens so no component writes an arbitrary pixel size.

### 3.5 Spacing and density

4 px grid. Allowed steps: 4, 8, 12, 16, 20, 24, 32, 40, 48, 64.

| Use | Value |
|---|---|
| Table row, default | 36 (`--row`); compact tables 32 |
| Input and button height | 36 default, 32 small, 40 large (matches today's Button sizes) |
| Inside a control | 8 to 12 horizontal |
| Between related rows or fields | 8 to 12 |
| Between groups | 16 to 24 |
| Card padding | 16 (dense panels) or 20, one value per card type |
| Page edge | 24; content capped at 1600 |
| Top bar | 56; menu row 40 |
| Menu items in dropdowns | 32 high, 2 between |
| Section label above its group | 24 above, 8 below |

Density (OPEN QUESTION P-3): the proposal is "dense" (36/32 rows). Comfortable alternative: 44 touch rows. Desktop users and large tables favour dense.

### 3.6 Radius

| Element | Radius |
|---|---|
| Tag, keycap, checkbox | 4 |
| Button, input, select, menu item, tooltip | 8 (`--radius-control`) |
| Card, table container, banner | 12 (`--radius-card`) |
| Dialog, drawer, side panel | 16 (`--radius-panel`) |
| Avatar and spinner | full |

Nested radius is the outer minus the padding between them, never below 4. Today most controls use `rounded` (about 6) next to `rounded-lg` panels; this collapses to the three steps above. No pill shapes except avatar and a status dot.

### 3.7 Elevation

| Level | Use | Light | Dark |
|---|---|---|---|
| 0 | Page | none | none |
| 1 | Cards, tables | hairline only | surface step + hairline |
| 2 | Menus, tooltips, popovers | hairline + 0 1px 2px rgba(0,0,0,.05), 0 8px 24px rgba(0,0,0,.06) | surface raised + hairline, no shadow |
| 3 | Dialog, drawer, side panel | hairline + 0 12px 32px rgba(0,0,0,.10) | surface raised + hairline, backdrop at 60% black |

Shadows are neutral, never coloured, never glows. Today `shadow-lg` and `shadow-xl` appear on five floating surfaces (section 6); they become the two tokens `--shadow-float` and `--shadow-modal`.

### 3.8 Icons

`lucide-react` is the only icon set (installed; ADR-026 D-6). Rules: 16 px in controls and tables, 20 px in empty states and page headers, stroke 1.5, colour from the text role (usually `--text-2` or `--text-3`), never their own colour, fixed 8 px gap to the label, same box width per column. Import each icon by name. Decorative icons are `aria-hidden`; an icon-only button always has an accessible name. Status icons accompany colour (Check, TriangleAlert, CircleAlert, Info). No emoji and no text glyphs (`▾ ✓ ○ × +`) as icons. Menu has no icons by default (quiet chrome); an icon is added only where it explains.

### 3.9 Motion

One easing `cubic-bezier(0.22, 1, 0.36, 1)` as `--ease-ui`. Durations: 120 ms hover and press, 180 ms menu, tooltip and popover, 240 ms dialog and drawer, nothing longer. Transition only colour, background, border, opacity and transform, by name (`transition-colors`), never `transition-all`; never animate width, height or position. A menu fades and rises 4 px from its trigger; a dialog fades and rises 8 px; press scales to 0.98. No entrance animation for pages, no hover scale, no looping decoration. `motion-reduce:` variants remove transforms. `animate-spin` stays for a pending spinner. Skeleton rows: ASSUMPTION that a soft opacity pulse stays because it signals loading; wrapped in `motion-safe:` (P-6).

### 3.10 States

Every data view has four states, built once in the shared components (AC-007-7).

| State | Treatment |
|---|---|
| Loading | Skeleton rows with the real row height (36) and column layout so nothing jumps; a card or panel shows skeleton blocks. A button shows the spinner and stays the same width. A status region announces "Đang tải" (existing wording kept). |
| Empty | Quiet block: a 20 px muted lucide icon, one line saying what is empty, and one action when the user can act. No oversize grey glyph (today `text-5xl`), no illustration. Filtered-empty says the filter hides results and offers "clear filters" using today's wording. |
| Error | Inline banner or card region with `role="alert"`: icon, what failed in plain words, the contract's message when present, and a retry action. Danger text on danger tint; never only red. Form field errors sit under the field with the field `aria-describedby`. |
| Success | Quiet inline confirmation with `role="status"`, check icon and short sentence, auto-dismiss not required. No toast package is proposed (a new package would need its own approval). |

## 4. How the tokens map onto Tailwind 4 and ADR-026

- One source: `src/app/globals.css`, CSS-first. Raw values live as CSS variables under `:root` (light) and a dark selector; `@theme inline` aliases them to Tailwind colour tokens (`--color-surface-page: var(--surface-page)` and so on) so classes read `bg-surface-card`, `text-text-2`, `border-line`, `ring-ring`, and a theme switch only changes the variables. ASSUMPTION: this is the documented Tailwind 4 pattern; the first styling task confirms it with a build. No `tailwind.config`.
- Radius, shadow, text sizes, row height, easing and durations are `@theme` tokens (`--radius-control`, `--radius-card`, `--radius-panel`, `--shadow-float`, `--shadow-modal`, `--text-sm`, `--ease-ui`, `--row`).
- Migration path for existing classes (applied component by component in the styling tasks, never by a global rename):

| Today | Becomes |
|---|---|
| `bg-white`, `border-gray-200` | `bg-surface-card`, `border-line` |
| `bg-gray-50`, `bg-gray-100` (hover) | `bg-surface-page`, `bg-surface-raised` |
| `text-gray-900`, `-700`, `-500`, `-400` | `text-text`, `text-text-2`, `text-text-3` (the 400 role merges into muted) |
| `bg-primary-600 text-white` | `bg-accent text-accent-text` |
| `bg-green-600/700/800`, `bg-blue-600` on buttons | the `Button` primary variant (one accent) |
| `focus-visible:ring-primary-500`, `ring-gray-400` | `focus-visible:ring-ring` |
| `rounded`, `rounded-md`, `rounded-lg` | `rounded-control`, `rounded-card`, `rounded-panel` |
| `shadow-lg`, `shadow-xl` | `shadow-float`, `shadow-modal` |

  The `primary-*` scale stays until its last consumer is migrated, then is removed in the same task that removes the last use (scope protection).
- `cn()` (`clsx` + `tailwind-merge`, ADR-026 D-2) joins class names in every component a styling task touches, so caller overrides merge predictably.
- Radix wave 1 (Dialog, DropdownMenu, Tooltip): the primitives in `components/ui/primitives/` use only the tokens above, not shadcn's `--background`, `--popover` or `--primary` variables (ADR-026 D-5). Radix state is styled with `data-[state=open]` and `data-[state=closed]` selectors using the motion tokens. Surfaces: menu and tooltip at elevation 2, dialog at 3, radius per section 3.6, focus ring from `--ring`, item highlight `data-[highlighted]:bg-surface-raised`. Tooltip content uses a `--text` background with page-colour text, 13 px, 8 px radius. Dialog title and description are required (accessibility).
- Components that stay hand-written (button, input, native select and store selector, badge, tag, avatar, spinner, empty state, pagination, layout/*) take their look from these tokens only. The `▾` glyph in `select` and `store-selector` becomes lucide `ChevronDown` (AC-007-9).
- Button variants: primary = accent fill; secondary = card surface with `--line-strong` border; ghost; destructive = danger fill. All 36 high at default, 8 radius.
- Table: header row on the page surface, 13 px muted 500, sentence case, bottom hairline; body rows 36, hairline between rows; hover = raised surface; selected = accent-subtle with a 2 px accent bar at the row start; keyboard focus = the 2 px ring, inset. Header, value in use, selection and focus must read apart (Unslop checklist).
- Menu (top navigation): quiet; active item = raised surface plus hairline (not an accent tint); the open dropdown at elevation 2. The top menu structure, labels and routes stay as `nav-config.ts` sets them.

## 5. Dark mode

ASSUMPTION: tokens are defined for both themes from the start, so dark is a variable switch and not a rewrite. Whether a dark theme ships, and how it is chosen (system preference or a toggle), is OPEN QUESTION P-4. Default proposal: light only at first; dark tokens defined and tested in the first token task but not exposed.

## 6. Unslop tells found in the current UI (read-only audit from the code)

Not the full audit (`docs/unslop-audit.md` is a separate task). Lines are on branch `feature/T-244-design-direction` as read on 2026-12-22. The screens were not rendered (no dev server, no screenshots), so only what the code shows is listed.

| # | Tell | Where |
|---|---|---|
| 1 | Uppercase, tracked, semibold table and section headers | `features/categories/CategoryTable.tsx:43`, `features/customers/CustomerListScreen.tsx:347`, `features/products/ProductTable.tsx:104`, `features/suppliers/SupplierTable.tsx:37`, `features/supplier-products/SupplierProductTable.tsx:67`, `features/supplier-products/SupplierProductForm.tsx:194`, and eight headings in `features/customers/CustomerDetailPanel.tsx` (lines 291 to 420) |
| 2 | Text glyphs used as icons: `▾`, `✓`, `○`, `×`, a `+ ` prefix; lucide is installed but not imported anywhere in `src/` | `components/layout/store-selector.tsx:56`, `components/ui/select.tsx:94`, `features/customers/CustomerDetailPanel.tsx:142`, `features/product-detail/ProductDetailView.tsx:155`, `features/categories/CategoryTable.tsx:168`, `components/ui/tag.tsx:40`, `components/layout/sidebar.tsx:201`; the menu chevron is a hand-drawn inline SVG (`sidebar.tsx:23`) |
| 3 | No single primary colour: the `Button` primary is blue (`primary-600`), but create buttons are hand-built green links or overrides (`bg-green-600/700`) and the login button is `bg-blue-600`; these bypass tokens | `features/categories/CategoryListScreen.tsx:166`, `features/products/ProductListScreen.tsx:110`, `features/suppliers/SupplierListScreen.tsx:126`, `features/supplier-products/SupplierProductListScreen.tsx:122`, `features/category-form/CategoryForm.tsx:291`, `features/product-form/ProductForm.tsx:516`, `features/suppliers/SupplierForm.tsx:321`, `features/supplier-products/SupplierProductForm.tsx:264`, `features/customers/CustomerForm.tsx:821`, `components/layout/sidebar.tsx:197`, `features/auth/LoginForm.tsx:254` |
| 4 | Heavy weight on small text and the brand: `font-bold` blue wordmark; `font-semibold` on empty-state titles and table headers | `components/layout/top-bar.tsx:56`, `components/ui/empty-state.tsx:32` |
| 5 | Chart colours with no meaning: six fixed hues (indigo, green, amber, red, blue, purple) as hex literals, red among them, so a channel looks like an error; no lead series | `features/dashboard/RevenueChart.tsx:9` |
| 6 | Looping `animate-pulse` skeletons repeated by hand (loading purpose; see P-6) | `CategoryTable.tsx:91`, `CustomerDetailPanel.tsx:127,276,277`, `CustomerListScreen.tsx:288`, `ProductTable.tsx:49`, `SupplierProductTable.tsx:94`, `SupplierTable.tsx:65` |
| 7 | Oversize decorative empty-state glyph slot (`text-5xl`, `text-gray-300`) | `components/ui/empty-state.tsx:28` |
| 8 | Declared font never loaded, so the intended Inter is not what renders | `app/globals.css:42`, `app/layout.tsx` |
| 9 | Mixed radius on one level (`rounded`, `rounded-md`, `rounded-lg`) and several shadows (`shadow-lg`, `shadow-xl`) with no elevation rule | `components/ui/button.tsx:48`, `components/layout/sidebar.tsx:41,139`, `components/ui/dialog.tsx:64`, `features/product-detail/ProductDetailModal.tsx:74`, `features/products/ProductFilterDrawer.tsx:247`, `features/customers/CustomerDetailPanel.tsx:115` |
| 10 | Raw Tailwind palette (`gray-*`, `green-*`, `blue-*`, `red-*`) in components instead of tokens, and the same long link-as-button class string copied into four list screens (AC-007-6 exceptions to list) | the files in row 3; `features/auth/LoginForm.tsx:152` |
| 11 | Arbitrary values: `border-[3px]` on the spinner, an inline `height: 120` in the chart | `components/ui/spinner.tsx:11`, `features/dashboard/RevenueChart.tsx:69` |

Not found in the code searched: gradients, glows, `backdrop-blur`, emoji, `transition-all`, `hover:scale`, exclamation marks. No judgement is made on the dashboard card layout or the product images because those screens were not rendered.

## 7. Scope and order (from ADR-026 D-4, D-8)

Proposed order after approval: tokens in `globals.css` and the presentational `ui/*` (styling wave A), then `layout/*` (wave B), then one module per task (dashboard and products first, P-5). Screens beyond the shell need CHG-003 approved first (ADR-026 D-7). Wave 1 of ADR-026 (behaviour only) does not wait for this document.

## 8. Proposals for the PO

| ID | Label | Proposal |
|---|---|---|
| P-1 | OPEN QUESTION | Accent option: A teal (proposed), B cobalt, C carton amber. No brand colour has been named by the PO; today's blue is an ASSUMPTION placeholder and the green buttons are unplanned. |
| P-2 | OPEN QUESTION | Font: IBM Plex Sans + Plex Mono (proposed), Inter, or Be Vietnam Pro. Vietnamese diacritics must render in all weights used. |
| P-3 | OPEN QUESTION | Density: dense 36/32 rows (proposed) or comfortable 44. |
| P-4 | OPEN QUESTION | Dark mode: not shipped at first (proposed; tokens defined for it), or shipped with system preference, or with a toggle. |
| P-5 | OPEN QUESTION | Which screens first after the shell and base components: dashboard and product list (proposed, because they carry the chart and the largest table), or another module. |
| P-6 | ASSUMPTION | Skeleton loading keeps a soft pulse under `motion-safe`; a static skeleton is the alternative. |
| P-7 | ASSUMPTION | No toast or notification package; success is an inline `role="status"` message. |
| P-8 | ASSUMPTION | Chart: the leading channel takes the accent and the other channels take neutral steps with direct labels, so that red does not mean a channel. The PO may prefer brand colours per marketplace instead. |
| P-9 | CONFIRMED / ASSUMPTION | CONFIRMED: `nav-config.ts` says the horizontal menu follows PO-provided menu images. ASSUMPTION: the PO still wants the horizontal top menu (a 240 to 280 px sidebar is the usual app proportion, but no change is proposed here). |
| P-10 | CONFIRMED | Interface wording and language stay as the approved requirements and current screens set them; this direction proposes no copy changes. Copy rules for new text: sentence case, no exclamation marks, no trailing period on short strings, a change names what it compares to. |
| P-11 | CONFIRMED | No new package is needed by this direction: fonts through `next/font`, icons through installed `lucide-react`, `clsx` and `tailwind-merge` already approved in ADR-026 D-2. |
| P-12 | ASSUMPTION | Contrast ratios in section 3 come from Tailwind palette values and are approximate; each pair is measured when tokens are written, and any pair below 4.5:1 (3:1 for large text and UI borders) is darkened. |

> **§8.1 Accepted text changes (PO, 2026-12-24).** These texts are not fixed by an approved requirement and change in the refresh. AC-007-24 is met for them by this listing.
> | ID | Screen | Before | After | Reason |
> |---|---|---|---|---|
> | O-20 | Product filter drawer (SCR-028) | "Bộ lọc sản phẩm" only as the accessible name | The same words also shown as the visible panel heading | The shared modal surface always renders its title (ADR-027 D-4) |
> | O-28 | Product detail modal (SCR-027) | Dialog named by the product name | Dialog named "Chi tiết sản phẩm" (the view's existing fallback title); the product name stays the visible heading | The shared surface takes a fixed title |
