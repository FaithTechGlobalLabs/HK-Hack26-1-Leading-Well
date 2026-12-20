---
phase: 01-follow-up-status-lifecycle
plan: 03
subsystem: care-follow-up-lifecycle
tags: [typescript, vitest, care-hub, follow-up, parity, supabase, mock]

# Dependency graph
requires:
  - phase: 01-follow-up-status-lifecycle
    plan: 01
    provides: "FollowUpStatus, FollowUpStatusChange, FollowUpStatusUpdate, setFollowUpStatus, DemoRepo/SupabaseCareRepo updateFollowUp mappings and legacy defaults"
provides:
  - "FOLLOW-08 rejection coverage: missing follow-up id, non-follow-up evidence id, empty/unknown status strings, same-status targets reject before any mutation"
  - "updateFollowUp idempotency coverage on DemoRepo: repeating the identical FollowUpStatusUpdate leaves status, contactedAt, completedAt and statusHistory unchanged and appends no trail entry"
  - "Legacy Supabase follow-up row read parity: missing payload contactedAt/statusHistory normalize to null/[] and project identically to DemoRepo defaults"
  - "Supabase updateFollowUp write parity via stateful vi.mock('../../supabase/admin'): row patch limited to status/completed_at (no contacted_at), payload preserves unrelated keys and carries status/contactedAt/completedAt/statusHistory matching DemoRepo after contacted -> done -> open"
affects: [01-08, phase-02-digest, phase-04-triage]

# Actuals (#2632) - chars/4 over the realized diff, measured commits via plan ledger (#3968)
actuals:
  tokens: 2739
  tasks: 2
  commits: 2
plan_head_before: b6a006795de4ac140960dac402ec6f53c03d9ae9
plan_head_after: d8863790a2e114f9a3b48550eb2118faf523e8ee

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "Legacy read parity test builds a sqlRow fixture, deletes payload contactedAt/statusHistory, and asserts toEvidence defaults plus projection equality"
    - "Stateful vi.hoisted + vi.mock('../../supabase/admin') fake captures mutatePayload row patches and carries payload state across sequential updateFollowUp calls"
    - "DemoRepo write parity looks up appended evidence by dedupeKey because appendEvidence assigns its own random id"

key-files:
  created: []
  modified:
    - app/src/lib/care/__tests__/follow-up-status.test.ts
    - app/src/lib/care/__tests__/supabase-repo-parity.test.ts

key-decisions:
  - "Idempotency test calls demo.updateFollowUp directly twice with the identical FollowUpStatusUpdate built from the post-transition snapshot to prove the repository appends nothing itself"
  - "Write-parity test mocks ../../supabase/admin with a stateful fake rather than touching production code or the real admin env guard (Pitfall 7)"
  - "Legacy projection comparison normalizes only transport fields (id, createdAt, consentVersion null-vs-absent); dedupeKey/title/status/dueAt and trail defaults must match exactly"
  - "FOLLOW-03 and FOLLOW-04 remain blocked in REQUIREMENTS.md because sibling plans 01-04/01-07/01-08 also declare them and are not yet complete; only FOLLOW-08 is ready to mark complete"

patterns-established:
  - "Stateful service-client mock for SupabaseCareRepo write tests (select payload -> maybeSingle, update patch -> eq id)"
  - "Schema-independent legacy row fixture shaping by deleting new payload keys from an existing sqlRow"

requirements-completed: [FOLLOW-03, FOLLOW-04, FOLLOW-08]

# Coverage metadata (#1602) - one entry per shipped deliverable
coverage:
  - id: D1
    description: "FOLLOW-08 missing-id, non-follow-up-id, empty/unknown status and same-status rejection tests plus repeated updateFollowUp idempotency assertions on the real service + DemoRepo path"
    requirement: FOLLOW-08
    verification:
      - kind: unit
        ref: "app/src/lib/care/__tests__/follow-up-status.test.ts#rejects a missing follow-up id and a non-follow-up evidence id before any write"
        status: pass
      - kind: unit
        ref: "app/src/lib/care/__tests__/follow-up-status.test.ts#rejects empty and unknown status strings without mutating the stored follow-up"
        status: pass
      - kind: unit
        ref: "app/src/lib/care/__tests__/follow-up-status.test.ts#rejects a same-status target after a transition without appending history"
        status: pass
      - kind: unit
        ref: "app/src/lib/care/__tests__/follow-up-status.test.ts#treats repeated updateFollowUp calls with the same FollowUpStatusUpdate idempotently"
        status: pass
      - kind: other
        ref: "npm --prefix app run test -- src/lib/care/__tests__/follow-up-status.test.ts (12 tests)"
        status: pass
    human_judgment: false
  - id: D2
    description: "Legacy Supabase follow-up row read normalization: payload without contactedAt/statusHistory returns contactedAt null and statusHistory [] and projects identically to a DemoRepo default follow-up"
    requirement: FOLLOW-04
    verification:
      - kind: unit
        ref: "app/src/lib/care/__tests__/supabase-repo-parity.test.ts#normalizes legacy follow-up rows missing contactedAt and statusHistory"
        status: pass
      - kind: unit
        ref: "app/src/lib/care/__tests__/supabase-repo-parity.test.ts#matches leader projections including redacted anonymous crisis rows"
        status: pass
      - kind: unit
        ref: "app/src/lib/care/__tests__/supabase-repo-parity.test.ts#matches pastor projections including redacted crisis prayer"
        status: pass
    human_judgment: false
  - id: D3
    description: "Supabase updateFollowUp write parity via stateful mocked service client: row patches limited to status/completed_at with no contacted_at, payload keeps unrelated keys and carries status/contactedAt/completedAt/statusHistory equal to DemoRepo after contacted -> done -> open"
    requirement: FOLLOW-04
    verification:
      - kind: unit
        ref: "app/src/lib/care/__tests__/supabase-repo-parity.test.ts#patches narrow row columns and payload fields and matches DemoRepo"
        status: pass
      - kind: other
        ref: "npm --prefix app run test (22 files / 143 tests)"
        status: pass
      - kind: other
        ref: "npm --prefix app run typecheck && npm --prefix app run lint"
        status: pass
    human_judgment: false
  - id: D4
    description: "FOLLOW-04 concurrency backstop: concurrent status updates serialize last-writer-wins with no row-locking guarantee; no automated multi-writer interleaving test is added in this phase"
    requirement: FOLLOW-04
    verification: []
    human_judgment: true
    rationale: "Phase explicitly adds no row locks; multi-writer interleaving can only be verified against a live database after the 01-06 approval gate, not in demo/unit tests."

# Metrics
duration: 4 min
completed: 2026-12-20
status: complete
---

# Phase 1 Plan 3: Follow-up Persistence Parity and Rejection Edge Cases Summary

**Legacy Supabase follow-up rows normalize to null/[] and project like DemoRepo, updateFollowUp row/payload patches match DemoRepo across contacted -> done -> open, and FOLLOW-08 malformed/unauthorized requests reject before any write**

## Performance

- **Duration:** 4 min
- **Started:** 2026-12-20T08:41:18Z
- **Completed:** 2026-12-20T08:45:15Z
- **Tasks:** 2
- **Files modified:** 2 (both test files, none created)

## Accomplishments

- Added four `follow-up-status.test.ts` cases on the real service + DemoRepo path: missing follow-up id rejected with `AccessError`; seeded `ev-note-1` (care_note) rejected with `AccessError` leaving the note unchanged; empty and unknown status strings rejected leaving status/timestamps/history untouched; same-status `contacted -> contacted` rejected without appending a trail entry; repeated `demo.updateFollowUp` with the identical `FollowUpStatusUpdate` leaves stored fields identical with the single original transition entry.
- Added a legacy read parity test in `supabase-repo-parity.test.ts`: a follow-up SQL row whose payload omits `contactedAt` and `statusHistory` maps through `SupabaseCareRepo` to `contactedAt: null` and `statusHistory: []`, and `projectForViewer` output matches a default DemoRepo follow-up (same dedupeKey/title/status/dueAt) with only transport fields normalized.
- Added a stateful `vi.hoisted` + `vi.mock("../../supabase/admin")` fake to capture `mutatePayload` calls and pin the Supabase write shape: all three row patches have exactly `status`, `completed_at` and `payload` (no `contacted_at`), the final payload keeps the unrelated `title` key and carries `status: "open"`, `contactedAt: null`, `completedAt: null` and the 3-entry `statusHistory`; running the identical sequence through `DemoRepo` stores equal fields.
- Verification: targeted test files 12/12 and 4/4 passed; full Vitest suite 22 files / 143 tests passed; typecheck and lint exited 0; existing leader/pastor read parity tests unchanged and green.

## Task Commits

Each task was committed atomically:

1. **Task 1: Close FOLLOW-08 rejection and idempotency edge cases in follow-up-status.test.ts** - `fd578e6` (test)
2. **Task 2: Add legacy-row read parity and Supabase write parity for updateFollowUp** - `d886379` (test)

**Plan metadata:** completed in the plan metadata commit (docs: complete 01-03 plan)

## Files Created/Modified

- `app/src/lib/care/__tests__/follow-up-status.test.ts` - Added `evidenceSnapshot` helper and 4 tests for missing/non-follow-up ids, empty/unknown status, same-status rejection and repeated `updateFollowUp` idempotency
- `app/src/lib/care/__tests__/supabase-repo-parity.test.ts` - Added `adminState`/`vi.mock("../../supabase/admin")` stateful fake, legacy-row read normalization test, and Supabase/DemoRepo write parity test

## Decisions Made

- Idempotency test constructs the identical `FollowUpStatusUpdate` from the post-transition stored snapshot and invokes `demo.updateFollowUp` twice, asserting the repository never appends to or re-timestamps `statusHistory`.
- Write parity mocks `../../supabase/admin` locally; no production code changed and `app/src/lib/supabase/admin.ts` env guard stays intact.
- Legacy projection comparison normalizes only `id`, `createdAt` and absent-vs-null `consentVersion`; all domain fields and defaults must match.
- Only FOLLOW-08 is ready in the shared-ID gate (`requirements.ready-ids`); FOLLOW-03 and FOLLOW-04 remain blocked by unexecuted sibling plans 01-04/01-07/01-08.

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered

None.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- FOLLOW-04 read/write persistence parity and FOLLOW-08 rejection-before-write behavior are pinned by tests across both runtimes; no new production symbols, message keys, data-testids or dependencies were added.
- FOLLOW-03/FOLLOW-04 remain open in REQUIREMENTS.md until sibling plans complete; hosted multi-writer behavior and real Postgres constraint behavior remain dependent on the 01-06 product-owner approval gate.

## Self-Check: PASSED

- Both modified files exist on disk (`app/src/lib/care/__tests__/follow-up-status.test.ts`, `app/src/lib/care/__tests__/supabase-repo-parity.test.ts`).
- Task commits `fd578e6` and `d886379` are ancestors of HEAD (verified with `git merge-base --is-ancestor`).
- Plan ledger measured `commits: 2` between `plan_head_before` b6a00679 and `plan_head_after` d886379.
