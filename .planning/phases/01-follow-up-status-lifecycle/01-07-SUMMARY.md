---
phase: 01-follow-up-status-lifecycle
plan: 07
subsystem: care-follow-up-lifecycle
tags: [playwright, e2e, nextjs, care-hub, follow-up, status-history, demo-mode]

# Dependency graph
requires:
  - phase: 01-follow-up-status-lifecycle
    plan: 08
    provides: "Leader lifecycle Playwright spec, follow-up-* data-testid conventions and demo-mode setup idioms"
  - phase: 01-follow-up-status-lifecycle
    plan: 04
    provides: "pastor-follow-ups card, read-only pastor-timeline status label and hub-timeline follow-up rows with per-id testids and trails"
  - phase: 01-follow-up-status-lifecycle
    plan: 01
    provides: "Follow-up status lifecycle transitions, actor/trail persistence and DemoRepo reload persistence"
provides:
  - "Demo-mode Playwright coverage for the pastor group care follow-up lifecycle (Open -> Contacted -> Done -> Open) with trail entries and reload persistence"
  - "Read-only pastor-timeline e2e assertion that the status label updates to Contacted with no per-id action testids"
  - "Demo-mode Playwright coverage for the pastor hub timeline lifecycle (Open -> Contacted -> Done) with trail entries and reload persistence"
affects: [phase-01-verification, phase-05-quality-gate]

# Actuals (#2632) - chars/4 over the realized diff, measured commits via plan ledger (#3968)
actuals:
  tokens: 1617
  tasks: 2
  commits: 2
plan_head_before: 1fcea8890e694de04dc39ff25484f37f446f7cb4
plan_head_after: 69744281f68fee9fdfa27e809f4f0f625af8fc7c

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "Pastor e2e tests create unique follow-ups through pastor-follow-up-form and scope row/hub assertions by per-follow-up testids rather than seeded rows"
    - "scrubPII-safe unique follow-up title (PastorCare lifecycle <timestamp>) so stored row text matches the original title"
    - "hub-timeline scoped locators (page.getByTestId(\"hub-timeline\")) for follow-up status/actions/trail assertions"

key-files:
  created: []
  modified:
    - app/e2e/follow-up-lifecycle.spec.ts

key-decisions:
  - "Pastor group care and hub lifecycle e2e each create a unique follow-up through pastor-follow-up-form and read the id from follow-up-row-{id} inside pastor-follow-ups, avoiding shared demo-store state from seeded rows"
  - "Pastor group care test uses title 'PastorCare lifecycle <timestamp>' instead of 'Pastor lifecycle <timestamp>' because scrubPII's titled-name pattern rewrites the latter to 'Pastor [name]' on storage"
  - "Read-only pastor-timeline is asserted to show the updated Contacted label for the unique title's list item and to contain no follow-up-mark-contacted-{id} testid"
  - "Hub timeline test scopes status/actions/mark-contacted/mark-done/trail locators to hub-timeline and asserts status and trail persist across a /pastor/hub reload"
  - "Existing leader test, care-hub.spec.ts data-testids and message copy remain unchanged"

patterns-established:
  - "Pastor lifecycle e2e uses demo-pastor sign-in -> conditional consent-accept -> pastor-care-page visible before group/hub navigation"
  - "Trail assertions check status word, 'Pastor Demo (Pastor)' display text and a time matching /\\d{1,2}:\\d{2}/ rather than exact ICU punctuation"

requirements-completed: [FOLLOW-01, FOLLOW-02, FOLLOW-03, FOLLOW-04]

# Coverage metadata (#1602) - one entry per shipped deliverable
coverage:
  - id: D1
    description: "Pastor group care Playwright test creates a unique follow-up and drives Open -> Contacted -> Done -> reload -> Open with status labels, valid action buttons, trail entries (status, Pastor Demo (Pastor), formatted time) and read-only pastor-timeline status label without action testids"
    requirement: FOLLOW-01
    verification:
      - kind: e2e
        ref: "app/e2e/follow-up-lifecycle.spec.ts#pastor group care follow-up lifecycle: open -> contacted -> done -> open with status trail"
        status: pass
      - kind: other
        ref: "npm --prefix app run e2e -- e2e/follow-up-lifecycle.spec.ts (2 passed)"
        status: pass
    human_judgment: false
  - id: D2
    description: "Pastor hub Playwright test creates a unique follow-up, finds the same id in hub-timeline, drives Open -> Contacted -> Done with trail entries (status, Pastor Demo (Pastor), time) and asserts status plus 2 trail entries persist after reload"
    requirement: FOLLOW-03
    verification:
      - kind: e2e
        ref: "app/e2e/follow-up-lifecycle.spec.ts#pastor hub follow-up lifecycle: open -> contacted -> done with persisted trail"
        status: pass
      - kind: other
        ref: "npm --prefix app run e2e -- e2e/follow-up-lifecycle.spec.ts e2e/frontend-quality.spec.ts (10 passed)"
        status: pass
    human_judgment: false
  - id: D3
    description: "Existing leader lifecycle test, care-hub.spec.ts data-testids and frontend-quality.spec.ts stay green after the lifecycle spec mutates the shared demo store; lint, typecheck, Vitest and full e2e pass"
    requirement: FOLLOW-04
    verification:
      - kind: e2e
        ref: "npm --prefix app run e2e -- e2e/care-hub.spec.ts (1 passed)"
        status: pass
      - kind: e2e
        ref: "npm --prefix app run e2e (24 passed, 9 skipped hosted/benchmark)"
        status: pass
      - kind: unit
        ref: "npm --prefix app run test (22 files / 143 tests)"
        status: pass
      - kind: other
        ref: "npm --prefix app run lint && npm --prefix app run typecheck"
        status: pass
    human_judgment: false

# Metrics
duration: 2 min
completed: 2026-12-20
status: complete
---

# Phase 1 Plan 7: Pastor Group Care and Hub Follow-Up Lifecycle E2E Summary

**Demo-mode Playwright spec now proves pastor follow-up Open -> Contacted -> Done -> Open transitions, actor/time trail entries, reload persistence and the read-only pastor-timeline status label on both /pastor/care/[groupId] and /pastor/hub**

## Performance

- **Duration:** 2 min (2m 7s)
- **Started:** 2026-12-20T10:38:32Z
- **Completed:** 2026-12-20T10:40:39Z
- **Tasks:** 2
- **Files modified:** 1 (0 created, 1 modified)

## Accomplishments

- Added a pastor group care test to `app/e2e/follow-up-lifecycle.spec.ts` that signs in via `demo-pastor`, accepts consent when present, creates a unique `PastorCare lifecycle <timestamp>` follow-up through `pastor-follow-up-form`, and asserts Open -> Contacted -> Done -> reload -> Open with valid next-step buttons (`Mark contacted`/`Mark done`, `Mark done`/`Reopen`, `Reopen`), zero trail entries before the first transition, trail entries carrying status, `Pastor Demo (Pastor)` and a time matching `/\d{1,2}:\d{2}/`, and two trail entries persisting after reload.
- Asserted the read-only `pastor-timeline` list item containing the unique title shows `Contacted` after the first transition and that `pastor-timeline` contains no `follow-up-mark-contacted-{id}` testid.
- Added a pastor hub test that creates a unique `Hub lifecycle <timestamp>` follow-up, locates the same id inside `hub-timeline` via `follow-up-row-{id}`, drives Open -> Contacted -> Done with `Pastor Demo (Pastor)` trail entries, and asserts status `Done` plus two trail entries persist after reloading `/pastor/hub`.
- Kept the existing leader lifecycle test unchanged and verified `frontend-quality.spec.ts` (10 passed together with the lifecycle spec), `care-hub.spec.ts` (1 passed), lint, typecheck, the full Vitest suite (22 files / 143 tests) and the full Playwright suite (24 passed, 9 skipped hosted/benchmark).

## Task Commits

Each task was committed atomically:

1. **Task 1: Pastor group care lifecycle + read-only timeline label e2e** - `267c9b7` (test)
2. **Task 2: Pastor hub timeline lifecycle + trail persistence e2e** - `6974428` (test)

**Plan metadata:** completed in the plan metadata commit (docs: complete 01-07 plan)

## Files Created/Modified

- `app/e2e/follow-up-lifecycle.spec.ts` - Appended pastor group care and pastor hub lifecycle Playwright tests with unique follow-ups, scoped testid assertions, trail checks and reload persistence

## Decisions Made

- Each new test creates a unique follow-up via the pastor form instead of relying on seeded rows, so shared demo-store state across tests/retries cannot break assertions (T-01-26).
- Used `PastorCare lifecycle <timestamp>` for the pastor group test title because `scrubPII` rewrites `Pastor lifecycle` (titled-name pattern) to `Pastor [name]` before storage; no PII scrubbing code was changed.
- Scoped hub assertions to `hub-timeline` and checked the read-only `pastor-timeline` status label plus absence of per-id action testids, matching the UI-SPEC contract.
- Asserted actor display text `Pastor Demo (Pastor)` only and never staff email or raw actor id (T-01-27).
- No production code, message keys, dependencies or data-testids changed; no packages installed (T-01-SC).

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Prescribed test title was altered by PII scrubbing on storage**
- **Found during:** Task 1 (Pastor group care lifecycle + read-only timeline label e2e)
- **Issue:** The planned title `Pastor lifecycle ${Date.now()}` is rewritten by the existing `scrubPII` titled-name rule (`Pastor <name>`) to `Pastor [name] ${Date.now()}` before storage, so the row locator filtered by the raw title resolved to 0 elements on the first e2e run.
- **Fix:** Changed the test title to `PastorCare lifecycle ${Date.now()}`, which is not matched by the titled-name or full-name patterns and is stored verbatim. Production PII scrubbing was not modified.
- **Files modified:** app/e2e/follow-up-lifecycle.spec.ts
- **Verification:** `npm --prefix app run e2e -- e2e/follow-up-lifecycle.spec.ts` passed 2/2.
- **Committed in:** `267c9b7` (Task 1 commit)

---

**Total deviations:** 1 auto-fixed (1 blocking)
**Impact on plan:** Test data only; no production behavior or invariants changed. The `scrubPII` invariant remains intact and the unique-title pattern still prevents shared-state collisions.

## Issues Encountered

- First Task 1 e2e run failed because the stored follow-up title differed from the raw title after PII scrubbing; resolved by the title adjustment documented above and verified with a passing rerun.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- All three follow-up lifecycle surfaces (leader care timeline, pastor group care card + read-only timeline, pastor hub timeline) are covered by passing demo-mode Playwright tests with reload persistence.
- Plan-level verification is green: targeted e2e (2 passed; 10 passed with frontend-quality; care-hub 1 passed), lint, typecheck, full Vitest (22 files / 143 tests) and full Playwright e2e (24 passed, 9 skipped hosted/benchmark).
- No remaining blockers for phase verification; hosted Supabase migration apply remains the documented manual operator step from plan 01-06.

## Self-Check: PASSED

- Modified key file exists on disk (verified with `[ -f ]`): `app/e2e/follow-up-lifecycle.spec.ts`.
- Task commits `267c9b7` and `6974428` are ancestors of HEAD (verified with `git merge-base --is-ancestor`).
- Plan ledger measured `commits: 2` between `plan_head_before` `1fcea88` and `plan_head_after` `6974428`.
