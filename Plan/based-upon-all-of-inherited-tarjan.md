Status: superseded / landed — see Plan/MASTER-REMAINING-ROADMAP.md

# Plan: Modern Web Guidance remediation — Batches A–D (`app/`)

## Context

The modern-web-guidance audit of `app/` found no critical UI blockers, but identified four
high-value modernization areas:

- Long timelines and ledgers render in normal flow, so hosted church data can inflate
  layout/paint work.
- Text controls use fixed heights and the document does not opt into OS text scaling.
- Meter and survey-progress fills animate the layout-affecting `width` property.
- Member/survey name validation fires before interaction; mobile navigation and
  `<details>` disclosures miss newer platform behavior; form controls can adopt
  progressive `field-sizing` and customizable select styling.

The user approved all four batches in order and chose:

1. **Delivery:** four atomic commits on the current branch (`dec26-new`), each independently
   verified before the next begins.
2. **Tests:** keep every existing test file unchanged; add comprehensive new tests (“100x”
   coverage matrix: unit + e2e, responsive, keyboard, reduced-motion, locale, fallback paths).
3. **Batch D:** apply `appearance: base-select` progressively to **all** selects, with native
   select as the fallback.

**Outcome:** the UI uses modern platform capabilities without changing copy, message keys,
`data-testid`s, server/API logic, privacy/PII behavior, or runtime dependencies. Existing
typecheck, lint, unit, and e2e gates stay green, with new tests proving each modernization.

---

## Guardrails and locked behavior

- **No existing test edits.** Add new test files only. Existing tests stay byte-identical.
- **No copy or i18n edits.** `messages/en.json`, `messages/zh-Hant.json`, and rendered copy stay
  unchanged. No em/en dashes in rendered prose.
- **No logic edits.** `src/lib/**`, `supabase/**`, server actions, API routes, PII scrubbing,
  privacy projection, import validation, and engine thresholds stay untouched.
- **No new runtime dependencies or polyfills.** Use native APIs with feature detection /
  `@supports` progressive fallback.
- **Preserve every existing `data-testid`** and semantic structure used by the e2e suite
  (landing guard, header guard, calm surfaces, type tokens, member mobile, survey motion,
  checkbox targets, weekly digest).
- **Test-locked exceptions:**
  - `e2e/frontend-quality.spec.ts` requires `pulse-share-name` to disable submit and show
    “Add your name or turn off name sharing to submit.” immediately after toggling. Keep that
    visible guidance and disabled state; layer `:user-invalid` error styling/`aria-invalid`
    sync only after interaction. Do not remove the guidance text.
  - `frontend-quality.spec.ts` looks for the first `main [class*="transition-"]` element on
    `/s/demo` and checks it is disabled under reduced motion. Keep `transition-transform` on the
    survey progress fill.
  - `design-system.test.tsx` pins the six type tokens, warning/muted/card contrast tokens, and
    exact focus/reduced-motion CSS strings. Add only new utilities/tokens; never duplicate or
    alter pinned `--text-{step}:` declarations.
- Leave unrelated dirty `.claude/worktrees/*` entries untouched.

---

## Batch A — Accessibility, text scaling, and compositor motion

**Commit goal:** `feat(ui): adopt text scaling and compositor progress motion`

### A1. OS text-scale opt-in and flexible control heights

- `app/src/app/layout.tsx`
  - Add `other: { "text-scale": "scale" }` to the existing `generateMetadata()` metadata result
    (renders `<meta name="text-scale" content="scale">`). Keep title/description unchanged.
- `app/src/components/ui/button.tsx`
  - Change text sizes from fixed `h-11` / `h-10` / `h-12` to `min-h-11` / `min-h-10` /
    `min-h-12`; keep `icon` `h-10 w-10` fixed (icon-only).
  - Allow accessible wrapping at large text sizes (remove `whitespace-nowrap` from the base
    variant or use `whitespace-normal`), keeping normal-state visual rhythm with existing
    padding/alignment.
  - Keep all variants, disabled styling, focus ring, press translate, and `buttonVariants` API.
- `app/src/components/ui/input.tsx`
  - Change `Input` and `Select` from `h-11` to `min-h-11` (fields already carry `py-2`).
  - Keep `Textarea` at `min-h-24`; do not add `field-sizing` until Batch D.
- `app/src/app/globals.css` + heading call sites
  - Add two small utilities in `@layer utilities` (no change to pinned `@theme` tokens):
    - `.text-fluid-masthead`: `font-size: clamp(2rem, 1.25rem + 1.75vw, 2.5rem); line-height: 1.1;`
    - `.text-fluid-display`: `font-size: clamp(1.5rem, 1.25rem + 1vw, 2rem); line-height: 1.15;`
  - Apply to `PageMasthead` (`app/src/components/ui/page-masthead.tsx`), landing h1
    (`app/src/app/page.tsx`), member group/care h1 (`app/src/app/care/[token]/page.tsx`),
    closed/not-found survey h1 (`app/src/app/s/[token]/page.tsx`), and leader group card title
    (`app/src/app/leader/page.tsx`).
  - Add `text-balance` to page/masthead h1s and section titles where wrapping matters; use
    `text-pretty` on long prose only where it does not alter card geometry.
  - Keep `:lang(zh-Hant)` line-height/tracking rules intact.

### A2. Compositor-friendly meter and progress fills

- `app/src/components/ui/bar.tsx`
  - Keep track and fill DOM, `role="meter"`, `aria-*`, tone classes (including `bg-warning`).
  - Render fill as full-width block with `origin-left`, `transform: scaleX(value)` via inline
    `style`, and `transition-transform` (remove `transition-[width]` and numeric width style).
  - Keep `duration-500` and existing easing; reduced-motion global kill switch still disables it.
- `app/src/components/survey/survey-form.tsx`
  - Replace the progress fill’s inline `width` and `transition-[width]` with `w-full origin-left`
    and `transform: scaleX(progress)`, keeping a `transition-transform duration-200` class so
    the reduced-motion test still finds the first `main [class*="transition-"]` element.
  - Keep `aria-hidden` track and visible progress status text.

### New tests for Batch A

- New unit file `app/src/components/ui/__tests__/modernization-a.test.tsx`:
  - `Button` text sizes expose `min-h-*` and not fixed `h-*`; icon size remains fixed.
  - `Input`/`Select` expose `min-h-11`; `Bar` keeps meter semantics/tone and renders `scaleX`.
  - `PageMasthead`/heading utilities use fluid clamp classes and `text-balance`.
- New e2e file `app/e2e/modernization-a.spec.ts`:
  - `<meta name="text-scale" content="scale">` present on landing, member, survey, leader.
  - Control computed min-heights at 320/390/1280; no clipping or horizontal scroll at 320.
  - Test-only 200% root font-size simulation on landing/member/leader: controls remain
    visible, labels not clipped, no horizontal overflow.
  - Heading computed font sizes stay within fluid bounds at 390 and 1280.
  - Bar fill uses `transform`/`scaleX`; survey progress has `transition-transform` and
    reduced-motion disables it; no `width` transition remains.
- Run existing guards unchanged: `design-system.test.tsx`, `frontend-quality.spec.ts`,
  `member-care-mobile.spec.ts`, `navigation.spec.ts`, `checkbox-targets.spec.ts`.

---

## Batch B — Validation timing, modern mobile navigation, intrinsic disclosure motion

**Commit goal:** `feat(ui): modernize validation, mobile navigation, and disclosure motion`

### B1. Post-interaction validation with `:user-invalid` and ARIA sync

- `app/src/components/ui/input.tsx` / `app/src/app/globals.css`
  - Add shared field invalid styling using `:user-invalid` and `aria-[invalid=true]`
    (`border-destructive`, destructive focus ring/background cue as appropriate), without
    changing default tokens or layout.
- `app/src/components/survey/survey-form.tsx`
  - When `share` is enabled, add `required` to the name `Input`; track interaction/`onBlur` and
    show the existing `nameRequired` message only when the field is user-invalid after
    interaction. Set `aria-invalid` to `false` initially and `true` only while invalid; add
    `aria-describedby` only while invalid. Keep submit disabled while empty (existing behavior)
    and keep all testids/copy.
- `app/src/components/care/prayer-form.tsx`
  - Apply the same post-interaction pattern to the optional `prayer-name` field: `required` when
    not anonymous, hint only after user-invalid/touched blur, `aria-invalid` false/true sync,
    `aria-describedby` conditional. Keep `prayer-submit` disabled rules unchanged.
- `app/src/components/care/pulse-form.tsx`
  - **Preserve the test-locked pulse behavior:** submit remains disabled and the existing
    `nameRequired` guidance remains visible immediately when `shareName` is enabled and empty.
  - Treat that visible line as guidance until interaction (`text-ink-soft`), transition it to
    the destructive error treatment only after `onBlur`/`:user-invalid`; keep the same text and
    testid (`pulse-display-name`, `pulse-name-hint`), and sync `aria-invalid`/`aria-describedby`
    accordingly.
- Native required fields in `app/src/components/login-form.tsx`,
  `app/src/components/onboarding-forms.tsx`, leader/pastor forms keep current server-error
  behavior; shared invalid styling enhances them without changing errors.

### B2. Mobile navigation with Popover API and anchor positioning

- `app/src/components/mobile-nav.tsx`
  - Keep the existing `<details>` markup as the SSR/no-Popover fallback (works in browsers
    without support and preserves current accessibility).
  - After mount, feature-detect `popover` on `HTMLElement.prototype`; when supported, render a
    disclosure button (`popovertarget`, `aria-label={label}`, same `size-10` footprint) and a
    `popover="auto"` panel containing the existing `<nav aria-label={label}>` links.
  - Use `usePathname`/link click to call `hidePopover()` when navigating; rely on native light
    dismiss and Escape handling instead of custom outside-click logic. Do not add `role="menu"`
    or `aria-haspopup` (plain navigation disclosure).
  - Keep the desktop direct selector `header > div > nav a` unchanged; the popover panel wraps
    its `<nav>` inside a div so it is not a direct `header > div > nav`.
- `app/src/app/globals.css`
  - Add scoped `.mobile-nav-popover` styles under `@supports selector(:popover-open)` and
    `@supports (position-area: block-end)`:
    - implicit anchor positioning (`position-area: block-end span-inline-end`, `margin: 0`,
      `inset: auto`, `position-try-fallbacks: flip-block, flip-inline`);
    - paper sheet surface, 12px radius, rule hairline, menu shadow, min-width, link rows.
  - Without anchor-positioning support, do not force `inset: auto`; let the popover use its
    default placement (or a safe fallback) so it never strands at `(0, 0)`.
  - Keep the existing `<details>` fallback styling unchanged.

### B3. Intrinsic `<details>` disclosure animation

- `app/src/app/globals.css`
  - Add `interpolate-size: allow-keywords` on `:root`.
  - Under `@supports selector(::details-content)`, transition `block-size` 0 ↔ `auto` with the
    existing `cubic-bezier(.2,.7,.2,1)` and 240ms timing for disclosure content; use
    `overflow: clip`/hidden as appropriate and keep closed content out of hit testing.
  - Ensure reduced-motion global kill switch disables the transition; verify content remains
    fully visible/accessible when closed/open and that unsupported browsers keep instant
    behavior.
  - Apply only to existing `<details>` disclosures (member privacy notice, season observations,
    recommendation why-score, hub required columns) via the global details-content rules; no
    markup/testid changes.

### New tests for Batch B

- New unit file `app/src/components/ui/__tests__/modernization-b.test.tsx`:
  - `MobileNav` SSR/fallback markup still exposes a menu trigger, nav links, and accessible
    name; static contract checks for popover trigger/panel when enhanced (if exported helper).
  - `Input` invalid styling classes exist; no changes to existing ChoiceGroup contract.
- New e2e file `app/e2e/modernization-b.spec.ts`:
  - Validation timing matrix: survey share-name, prayer name, pulse share-name (test-locked
    guidance visible + disabled), blur-to-invalid, correction clears error, `aria-invalid`
    false/true/false, `aria-describedby` only while invalid; keyboard Tab/Shift+Tab.
  - Mobile nav at 320×568 and 390×844, signed out/in and en/zh-Hant: button opens popover;
    Escape closes; outside/light dismiss closes; link navigates and closes; focus remains
    usable; desktop direct nav selector and one-row header guards still pass.
  - Fallback test using `page.addInitScript` to remove `HTMLElement.prototype.popover` before
    load: `<details>` fallback renders and opens/closes; nav links still work.
  - `<details>` disclosures open/close at 390/1280, keep content visible and keyboard
    reachable; reduced-motion emulation shows no size transition.
- Keep existing `navigation.spec.ts`, `frontend-quality.spec.ts`, `care-hub.spec.ts`,
  `checkbox-targets.spec.ts`, `smoke.spec.ts`, `season-privacy.spec.ts` unchanged.

---

## Batch C — Container-aware components and deferred long-list rendering

**Commit goal:** `perf(ui): add container queries and deferred ledger rendering`

### C1. Container queries for reusable internal layouts

- `app/src/components/ui/stat-strip.tsx`
  - Wrap the grid in an inline-size container (or an explicit wrapper with `container-type:
    inline-size`) and replace viewport `sm:` column decisions with container variants based on
    available panel width. Preserve the `columns` API, odd-last-cell span logic, wells variant,
    and all text.
- `app/src/components/care/care-brief-card.tsx` / `stat-strip.tsx`
  - Ensure the care brief’s 6-item wells adapt by panel width (2 columns narrow, 3 columns
    wider) and continue to have zero `.border` descendants and ≤1 `rounded-full` span.
- `app/src/app/leader/seasons/[id]/page.tsx`
  - Make the 3-family chart plate a container (`@container`) and switch `grid-cols-3` /
    dividers via container width instead of viewport `lg:`; keep the three family sections,
    pine/ochre bars, headings, and `needs-dashboard` structure.
- `app/src/components/care/attention-queue.tsx`
  - Put a container on the queue row wrapper/list and use container width to choose stacked
    rows vs `[severity | content | action]` columns; keep one link per item and all testids.
- Keep page-level grids (landing split, staff shell, hub 2-column) on viewport breakpoints.
  Use container queries for components that may live in rails, splits, or full width.
- Fallback: container queries are Baseline widely available; no heavy fallback needed. Keep
  sane single/two-column defaults so older engines remain usable.

### C2. Defer below-fold long ledger rendering

- `app/src/app/globals.css`
  - Add a small `.defer-render` utility:
    `content-visibility: auto; contain-intrinsic-size: auto 40rem;` (separate variants for
    table/list estimates if needed).
- Apply only to below-fold, self-contained long containers, not the initial viewport:
  - `app/src/app/pastor/hub/page.tsx`: `hub-timeline` list (`ul`), not the manual form/runs.
  - `app/src/app/leader/care/[groupId]/page.tsx`: `leader-care-timeline` history list (`ul`).
  - `app/src/app/pastor/care/[groupId]/page.tsx`: `pastor-timeline` list (`ul`).
  - `app/src/app/pastor/page.tsx`: catalog table container/table body for the paginated rows.
- Do not apply to short lists, prayer boards, attention queue, or anything in the first
  viewport. Keep all rows in the DOM (no virtualization) so links, buttons, form controls,
  Find-in-page, and sequential keyboard access still work.
- `content-visibility` unsupported browsers ignore it; `contain-intrinsic-size` is paired to
  avoid scrollbar jumping. Verify scroll height stability and keyboard focus across long lists.

### New tests for Batch C

- New unit file `app/src/components/ui/__tests__/modernization-c.test.tsx`:
  - `StatStrip` renders container wrapper/container classes and preserves columns/wells/odd-last
    span; `AttentionQueue`/care brief markup contains container hooks and calm-surface rules
    still hold; `.defer-render` class is present only on the long-container call sites.
- New e2e file `app/e2e/modernization-c.spec.ts`:
  - 320/390/768/1280 matrix: compute column counts for StatStrip, care brief wells, chart plate,
    and attention queue rows when placed in narrow rail vs wide main; no horizontal scroll.
  - `leader/seasons/season-demo` at 1280/390: chart plate columns/dividers adapt; pine/ochre
    bars still render.
  - `pastor/hub` and `leader/care/group-demo`: computed `content-visibility: auto` and
    `contain-intrinsic-size` on long-list containers; scroll to bottom rows; follow-up
    controls remain keyboard reachable; text present and interactive.
  - Verify initial viewport content is not deferred; `document.documentElement.scrollHeight`
    stable after scrolling through long lists.
- Run existing `care-hub.spec.ts`, `attention-queue.spec.ts`, `follow-up-lifecycle.spec.ts`,
  `frontend-quality.spec.ts`, `smoke.spec.ts`, `season-privacy.spec.ts` unchanged.

---

## Batch D — Progressive form polish and selectable controls

**Commit goal:** `feat(ui): add progressive field sizing and select styling`

### D1. Auto-growing textareas

- `app/src/components/ui/input.tsx`
  - Add `field-sizing: content` to the shared `Textarea` class, with existing `min-h-24` and a
    reasonable `max-h-*` cap (for example `max-h-72`) so long notes do not push the page
    indefinitely. Keep `w-full`, resize behavior, and all field styles.
  - Applies to member prayer/note, leader support/notes, survey free text, hub CSV paste, and
    other shared textareas. Do not change `CopyButton`’s raw fallback textarea.
- Unsupported browsers ignore `field-sizing` and keep current fixed-height scrolling.

### D2. Customizable select styling for all selects

- `app/src/components/ui/input.tsx`
  - Add a `base-select` marker class to the shared `Select` component; keep `name`, `id`,
    labels, testids, `min-h-11`, and native form submission.
- `app/src/app/globals.css`
  - Under `@supports (appearance: base-select)`:
    - apply `appearance: base-select` to `.base-select` and `.base-select::picker(select)`;
    - style the picker sheet with paper/card/rule tokens, 10px/12px radius, menu shadow,
      padding, option hover/selected states, `::picker-icon`, and `option::checkmark`;
    - keep focus-visible contrast and text at least 13px.
  - Browsers without support fall back to the native OS select untouched. This applies to
    **all** selects per the user decision, including member visibility, locale, hub filters,
    status, rating, and season observation controls.
  - Audit existing `w-auto`/fixed-width select call sites (catalog filters, leader settings,
    observations, rating): because `base-select` removes longest-option intrinsic sizing, give
    them stable `min-w`/`max-w` or flexible grid sizing so no layout shifts occur at 320/390.
  - Verify mobile picker behavior, label association, keyboard selection, and `selectOption`
    e2e compatibility; no new dependency or custom JS select widget.

### New tests for Batch D

- New unit file `app/src/components/ui/__tests__/modernization-d.test.tsx`:
  - `Textarea` includes `field-sizing`/max-size contract classes; `Select` includes
    `base-select` and retains `min-h-11`/field classes; no markup/testid regressions.
  - `Select` remains a native `<select>` with `<option>` children; no `role="listbox"` or
    custom JS widget added.
- New e2e file `app/e2e/modernization-d.spec.ts`:
  - Member prayer/note, survey free text, hub CSV paste, and leader note: type multi-line text;
    check auto-grow height (when `fieldSizing` supported) and fallback scrollability; no
    horizontal overflow at 320/390.
  - All select variants (prayer visibility, locale, hub group/kind, catalog filters/status,
    season observations, rating): open/select via Playwright `selectOption`, submit forms,
    check accessible names and values; at 390 and 1280; en and zh-Hant.
  - Computed `appearance` is `base-select` where supported; assert `@supports` fallback rule
    exists and native select remains usable if support is absent (via unit/CSS check).
- Existing `care-hub.spec.ts`, `smoke.spec.ts`, `checkbox-targets.spec.ts`,
  `season-privacy.spec.ts`, `frontend-quality.spec.ts` stay unchanged and must pass.

---

## Cross-batch test strategy (“100x” coverage, new files only)

No existing test file is edited. Add focused new tests per batch so regressions are isolated:

- **Unit (Vitest):** markup/class/ARIA contract tests for primitives, no snapshot fragility;
  keep design-system guards pinned.
- **E2E (Playwright, bundled Chromium via `E2E_BROWSER_CHANNEL=""`):**
  - viewports 320×568, 390×844, 768×1024, 1280×900;
  - locales `en` and `zh-Hant`;
  - reduced-motion on/off;
  - keyboard-only paths (Tab/Shift+Tab/Escape/Space/Arrow keys);
  - fallback simulations where feasible (`delete HTMLElement.prototype.popover`, test-only
    root-font-size injection for text scaling);
  - public/member/survey flows plus leader/pastor staff flows.
- Keep tests deterministic against the offline demo store; use existing data-testids and
  `wait` on result testids; do not assert on PII-scrubbed free text.

## Verification after every commit

1. `cd app && npm run typecheck && npm run lint && npm test` — clean/pass.
2. Run new batch spec plus affected existing guard specs, then full
   `E2E_BROWSER_CHANNEL="" npm run e2e` before the next batch (and again after D).
3. Run existing `verify-leading-well` journeys for member → leader → pastor → hub import →
   survey; capture updated screenshots if layout changes are visible.
4. Manual spot checks for each batch:
   - A: 200% browser text zoom/320px; reduced-motion; survey progress.
   - B: keyboard validation and mobile nav Escape/outside dismiss; details panels.
   - C: long hub/leader timelines, scrollbar stability, Tab through rows, Find-in-page.
   - D: mobile select picker + native fallback; textarea growth at 320/390.
5. Only create the next commit after all checks for the current batch pass.

## Critical files (representative)

- Shell/tokens: `app/src/app/layout.tsx`, `app/src/app/globals.css`
- Primitives: `app/src/components/ui/{button,input,bar,stat-strip,page-masthead}.tsx`
- Navigation: `app/src/components/{mobile-nav,site-header,nav-link}.tsx`
- Care/survey: `app/src/components/care/{prayer-form,pulse-form,attention-queue,care-brief-card}.tsx`,
  `app/src/components/survey/survey-form.tsx`, `app/src/components/hub/import-form.tsx`
- Pages: `app/src/app/{page,care/[token]/page,s/[token]/page,leader/page,leader/seasons/[id]/page,leader/care/[groupId]/page,pastor/care/page,pastor/care/[groupId]/page,pastor/hub/page,pastor/page}.tsx`
- New tests: `app/src/components/ui/__tests__/modernization-{a,b,c,d}.test.tsx`,
  `app/e2e/modernization-{a,b,c,d}.spec.ts`
- Docs: update `DESIGN.md` only if documented type/motion/state rules change; existing
  `DESIGN.md`, `.impeccable/design.json`, and surface brief remain the design contract.

## Out of scope / explicitly unchanged

Existing test files, message keys/values, copy, `src/lib/**`, `supabase/**`, API routes,
server actions, privacy/PII logic, engine thresholds, dependencies, database schema, dark
mode, unrelated redesigns, and `.claude/worktrees/*`.
