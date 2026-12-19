# Quality loop round 3 (final benchmark)

- Date: 2026-12-19
- Head reviewed: `28466fa79a9722348054f724142a5b71a19acf8a` (code head `9049304`, plus round-2 record)
- Fix commits: `84a8f487faba909be35e696a1932ceeb43ff6932` (round-3 fixes) and `b000d45c748e86781cefa3f508ff44a32c2490d3` (safety-row nested accent border removal flagged by typography lane)
- Fan-out: 5 read-only critic lanes, max 5 concurrent. Product lane ran a targeted re-audit after fixes at `84a8f48`.

## Scores at reviewed head (1-5)

| Dimension | Product | A11y | Typography | Copy | Verification | Final |
|---|---:|---:|---:|---:|---:|---:|
| Navigation | 3 → 4* | 4 | 4 | 4 | 4 | 4 |
| Onboarding | 4 | 4 | 4 | 4 | 4 | 4 |
| Accessibility | 4 | 4 | 4 | 4 | 4 | 4 |
| Mobile first viewport | 4 | 4 | 4 | 4 | 4 | 4 |
| Visual consistency | 4 | 4 | 4 | 4 | 4 | 4 |
| Recovery and error handling | 3 → 4* | 4 | 4 | 4 | 4 | 4 |
| Performance | 4 | 4 | 4 | 4 | 4 | 4 |

\* Product lane's round-3 report scored Navigation and Recovery 3 until the final fixes landed in `84a8f48`; its targeted re-audit at `84a8f48` confirmed both at 4 and all seven dimensions >= 4.

## Findings

**High at reviewed head:** none. Round-2 Highs (magic-link callback error redirect, care brief meta-copy) verified resolved; no new High across lanes.

**Medium gaps fixed in `84a8f48`:**

- Product/flow: demo operator entry (`data-testid="demo-operator"`) sets the operator cookie and opens `/ops/pilot`; header shows Operations + sign-out for operator sessions and profile-less operators; sign-out clears both demo cookies; mobile menu closes on pathname change; Catalog stays current on `/pastor/resources/*`; footer links `/privacy` (localized privacy notice) with help hint; catalog CSV import catches errors and returns retryable copy; leader pilot survey catches server/client failures with retry alert; callback guards null user.
- Accessibility: pulse/prayer name hints have ids and `aria-describedby`; relevance slider has visible `<output>` and `aria-valuetext`; helpline numbers never wrap; Open Up link persists underline; leader-survey thanks card receives focus; scorecard unavailable state has `h1`; standalone links meet 24px target height; `main` is focusable target for skip link; onboarding errors use `aria-describedby`; nav/language controls use the shared focus ring.
- Typography/visual: safety-flag rows use tint + destructive badge without a nested accent border (`b000d45`); stat labels and focus styles tightened.
- Copy: residual "connector" wording replaced with "data source"; link-blaming error copy removed; "Times prayed"; zh "公開代禱", scale labels, prayers title and onboarding remedy aligned; ops heading "Cross-church overview"; match score shows `/100` with accessible label; units/localized labels; consent/privacy copy consistent.
- Recovery: season, catalog, bulk-allow, resource-tag, follow-up, care-note, support and group forms use stateful `ActionForm`/`ActionButton` with alerts and value restore; login/onboarding/CSV inputs are controlled; `createSeasonStateAction` catches repo errors; `PrayButton` surfaces failures.

## Verification after round-3 fixes

- `npm test`: 20 files / 124 tests passed.
- `npm run typecheck`: passed. `npm run lint`: passed.
- `npm run build`: passed (Playwright webServer).
- `npm run e2e`: 18 passed, 9 skipped (8 hosted tests skipped because `STAGING_*` unset; benchmark screenshots spec skipped by default).
- `BENCH_SCREENSHOTS=1` refreshed all 7 `docs/pilot/media/after-*.png` at `b000d45`; `before-*.png` are captured from `main` `606ceb5`.

## Accepted gaps / residual Lows (non-blocking, operator decision)

- Hosted staging verification remains unrun in this environment: `STAGING_SUPABASE_URL`, `STAGING_SUPABASE_ANON_KEY`, `STAGING_SUPABASE_SERVICE_ROLE_KEY` are unset, so 8 hosted Playwright tests, RLS SQL assertions and hosted latency/measurement skip. Demo mode is fully verified.
- Staff density: some create/add forms stay always open (leader create-season/new-group, hub manual form, catalog row controls); no High or rubric blocker remains, but this is the main follow-up after merge.
- Low polish: onboarding locale defaults to `zh-Hant` regardless of UI locale; demo operator cookie can coexist with a demo leader/pastor cookie; `/pastor/scorecard` has no active header item; `/privacy` renders the member consent paragraph alongside the notice; manual screen-reader and Safari focus checks were static only.
- Consent version `PILOT_CONSENT_VERSION` was not bumped while copy was clarified; confirm with privacy owner before a real pilot if a versioned notice is required.
- No High findings remain and all seven Planning Center benchmark dimensions are 4/5 or higher at final code head `b000d45`.
