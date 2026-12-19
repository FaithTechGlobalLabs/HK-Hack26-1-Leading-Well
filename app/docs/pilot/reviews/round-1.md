# Quality loop round 1

- Date: 2026-12-19
- Head reviewed: `1babc65cc238f5b89667a85118e9e0ffdef1d2c0`
- Fix commit: `acf443062900d01bfd587d200a9983e22b169a00`
- Fan-out: 5 read-only critic lanes (product/flow, accessibility/mobile, typography/visual, copy/clutter, verification/regression), capped at five concurrent.

## Scores at reviewed head (1-5)

| Dimension | Product | A11y | Typography | Copy | Verification | Lowest |
|---|---:|---:|---:|---:|---:|---:|
| Navigation | 3 | 4 | 4 | 4 | 4 | 3 |
| Onboarding | 4 | 4 | 4 | 3 | 4 | 3 |
| Accessibility | 3 | 2 | 3 | 3 | 3 | 2 |
| Mobile first viewport | 3 | 2 | 4 | 4 | 4 | 2 |
| Visual consistency | 4 | 4 | 3 | 4 | 4 | 3 |
| Recovery and error handling | 2 | 3 | 4 | 2 | 3 | 2 |
| Performance | 4 | 4 | 4 | 4 | 4 | 4 |

## High findings (all fixed)

1. **Member first viewport hid the next action; 320px clipped support lines** (F3). `care/[token]` now shows "Share a prayer" / "One-minute check-in" jump actions above the fold, compact support block, tighter consent/form padding; support block fully fits 320x568 and 390x844 (asserted in `member-care-mobile.spec.ts`).
2. **Staff plain forms swallowed failures and lost input** (F4). Added `ActionForm`/`ActionButton` with stateful server actions across leader, pastor care, hub and leader group/season forms; failures render `role=alert`, keep field values, and update buttons show pending state. Covered by `frontend-quality.spec.ts` (invalid follow-up retains title and due date).
3. **Magic-link failures were silent / raw provider errors leaked** (F2/F5). Landing renders `?error=auth` with a plain alert; login/onboarding map errors to friendly copy, mark `aria-invalid`, and announce status/alert; auth actions no longer return raw provider messages.
4. **Contrast failure from card opacity** (F4). Removed `opacity-70` from planned connector cards (now `bg-muted/30`) and `opacity-60` from dismissed recommendations (now `bg-muted/30`); muted text stays above 4.5:1.
5. **Unlabelled feedback textarea** (F4). Added `aria-label` (`season.feedbackCommentLabel`).
6. **Demo/engineering wording on landing and care brief** (F5). Rewrote `landing.f3Body` and `care.brief.note` in both locales to plain care language; copy guard now rejects "AI wording is a demo convenience" and "hidden texts".

## Blocking Medium findings fixed

- Nested bordered surfaces removed from survey share block, prayer/pulse consent blocks, resource tag tiles, and redacted rows (accent bar).
- Heading hierarchy: `CardTitle` defaults to `h2` with optional `as`; `ConsentGate` has `h1`; `CrisisResources` prominent heading is `h2`; survey steps include a hidden page `h1`; off-scale `text-xl`/`text-2xl` replaced with `text-heading`/`text-body` on closed/not-found, onboarding, and leader survey states (inactive/locked states gained heading + back link).
- Targets/labels: back/summary links meet 24px target height, range sliders `h-6`, localized language/nav/pagination labels, active nav `aria-current`, `hub-runs` test id restored, hosted `care-unavailable` assertion corrected.
- Raw group IDs replaced by group names (with ID fallback) in `Scorecard` and `/ops/pilot`; operator data carries `groupNames`.
- Member name-sharing requires a name or disables submit with inline hint (pulse + prayer).
- Attribution em dash removed in `catalog/parse.ts`; copy guard scans it. Catalog CSV errors localized. Invalid date ranges show a plain alert. Onboarding offers a sign-out ("Use a different email"). `/ops/pilot` has a friendly `not-found` page.

## Verification after round-1 fixes

- `npm test`: 20 files / 124 tests passed.
- `npm run typecheck`: passed. `npm run lint`: passed.
- `npm run build`: passed (via Playwright webServer).
- `npm run e2e`: 17 passed, 9 skipped (8 hosted skipped because `STAGING_*` unset; benchmark screenshots spec skipped).
- New/updated checks: `frontend-quality.spec.ts` (7 tests), `member-care-mobile.spec.ts` (support + quick action fit at 320/390), `navigation.spec.ts` (3 tests).

## Residual items for round 2

- Hosted staging verification remains an environment gap (`STAGING_SUPABASE_*` unset; 8 hosted tests skipped).
- Staff density follow-ups (collapsing create-season/add forms, catalog row controls), catalog raw codes/duplicate status badges, survey locked/thanks copy nuance, and absence of a global help/privacy footer remain open for round 2 review.
