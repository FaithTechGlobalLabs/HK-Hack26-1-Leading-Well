---
phase: 01-follow-up-status-lifecycle
plan: 06
subsystem: database-migration-approval
tags: [migration, supabase, human-gate, approval, follow-up, care-hub]

# Dependency graph
requires:
  - phase: 01-follow-up-status-lifecycle
    plan: 05
    provides: "Draft migration 20261220000000_care_hub_contacted_status.sql, ninth REQUIRED_MIGRATIONS entry and static SQL assertions"
provides:
  - "Product-owner decision approve-apply recorded for the FOLLOW-07 care_evidence.status migration"
  - "Pre-apply pg_constraint constraint-name check and out-of-band manual apply sequence for a credentialed operator"
affects: [phase-05-quality-gate, hosted-staging-verification]

# Actuals (#2632) - chars/4 over the realized diff, measured commits via plan ledger (#3968)
actuals:
  tokens: 4080
  tasks: 1
  commits: 0
plan_head_before: 6adbf204a51a3fe77f05aa43e31dca3b660bf9ff
plan_head_after: 6adbf204a51a3fe77f05aa43e31dca3b660bf9ff

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "Approval-gated migration apply: product-owner decision recorded, apply performed out-of-band by a credentialed operator"
    - "Pre-apply constraint-name verification via pg_constraint before dropping/re-adding the check constraint"

key-files:
  created:
    - .planning/phases/01-follow-up-status-lifecycle/01-06-SUMMARY.md
  modified: []

key-decisions:
  - "Product owner selected approve-apply: apply 20261220000000_care_hub_contacted_status.sql to hosted Supabase (staging first), out-of-band, after the pre-apply pg_constraint constraint-name check"
  - "Migration remains unapplied until a credentialed operator completes the manual sequence; no SQL, supabase db push or psql was executed and no applied-state claim is recorded"

patterns-established:
  - "Pre-apply check: select conname, pg_get_constraintdef(oid) from pg_constraint where conrelid = 'care_evidence'::regclass and contype = 'c' must confirm care_evidence_status_check"

requirements-completed: [FOLLOW-07]

# Coverage metadata (#1602) - one entry per shipped deliverable
coverage:
  - id: D1
    description: "Product-owner decision on the FOLLOW-07 migration apply recorded as approve-apply"
    requirement: FOLLOW-07
    verification: []
    human_judgment: true
    rationale: "Decision checkpoint resolved by the product owner's explicit selection of approve-apply; no automated test can assert a human decision."
  - id: D2
    description: "Pre-apply pg_constraint constraint-name check and out-of-band manual apply sequence documented for a credentialed operator; migration remains unapplied until that step completes"
    requirement: FOLLOW-07
    verification: []
    human_judgment: true
    rationale: "Requires Supabase CLI, staging credentials and a host with access to hosted Postgres; none are present in this environment, so the apply stays a manual operator procedure."

# Metrics
duration: 0 min
completed: 2026-12-20
status: complete
---

# Phase 1 Plan 6: FOLLOW-07 Migration Approval Decision Summary

**Product owner approved out-of-band staging apply of the FOLLOW-07 contacted-status migration after the pg_constraint check; migration remains unapplied pending a credentialed operator**

## Performance

- **Duration:** 0 min
- **Started:** 2026-12-20T10:25:47Z
- **Completed:** 2026-12-20T10:26:00Z
- **Tasks:** 1
- **Files modified:** 0 (checkpoint-only plan; no repository files changed, summary only)

## Accomplishments

- Recorded the product-owner decision `approve-apply` for the blocking `checkpoint:decision` on applying `app/supabase/migrations/20261220000000_care_hub_contacted_status.sql` to hosted Supabase (staging first).
- Documented the pre-apply constraint-name verification query on `care_evidence` (`pg_constraint`, `contype = 'c'`) that must confirm the existing status constraint is named `care_evidence_status_check` before applying.
- Documented the out-of-band manual apply sequence for an operator with the Supabase CLI and staging credentials: confirm the constraint name, `supabase db push` against the linked staging project, `psql "$STAGING_SUPABASE_URL" -f supabase/tests/care_hub.sql`, then re-run `npm run pilot:preflight`.
- Confirmed no SQL, `supabase db push`, or `psql` command was run by the agent and recorded no applied-state claim: the migration remains unapplied until the credentialed operator completes the manual sequence.

## Task Commits

This plan's only task is a `checkpoint:decision`; it changes no files, so there are no task commits. The decision is recorded in this summary and the plan metadata commit.

**Plan metadata:** completed in the plan metadata commit (docs: complete 01-06 plan)

## Files Created/Modified

- `.planning/phases/01-follow-up-status-lifecycle/01-06-SUMMARY.md` (created) - recorded decision, pre-apply check, out-of-band manual apply sequence

## Decision Recorded (Task 1)

- **Checkpoint:** `checkpoint:decision` (gate `blocking`) - "Product-owner approval to apply the FOLLOW-07 care_evidence.status migration"
- **Decision:** product owner selected `approve-apply` - approve applying the drafted migration to hosted Supabase (staging first), out-of-band after the pre-apply constraint-name check.
- **Not executed by this agent:** no SQL, `supabase db push`, or `psql`; staging credentials are not present in this environment.
- **Current state:** `app/supabase/migrations/20261220000000_care_hub_contacted_status.sql` remains a draft/unapplied until a credentialed operator completes the manual sequence below. Hosted writes with `status = 'contacted'` stay rejected by the old check constraint until the apply lands; `pilot:preflight` reports the ninth migration missing until then.

### Pre-apply check (credentialed host)

Run on the target staging database and confirm the existing status constraint is named `care_evidence_status_check` before applying:

```sql
select conname, pg_get_constraintdef(oid)
from pg_constraint
where conrelid = 'care_evidence'::regclass
  and contype = 'c';
```

### Out-of-band manual apply sequence (credentialed operator)

Not run by this plan. After the pre-apply check confirms `care_evidence_status_check`:

1. From `app/` with the Supabase CLI linked to the staging project: `supabase db push` (applies `20261220000000_care_hub_contacted_status.sql`).
2. Run the care-hub SQL assertions: `psql "$STAGING_SUPABASE_URL" -f supabase/tests/care_hub.sql` - expect all assertions to pass (including `contacted-followup` acceptance and `unknown-status-followup` `check_violation`).
3. Re-run `npm run pilot:preflight` - expect the `migration:20261220000000` check to pass and every check to print `PASS`.
4. Optional hosted verification per `app/docs/pilot/staging-verification.md` (`npm run pilot:staging-check`, `npm run verify:rls`, hosted Playwright with `E2E_HOSTED=1`).

Apply on staging first; production apply follows the same sequence once staging is verified.

## Decisions Made

- Recorded the product-owner selection `approve-apply` (option id) as the resolution of the blocking decision checkpoint.
- Kept the migration unapplied and recorded no applied-state claim; the actual apply stays out-of-band with a credentialed operator.
- Preserved the flagged assumption that the inline constraint is named `care_evidence_status_check`; the `pg_constraint` query is the pre-apply gate that confirms it.

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered

None.

## User Setup Required

The FOLLOW-07 migration apply is a manual operator step (Supabase CLI and staging credentials are not present in this environment). Follow the "Out-of-band manual apply sequence" above; until it completes the migration remains unapplied and `pilot:preflight` reports the ninth migration missing.

## Next Phase Readiness

- FOLLOW-07 approval gate is resolved (`approve-apply`); the draft migration, ledger sync and SQL assertions from plan 01-05 are ready to apply on staging by a credentialed operator.
- Remaining phase 01 plans: 01-04, 01-07, 01-08 (UI and e2e); the FOLLOW-07 migration stays unapplied until the manual operator step lands.

## Self-Check: PASSED

- Key files exist: `app/supabase/migrations/20261220000000_care_hub_contacted_status.sql` contains `care_evidence_status_check`; `app/src/lib/pilot/preflight.ts` lists `20261220000000`.
- No task commits were expected (checkpoint-only plan): the plan ledger `plan_head_before` and `plan_head_after` are both `6adbf204a51a3fe77f05aa43e31dca3b660bf9ff`, measured `commits: 0`.
- Acceptance criteria: `approve-apply` selected; no SQL, `supabase db push` or `psql` executed; pre-apply check and manual apply sequence documented without claiming they ran.
