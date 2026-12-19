# Leading Well quality benchmark (FIX-05)

Date: 2026-12-19. Evaluated at remediation branch `fix/remediation-2026-12-19` (critics read `86f2088`/`bb1648f`; fixes applied after the fan-out and re-tested).

## Critic reports

| Critic | Report | Initial severity (C/H/M/L) |
|---|---|---|
| Accessibility and mobile UX | [reviews/accessibility-mobile-critic.md](reviews/accessibility-mobile-critic.md) | 0 / 6 / 10 / 4 |
| Privacy and security | [reviews/privacy-security-critic.md](reviews/privacy-security-critic.md) | 1 / 5 / 4 / 4 |
| Product and flow | [reviews/product-flow-critic.md](reviews/product-flow-critic.md) | 0 / 5 / 11 / 9 |
| Verification and operations | [reviews/verification-ops-critic.md](reviews/verification-ops-critic.md) | 2 / 4 / 5 / 4 |

## Remediation status

### Fixed in this stack

- **Privacy C1/H1:** `care_evidence` base-table select policies and grants removed; reads now go only through redacted `evidence_for_leader` / `evidence_for_pastor`. Pastor RPC gates leader-authored check-ins/prayers by `share_with_pastor`; leader RPC hides other leaders' check-ins and enforces caller church. `verify-rls.ts`, `care_hub.sql` and `care-hub-schema.md` updated.
- **Privacy H2/H4:** care tokens are 18 random bytes (`care-…`) instead of name-derived; `pilot_key` now requires ≥12 lowercase/digit/hyphen chars and `pilot_church_by_key` no longer returns `invite_code`; onboarding no longer prefills invite codes from the lookup.
- **Privacy H3 / Verification C2/H1:** `verify-rls.ts`, `provision-church.ts`, `pilot-preflight.ts` and hosted Playwright config use `STAGING_*` only (no production fallback); `check-staging-env` normalizes URLs and compares Supabase project refs; preflight reads staging env when present; lane scripts call the staging guard.
- **Privacy H5:** hosted member link is token-scoped end to end: `get_care_link` returns group name/locale, the member board reads through `list_group_prayers(token)`, and `activeLink` falls back to token metadata without requiring an authenticated `groups` read.
- **Privacy M1/M3/M4:** member submit requires the current `PILOT_CONSENT_VERSION`; group insert/update requires a `leader` profile in the same church; isolation tests rewritten for the fixed contract.
- **Product H-01..H-05:** member care renders the full localized consent notice above the forms; pulse scales have visible 1–5 anchors, per-dimension fieldsets and aria-labels; leader survey has per-item fieldsets/aria-labels; survey errors keep answers and offer Retry, and focus moves to step headings/outcome; operator magic-link sign-in lands on `/ops/pilot` without a church profile; survey name-sharing copy now says leader results show totals only.
- **Accessibility H1..H6:** darker border and solid primary focus rings; solid destructive crisis badge with white text; rating groups named; scorecard/ops table scrollers focusable, labelled regions; survey focus/announcement; `/ops/pilot` church selector is a `<nav>` with `aria-current`.
- **Accessibility/Product mediums fixed:** header fits 320 px; `PulseTrend` stacks and shows a usable bar with labelled meters; member check-in shows its privacy note; prayer submit disables on empty text; ops weekly headers translated, church tab preserved on Apply, open flags show `Open` until 48 h; result blocks announce status/alert.
- **FIX-01/02/03/04 artifacts:** single language control, mobile-first member care, 24×24 px checkboxes, e2e screenshots written to temp dir (`E2E_SCREENSHOT_DIR`), PR-13 screenshot binary restored, `jira-sync.md`, `staging-verification.md`, `pilot:staging-check` script and hosted spec added.

### Verification after fixes

- `cd app && npm test`: 18 files, 114 tests passed.
- `npm run typecheck`, `npm run lint`, `npm run build`: pass.
- `npm run e2e`: 7 passed, 8 hosted tests skipped (staging credentials absent).
- `npm run pilot:staging-check` without credentials: fails naming the three missing variables, never prints values; URL/ref and production-key guards verified with dummy values.
- `npm run pilot:preflight` in demo mode: pass with warning.
- Screenshots: `app/docs/pilot/media/fix-01-{before,after}-{390,320}.png`, `fix-02-member-checkboxes.png`, `fix-02-survey-checkbox.png`.

### Open blockers and operator deferrals

- **Critical blocker (environment):** hosted staging verification has not run — `STAGING_SUPABASE_URL`, `STAGING_SUPABASE_ANON_KEY`, `STAGING_SUPABASE_SERVICE_ROLE_KEY` are unset. Hosted SQL assertions, `verify:rls`, provisioning, hosted Playwright and the live hosted care link remain unverified on a real staging database. Track on CGAI-53 to CGAI-61.
- **Evidence gap:** historical PR-01..PR-13 live/perf receipts are narrative only; they were not reproducible in this environment.
- **Environment:** `wat` / `web-agent-testers` is not installed, so persona runs (`tom`, `nadia`, `arjun`, `ines`), `web-agent-testers/REPORT.md` and compiled persona tests could not be produced.
- **Medium findings left for operator decision:** PII Chinese single-surname constructions (M2, recall vs false positives); scorecard thresholds not shown/exported (M-01); group IDs instead of names (M-02); plain server-action forms silent errors (M-06); catalog CSV English errors (M-07); missing loading/error/not-found routes (M-08); magic-link callback error message and raw provider errors (M-09); blank survey submissions counted (M-11); first-viewport consent/submit position (A11Y-M1); small inline links and relevance sliders (A11Y-M6/M7); planned connector opacity (A11Y-M8); demo operator cookie signing (L1); survey/leader-survey small-n aggregate RPC (L3); `match_resources` anon execute (L4).

## Planning Center benchmark

Scores from the product critic (pre-fix demo run), with post-fix status. Overall 3.2/5 before remediation.

| Dimension | Score | Evidence / post-fix note |
|---|---:|---|
| Navigation | 3.0 | Clear role-based header; member route now has a single language control. Remaining: no global help link, bare 404 for signed-out ops. |
| Onboarding | 3.0 | 3-church provisioning/onboarding path exists and is documented; operator sign-in path now redirects allowlisted magic links to `/ops/pilot`. Hosted path unverified. |
| Accessibility | 3.0 | FIX-02 24 px checkboxes pass; high contrast/focus/rating/table/tablist issues fixed in this stack; medium link-target/slider/loading gaps remain. |
| Mobile first viewport | 4.0 | Support block visible before scroll at 390 and 320; forms before board; header fits 320; no horizontal scroll on member care. Consent/submit sit below the fold (A11Y-M1). |
| Visual consistency | 3.5 | Shared Cards/Buttons/Badges; darker borders and destructive badges now consistent; ops weekly table localized. |
| Recovery / error handling | 2.0 | Survey error now keeps answers with Retry and focus management; staff plain-form errors and magic-link error messaging remain deferred. |
| Performance | 4.0 | Demo e2e run ~12 s including build/start; no hosted latency measurement yet (blocked on staging). |

## Accepted gaps

Hosted staging numbers, persona `wat` runs, and the medium items listed above are not closed in this environment. They must be cleared or explicitly accepted by the operator before claiming FIX-05 fully verified.
