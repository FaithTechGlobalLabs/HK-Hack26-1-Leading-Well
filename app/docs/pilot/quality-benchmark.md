# Leading Well quality benchmark

Date: 2026-12-19. Stack: `design/f1-system` → `design/f2-entry` → `design/f3-member` → `design/f4-staff` → `design/f5-copy-benchmark` from `main` `606ceb5`.

- Rubric: [reviews/benchmark-rubric.md](reviews/benchmark-rubric.md)
- Loop records: [round-1.md](reviews/round-1.md) · [round-2.md](reviews/round-2.md) · [round-3.md](reviews/round-3.md)
- Final code head: `b000d45c748e86781cefa3f508ff44a32c2490d3` (round-3 reviewed head `28466fa`; round-3 fixes in `84a8f48` plus safety-row border removal in `b000d45`; product lane re-audited at `84a8f48`, and `b000d45` only removes a nested accent border flagged by the typography lane).
- Screenshots: `docs/pilot/media/before-*.png` (from `main` `606ceb5`) and `after-*.png` (refreshed at `b000d45`). All media use seeded demo data only.

## Round summary (lowest score across the five lanes at reviewed head)

| Round | Head reviewed | Fix commit | High findings | Navigation | Onboarding | Accessibility | Mobile first viewport | Visual consistency | Recovery | Performance |
|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|
| 1 | `1babc65` | `acf4430` | 6 (fixed) | 3 | 3 | 2 | 2 | 3 | 2 | 4 |
| 2 | `13d34f0` | `9049304` | 2 (fixed) | 4 | 4 | 3 | 4 | 3 | 2 | 4 |
| 3 | `28466fa` | `84a8f48` + `b000d45` | 0 | 4* | 4 | 4 | 4 | 4 | 4* | 4 |

\* Product lane's round-3 report scored Navigation and Recovery 3; the fixes in `84a8f48` were re-audited by the same lane at `84a8f48`, which scored both 4 and confirmed all seven dimensions >= 4 with zero High findings. `b000d45` removes the last nested safety-row accent border flagged by the typography lane without changing behavior.

## Final dimension scorecard (round 3 + product re-audit)

| Dimension | Score | Evidence at final head |
|---|---:|---|
| Navigation | 4 | Role headers with `aria-current`, 320px single-row header, mobile menu closes on navigation, Catalog current on resource pages, operator entry/sign-out, footer privacy link (`navigation.spec.ts`, `site-header.tsx`, `mobile-nav.tsx`). |
| Onboarding | 4 | One primary demo action + secondary links, magic-link error alert on landing (`?error=auth`), friendly auth/onboarding errors with live regions, privacy link, onboarding sign-out. |
| Accessibility | 4 | WCAG AA contrast (lowest text 5.34:1, borders 3.48:1), skip link, focusable scrolled table regions with visible rings, keyboard radios/checkboxes, reduced motion, 24px targets, labelled meters/sliders, hinted/described inputs (`frontend-quality.spec.ts`, `design-system.test.tsx`). |
| Mobile first viewport | 4 | Support block and quick actions fit 320×568 and 390×844, no horizontal scroll, >=13px above fold (`member-care-mobile.spec.ts`, `frontend-quality.spec.ts`). |
| Visual consistency | 4 | Single sans family; 13/14/16 body and 18/24/32 heading steps; cards default to h2; no uppercase micro-labels; no nested borders; badge clutter reduced; stat/inputs consistent. |
| Recovery and error handling | 4 | Stateful `ActionForm`/`ActionButton` keep values + `role=alert`; survey keeps answers and retries with crisis resources first; auth/catalog import/leader survey failures handled; invalid date ranges and empty states explained. |
| Performance | 4 | SSR pages, CSS-only meters, no added dependencies; unit 124 tests in ~0.4s; e2e 18 passed in ~20s; hosted latency unmeasured because `STAGING_*` is unset. |

## Verification receipts (final code head `b000d45`)

- `npm test`: 20 files / 124 tests passed.
- `npm run typecheck`: passed. `npm run lint`: passed.
- `npm run build`: passed.
- `npm run e2e`: 18 passed, 9 skipped (8 hosted tests skipped because `STAGING_*` unset; `benchmark-screenshots.spec.ts` skipped unless `BENCH_SCREENSHOTS=1`).
- `BENCH_SCREENSHOTS=1 BENCH_SCREENSHOT_PREFIX=after`: re-captured 7 after screenshots; `before-*.png` captured from `main` `606ceb5` with `BENCH_SCREENSHOT_PREFIX=before`.
- Copy guard `src/__tests__/copy.test.ts`: 3 tests covering em dashes, spaced en dashes, legacy headings, filler/engineering wording, en/zh messages and TSX/consent/catalog sources.
- Preserved: all `data-testid` values, routes, demo cookies, capability tokens, privacy tiers, hosted skip behavior.

## Accepted gaps and operator decisions

- **Hosted staging unverified (environment):** `STAGING_SUPABASE_URL`, `STAGING_SUPABASE_ANON_KEY`, `STAGING_SUPABASE_SERVICE_ROLE_KEY` are unset; 8 hosted Playwright tests, RLS SQL assertions, hosted latency and hosted operator rendering remain an operator gate.
- **Staff density follow-up:** some create/add forms stay always open (leader create season/new group, hub manual entry, catalog row edit controls). No High remains and visual consistency scores 4, but this is the first post-merge polish item.
- **Low polish:** onboarding locale select defaults to `zh-Hant`; demo operator cookie can coexist with a demo leader/pastor cookie; `/pastor/scorecard` has no active header item; `/privacy` includes the member consent paragraph; manual screen-reader and Safari focus checks were static only.
- **Consent version:** `PILOT_CONSENT_VERSION` stays `2026-12-pilot-1`; confirm with the privacy owner before a real pilot if a versioned notice bump is required.
- Earlier FIX-05 remediation reports remain under `docs/pilot/reviews/` (`accessibility-mobile-critic.md`, `privacy-security-critic.md`, `product-flow-critic.md`, `verification-ops-critic.md`) for history; this benchmark supersedes their scores.
