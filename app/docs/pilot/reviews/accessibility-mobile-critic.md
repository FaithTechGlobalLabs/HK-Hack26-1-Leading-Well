# Accessibility and mobile UX critic report (FIX-05)

**Purpose / caller.** Requested by the FIX-05 fan-out caller for the Leading Well pilot remediation; written per the task instruction: "Write the full report to /private/tmp/lw-wt/remediation/app/docs/pilot/reviews/accessibility-mobile-critic.md". This is the independent Accessibility and mobile UX critic report referenced by `app/docs/pilot/quality-benchmark.md`.

- **Worktree / HEAD:** `/private/tmp/lw-wt/remediation`, branch `fix/remediation-2026-12-19`, HEAD `86f2088` (includes PR-01..PR-13 and FIX-01..FIX-04; remediation commits `45cc74d`, `dbf615d`, `86f2088`).
- **Date:** 2026-12-19
- **Method:** read the FIX-01/FIX-02/FIX-05 sections of `Plan/continue-transient-babbage.md`; inspected the UI files and diffs; ran the production build (`npx next start -p 3301`, `DEMO_DATA_FILE=/tmp/acc-critic.json`, `MOCK_AI=1`, empty Supabase/OpenAI env, `PILOT_OPERATOR_EMAILS=ops@example.org` for `/ops/pilot`); measured rendered DOM with Playwright 1.65 (installed Chrome, headless) at 320×568, 360×800, 390×844; injected axe-core with tags `wcag2a, wcag2aa, wcag21a, wcag21aa, wcag22aa`; computed token contrast from the `oklch()` values in `app/src/app/globals.css`; emulated `prefers-color-scheme: dark`; tested 200% root font-size at 1280/640/390 px; compared the supplied screenshots (pixel-diff) with the live build. Server killed before finishing; no writes to app source.
- **Limitations:** hosted Supabase mode and `/onboarding` were not rendered (demo mode); `/leader/seasons/[id]` and `/pastor` catalog were only spot-checked; Planning Center People/Groups patterns are referenced as benchmark patterns, not measured live.
- **Gate result:** **0 critical, 6 high, 10 medium, 4 low.** Six open high findings — the FIX-05 gate ("zero open critical or high findings") is **not met** yet. Everything in the FIX-01/FIX-02 build itself is verified fixed (below).

## 1. FIX-01 and FIX-02 verification (pass)

| Requirement | Result | Evidence |
|---|---|---|
| One language control on `/care/demo-care` and `/s/demo` | Pass | Exactly one EN + one 繁中 button in the header at 320/360/390 and zh-Hant; `src/app/care/[token]/page.tsx:35-40` and `src/components/survey/survey-form.tsx:248-254` no longer render `LanguageToggle`. |
| Support visible before scroll | Pass | "If you need someone to talk to" y=212 at 390×844, y=236 at 360×800, y=304 at 320×568 (all inside viewport). `fix-01-after-390.png` and `fix-01-after-320.png` are pixel-identical (mean abs diff 0.0) to the live build. |
| Forms before prayer board | Pass | Prayer form y=625 (390) / 757 (320); pulse form y=1267 / 1435; board y=2214 / 2438 (`care/[token]/page.tsx:44-95`). |
| 24×24 px checkboxes | Pass | `prayer-consent`, `pulse-consent`, survey `share-name` all measure 24×24 inside 44 px labels (`src/components/ui/checkbox.tsx:5`, `prayer-form.tsx:92-138`, `pulse-form.tsx:126-182`, `survey-form.tsx:282-285`); submit stays disabled until consent (`prayer-form.tsx:141`, `pulse-form.tsx:185`). Screenshots `fix-02-member-checkboxes.png`, `fix-02-survey-checkbox.png` confirm. |
| No horizontal scroll on member care/survey | Pass | `scrollWidth == clientWidth` at 320/360/390 on `/care/demo-care` and `/s/demo`, and in zh-Hant. |
| `lang` updates with locale | Pass | `<html lang="zh-Hant">` on zh-Hant. |
| Automated scan on member care and survey | Clean (0 axe violations) | `/care/demo-care` (320/390/zh) and `/s/demo` intro, question steps, step F, outcome all return 0 WCAG A/AA violations. |
| e2e evidence | Pass | `/tmp/remediation-e2e.log`: 7 passed, 8 hosted skipped; `member-care-mobile.spec.ts` 219/168/167 ms, `checkbox-targets.spec.ts` 2.5 s. |

## 2. Findings summary

| Severity | Count |
|---|---|
| Critical | 0 |
| High | 6 |
| Medium | 10 |
| Low | 4 |

## 3. High findings

### A11Y-H1 — Form boundaries and focus rings fail WCAG 1.4.11 non-text contrast (3:1)
- **Dimension:** accessibility / visual.
- **Screens:** all forms — `/care/demo-care`, `/s/demo`, `/leader`, `/leader/care/group-demo`, `/leader/pilot-survey`, `/pastor/care/group-demo`, `/pastor/resources/[id]`, `/pastor/scorecard`.
- **Evidence:** computed from `app/src/app/globals.css:9` `--border: oklch(0.9 0.01 85)` vs `--card` white = **1.35:1** (inputs and unselected survey `Choice` buttons are `bg-card` on a white `bg-card` card, so the border is the only boundary — `input.tsx:5`, `survey-form.tsx:41-43`). Form fields replace the UA focus outline with `focus-visible:ring-2 focus-visible:ring-primary/40` = **1.98:1** against white (`input.tsx:4-5`); `Button`/`buttonVariants` links use `outline-none` + `ring-primary/50` = **2.41:1** (`button.tsx:6`). Measured keyboard focus on `/s/demo` Start (`survey-next`) and `/leader` Open care hub: `outline: 1px none`, `box-shadow: oklab(0.449993 … / 0.5) 0 0 0 2px`. By contrast the untouched UA outline on header buttons/links and `Choice` buttons measures `auto 1px rgb(0,95,204)`, so the failure is specific to the shared `Input`/`Button` components.
- **Fix/owner:** UI/FIX-02 follow-up — darken `--border` (≈3:1 against card) or give inputs a distinct field background; use solid `ring-primary` (7.44:1) plus offset or keep the UA outline. One token/component change fixes every screen.

### A11Y-H2 — Crisis severity and destructive badges fail WCAG 1.4.3 text contrast
- **Dimension:** accessibility.
- **Screens:** `/leader` (1 node), `/leader/care/group-demo` (2), `/pastor/care` (2), `/pastor/care/group-demo` (4), `/pastor/hub` (1).
- **Evidence:** axe-core `color-contrast` (serious): `#cc2827` on `#f7dfdf` = **4.24:1** at 12 px; **3.93–4.14:1** on `bg-destructive/5` safety-flag cards (`pastor/care/[groupId]/page.tsx:81`) and `bg-muted/30` strips (`leader/page.tsx:93`). Required 4.5:1. Root: `app/src/components/ui/badge.tsx:13` (`destructive: "border-transparent bg-destructive/15 text-destructive"`) and `app/src/components/care/severity-badge.tsx:5-22`; this is the "Crisis" severity label, the most safety-relevant text in the app. Token math agrees (`--destructive` vs `destructive/15` over card = 4.24:1, `globals.css:13`).
- **Fix/owner:** UI — darken the destructive text token for small badges (e.g. a darker "destructive-foreground" ≈≥5:1) or use a solid destructive background with white text.

### A11Y-H3 — Rating matrices expose no per-dimension accessible name or grouping
- **Dimension:** accessibility (WCAG 1.3.1, 2.4.6, 4.1.2).
- **Screens:** `/care/demo-care` (member pulse), `/leader/care/group-demo` (leader pulse), `/leader/pilot-survey` (6 items × 5), `/s/demo` "Life lately" (5 emotions × 5 levels = 25 buttons).
- **Evidence:** `pulse-form.tsx:89-109` renders `<p>{dimension}</p>` then five `<button aria-pressed>{n}</button>` with no `aria-label`, `fieldset/legend`, `role="group"` or `aria-labelledby`; measured accessible names are `null`, text `1`…`5`. `leader-survey-form.tsx:58-79` has the same numeric-only buttons (question label in a plain `<p>`; measured 6 question labels vs 30 buttons). `survey-form.tsx:163-192` renders five emotion rows whose buttons are labelled only "Not at all / A little / Some / Quite a lot / Very much" — 5 identical sets of 5 inside one fieldset; the `<p>` row labels ("Peace", "Anxiety or worry", …) are not associated. A screen-reader user hears "1, toggle button, not pressed…" / "Not at all…" with no way to tell which item is being answered.
- **Fix/owner:** UI — wrap each dimension/emotion row in `<fieldset><legend>` or `role="group" aria-labelledby`, and/or give each button an `aria-label` such as `${dimension}: ${n} of 5` (`${emotion}: ${level}`); use radios if the scale is single-select.

### A11Y-H4 — Scorecard tables that scroll horizontally are unreachable by keyboard and unnamed
- **Dimension:** accessibility (WCAG 2.1.1; also 4.1.2 for table names).
- **Screens:** `/pastor/scorecard`, `/ops/pilot` (and embedded scorecard in ops).
- **Evidence:** axe-core `scrollable-region-focusable` (serious ×2 at 390 on both pages). `scorecard.tsx:53-54, 109-110, 155-156` and `ops/pilot/page.tsx:76, 140` wrap tables in `overflow-x-auto` with no `tabIndex`, no `role="region"`, no `aria-label`, and no `<caption>`. Measured at 390: flags table 364 px in 356 px wrapper (scrollWidth 404); weeks table 445 px in 356 px wrapper (scrollWidth 485); at 320: flags 404/286, weeks 485/286; ops at 320: aggregate 363/286, weekly 339/286. The wrapper has no focusable children, so Tab skips it and keyboard-only users cannot reveal the clipped right-hand columns.
- **Fix/owner:** UI — add `tabIndex={0}`, `role="region"` and an `aria-label` (or `aria-labelledby` the card title) to each scroller, and a `<caption>`/`aria-labelledby` on each table; consider stacking key columns under `sm` instead of scrolling.

### A11Y-H5 — Survey step changes leave focus off-screen on "Next"; submit drops focus to `<body>` with no announcement
- **Dimension:** accessibility (WCAG 2.4.3, 4.1.3).
- **Screen:** `/s/demo` (all 8 steps).
- **Evidence:** `survey-form.tsx:237-240` `go()` only changes state and calls `window.scrollTo({top:0})`; no focus is moved to the new step heading. Clicking/activating Next keeps `document.activeElement` on `[data-testid="survey-next"]`, which is now at the bottom of the new step: after Start on step 1 ("About you") at 390 the Next button is at y=1391 with `scrollY=0` and `focusInViewport=false`; the same result on every Next (y=1475 at 320). Keyboard users must Shift+Tab backwards through every option; screen readers receive no step-change announcement. On submit (`survey-form.tsx:218-242`), the form is replaced by `SurveyOutcome`; measured `activeElement` = `<body>`, and `survey-thanks` has no `role="status"`/`aria-live` (`crisis-resources.tsx:59-72`). The crisis `<h1 tabIndex={-1}>` (`crisis-resources.tsx:32`) is never focused either.
- **Fix/owner:** UI — on `go()` focus the step heading (`tabIndex={-1}` + `.focus()`), reset scroll after; announce progress via `aria-live="polite"`; on submit focus the outcome heading and give the thanks block `role="status"`.

### A11Y-H6 — `/ops/pilot` church selector uses an invalid tablist (axe critical)
- **Dimension:** accessibility (WCAG 4.1.2, Level A).
- **Screen:** `/ops/pilot`.
- **Evidence:** axe-core critical violations: `aria-allowed-attr` (`aria-selected="true"` on `<a>`) and `aria-required-children` (`role="tablist"` has `<a>` children, not `role="tab"`). Source: `ops/pilot/page.tsx:58-70` renders `<div role="tablist" aria-label=…>` with `<Link … aria-selected>` children. AT users hear a tablist with zero tabs and no selected state.
- **Fix/owner:** UI/ops — either make these real tabs (buttons with `role="tab"`, `aria-controls`, keyboard arrows) or, simpler, change the wrapper to `<nav aria-label={…}>` with links and `aria-current="page"` on the active church.

## 4. Medium findings

### A11Y-M1 — Member consent and submit actions are still below the first viewport
- **Dimension:** mobile first viewport.
- **Screen:** `/care/demo-care`.
- **Evidence:** at 390×844: prayer form y=625–1143, textarea 649–745 (visible), consent checkbox y=986, submit y=1083–1123; pulse consent y=1928, submit y=2029. At 320×568: support title y=304, prayer form y=757–1311, textarea y=781, consent y=1128, submit y=1251–1291; pulse consent y=2126, submit y=2253. Page height 2815 px (390) / 3079 px (320); at 390 the support block's last link ends at y=482 and the card ends at ≈500. FIX-01 achieved "support first" and "forms before board", but no member action or consent is operable in the first viewport at either size; at 390 even the "Share a prayer request" heading is below the fold.
- **Fix/owner:** product/UI — keep the compact helpline card (e.g. two helplines + "more" disclosure or a 2-column compact list), reduce card padding on mobile, and/or place the primary prayer textarea immediately after the support block with consent adjacent to the submit button.

### A11Y-M2 — English 320 px header wraps to two rows, pushing the survey Start button below the fold
- **Dimension:** mobile first viewport / layout.
- **Screens:** all English routes at 320 px; visible effect on `/s/demo` and `/care/demo-care`.
- **Evidence:** `site-header.tsx:14-18` (`flex-wrap gap-3 px-4`): brand link 186 px + gap 12 + language toggle 92 + padding 32 = **322 px > 320**, so the toggle drops to its own row; header height 95 px vs 59 px at 360/390 and 59 px in zh-Hant at 320 (brand 164 px). On `/s/demo` at 320×568 the intro card ends at y=518 and Start is at y=555–595 — only 13 px of the 40 px button is visible (with a 59 px header it would sit at y≈519–559 and fit).
- **Fix/owner:** UI — reduce header padding/gap at narrow widths (`gap-2`, `px-3`, or `text-sm` brand) so EN fits on one row at 320.

### A11Y-M3 — `PulseTrend` fixed-width row overflows `/leader/care/[groupId]` at 320 px and at 200% text, and collapses the bar chart
- **Dimension:** mobile layout / reflow (WCAG 1.4.10, 1.4.4).
- **Screens:** `/leader/care/group-demo` (320), `/leader/care/group-demo` (640 @ 200% text), `/pastor/care/group-demo` (320/390 bar width).
- **Evidence:** `pulse-trend.tsx:10-20` uses `w-24` (96 px) date + `flex-1` bar + `w-44` (176 px) label in a flex row; inside the grid item `leader/care/[groupId]/page.tsx:223-233` the `leader-group-pulse` card expands to 338 px, giving page `scrollWidth 354` vs `clientWidth 320` (en and zh). At 640 px with root font 200%: `scrollWidth 706` vs `640`. At 390 the row is 316 px with spans `[96, 20, 176]` — the bar is only **20 px** wide on both leader and pastor pages; at 320 on the pastor page spans are `[96, 0, 126]`, i.e. the bar is **0 px** (invisible).
- **Fix/owner:** UI — stack date/value above a full-width bar on small screens (`flex-col sm:flex-row`, remove fixed `w-44`), add `min-w-0` on the grid item; the chart then renders meaningfully at 320–390.

### A11Y-M4 — `Bar` uses `role="meter"` without an accessible name
- **Dimension:** accessibility (WCAG 4.1.2).
- **Screens:** `/leader/care/group-demo`, `/pastor/care/group-demo` (4 nodes each).
- **Evidence:** axe-core `aria-meter-name` (serious ×4 per page). `src/components/ui/bar.tsx:8` outputs `role="meter"` with `aria-valuenow/min/max` only; `pulse-trend.tsx:13` supplies no `aria-label`/`aria-labelledby`. AT announces an unnamed meter. (The adjacent text gives the same value, so severity is medium.)
- **Fix/owner:** UI — pass an `aria-label` (e.g. `Week of ${start}: ${avg}/5`) from `PulseTrend` or add `aria-labelledby` pointing at the row text.

### A11Y-M5 — Result and status messages are not announced on member/staff forms
- **Dimension:** accessibility (WCAG 4.1.3) / recovery.
- **Screens:** `/care/demo-care`, `/leader/pilot-survey`, `/`, `/onboarding`, `/pastor/hub`.
- **Evidence:** `prayer-form.tsx:146-157` (`prayer-result`) and `pulse-form.tsx:190-201` (`pulse-result`) render success/error text with no `role="status"`/`alert`/`aria-live`; `leader-survey-form.tsx:41-49` replaces the form with a thanks card (measured `activeElement = BODY`, 0 live regions) and `:97-105` error `<p>` has no alert role; `login-form.tsx:19-20` check-email/error paragraphs have no status/alert; `onboarding-forms.tsx:58,75` errors have no alert/`aria-describedby`. `hub/import-form.tsx` is the good counter-example (`role="status"`/`role="alert"`).
- **Fix/owner:** UI — add `role="status"` to success/result blocks, `role="alert"` to error blocks, and move focus to the thank-you card on state swap.

### A11Y-M6 — Text links below 24×24 px on listed staff routes
- **Dimension:** touch targets (WCAG 2.5.8).
- **Screens / measurements (390 and 320):** `/leader/care/group-demo`: back link `← My care groups` 117×17, `Plan studies` 78×20, resource links 264×17 / 196×17 / 209×17; `/pastor/care/group-demo`: back link 108×17; `/pastor/scorecard`: back link 158×17; `/pastor/hub`: back link 108×17 and 4× `Download template` 125×20; `/pastor/resources/[id]`: back link 358×20; `/care/demo-care`: `999 Emergency services` 254×20 and `Open Up` 293×17 (at 360/390; wraps at 320). Sources: `leader/care/[groupId]/page.tsx:64,71,383`, `pastor/care/[groupId]/page.tsx:43`, `pastor/scorecard/page.tsx:35`, `pastor/hub/page.tsx:86`, `pastor/resources/[id]/page.tsx:31`, `survey/crisis-resources.tsx:42,50`. Most isolated links likely satisfy the WCAG 2.5.8 spacing exception, but the remediation verification asks every control on `/leader/care/[groupId]` and `/pastor/scorecard` to have target size; inline 17–20 px links do not.
- **Fix/owner:** UI — give standalone back/action links `inline-flex min-h-6 items-center` (≥24 px) or `py-1`/`min-h-11` tap padding.

### A11Y-M7 — Pastor resource relevance sliders are 96×16 px and show no current value
- **Dimension:** touch targets / usability.
- **Screen:** `/pastor/resources/[id]`.
- **Evidence:** 32 `<input type="range">` controls measure **96×16 px** (`pastor/resources/[id]/page.tsx:61-70`), `w-24` with no height/padding; axe clean, `aria-label="Relevance: <tag>"` present, but the slider's numeric value (0.1–1, default 0.7) is not displayed anywhere and the row text only contains the tag label (`valueVisible` = tag + "(AI)"). Pastor staff cannot see or verify the relevance they are approving.
- **Fix/owner:** UI — make the control at least 24 px tall (`h-6`/touch padding) and show the numeric value (e.g. `0.7` or `70%`) beside the slider, optionally with `aria-valuetext`.

### A11Y-M8 — Planned connector cards at `opacity-70` drop body text to 3.13:1
- **Dimension:** accessibility (WCAG 1.4.3).
- **Screen:** `/pastor/hub`.
- **Evidence:** axe-core `color-contrast` serious ×3: planned connector hint `#8d9198` on `#fefefd` = **3.13:1** at 14 px (`connector-google_sheets`, `connector-whatsapp`, `connector-church_management`). Root `pastor/hub/page.tsx:114` `<Card className="opacity-70">`. The cards contain informational copy, not inactive controls, so the exemption does not apply.
- **Fix/owner:** UI — replace `opacity-70` with a muted/bordered style whose text still meets 4.5:1 (or make only the badge muted).

### A11Y-M9 — Success message text fails AA contrast (3.72:1)
- **Dimension:** accessibility (WCAG 1.4.3).
- **Screens:** `/care/demo-care` (after posting prayer/check-in), `/` login feedback, `/pastor/hub` and `/pastor` import results.
- **Evidence:** token math from `globals.css:15`: `--success` on card = **3.72:1** (<4.5:1 for normal text). Used as `text-sm text-success` in `prayer-form.tsx:149`, `pulse-form.tsx:193`, `login-form.tsx:19`, `import-form.tsx:38`, `hub/import-form.tsx:44`.
- **Fix/owner:** UI — darken `--success` (or add a `--success-foreground` used for text) to ≥4.5:1; keep the lighter token for fills.

### A11Y-M10 — `/ops/pilot` weekly table headers are hard-coded English in zh-Hant
- **Dimension:** visual consistency / i18n.
- **Screen:** `/ops/pilot` (zh-Hant locale).
- **Evidence:** `ops/pilot/page.tsx:144-148` literal `"Week"`, `"Leaders"`, `"Check-in rate"`, `"Member prayers"`, `"Prayed taps"`; measured in zh-Hant while h1 is `試行營運計分表` and the rest of the page is localized. English page header row also shows these strings.
- **Fix/owner:** UI/i18n — move the five labels to `messages/*.json` under `ops`.

## 5. Low findings

| ID | Screen / evidence | Defect | Suggested owner |
|---|---|---|---|
| A11Y-L1 | `card.tsx:11`; `/leader`, `/leader/care/group-demo`, `/leader/pilot-survey`, `/pastor/scorecard`, `/`, `/onboarding`, `/pastor/care/group-demo`; `consent-gate.tsx:27` | `CardTitle` is always `<h3>`, so pages jump H1→H3 with no H2; `ConsentGate` has only an H3 and no H1. Heading navigation is confusing. | UI (`card.tsx` should accept `as`/use `h2` by default). |
| A11Y-L2 | `language-toggle.tsx:19` | Group `aria-label="Language"` is hard-coded English on zh-Hant pages; visible buttons are EN/繁中. | i18n/UI. |
| A11Y-L3 | `globals.css:3-17`; dark emulation | No dark theme: zero `dark:` utilities and no `prefers-color-scheme` rule; emulated dark mode still renders body `lab(98.86 …)` and `color-scheme: normal`. Light-theme pairs were verified (foreground/bg 16.82:1, muted-fg/card 6.00:1, primary 7.23/7.44:1, destructive 5.37:1, warning/success badges 14.21/13.74:1). Not a WCAG AA failure, but dark-mode users get a bright page; declare `color-scheme: light` or add dark tokens. | Design/UI. |
| A11Y-L4 | `button.tsx:6`, `fix-02-member-checkboxes.png` | Disabled primary button (`opacity-50`) computes to ~1.58:1; WCAG-exempt as inactive, but "Post prayer" is hard to read in the screenshot. The consent hint helps. | UI (use an explicit disabled text/bg token). |

## 6. Planning Center dimension benchmark

Scores are 1–5, where 5 is the Planning Center People/Groups mobile bar.

| Dimension | Score | Evidence | Gap vs Planning Center |
|---|---|---|---|
| Navigation | 3.5 / 5 | One global header + role nav (`site-header.tsx`), single language control verified, clear back links and breadcrumb-ish "← My care groups" on staff pages. | 320 px EN header wraps (M2); `/ops/pilot` tablist ARIA invalid (H6); small back links (M6); no skip-to-content link (minor, header has ≤3 focusables for members). |
| Onboarding | 3.5 / 5 | Member `/care/demo-care`: h1 group name, one-line intro, safety support block, prayer card, check-in card — clear order. Survey intro copy is plain and sets expectations (anonymous, time, not a test). Consent gate copy explains data/visibility/scorecard. | Hosted `/onboarding` not renderable in demo; heading skips (L1); inline errors not announced (M5); member first viewport still lacks the primary task (M1). |
| Accessibility | 2.5 / 5 | Member care and survey pass axe with 0 violations; unique language controls; 24 px checkboxes with 44 px rows; body text contrast excellent; `lang` correct. | 6 high findings: non-text contrast/focus rings (H1), crisis badge contrast (H2), rating matrix names (H3), scorecard keyboard scroll (H4), survey focus (H5), ops ARIA (H6); plus meter names, status announcements, success/planned-card contrast. |
| Mobile first viewport | 3.0 / 5 | Support visible before scroll at 390/320; forms before board; no horizontal scroll on member care/survey at 320/360/390; `/leader` survey card and Open care hub fit at 390×844; `/pastor/care` tiles and scorecard link fit at 390. | Member consent/submit below fold at 390/320 (M1); survey Start clipped at 320 due to header wrap (M2); leader care 320 overflow and collapsed pulse bar (M3); `/pastor/scorecard` first table starts at y=874 (just below 844). |
| Visual consistency | 3.5 / 5 | Same tokens/cards/buttons/inputs across member, leader, pastor, ops; single language control; severity badges consistent. | Unlocalized ops table headers (M10), `opacity-70` planned cards (M8), native unstyled date inputs on scorecard/ops vs `Input` component, success token contrast (M9). |
| Recovery / error handling | 3.0 / 5 | Crisis help on survey success (prominent alert before thanks) and both error states (`crisis-resources.tsx:59-82`); disabled submit with visible consent hint; pending labels/`aria-busy` on `SubmitButton`; hub import has status/alert roles. | Unannounced member/pulse results and leader survey completion/errors (M5); survey submit loses focus (H5); login/onboarding errors lack alert semantics. |
| Performance | 4.0 / 5 | Local production build: `/care/demo-care` 191 DOM nodes, TTFB 9 ms, DCL 60 ms, ~172 KB JS chunks; `/s/demo` 63 nodes, DCL 20 ms, ~14 KB chunks; `/` 107 nodes, 26 ms, ~3 KB. e2e timings (`/tmp/remediation-e2e.log`): member-care-mobile specs 0.17–0.22 s, care-hub 2.6 s, checkbox-targets 2.5 s. | Hosted Supabase latency not measured; 172 KB JS on the member care route is mostly the form islands; no performance budget test in repo. |

## 7. Clarity and mobile density vs Planning Center People/Groups mobile

- **Clarity (strong):** Copy is calmer and more explicit than Planning Center's default people/group forms — the privacy line ("You choose what your leader and pastor can see"), the anonymous-by-default prayer copy, the "Required before posting a prayer or check-in" hint, and the two-line consent label all explain intent. Scale anchors on the survey are present (low/high). The support block is now first on the member page.
- **Density (behind):** Planning Center mobile uses compact list rows (≈56–64 px), inline status chips, and the primary action visible on the first screen. Here `/care/demo-care` is 2815 px tall at 390 (3079 px at 320); the support card occupies ~350 px; the prayer form is 518 px; the check-in form is 822–878 px (4 rating rows × 5 separate 36 px buttons plus 3 checkboxes, consent box and submit); the leader care brief card is 1047 px tall. The pulse scale could be one compact segmented row per dimension with tighter spacing, and secondary helplines could collapse, which would bring the primary textarea + consent nearer the fold.
- **Touch ergonomics (ahead on checkboxes, behind on links/sliders):** 24 px checkboxes with 44 px row targets, 36 px pulse buttons, 40 px primary buttons and 38 px survey choices meet or exceed Planning Center's mobile targets; only inline links (17–20 px) and the 16 px resource sliders fall short.

## 8. Reproduce

```bash
cd /private/tmp/lw-wt/remediation/app
DEMO_DATA_FILE=/tmp/acc-critic.json MOCK_AI=1 PILOT_OPERATOR_EMAILS=ops@example.org \
  NEXT_PUBLIC_SUPABASE_URL= NEXT_PUBLIC_SUPABASE_ANON_KEY= OPENAI_API_KEY= \
  npx next start -p 3301
# Playwright (installed Chrome) + axe-core from node_modules; scripts in /tmp/acc-audit/
# Contrast inputs from app/src/app/globals.css; screenshots under app/docs/pilot/media/fix-0{1,2}-*.png
```

## 9. Evidence artifacts

- `/tmp/remediation-e2e.log` — 7 passed / 8 hosted skipped.
- `/Users/yellow-fever/Project Folders/Christian Explore and Development /HK-Hack26-1-Leading-Well/app/docs/pilot/media/fix-01-before-390.png`, `fix-01-after-390.png`, `fix-01-before-320.png`, `fix-01-after-320.png`, `fix-02-member-checkboxes.png`, `fix-02-survey-checkbox.png` (after images pixel-identical to HEAD build).
- Raw audit outputs and Playwright scripts: `/tmp/acc-audit/out1.txt`, `out2.txt`, `out2b.txt`, `out3.txt`, `out4.txt`, `out5.txt`, `audit1.cjs`–`audit7.cjs` (not committed; transient evidence).
