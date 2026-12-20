---
phase: 01-follow-up-status-lifecycle
plan: 02
subsystem: care-follow-up-lifecycle
tags: [typescript, vitest, care-hub, follow-up, engine, csv-connectors]

# Dependency graph
requires: []
provides:
  - "analyzeCare overdue_follow_ups and stats.openFollowUps treat open + contacted as not-done"
  - "getHubPageData stats.openFollowUps mirrors the engine not-done predicate"
  - "parseFollowUps validates trimmed status against FOLLOW_UP_STATUSES (open | contacted | done)"
  - "Engine tests for contacted future/watch/concern/two-overdue and stats; CSV contacted acceptance test"
affects: [01-03, 01-04, 01-07, 01-08, phase-02-digest, phase-04-triage]

# Actuals (#2632) - chars/4 over the realized diff, measured commits via plan ledger (#3968)
actuals:
  tokens: 1550
  tasks: 2
  commits: 2
plan_head_before: 1286392d36339861a8fb7901d8f5c98e0e81fabd
plan_head_after: 51e1d1c0cfaa89ab4f9645395903522f95c52a44

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "Explicit (e.status === \"open\" || e.status === \"contacted\") not-done predicate in engine and hub tile"
    - "CSV status validation against shared FOLLOW_UP_STATUSES tuple with trim + blank->open default"
    - "Imported contacted rows keep contactedAt null, completedAt null and statusHistory [] with unchanged dedupeKey"

key-files:
  created: []
  modified:
    - app/src/lib/care/engine.ts
    - app/src/lib/care/service.ts
    - app/src/lib/care/connectors.ts
    - app/src/lib/care/__tests__/engine.test.ts
    - app/src/lib/care/__tests__/connectors.test.ts

key-decisions:
  - "Engine treats contacted as not-done only in the overdue filter and openFollowUps count; all thresholds, signal ordering and level logic unchanged"
  - "getHubPageData stats.openFollowUps uses the same open-or-contacted predicate as the engine"
  - "CSV parseFollowUps trims status, defaults blank to open, validates against FOLLOW_UP_STATUSES, and rejects unknown values with invalid_enum"
  - "CSV imported contacted rows fabricate no timestamps or trail entries: contactedAt null, completedAt null, statusHistory []"

patterns-established:
  - "Not-done follow-up predicate: e.kind === \"follow_up\" && (e.status === \"open\" || e.status === \"contacted\")"
  - "Shared FOLLOW_UP_STATUSES tuple as the single status allow-list for CSV validation"

requirements-completed: [FOLLOW-05, FOLLOW-06]

# Coverage metadata (#1602) - one entry per shipped deliverable
coverage:
  - id: D1
    description: "analyzeCare counts contacted as not-done in overdue_follow_ups and stats.openFollowUps; getHubPageData stats.openFollowUps uses the same predicate; thresholds and signals unchanged"
    requirement: FOLLOW-06
    verification:
      - kind: unit
        ref: "app/src/lib/care/__tests__/engine.test.ts#treats contacted follow-ups as not done for overdue signals and stats"
        status: pass
      - kind: other
        ref: "npm --prefix app run test -- src/lib/care/__tests__/engine.test.ts (13 tests)"
        status: pass
      - kind: other
        ref: "npm --prefix app run typecheck"
        status: pass
      - kind: other
        ref: "npm --prefix app run lint"
        status: pass
    human_judgment: false
  - id: D2
    description: "parseFollowUps accepts open, contacted and done via FOLLOW_UP_STATUSES, rejects unknown statuses with invalid_enum, keeps blank default open and unchanged dedupe keys with no fabricated timestamps/trail"
    requirement: FOLLOW-05
    verification:
      - kind: unit
        ref: "app/src/lib/care/__tests__/connectors.test.ts#validates follow-up status and dedupes by external_id"
        status: pass
      - kind: unit
        ref: "app/src/lib/care/__tests__/connectors.test.ts#parses each sample with zero errors and the expected kind"
        status: pass
      - kind: other
        ref: "npm --prefix app run test (22 files / 137 tests)"
        status: pass
      - kind: other
        ref: "npm --prefix app run typecheck && npm --prefix app run lint"
        status: pass
    human_judgment: false

# Metrics
duration: 0 min
completed: 2026-12-20
status: complete
---

# Phase 1 Plan 2: Engine Not-Done Semantics and Follow-up CSV Status Summary

**Engine and hub tile count contacted follow-ups as not-done (open + contacted) and follow-up CSV import validates open/contacted/done via FOLLOW_UP_STATUSES with unchanged thresholds, dedupe and no fabricated timestamps**

## Performance

- **Duration:** 0 min (52s)
- **Started:** 2026-12-20T08:37:04Z
- **Completed:** 2026-12-20T08:37:56Z
- **Tasks:** 2
- **Files modified:** 5 (all modified, none created)

## Accomplishments

- Updated `analyzeCare` in `app/src/lib/care/engine.ts`: both the `overdue_follow_ups` filter and `stats.openFollowUps` now use `(e.status === "open" || e.status === "contacted")`; all threshold constants, the overdue level logic and signal ordering remain byte-identical.
- Updated `getHubPageData` in `app/src/lib/care/service.ts` so `stats.openFollowUps` mirrors the same open-or-contacted not-done predicate.
- Extended `engine.test.ts` with contacted follow-up cases: future due date is `ok` with no overdue signal, 8 days overdue is `watch`, 15 days overdue is `concern`, two contacted overdue follow-ups yield an `overdue_follow_ups` concern with count 2, `stats.openFollowUps` = 2 for open + contacted + done, and `stats.overdueFollowUps` counts a past-due contacted follow-up.
- Updated `parseFollowUps` in `app/src/lib/care/connectors.ts` to validate the trimmed status (blank defaults to `"open"`) against the shared `FOLLOW_UP_STATUSES` tuple, rejecting unknown values with `{ column: "status", code: "invalid_enum" }`; imported rows keep `contactedAt: null`, `completedAt: null`, `statusHistory: []` and unchanged dedupe keys.
- Extended `connectors.test.ts` with a `contacted` row (`external_id` `fu-2`) asserting zero errors, `status: "contacted"`, null timestamps, empty `statusHistory` and `dedupeKey: "follow_ups:fu-2"`.

## Task Commits

Each task was committed atomically:

1. **Task 1: Count contacted follow-ups as not-done in the deterministic engine and hub tile** - `1ad0142` (feat)
2. **Task 2: Accept and validate open, contacted and done in follow-up CSV import** - `51e1d1c` (feat)

**Plan metadata:** completed in the plan metadata commit (docs: complete 01-02 plan)

## Files Created/Modified

- `app/src/lib/care/engine.ts` - Overdue filter and `openFollowUps` count include `contacted`; thresholds untouched
- `app/src/lib/care/service.ts` - `getHubPageData` `stats.openFollowUps` uses open-or-contacted predicate
- `app/src/lib/care/connectors.ts` - `FOLLOW_UP_STATUSES` value import and allow-list validation in `parseFollowUps`
- `app/src/lib/care/__tests__/engine.test.ts` - Added contacted follow-up overdue/stat cases
- `app/src/lib/care/__tests__/connectors.test.ts` - Added contacted CSV acceptance/dedupe assertions

## Decisions Made

- Engine treats contacted as not-done only in the two follow-up predicates; no threshold constants or other signals changed.
- Hub tile count shares the engine's open-or-contacted predicate so not-done semantics stay consistent.
- CSV status validation uses the shared `FOLLOW_UP_STATUSES` tuple with trim and blank -> open; unknown statuses keep `invalid_enum`.
- Imported contacted rows keep `contactedAt: null`, `completedAt: null` and `statusHistory: []` (no fabricated timestamps or trail entries), with dedupe keys unchanged.

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered

None.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- FOLLOW-05 and FOLLOW-06 behavior is in place and verified (engine 13/13, connectors 8/8, full Vitest suite 22 files / 137 tests, typecheck and lint exit 0).
- Wave 2 sibling plans (01-03 parity/edge tests, 01-06 migration approval gate, 01-08 leader UI/e2e) can consume the not-done predicate and CSV status acceptance; thresholds and CSV dedupe remain unchanged.
- The FOLLOW-07 migration remains an unapplied draft awaiting the plan 01-06 product-owner approval gate.

## Self-Check: PASSED

- All 5 modified key files exist on disk (verified with `[ -f ]`).
- Task commits `1ad0142` and `51e1d1c` are ancestors of HEAD (verified with `git merge-base --is-ancestor`).
- Plan ledger measured `commits: 2` between `plan_head_before` 1286392 and `plan_head_after` 51e1d1c.
