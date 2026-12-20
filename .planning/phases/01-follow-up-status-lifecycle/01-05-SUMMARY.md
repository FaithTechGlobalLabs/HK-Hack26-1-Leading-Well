---
phase: 01-follow-up-status-lifecycle
plan: 05
subsystem: care-follow-up-lifecycle
tags: [sql, migration, supabase, preflight, playwright, docs, care-hub, approval-gated]

# Dependency graph
requires: []
provides:
  - "Approval-gated draft migration 20261220000000_care_hub_contacted_status.sql widening care_evidence.status to include contacted, no backfill"
  - "REQUIRED_MIGRATIONS ninth entry for 20261220000000 in preflight.ts"
  - "Hosted e2e ledger list synced to nine migrations and test title updated"
  - "Pilot staging-verification.md and onboarding.md synced to the ninth migration with approval-gate wording"
  - "Static SQL assertions in app/supabase/tests/care_hub.sql for contacted acceptance and unknown-status check_violation"
affects: [01-06, 01-08, phase-02-digest]

# Actuals (#2632) - chars/4 over the realized diff, measured commits via plan ledger (#3968)
actuals:
  tokens: 1833
  tasks: 2
  commits: 2
plan_head_before: be1a5f07e55e9e50370380cd3743fd96c5bb1007
plan_head_after: 58d62edf2ade588e64beeaed14ae275dd9840e1b

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "Approval-gated draft migration: drop constraint if exists + add constraint, no row backfill, pre-apply pg_constraint name check documented"
    - "Migration ledger kept in sync across preflight.ts, hosted e2e spec, staging-verification.md and onboarding.md"
    - "SQL assertions added inside the existing rolled-back transaction with reset role before service-role seeds"

key-files:
  created:
    - app/supabase/migrations/20261220000000_care_hub_contacted_status.sql
  modified:
    - app/src/lib/pilot/preflight.ts
    - app/e2e/care-hub-hosted.spec.ts
    - app/docs/pilot/staging-verification.md
    - app/docs/pilot/onboarding.md
    - app/supabase/tests/care_hub.sql

key-decisions:
  - "Migration remains a draft only: no SQL, supabase db push, psql or hosted apply was executed; product-owner approval is plan 01-06"
  - "Constraint name care_evidence_status_check remains an explicit flagged assumption to confirm via pg_constraint before any apply"
  - "No UPDATE/INSERT/backfill in the migration; legacy rows keep no fabricated contactedAt/completedAt/statusHistory"
  - "SQL assertions add reset role before service-role seed inserts and rely on the existing final rollback"

patterns-established:
  - "Migration ledger sync checklist: preflight.ts, e2e/care-hub-hosted.spec.ts, staging-verification.md, onboarding.md"
  - "Constraint-widening draft migration style (idempotent drop if exists then add constraint)"

requirements-completed: [FOLLOW-07]

# Coverage metadata (#1602) - one entry per shipped deliverable
coverage:
  - id: D1
    description: "Approval-gated draft migration file widening care_evidence.status to open, contacted, answered, done, resolved with no row backfill (unapplied)"
    requirement: FOLLOW-07
    verification:
      - kind: other
        ref: "grep checks: file exists; contains drop constraint if exists care_evidence_status_check and add constraint with contacted; no update/insert statements"
        status: pass
    human_judgment: true
    rationale: "Migration must not be applied until explicit product-owner approval (plan 01-06); real constraint name and hosted contacted writes can only be verified on staging after approval and apply."
  - id: D2
    description: "Migration ledger synced to nine migrations in REQUIRED_MIGRATIONS, hosted e2e spec ledger list and title, and pilot staging-verification/onboarding docs"
    requirement: FOLLOW-07
    verification:
      - kind: unit
        ref: "npm --prefix app run test -- src/lib/pilot/__tests__/preflight.test.ts (7 tests)"
        status: pass
      - kind: other
        ref: "grep -c 20261220000000 preflight.ts and care-hub-hosted.spec.ts >= 1; docs mention 20261220000000 and nine migrations"
        status: pass
    human_judgment: false
  - id: D3
    description: "Static SQL assertions for contacted follow-up acceptance and unknown status ('waiting') check_violation in app/supabase/tests/care_hub.sql"
    requirement: FOLLOW-07
    verification:
      - kind: other
        ref: "grep -c contacted-followup app/supabase/tests/care_hub.sql; npm --prefix app run typecheck; npm --prefix app run lint"
        status: pass
    human_judgment: true
    rationale: "SQL assertion file cannot run in this environment (no Supabase CLI/staging credentials); it is verified statically and runs with psql on staging only after approval and apply."

# Metrics
duration: 0 min
completed: 2026-12-20
status: complete
---

# Phase 1 Plan 5: Contacted-Status Migration Draft Summary

**Approval-gated draft migration widening care_evidence.status to include contacted, ledger synced to nine migrations, and static SQL assertions added**

## Performance

- **Duration:** 0 min
- **Started:** 2026-12-20T08:34:20Z
- **Completed:** 2026-12-20T08:34:50Z
- **Tasks:** 2
- **Files modified:** 6 (1 created, 5 modified)

## Accomplishments

- Created `app/supabase/migrations/20261220000000_care_hub_contacted_status.sql` as a draft-only DDL file: leading comment with approval-gate/pg_constraint note, `alter table care_evidence drop constraint if exists care_evidence_status_check;`, and `add constraint care_evidence_status_check check (status in ('open', 'contacted', 'answered', 'done', 'resolved'));`. No UPDATE/INSERT/backfill statements.
- Synced the migration ledger to the ninth migration: appended the `20261220000000` entry to `REQUIRED_MIGRATIONS` in `preflight.ts`, appended `"20261220000000"` and renamed the hosted ledger test to `migration ledger includes all nine migrations` in `e2e/care-hub-hosted.spec.ts`, and updated `docs/pilot/staging-verification.md` (sections 3 and 8) and `docs/pilot/onboarding.md` (step 2) to reference `20261220000000_care_hub_contacted_status.sql` and the approval gate.
- Added SQL assertions in `app/supabase/tests/care_hub.sql` inside the existing `begin; ... rollback;` transaction: `reset role;`, insert a `follow_up` row with `dedupe_key = 'contacted-followup'` and `status = 'contacted'`, assert the row exists, then attempt an insert with `status = 'waiting'` and assert `check_violation` (raising if the insert succeeds).
- Verified: preflight unit tests 7/7 passed, full Vitest suite 22 files / 136 tests passed, typecheck exit 0, lint exit 0. No SQL, `supabase db push`, `psql` or migration apply was executed.

## Task Commits

Each task was committed atomically:

1. **Task 1: Draft the contacted-status migration and sync every migration ledger reference** - `09e403d` (feat)
2. **Task 2: Add static SQL assertions for contacted acceptance and unknown-status rejection** - `58d62ed` (test)

**Plan metadata:** completed in the plan metadata commit (docs: complete 01-05 plan)

## Files Created/Modified

- `app/supabase/migrations/20261220000000_care_hub_contacted_status.sql` (created) - Approval-gated draft constraint widening; no backfill
- `app/src/lib/pilot/preflight.ts` - Added ninth `REQUIRED_MIGRATIONS` entry `{ version: "20261220000000", file: "20261220000000_care_hub_contacted_status.sql" }`
- `app/e2e/care-hub-hosted.spec.ts` - Added `"20261220000000"` to local `REQUIRED_MIGRATIONS` and renamed ledger test to all nine migrations
- `app/docs/pilot/staging-verification.md` - Migration list through `20261220000000_care_hub_contacted_status.sql` with approval-gate note; ledger bullet updated to all nine migrations
- `app/docs/pilot/onboarding.md` - Step 2 migration list updated to `20261220000000_care_hub_contacted_status.sql` with explicit product-owner approval note
- `app/supabase/tests/care_hub.sql` - `contacted-followup` insert + count assertion + `unknown-status-followup` `check_violation` assertion before final `rollback;`

## Decisions Made

- Kept the migration strictly draft-only; nothing was applied and hosted `status = 'contacted'` writes remain rejected until product-owner approval and manual apply (plan 01-06).
- Preserved the flagged assumption that the inline check constraint is named `care_evidence_status_check`; the pre-apply `pg_constraint` query is documented in the migration comment and staging docs.
- Added `reset role;` before the new service-role seed insert because the SQL file ends with `set local role authenticated`.

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered

None.

## User Setup Required

None in this plan. The manual post-approval steps (confirm `pg_constraint`, apply migration on staging, run `psql -f supabase/tests/care_hub.sql`, re-run `npm run pilot:preflight`) are recorded in the plan's Manual-only follow-up and handled by the 01-06 approval gate.

## Next Phase Readiness

- FOLLOW-07 draft deliverables are in place; 01-06 is the blocking product-owner approval checkpoint before any migration apply.
- `REQUIRED_MIGRATIONS` now expects the ninth migration, so hosted `pilot:preflight` will report it missing until the approved apply lands. Demo and Vitest lanes remain green.
- `requirements.ready-ids` reports FOLLOW-07 as blocked by a sibling plan still lacking a SUMMARY, so REQUIREMENTS.md was not marked complete by this plan.

## Self-Check: PASSED

- All 6 key files exist on disk (verified with `[ -f ]` / edit results).
- Task commits `09e403d` and `58d62ed` are ancestors of HEAD (verified via `git log` before the metadata commit).
- Plan ledger measured `commits: 2` between `plan_head_before` be1a5f0 and `plan_head_after` 58d62ed.
