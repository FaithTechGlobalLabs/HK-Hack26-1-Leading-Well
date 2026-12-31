# Research: Flag-bound leader-confirmed outreach ledger and non-identifying wantsContact signal

- **Date:** 2026-12-30
- **Verdict:** adopt
- **Ask from:** Foundation renewal Depth pass (to repair G1's false-positive scorecard and invisible member contact requests). Principles and goal IDs cited below come from staged PRINCIPLES.md and GOALS.md created earlier in this run.

## Claim

Binding 48-hour credit to explicit outreach confirmations (`confirmedAt`/`contactedAt` joined by `flagId`), excluding task creation (`follow_up.createdAt`) and unlinked notes, restricting G1's denominator to reachable flags while excluding leader `support_request` tickets, and preserving `wantsContact: true` (boolean only) on redacted leader check-in placeholders will reduce cross-flag 48h misattribution from 1,753 to 0 on 5,000 holdout runs and restore anonymous contact-request signals without breaking P1 anonymity or raising severity.

## Principles check

- P1 compliant: placeholder keeps `author.displayName = null`, `note = null`, neutral answers; non-opt-in anonymous items are excluded from G1's person-outreach denominator so nobody is pressured to deanonymize or count a group note as person contact. Residual risk (documented): exact timestamps on redacted items can hint identity in tiny groups; mitigations or UI timestamp coarsening remain a pilot review item.
- P2 supported: members' explicit contact requests become visible to the leader as signals.
- P3 supported: metric named leader-confirmed outreach; credits only explicit outreach confirmations, never task creation or group notes.
- P7 supported: rules deterministic, no AI severity change.

## Goals check

- Goal served: G1 (target cross-credit 0 and >=80% reachable leader-confirmed 48h rate by 2027-04-30); also supports G2 guidance items.
- Baseline (measured 2026-12-30): `scorecard.ts` `contactTime` credits any same-group `care_note` or `follow_up` created after flag; `FlagKind` includes only `crisis_checkin` and `support_request` (0% `wantsContact`). Baseline reported rate on 5,000 holdout runs was 47.77% vs true 34.56%.
- Guardrails: privacy projection tests (0 failures baseline), PII phone/email baseline leaks reduced to 0 (not merely no-new), and member check-in response rate guardrail on hollow confirmation taps.

## Cheapest falsifying check

Rung 2 (measure what exists on real TS functions) and Rung 4 (offline eval on fixed + Monte Carlo fixtures, comparing baseline vs reference model with pre-registered thresholds before running holdout seeds). Pre-registered adopt thresholds: cross-credit count = 0 on 5,000 unseen holdout schedules; model reported rate equals ground-truth rate; anonymous `wantsContact` placeholder produces `contact_request` via real `analyzeCare` while `displayName` and `note` stay null; non-opt-in anonymous items never enter G1's denominator. Reject if any cross-credit or identity leak occurs.

## Evidence

Method: `tsx` scripts `/tmp/depth-probes-v2.ts`, `/tmp/depth-cf2.ts`, and `/tmp/depth-judge-live.ts` run from `app/` on 2026-12-30 (commit `caff1b8` plus uncommitted working tree; production files unmodified).

Observations:
- Baseline Vitest probe: 2 support flags in group g1 (01:00, 02:00) + 1 unrelated group care note (05:00) -> `buildPilotScorecard` returned `contactRate48h` = 1 (2/2 flags met, hours 4 and 3).
- Monte Carlo N=10,000 (seed 42): mean reported 57.33% vs mean true 30.08% (+27.25pp); among 4,918 runs with zero true 48h outreach, 2,937 reported >0% and 738 reported 100%.
- Holdout 5,000 (seeds 5001..10000): old reported mean 47.77% vs true 34.56% with 1,753 cross-credits; flag-bound reference reported 34.56% (exact match) with 0 cross-credits.
- Live judge (`tsx /tmp/depth-judge-live.ts`, exit 0): L1 passed (baseline `projectForViewer` gave `signals: []` on anonymous `wantsContact` via `service.ts:860-861` chain; boolean-preserving placeholder gave `contact_request` with `displayName`/`note` null); L2 passed (unconfirmed task creation gave 0 credit); L3 passed on fresh seed 777 over 5,000 runs (`crossCredits: 0`, `exactRateMatches: 5000`, `leaks: 0`); overall 4/4 checks passed.
- Guardrail baseline: 51/51 privacy, connectors, follow-up, digest, messages tests pass; `npm test` 243/243 pass; `npm run typecheck` exit 0.

Interpretation (separated from observation): Simulation proves the *accounting rule* eliminates false credit and preserves redaction on synthetic schedules; it does NOT prove pastors/leaders in HK will actually confirm outreach at 80% (that is self-reported behavior to test in field). Threshold for including reachable open-door opt-ins depends on member opt-in UX uptake, not yet measured.

## Verdict and next step

Adopt the measurement and signal-preservation mechanism (not a claim that field outreach is already fixed). Expected metric movement: false 48h credit drops to 0 on the probe and holdout fixtures, reported pilot `contactRate48h` converges to the flag-bound count (expected to read lower than legacy where unrelated notes existed, with a target of >=80% true reachable outreach by 2027-04-30). Post-ship verification: run legacy and new scorecards side-by-side in `/api/ops/pilot/export` for one 4-week parallel window in the 3-church pilot, plus run the unit probes in CI (`npx vitest run src/lib/pilot`) and the privacy tests. Also include `wantsContact` in reachable member flags when identity/contact is shared, keep `support_request` in a separate leader-support response metric, and test `wantsContact` redaction change with the `verify-pii-scrub`/privacy review before editing `privacy.ts`.
