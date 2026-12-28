# Plan: "The Weekly Bulletin" redesign of Leading Well (`app/`)

## Context

The audit (before screenshots in `app/verify/proofs/redesign-before/before/`, 16 views) found the
product functional but visually generic and structurally hard to use:

- **P0** Leader screens put admin/forms ahead of care (leader care is a 5,687px single column of
  equal-weight cards; `/leader` right-aligns "New season"/"New group" fields into half-empty cards).
  The member page walls its forms behind a 3-paragraph privacy notice (first input ~660px down at
  390×844). Controls and lists repeat themselves ("1 = Struggling" 4–5×, "Open group care" 6×).
  Pastor triage gives crisis and steady groups the same visual weight (5 identical stat cards).
  The hub is a 5,150px wall with "Coming soon" connectors styled like working ones.
- **P1** Generic default skin (`#FDFCF9`, blue `#0E5794`, system sans, uniform `rounded-lg border
  shadow-sm`), flat type hierarchy, single-column desktop waste, an anonymous survey, and one
  contrast hazard (`--warning` `#B37000` is 4.03:1 on white — fill only, never text).
- **P2** Landing has no role framing, the catalog is a raw 214-row table, zh-Hant has no Chinese
  display voice.

The user chose **Editorial warmth**, **role-tuned within one system**, and **visuals + layout/IA
with copy unchanged**. This plan turns the approved direction ("The Weekly Bulletin") into a
complete, test-safe implementation across landing, member care, survey, leader home/care/seasons,
pastor care/group/hub, and a light consistency pass on the rest.

**Outcome:** one coherent editorial design system; every flow still passes the existing e2e,
unit, typecheck and lint gates with zero test relaxations; before/after screenshots; `DESIGN.md`.

---

## Direction contract — "The Weekly Bulletin"

**THESIS** Leading Well reads like a well-set church bulletin and a pastor's care ledger: warm
paper, deep pine ink, serif headlines, ruled ledger rows, tabular numerals, letterpress severity
seals. One system, tuned per role. It refuses the cool blue SaaS-card look.

**OWN-WORLD** Paper canvas + pine/brass/seal-red tokens; Spectral display + Hanken Grotesk UI with
Songti TC / PingFang HK CJK fallthrough; 14px cards with rule hairlines and a 1px letterpress
shadow; severity shown as a solid seal-red / ochre / pine stamp.

**Type**
- Display: **Spectral** 500/600/700 (mastheads, card titles, big numerals). CJK falls through to
  `"Songti TC", "Songti SC", "Noto Serif TC", serif`.
- UI/body: **Hanken Grotesk** 400/500/600. CJK falls through to
  `"PingFang HK", "PingFang TC", "Noto Sans TC", "Microsoft JhengHei", sans-serif`.
- Self-host latin-subset woff2 (Spectral 500/600/700, Hanken Grotesk 400/500/600) under
  `app/src/app/fonts/` with OFL licence files, loaded via `next/font/local` in
  `app/src/app/fonts.ts` (deterministic offline builds; no build-time network, no runtime request).
- Pinned scale tokens stay byte-identical (see guardrails). Add only `--text-masthead: 2.5rem`
  (line-height 1.1) for desktop page h1s.

**Colour** (OKLCH triplets in `globals.css`; hex shown for reference)

| Token | OKLCH | Hex | Role |
|---|---|---|---|
| `--paper` | `0.956 0.014 84.6` | `#F5F0E6` | page canvas (`--background`) |
| `--card` | `0.991 0.010 87.5` | `#FFFCF5` | cards / sheets |
| `--paper-deep` | `0.921 0.023 84.6` | `#ECE4D4` | wells, insets, hover (`--muted`) |
| `--ink` | `0.251 0.014 163.6` | `#1C2420` | primary text (`--foreground`, 14.0:1 on paper) |
| `--ink-soft` | `0.480 0.014 153.4` | `#58605A` | secondary text (`--muted-foreground`, `--placeholder`, 5.7:1) |
| `--rule` | `0.857 0.026 84.6` | `#D8CFBD` | hairlines (`--border`) |
| `--primary` | `0.373 0.055 169.8` | `#1E4A3C` | pine: actions, links, focus, need bars (8.8:1) |
| `--primary-hover` | `0.322 0.046 170.7` | `#173B30` | button hover |
| `--primary-foreground` | `0.988 0.008 91.5` | `#FDFBF5` | text on pine |
| `--brass` | `0.649 0.116 79.8` | `#B4862E` | decorative accent only (2.9:1 — never text): active underline, progress fill |
| `--brass-ink` | `0.484 0.092 79.7` | `#7A5814` | accent text when needed (5.7:1) |
| `--destructive` / `--crisis` | `0.494 0.155 28.1` | `#A8322A` | seal red (6.5:1 on card) |
| `--crisis-wash` | `0.914 0.026 38.5` | `#F3DDD6` | crisis surface tint |
| `--warning` / watch | `0.474 0.093 74.9` | `#7A5310` | ochre ink (5.4:1 on `--muted` — passes the token test) |
| `--watch-wash` | `0.928 0.037 86.2` | `#F2E6CC` | watch/concern surface tint |
| `--success` / `--accent` | `0.373 0.055 169.8` | pine | steady + soft pine wash (`--steady-wash` `0.927 0.015 158.2`) |

Semantic legend (fixed everywhere): crisis = seal-red stamp; watch/concern = ochre on watch wash;
steady/ok = pine on steady wash; demo chip = brass wash + ink.

**Layout** Shells: staff 1140px (12-col grid, main 7/8 + rail 4/5 at ≥lg); member 640px single
column; survey 600px single column. Page masthead = serif h1 + lede + hairline rule with actions.
Cards = 14px radius, 1px rule hairline, `0 1px 0 rgba(28,36,32,.05)` shadow. Ledger rows = hairline
dividers, right-aligned tabular numerals, one row-level action. Role tuning: member/survey warmest
(16px prose, single column); leader action-first ledger; pastor dense workbench (13–14px, stat
strip, attention queue hero); hub compact workbench (2-col imports, dated timeline + rail).

**Motion** `cubic-bezier(.2,.7,.2,1)`; 150ms hover/press, 240ms state, 420ms masthead fade+rise
once per page (no per-card stagger); pulse bars fill on mount (500ms); survey progress fill 240ms
(keeps a `transition-*` class in `main` on `/s/demo`); `<details>` chevron rotates; press
`translateY(1px)`; 2px pine focus ring. Existing global reduced-motion kill-switch stays.

---

## Guardrails — invariants that must stay green (do not edit tests to fit)

1. **Copy + i18n**: no message value or key changes; `messages/en.json` and `zh-Hant.json` stay
   identical; no new keys unless strictly required (avoid); no em/en dashes in rendered prose.
2. **`data-testid`**: every existing testid stays on the same root/interactive element. Key pinned
   ones: `demo-leader`, `demo-pastor`, `demo-member-care`, `demo-operator`, `demoSurveyTitle`,
   `demo-badge`, `member-care-page`, `member-quick-actions`, `support-resources`,
   `member-consent-notice`, `member-prayer-form`, `member-pulse-form`, `member-prayer-list`,
   `pulse-*`, `prayer-*`, `care-brief`, `severity-badge`, `leader-care-brief`, `member-share-link`,
   `leader-care-timeline`, `leader-prayer-list`, `leader-group-pulse`, `shared-members`,
   `safety-alert`, `safety-flag`, `follow-up-row-*`, `follow-up-status-*`, `follow-up-trail-*`,
   `leader-follow-up-form`, `leader-resources`, `group-card`, `care-snapshot`, `open-care-hub`,
   `weekly-digest-*`, `weekly-list-*`, `weekly-item-*`, `weekly-empty-*`, `attention-queue*`,
   `attention-item-*`, `attention-link-*`, `pastor-care-page`, `group-brief`, `severity-<id>`,
   `support-requests`, `pastor-prayers`, `hub-cta`, `pastor-group-care`, `pastor-care-brief`,
   `pastor-timeline`, `pastor-follow-ups`, `pulse-trend`, `pastor-scorecard-page`,
   `scorecard-flags`, `scorecard-weeks`, `hub-page`, `connector-*`, `hub-import-*`,
   `hub-import-submit-*`, `import-result`, `hub-timeline`, `hub-runs`, `hub-manual-form`,
   `needs-dashboard`, `hidden-needs`, `recommendation-card`, `session-plan`, `response-count`,
   `survey-url`, `k-guard`, `aggregate-note`, `survey-intro`, `survey-next`, `survey-submit`,
   `survey-thanks*`, `survey-error*`, `share-name`, `free-text`, `crisis-resources`,
   `consent-gate`, `consent-accept`, `open-pilot-survey`, `pilot-survey-card`, `tag-review`, etc.
3. **Landing guards**: exactly one `main .bg-primary` (only `demo-leader` uses the default button);
   one h1; `demo-badge` font-size ≥ 13px.
4. **Header guards**: single row at 320px signed in/out (children centers within 12px, inside
   viewport, no horizontal scroll); staff desktop nav uses `header > div > nav a` (same `top`,
   ≥3 links); accessible names "Sign out", "Operations".
5. **Calm surfaces** (`e2e/frontend-quality.spec.ts`): inside `group-card`, `care-brief`,
   `member-share-link`, `leader-care-timeline` (except inside `[data-testid^="follow-up-trail-"]`)
   and `recommendation-card` there must be **zero** `div/ul/ol/li/form/section/article` with the
   exact `border` class → use `bg-paper-deep` wells, `ring-1 ring-rule`, `divide-y`, `border-t`/
   `border-b` (different class tokens) instead. `care-brief` ≤ 1 `span.rounded-full`;
   `leader-prayer-list` and `recommendation-card` 0 `span.rounded-full` (new Badge is
   `rounded-[6px]`, so counts only go down).
6. **Type guards** (`src/components/ui/__tests__/design-system.test.tsx`): keep in `globals.css`
   one each of `--text-compact: 0.8125rem`, `--text-body: 0.875rem`, `--text-prose: 1rem`,
   `--text-title: 1.125rem`, `--text-heading: 1.5rem`, `--text-display: 2rem` inside `@theme`;
   keep the six `--warning`/`--muted`/`--placeholder`/`--card`/`--muted-foreground`/`--foreground`
   tokens as `oklch(...)` with contrasts warning↔muted ≥ 3:1 and placeholder/muted-foreground/
   foreground↔card ≥ 4.5:1; keep exact strings `@media (prefers-reduced-motion: reduce)`,
   `transition: none !important`, `:where(a, button, summary, input, select, textarea):focus-visible`;
   no `text-xs` or `uppercase` in card/button/badge/input/checkbox/choice-group files; `CardTitle`
   keeps `text-title`, `CardDescription` keeps `text-body`, compact button keeps `text-compact`,
   `<Bar tone="warning">` keeps `bg-warning`; `ChoiceGroup` keeps `<fieldset>/<legend>`,
   radio inputs with `aria-label` + testids, `size-6` checkboxes in list variant, no `aria-pressed`.
7. **Member mobile** (`e2e/member-care-mobile.spec.ts`): at 390×844 and 320×568 `support-resources`
   and `member-quick-actions` bottom ≤ viewport height; forms precede the board in DOM; no
   horizontal scroll at 320px; exactly one EN and one 繁中 button.
8. **Survey**: `main [class*="transition-"]` first element exists and is disabled under reduced
   motion; keyboard (Space/Arrow keys); 13px minimum above the fold.
9. **Checkboxes** ≥ 24×24 on member forms, survey step F, leader home, leader care, pastor group
   care, tag review (`e2e/checkbox-targets.spec.ts`).
10. **Weekly digest**: h3 "This week"; one link per row; crisis signal `<p>` keeps
    `text-destructive` class.
11. **Untouched logic**: `src/lib/**`, `supabase/**`, privacy projection, PII scrubbing, import
    validation, server actions, API routes. No new runtime dependencies (fonts are static assets).

---

## Work plan

### Phase 0 — Foundation: tokens, fonts, primitives, shell
**Files**: `app/src/app/globals.css`, `app/src/app/fonts.ts`, `app/src/app/fonts/*.woff2` + OFL
files, `app/src/app/layout.tsx`, `app/src/components/ui/{button,card,badge,input,checkbox,bar,choice-group}.tsx`,
new `app/src/components/ui/{page-masthead,stat-strip}.tsx`, `app/src/components/site-header.tsx`,
`mobile-nav.tsx`, `nav-link.tsx`, `language-toggle.tsx`, `components/care/severity-badge.tsx`.

1. `globals.css`: re-point `:root` tokens to the table above (keep existing names; add new ones);
   extend `@theme` (pinned type tokens untouched; add `--text-masthead`) and `@theme inline` with
   `--color-paper`, `--color-paper-deep`, `--color-ink`, `--color-ink-soft`, `--color-rule`,
   `--color-brass`, `--color-brass-ink`, `--color-crisis`, `--color-crisis-wash`, `--color-watch`,
   `--color-watch-wash`, `--color-steady-wash`, `--color-primary-hover`; `@theme inline` font
   vars `--font-sans` (Hanken + CJK stack) and `--font-display` (Spectral + Songti stack); body =
   paper/ink; `:lang(zh-Hant)` line-height 1.75 + heading tracking; native `::selection`; keep
   focus + reduced-motion blocks verbatim. Add one `.page-enter` keyframe utility (fade + 8px rise,
   420ms) for mastheads.
2. `fonts.ts`: `next/font/local` wrappers (`display` 500/600/700, `body` 400/500/600) exposing
   CSS variables; `layout.tsx` applies both variables on `<html>`, body classes, skip link, footer
   hairline (`border-t border-rule`, shell width, compact ink-soft text).
3. Primitives:
   - `Button`: variants default (pine, `hover:bg-primary-hover active:translate-y-px`), outline
     (`border-rule bg-card hover:bg-paper-deep`), secondary (pine wash), ghost, destructive,
     link; sizes default `h-11`, sm `h-10`, lg `h-12`, icon `h-10 w-10`; explicit disabled look
     (paper-deep + ink-soft, same on every variant — not `opacity-50`); keep `focus-visible:ring-2`
     and `buttonVariants` API.
   - `Card`/`CardHeader`/`CardTitle`/`CardDescription`/`CardContent`: paper card tokens; CardTitle
     `font-display` keeping `text-title`; CardDescription keeps `text-body` + `text-ink-soft`.
   - `Badge`: `rounded-[6px]` seal geometry; variants map to pine/paper-deep/watch-wash/steady-wash/
     crisis; keep `rounded-full` out.
   - `Input`/`Textarea`/`Select`/`Label`: h-11, `rounded-[10px]`, `border-rule`, `bg-card`,
     inset hairline, pine focus ring.
   - `Checkbox`: keep `size-6` + `accent-primary` + ring.
   - `Bar`: track `bg-muted` (paper-deep), fills via existing tone classes (`bg-primary`,
     `bg-warning`, `bg-success`, `bg-muted-foreground`), add width transition.
   - `ChoiceGroup`: segmented = joined ledger scale (`rounded-[10px] ring-1 ring-rule overflow-hidden`,
     cells `border-l border-rule/60 first:border-l-0`, selected pine fill, focus ring on the cell,
     `sr-only` radios, legend + low/high labels still rendered); list = paper rows with 24px
     checkboxes/radios, checked = pine wash + ring. Keep markup/attributes exactly as tested.
   - `SeverityBadge`: map to Badge variants (ok→success, watch/concern→warning, crisis→destructive).
4. New components:
   - `PageMasthead`: `{ back?, title, lede?, actions? , testId? }` → hairline-bottom header with
     serif h1 (`text-display sm:text-masthead`), lede, right-aligned actions. Used by every staff
     page (one h1 per page).
   - `StatStrip`: `{ items: {label, value, hint?}[], columns?, variant: "strip" | "wells" }` →
     hairline-divided numeric strip (labels 13px ink-soft, values `font-display text-heading
     tabular-nums`) for staff stats, or border-free wells (`bg-paper-deep rounded-[10px]`, no
     `.border` class) for use inside `care-brief` and other restricted panels.
5. Shell: `site-header.tsx` — keep DOM chain (`header > div > nav` desktop; brand link with serif
   wordmark + `demo-badge`, `MobileNav`, `LanguageToggle`, sign-out icon button); all children on
   one `items-center` row, brand `text-body sm:text-title`, header height ~52–56px; `NavLink`
   active = pine text + 2px pine underline (`aria-current` preserved); `MobileNav` panel = paper
   sheet; `LanguageToggle` segmented paper control (active pine fill; keep EN/繁中 names and
   `aria-pressed`).

**Verify**: `npm run typecheck`, `npm run lint`, `npx vitest run src/components/ui/__tests__/design-system.test.tsx src/__tests__/messages.test.ts`, build + verify-app screenshots of landing/header at 1280 and 320.

---

### Phase 1 — Landing, member care, survey (warmest, mobile-first)

**Landing** — `app/src/app/page.tsx`
- Shell `max-w-5xl`, `grid lg:grid-cols-[1.1fr_0.9fr]`: left = serif masthead h1 + lede (copy
  unchanged); right = paper Card "Try the demo" with `demoTitle`/`demoHint`: leader form uses the
  **only** default (pine) button, pastor becomes `outline` button, then a hairline and the
  "Member survey" block (`demoSurveyTitle` + hint) with member-care/survey as two quiet ruled
  links and Reset/Operator as `ghost` small buttons. Keep signed-in and Supabase branches;
  `main .bg-primary` count must stay 1.

**Member care** — `app/src/app/care/[token]/page.tsx`, `components/care/{prayer-form,pulse-form,pray-button}.tsx`, `components/survey/crisis-resources.tsx`
- Shell `max-w-2xl` (640px). Masthead: group name serif `text-heading sm:text-display`, intro
  `text-body text-ink-soft`; `member-quick-actions` = two jump links (pine primary "Share a prayer"
  + paper outline "One-minute check-in", `min-h-11`).
- `CrisisResources` non-prominent → compact support strip (`rounded-[12px] bg-paper-deep/70
  px-3.5 py-2.5 ring-1 ring-rule/70`, left crisis rule via `border-l-2 border-l-crisis`, title/p
  13px, phone numbers `tabular-nums` pine). Keep all 5 lines, roles and testid; must stay fully
  visible at 320×568 above the fold.
- Privacy notice → native `<details data-testid="member-consent-notice">` (collapsed) with the
  existing `consent.title` as summary (16px serif, min-h-11 row) and the same three paragraphs
  inside; placed after quick actions/support and before the forms. (`member-consent-notice` is
  only referenced by the page itself.)
- Forms: Card + CardHeader; 44px controls; consent block as `bg-paper-deep/60 rounded-[10px] p-3`;
  keep every testid/name/label. `PulseForm`: remove per-dimension low/high labels, render one
  shared legend above the scale (`1 = …` / `5 = …`, keys `pulse.scaleLow`/`pulse.scaleHigh` as
  today) and pass no `lowLabel`/`highLabel` to `ChoiceGroup` (its API and tests stay).
  `PrayButton`: quiet paper pill (`rounded-[8px] bg-paper-deep min-h-10 px-3 text-primary`) instead
  of an underlined link; keep count text and testid.
- Prayer board: ruled list; author `text-body font-medium`, "Answered" as plain `text-success`
  text (no pill), body `text-prose` (16px) `leading-relaxed`, hairline dividers.

**Survey** — `app/src/app/s/[token]/page.tsx`, `components/survey/survey-form.tsx`, `crisis-resources.tsx`
- Shell `max-w-[600px]`; header block = group/season line, progress track `h-1.5 rounded-full
  bg-paper-deep` with fill `bg-brass transition-[width] duration-200` (keeps the `transition-`
  class the reduced-motion test looks for), progress label styled compact ink-soft.
- Intro card (`survey-intro`): paper Card `p-6 sm:p-8`, h1 serif `text-heading sm:text-display`,
  `text-prose` body, bullets with brass markers.
- Steps: serif h2 `text-heading`, 16px hint, list-variant `ChoiceGroup` rows; footer row Back
  (outline, disabled quiet) + Next/Submit (primary, min-h-11). Keep focus management
  (`headingRef`) and testids.
- `SurveyOutcome`: same shell; crisis-prominent block = `rounded-[12px] bg-crisis-wash p-4
  ring-1 ring-crisis/40` with serif h2 (crisis lines still before thanks copy); thank-you/error
  restyle.

**Verify**: `npx vitest run` (design-system, messages, survey-help), then `E2E_BROWSER_CHANNEL="" npx playwright test e2e/member-care-mobile.spec.ts e2e/checkbox-targets.spec.ts e2e/navigation.spec.ts e2e/frontend-quality.spec.ts`, drive screenshots at 390×844 and 320×568 (check quick actions + support within 568px), zh-Hant member/survey captures.

---

### Phase 2 — Leader (action-first ledger)

**`/leader`** — `app/src/app/leader/page.tsx`, `components/care/{weekly-action-list,weekly-digest-copy}.tsx`
- Masthead with subtitle and `WeeklyDigestCopy` action on the rule.
- Pilot survey card (`pilot-survey-card`) demoted to a quiet dashed-free strip: `bg-paper-deep/50`
  Card with compact padding and secondary "Open survey" button (testids kept).
- Group card (`group-card`): serif group title + meta; care snapshot as a border-free well
  (`bg-paper-deep/60 rounded-[12px] p-4`, severity seal, summary, tabular stats, "Open care hub"
  primary sm); "This week" list (h3 kept, `font-display`) as hairline ledger rows — one row link
  ("Open group care", min-h-10, pine underline on hover), crisis signal keeps `text-destructive`;
  seasons as ruled rows; "New season" form left-aligned inline row (`flex flex-wrap items-end
  gap-3`, name flex-1, weeks w-24, secondary submit) below a `border-t` hairline; group settings
  (language select, RightNow checkbox, Save) moved out of the header into a compact left-aligned
  `bg-paper-deep/50 rounded-[10px] p-3` well at the card foot.
- "New group" card: left-aligned `grid sm:grid-cols-2` form, submit bottom-right; keep labels,
  button names ("Create group") and checkbox ≥ 24px.

**`/leader/care/[groupId]`** — `app/src/app/leader/care/[groupId]/page.tsx`, `components/care/{care-brief-card,pulse-trend,prayer-form,follow-up-status-controls}.tsx`
- Masthead (back link, serif group name); `safety-alert` → crisis-wash block
  (`bg-crisis-wash ring-1 ring-crisis/40`, role=alert kept).
- `CareBriefCard`: serif title + severity seal; signals; stat grid as `StatStrip variant="wells"`
  (no `.border` descendants, ≤1 `span.rounded-full`); suggestions ordered list; themes; note.
- Desktop two-column: container `flex flex-col gap-6 lg:grid lg:grid-cols-12`; DOM order = rail
  wrapper first (`lg:col-start-8 lg:row-start-1 lg:col-span-5`: `member-share-link` with QR, weekly
  check-in, ask for support, `leader-group-pulse`, `shared-members`) then main wrapper
  (`lg:col-start-1 lg:row-start-1 lg:col-span-7`: prayer board, `leader-care-timeline` with the
  follow-up + care-note forms and resources). Mobile stack reads: brief → share → check-in →
  support → pulse → members → prayer board → timeline → resources.
- Restricted panels: `member-share-link` and `leader-care-timeline` inner wells use
  `bg-paper-deep`/ring (no `.border`); URL chip `bg-paper-deep rounded-[8px]`; timeline rows as
  ledger rows (type + date left/top, title/body, status actions right); keep
  `follow-up-row-*`/`follow-up-status-*`/`follow-up-trail-*`, `leader-follow-up-form` and every
  button name ("Mark contacted", "Mark done", "Add"); `leader-prayer-list` must stay free of
  `span.rounded-full`.

**`/leader/seasons/[id]`** — `app/src/app/leader/seasons/[id]/page.tsx`
- Masthead: back link, serif season name, meta (`response-count` kept) + status.
- Share card: QR in a framed paper block, `survey-url` chip, actions row (Copy, Close survey,
  Weeks, Save); keep DOM/actions.
- `needs-dashboard`: group-needs strip inside a Card (`StatStrip variant="wells"`); `hidden-needs`
  card with watch wash (`bg-watch-wash/40 ring-1 ring-watch/20`), flowing tag list; the three
  category cards become one chart plate (Card with `lg:grid-cols-3 lg:divide-x divide-rule`)
  using pine need bars and ochre (`tone="warning"`) interest bars, labels + `tabular-nums` values.
- Observations, "Get recommendations" (primary), `recommendation-card` (no `span.rounded-full`,
  no `.border` descendants — score rows as plain rows/wells, serif title), `session-plan` rows.

**Verify**: `E2E_BROWSER_CHANNEL="" npx playwright test e2e/weekly-digest.spec.ts e2e/attention-queue.spec.ts e2e/season-privacy.spec.ts e2e/checkbox-targets.spec.ts e2e/frontend-quality.spec.ts`; screenshots 1280×900 + 390×844 for `/leader`, `/leader/care/group-demo`, `/leader/seasons/season-demo`.

---

### Phase 3 — Pastor (dense workbench) + hub + catalog

**`/pastor/care`** — `app/src/app/pastor/care/page.tsx`, `components/care/{attention-queue,weekly-action-list}.tsx`
- Masthead: serif h1 + subtitle; actions = scorecard link (outline) + invite-code chip
  (`bg-paper-deep rounded-[10px]`, code `tabular-nums`).
- 5 stat cards → one `StatStrip` (5 cols at sm, 2 at mobile).
- `AttentionQueue`: Card restyle; ledger rows with severity seal column, title, `groupName · date`
  meta (middle dot kept), reason, one link button (`attention-link-*`) per item; keep h2
  "Attention queue", `attention-empty`, testids.
- Early warning: 2-col group cards; crisis group `ring-1 ring-crisis/30 bg-crisis-wash/25`,
  steady group quiet paper; signals as rule-separated text; stats; themes; `open-group-care`.
- `support-requests` + `pastor-prayers` 2-col ruled lists ("Mark resolved" outline sm);
  `hub-cta` as a slim strip with inline actions.

**`/pastor/care/[groupId]`** — `app/src/app/pastor/care/[groupId]/page.tsx`
- Masthead (back link, serif group name); `pastor-care-brief` (shared CareBriefCard);
  `PulseTrend` restyle (date tabular, Bar, right-aligned value); two-column `lg:grid-cols-12`
  with rail first in DOM (`lg:col-start-8 lg:row-start-1 lg:col-span-5`: themes,
  `pastor-follow-ups`, teaching resources) and `pastor-timeline` in main
  (`lg:col-start-1 lg:row-start-1 lg:col-span-7`); `safety-flag` rows as crisis-wash wells;
  follow-up testids and buttons preserved.

**`/pastor/hub`** — `app/src/app/pastor/hub/page.tsx`, `components/hub/import-form.tsx`
- Masthead + Study catalog action; 4 stats → `StatStrip`.
- Data sources: `lg:grid-cols-2` compact Card per CSV connector (`connector-<id>`): header,
  template link, styled file input, "or paste CSV" textarea (`min-h-20`, inside
  `hub-import-<id>`), secondary import button (`hub-import-submit-<id>`), `import-result` well.
- `connector-teaching_resources` compact card; the 3 planned connectors become one quiet Card
  containing a ruled list of `<li data-testid="connector-<id>">` "Coming soon" rows (visually
  disabled, no button styling).
- Manual record (`hub-manual-form`): `grid md:grid-cols-3` fields, details spans full row, submit
  left-aligned.
- `hub-timeline`: dated ledger — date column (`w-24 text-compact tabular-nums ink-soft`) + type
  label + title/body + follow-up controls + trail; keep testids.
- `hub-runs`: table in the existing focusable region (`role="region" tabIndex=0`), tabular numbers,
  hairline rows.
- Catalog (`app/src/app/pastor/page.tsx`): light pass only — masthead, `StatStrip`, filter bar as
  a hairline row, table rows restyled (title `font-medium`, tags as plain text, tabular numbers);
  keep `catalog-table`, `invite-code`, `url-unverified`; resource detail page keeps one h1, no h3.

**Verify**: `E2E_BROWSER_CHANNEL="" npx playwright test e2e/care-hub.spec.ts e2e/attention-queue.spec.ts e2e/follow-up-lifecycle.spec.ts e2e/checkbox-targets.spec.ts e2e/frontend-quality.spec.ts`; screenshots of `/pastor/care`, `/pastor/care/group-demo`, `/pastor/hub`, `/pastor` at 1280 + 390.

---

### Phase 4 — Remaining surfaces, zh-Hant, motion & a11y polish

- Secondary pages inherit the shell/primitives automatically: `pastor/scorecard`, `privacy`,
  `ops/pilot`, `leader/pilot-survey`, `onboarding`, `components/pilot/*`, `components/ui/*` —
  verify only (13px min, scorecard scroll region `role=region tabindex=0` + localized headers,
  no h3 added on resource detail), fix only what the new tokens break.
- zh-Hant typography pass: verify Songti TC headings vs PingFang body, line-height/tracking on
  member, leader care, pastor care, seasons, hub, survey; adjust `:lang(zh-Hant)` rules if needed.
- Motion/a11y sweep: masthead `.page-enter` only; press/hover transitions; focus ring on every
  interactive element; 44px touch rows on member/survey; verify reduced-motion kills all
  transitions/animations (e2e already asserts on `demo-leader` and the survey progress element).
- Contrast spot-check with new tokens (crisis/watch/steady text pairs ≥ 4.5:1).

---

### Phase 5 — Full verification, evidence, docs

1. `cd app && npm run typecheck && npm run lint && npm test` — all pass.
2. `cd app && E2E_BROWSER_CHANNEL="" npm run e2e` — all 12 specs pass (bundled Chromium; Google
   Chrome is not installed on this machine).
3. `verify-leading-well` harness: `verify-app.sh start` (fresh build), `drive.mjs` journeys through
   member → leader → pastor → hub import → survey, plus the after screenshot matrix to
   `app/verify/proofs/redesign-after/after/` (same 16 views + 320×568 member first viewport +
   zh-Hant set). Open screenshots to confirm; report real command output.
4. Impeccable close-out: write the direction contract to the surface brief
   (`impeccable surface-brief write`), run `impeccable detect --json` once on changed targets and
   fix mechanical findings; write `DESIGN.md` + `.impeccable/design.json`; run the finish review
   (fresh subagent packet or `degraded/finish-reviewer.md`), act on its disposition.

---

## Critical files (representative)

- Tokens/shell: `app/src/app/globals.css`, `app/src/app/layout.tsx`, `app/src/app/fonts.ts`,
  `app/src/components/site-header.tsx`, `app/src/components/ui/*`
- Pages: `app/src/app/page.tsx`, `care/[token]/page.tsx`, `leader/page.tsx`,
  `leader/care/[groupId]/page.tsx`, `leader/seasons/[id]/page.tsx`, `pastor/care/page.tsx`,
  `pastor/care/[groupId]/page.tsx`, `pastor/hub/page.tsx`, `pastor/page.tsx`, `s/[token]/page.tsx`
- Components: `components/care/{severity-badge,attention-queue,care-brief-card,weekly-action-list,prayer-form,pulse-form,pray-button,pulse-trend,follow-up-status-controls}.tsx`,
  `components/survey/{survey-form,crisis-resources}.tsx`, `components/hub/import-form.tsx`,
  `components/ui/{page-masthead,stat-strip}.tsx`

## Verification summary

| Check | Command | Pass condition |
|---|---|---|
| Types / lint | `cd app && npm run typecheck && npm run lint` | clean |
| Unit | `cd app && npm test` | all pass incl. design-system, messages parity, ChoiceGroup markup |
| Full browser | `cd app && E2E_BROWSER_CHANNEL="" npm run e2e` | 12 specs pass unchanged |
| Driven proof | `verify-app.sh start` + `drive.mjs` journeys + screenshots | journeys complete; after shots captured and reviewed |
| Message trees | `src/__tests__/messages.test.ts` | en / zh-Hant keys identical |
| Visual parity | before vs after screenshots (16 views + zh + 320px) | direction contract visible; no clipped/overflowing UI |

## Risks & mitigations

- **Test-coupled class rules** (`.border` bans, `bg-primary` count, `rounded-full` counts, pinned
  text tokens) → apply the shared patterns above; after each phase run the guard specs first; never
  edit tests to pass.
- **320px header with serif wordmark** → responsive brand sizing, keep one `items-center` row;
  `navigation.spec.ts` measures it.
- **Member first-viewport budget at 320×568** → compact support strip + collapsed notice;
  `member-care-mobile.spec.ts` enforces it.
- **Font availability** → latin woff2 committed with OFL licences; CJK falls back to Songti TC /
  PingFang HK (present on macOS/iOS) then Noto Serif/Sans TC; system fallbacks keep text readable
  everywhere.
- **Reduced motion** → single global kill-switch retained; only the survey progress element needs
  a `transition-*` class.
- **Scope creep** → no new copy, keys, features, server changes or dependencies.

## Out of scope / explicitly unchanged

Privacy projection, PII scrubbing, import validation, CSV parsing, engine thresholds, Supabase
migrations, auth, API routes, message values and key trees, e2e/unit test assertions, dark mode,
and a deep IA redesign of the catalog, scorecard, ops/pilot and privacy pages (restyle + verify
only).
