---
phase: 01-follow-up-status-lifecycle
plan: 01
subsystem: care-follow-up-lifecycle
tags: [typescript, vitest, care-hub, follow-up, status-history, demo-repo, supabase]

# Dependency graph
requires: []
provides:
  - "FOLLOW_UP_STATUSES tuple and FollowUpStatus union (open | contacted | done)"
  - "FollowUpStatusChange interface and FollowUpEvidence.contactedAt / statusHistory fields"
  - "CareRepo.updateFollowUp(id, FollowUpStatusUpdate) object contract"
  - "setFollowUpStatus transition table, access checks, timestamp rules and append-only trail returning { groupId }"
  - "DemoRepo and SupabaseCareRepo persistence mapping with legacy row defaults"
  - "Fixture and connector defaults for the widened FollowUpEvidence contract"
affects: [01-02, 01-03, 01-04, 01-05, 01-07, 01-08, phase-02-digest, phase-04-triage]

# Actuals (#2632) - chars/4 over the realized diff, measured commits via plan ledger (#3968)
actuals:
  tokens: 6029
  tasks: 2
  commits: 2
plan_head_before: e7187f6056bbba860558e040030885e1a1430d1c
plan_head_after: 65f284b2e85d4212f95c53f049d13bac23fe88ac

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "Single FOLLOW_UP_STATUSES const tuple drives FollowUpStatus, the Zod enum and future CSV validation"
    - "Append-only statusHistory trail captured server-side from AppUser and nowIso()"
    - "Object-shaped CareRepo.updateFollowUp mirrored in DemoRepo and SupabaseCareRepo (row columns status/completed_at; payload status/contactedAt/completedAt/statusHistory)"
    - "Legacy row normalization: toEvidence defaults contactedAt null and statusHistory []"

key-files:
  created:
    - app/src/lib/care/__tests__/follow-up-status.test.ts
  modified:
    - app/src/lib/care/types.ts
    - app/src/lib/care/repo.ts
    - app/src/lib/care/service.ts
    - app/src/lib/data/demo.ts
    - app/src/lib/data/supabase.ts
    - app/src/lib/care/connectors.ts
    - app/src/lib/care/__tests__/fixtures.ts

key-decisions:
  - "statusHistory entries capture byId=user.id, byName=user.display_name?.trim() || null (never email), byRole=acting user role and at=server ISO timestamp"
  - "Reopen to open clears contactedAt and completedAt while retaining prior statusHistory entries; open -> done leaves contactedAt null"
  - "Supabase persists contactedAt/statusHistory only in the payload JSON; row columns stay status and completed_at (no contacted_at column)"
  - "Invalid status/access throws AccessError; invalid transitions throw Error('Invalid follow-up transition'); access checks run before transition checks"
  - "DemoRepo DB_VERSION bumped 5 -> 6 so local demo JSON re-seeds with explicit contactedAt/statusHistory fields"

patterns-established:
  - "CareRepo object update payload with explicit legacy defaults"
  - "Snapshot-based DemoRepo test helper to avoid comparing mutated cached evidence references across reads"

requirements-completed: [FOLLOW-01, FOLLOW-02, FOLLOW-03, FOLLOW-08]

# Coverage metadata (#1602) - one entry per shipped deliverable
coverage:
  - id: D1
    description: "Shared follow-up status/trail contract (FOLLOW_UP_STATUSES, FollowUpStatusChange, FollowUpEvidence.contactedAt/statusHistory, FollowUpStatusUpdate)"
    requirement: FOLLOW-03
    verification:
      - kind: other
        ref: "npm --prefix app run typecheck"
        status: pass
      - kind: unit
        ref: "app/src/lib/care/__tests__/follow-up-status.test.ts#moves a seeded follow-up open -> contacted -> done -> open with a persisted trail"
        status: pass
    human_judgment: false
  - id: D2
    description: "setFollowUpStatus enforces access and valid transitions server-side, appends actor/timestamp trail entries, clears timestamps on reopen, returns { groupId }; createFollowUp starts with empty trail"
    requirement: FOLLOW-01
    verification:
      - kind: unit
        ref: "app/src/lib/care/__tests__/follow-up-status.test.ts#setFollowUpStatus (8 tests)"
        status: pass
    human_judgment: false
  - id: D3
    description: "DemoRepo and SupabaseCareRepo mappings persist status, contactedAt, completedAt and statusHistory identically; legacy rows normalize to contactedAt null and statusHistory []"
    requirement: FOLLOW-03
    verification:
      - kind: unit
        ref: "app/src/lib/care/__tests__/follow-up-status.test.ts#transitions a legacy follow-up row without contactedAt or statusHistory"
        status: pass
      - kind: unit
        ref: "npm --prefix app run test -- src/lib/care/__tests__/supabase-repo-parity.test.ts"
        status: pass
    human_judgment: false
  - id: D4
    description: "Connectors and test fixtures compile against widened FollowUpEvidence with contactedAt null and statusHistory [] (CSV contacted acceptance is plan 01-02)"
    requirement: FOLLOW-01
    verification:
      - kind: unit
        ref: "npm --prefix app run test -- src/lib/care/__tests__/connectors.test.ts"
        status: pass
      - kind: other
        ref: "npm --prefix app run typecheck"
        status: pass
    human_judgment: false
  - id: D5
    description: "Service transition, access, actor capture, legacy, creation and read-model tests on the real DemoRepo path"
    requirement: FOLLOW-08
    verification:
      - kind: unit
        ref: "npm --prefix app run test -- src/lib/care/__tests__/follow-up-status.test.ts (8 tests)"
        status: pass
      - kind: other
        ref: "npm --prefix app run lint"
        status: pass
    human_judgment: false

# Metrics
duration: 6 min
completed: 2026-12-20
status: complete
---

# Phase 1 Plan 1: Follow-up Status Lifecycle Contract Summary

**Follow-up status contract (`open -> contacted -> done` + reopen) with append-only actor/timestamp trail persisted through types, service, DemoRepo and SupabaseCareRepo mappings**

## Performance

- **Duration:** 6 min
- **Started:** 2026-12-20T08:24:57Z
- **Completed:** 2026-12-20T08:31:23Z
- **Tasks:** 2
- **Files modified:** 8 (7 modified, 1 created)

## Accomplishments

- Widened the shared follow-up contract: `FOLLOW_UP_STATUSES`, `FollowUpStatus`, `FollowUpStatusChange`, `FollowUpEvidence.contactedAt`/`statusHistory`, and the object-shaped `CareRepo.updateFollowUp(id, FollowUpStatusUpdate)`.
- Implemented `setFollowUpStatus` with Zod status validation, explicit pastor/leader access branches (rejecting any other role), `ALLOWED_NEXT` transition checks after access, reopen timestamp clearing (D-03), and an append-only trail capturing `byId`/`byName` (trimmed, never email)/`byRole`/`at`, returning `{ groupId }`; `createFollowUp` now starts with `contactedAt: null` and `statusHistory: []`.
- Updated `DemoRepo` (seed fields, `DB_VERSION` 5 -> 6, payload fields + copied `statusHistory`) and `SupabaseCareRepo` (`toEvidence` legacy defaults, `updateFollowUp` patching row columns `status`/`completed_at` and payload `status`/`contactedAt`/`completedAt`/`statusHistory` with no `contacted_at` column).
- Updated follow-up CSV item creation (`contactedAt: null`, `statusHistory: []`, status typed `FollowUpStatus`; CSV acceptance of `contacted` remains plan 01-02) and widened the `followUp` test fixture.
- Added `follow-up-status.test.ts` covering the full `open -> contacted -> done -> open` trail, direct `open -> done`, invalid transitions/statuses, role/ownership/sharing/church access rejections with no mutation, actor email safety/trimming, creation defaults, legacy rows without new fields, and `getLeaderGroupCare` read-model exposure.

## Task Commits

Each task was committed atomically:

1. **Task 1: End-to-end setFollowUpStatus lifecycle through types, service and both repos (DemoRepo)** - `1119a86` (feat)
2. **Task 2: Service transition, access and legacy tests on DemoRepo** - `65f284b` (test)

**Plan metadata:** completed in the plan metadata commit (docs: complete 01-01 plan)

## Files Created/Modified

- `app/src/lib/care/types.ts` - Added `FOLLOW_UP_STATUSES`, widened `FollowUpStatus`, added `FollowUpStatusChange` and `FollowUpEvidence.contactedAt`/`statusHistory`
- `app/src/lib/care/repo.ts` - Added `FollowUpStatusUpdate` and switched `CareRepo.updateFollowUp` to the object contract
- `app/src/lib/care/service.ts` - Added `ALLOWED_NEXT` and Zod status validation, rewrote `setFollowUpStatus` transition/access/trail logic returning `{ groupId }`, initialized `createFollowUp` fields
- `app/src/lib/data/demo.ts` - Bumped `DB_VERSION` to 6, added seed follow-up fields, rewrote `DemoRepo.updateFollowUp` to persist all four update fields
- `app/src/lib/data/supabase.ts` - Added `toEvidence` defaults for legacy follow-ups and `SupabaseCareRepo.updateFollowUp` row/payload patch
- `app/src/lib/care/connectors.ts` - `parseFollowUps` items now include `contactedAt: null`, `statusHistory: []` and typed status
- `app/src/lib/care/__tests__/fixtures.ts` - `followUp` builder widened to `FollowUpStatus` with `contactedAt`/`statusHistory` overrides
- `app/src/lib/care/__tests__/follow-up-status.test.ts` (created) - DemoRepo JSON store harness and 8 service tests for FOLLOW-01/02/03/08

## Decisions Made

- Actor name comes only from `user.display_name?.trim() || null` (never `displayNameOf`/email); `byRole` is the authenticated user role.
- `open -> done` is direct without fabricating `contactedAt`; reopen to `open` clears `contactedAt` and `completedAt` while preserving `statusHistory`.
- Supabase keeps `contactedAt`/`statusHistory` in `payload` only; `status`/`completed_at` remain row columns.
- Access checks (pastor same church + `shareWithPastor`; leader owns group; other roles rejected) run before transition checks so unauthorized callers learn nothing.

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered

- The first Task 1 test run failed because `DemoRepo` returns live cached evidence objects, so `done.statusHistory` mutated in place after reopen. Resolved by snapshotting follow-up reads (copying the item and each trail entry) in the test helper before asserting prior entries are unchanged.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- Wave 1 slice is complete; `FOLLOW_UP_STATUSES`, `FollowUpStatusChange`, `FollowUpStatusUpdate`, `setFollowUpStatus(...) -> { groupId }`, DemoRepo/Supabase persistence and legacy defaults are ready for Wave 2 plans (01-02 engine/CSV, 01-03 parity tests, 01-06 migration approval gate, 01-08 leader UI/e2e) and Wave 3/4 UI plans.
- Still pending by design: CSV acceptance of `contacted` and engine not-done semantics (plan 01-02), actions/pages/UI controls and messages (plans 01-08, 01-04), e2e specs (01-07, 01-08), and the draft FOLLOW-07 migration (plan 01-05, not applied here).
- Verification run: typecheck exit 0, lint exit 0, full Vitest suite 22 files / 136 tests passed (includes 8 new follow-up-status tests and unchanged engine/connectors/parity suites).

## Self-Check: PASSED

- All 8 key files exist on disk (verified with `[ -f ]`).
- Task commits `1119a86` and `65f284b` are ancestors of HEAD (verified with `git merge-base --is-ancestor`).
- Plan ledger measured `commits: 2` between `plan_head_before` e7187f6 and `plan_head_after` 65f284b.
