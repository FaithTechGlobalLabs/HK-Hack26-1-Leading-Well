# M0 Parallel Measurement Cycle (Offline Seeded HK Week)

- Run date: 2026-12-30
- Branch under test: `m0/integration-check` (merge of PR-01..PR-05 heads including `a82e46e` layout fix)
- Storage / AI: offline `DemoRepo` store on a throwaway `DEMO_DATA_FILE` (`storage: "demo"`, `ai: "mock"`), production build via `next start`
- Window: `?start=2026-12-28&end=2027-01-03` -> `periodStart = 2026-12-27T16:00:00.000Z` (HK Monday 2026-12-28 00:00) to `periodEnd = 2027-01-03T16:00:00.000Z` (HK Monday 2027-01-04 00:00), timezone `Asia/Hong_Kong`
- Note on calendar placement: 2026-12-28 is a Monday in `Asia/Hong_Kong`; `weekRange` boundaries were verified against `isoFromDateInput` start/end mapping.

## Scenario

Seeded synthetic evidence in `group-demo` (`church-demo`) inside one HK week: shared member crisis/contact check-ins, named member follow-ups, an unshared anonymous crisis and an unshared `wantsContact` check-in, blank-subject follow-up, leader-authored crisis check-in, cross-crediting group `care_note` rows a few hours after flags, pre-flag `outreachConfirmedAt` values, a >48h late confirmation, a +10h confirmation, and 3 leader-to-pastor `support_request` rows (2 resolved at +10h and +60h, 1 open).

Phases:
- Start snapshot: all seeded flags written with `outreachConfirmedAt` stripped (no outreach confirmed yet).
- Between snapshots: `confirmOutreachForFlag(user, id, getRepo())` invoked in a fresh process for two seeded flags (one confirmed within 48h, one late >48h) — both persisted to JSONB-equivalent store and read back. Remaining fixed scenario timestamps applied for phase B.
- End snapshot: full HK-week window exported via real HTTP export endpoints.

## Real export results (200 OK, side by side)

Pastor `/api/pastor/scorecard/export` and operator `/api/ops/pilot/export` CSV summary columns (both returned identical summary values):

| Metric | Start snapshot | End snapshot |
| --- | --- | --- |
| `legacyContactRate48h` | 1 (1.0) | 1 (1.0) |
| `legacyFlagsMet48h` / `legacyFlagCount` | 8 / 8 | 8 / 8 |
| `leaderConfirmedContactRate48h` | 0 | 0.4286 |
| `leaderConfirmedMet48h` / `reachableFlagCount` | 0 / 7 | 3 / 7 |
| `openInvitationCount` | 2 | 2 |
| `legacyOnlyMetCount` | 8 | 8 |
| `metricBasis` | `leader-confirmed` | `leader-confirmed` |
| `supportResolvedRate48h` | 0.3333 | 0.3333 |

Direct `buildPilotScorecard` output on the same stored evidence matched an independent Python/JS re-computation of `reachableCount`, `met48hCount`, and `openInvitationCount` at both phases (asserted in the script; failure throws).

- `outreach.metricLabel`: `"leader-confirmed"`
- `outreach.unconfirmedCount`: 7 at start, 2 at end (flags confirmed late have a stored timestamp and are not counted as unconfirmed, but still have `met48h: false`)
- `supportResponse` at both snapshots: `count: 3`, `resolvedWithin48h: 1`, `rate48h: 0.3333`, `medianHoursToResolve: 35` (median over resolved rows: (10 + 60) / 2 = 35h)
- Divergence proven: legacy rate reads 100% (8/8) throughout because unrelated group care notes cross-credit flags; leader-confirmed person-bound rate moves from 0% to 42.86% only as actual per-flag confirmations occur, and `legacyOnlyMetCount` is 8.

Raw CSVs are kept locally in `/tmp/m0-parallel-evidence/` (not committed, per aggregate-only reporting rule). Aggregate JSON is committed alongside as `pr-parallel-cycle-summary.json`.

## Preflight / hosted status

Offline run only: no hosted pilot Supabase environment or real church data was used or touched. Preflight report / `REQUIRED_MIGRATIONS` (which already lists `20261220000000` and `20261228000000`) is a separate operator-hosted gate; no SQL migration was applied or needed by M0 code.

## Interpretation guardrails

1. The leader-confirmed rate is explicitly a **self-report** by the group leader (`metricLabel: "leader-confirmed"`), not an observed response from the member.
2. `openInvitationCount` is aggregate-only and receives **zero person-closure credit** (2 here); those rows never appear in `outreach.flags` even if a payload carries a timestamp.
3. Non-opt-in anonymous crisis flags still route to pastors under existing `projectForViewer` rules and are never closed by leader taps (confirmed by unit/service tests: `confirmOutreachForFlag` rejects redacted rows).
4. Late confirmations (>48h) and pre-flag timestamps earn zero 48-hour credit; pre-flag timestamps are ignored as invalid.
5. Legacy columns and top-level legacy rates remain unchanged for audit continuity. Retiring legacy columns/rates is post-M0 and requires owner sign-off after reviewing parallel deltas over at least 2 weeks of parallel operation (OpenSpec workflow follow-up).
