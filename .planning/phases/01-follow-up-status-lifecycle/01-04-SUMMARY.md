---
phase: 01-follow-up-status-lifecycle
plan: 04
subsystem: care-follow-up-lifecycle
tags: [typescript, nextjs, next-intl, care-hub, follow-up, status-history, i18n]

# Dependency graph
requires:
  - phase: 01-follow-up-status-lifecycle
    plan: 01
    provides: "FollowUpStatus, setFollowUpStatus returning { groupId }, FollowUpEvidence.statusHistory/contactedAt"
  - phase: 01-follow-up-status-lifecycle
    plan: 08
    provides: "Mirrored contacted/markContacted/statusHistory and care.staffRole keys, per-follow-up data-testid conventions, leader controls/trail markup reference"
provides:
  - "FollowUpStatus-typed pastor setHubFollowUpStatusAction/setHubFollowUpStatusFormAction/setHubFollowUpStatusStateAction with revalidateAll(result.groupId)"
  - "pastor-follow-ups card with contextual lifecycle controls, per-follow-up testids and status trail"
  - "Read-only pastor-timeline follow-up status label mapping to Open/Contacted/Done"
  - "hub-timeline follow-up rows with contextual lifecycle controls, per-follow-up testids and status trail"
affects: [01-07, phase-02-digest, phase-04-triage]

# Actuals (#2632) - chars/4 over the realized diff, measured commits via plan ledger (#3968)
actuals:
  tokens: 2719
  tasks: 2
  commits: 2
  plan_head_before: 291771582a2a047afadd90e403d5477551980748
  plan_head_after: 379f1aa815ba6a9a38000c951050de197416c31f

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "Pastor follow-up status actions typed FollowUpStatus and revalidating the server-derived groupId via revalidateAll(result.groupId)"
    - "Per-page statusLabel helper mapping open/contacted/done to the surface namespace labels"
    - "UI-SPEC-exact contextual ActionButton row and status trail markup reused from the leader surface with getFormatter().dateTime Hong Kong time"

key-files:
  created: []
  modified:
    - app/src/app/pastor/care/actions.ts
    - app/src/app/pastor/care/[groupId]/page.tsx
    - app/src/app/pastor/hub/page.tsx

key-decisions:
  - "Pastor status actions import FollowUpStatus from @/lib/care/types and setHubFollowUpStatusAction calls revalidateAll(result.groupId) from setFollowUpStatus so group pages refresh"
  - "Read-only pastor-timeline only maps the follow-up status label to Open/Contacted/Done; it has no buttons, trail block or per-follow-up testids"
  - "Per-follow-up testids (row/status/actions/mark-contacted/mark-done/reopen/trail) live only inside the actionable pastor-follow-ups card and hub-timeline"
  - "Trail renders only when statusHistory is non-empty, oldest-first, with trimmed byName (role) fallback, role label alone for blank/missing name, omitted actor when both absent, and Hong Kong time via getFormatter().dateTime"

patterns-established:
  - "Pastor contextual buttons reuse setHubFollowUpStatusStateAction.bind(null, e.id, nextStatus) with per-follow-up testIds"
  - "Status trail actor/time rendering shared verbatim across leader, pastor group and hub surfaces"

requirements-completed: [FOLLOW-01, FOLLOW-02, FOLLOW-03]

# Coverage metadata (#1602) - one entry per shipped deliverable
coverage:
  - id: D1
    description: "Pastor follow-up status actions widened to FollowUpStatus and setHubFollowUpStatusAction revalidates with the server-derived groupId"
    requirement: FOLLOW-02
    verification:
      - kind: other
        ref: "npm --prefix app run typecheck"
        status: pass
      - kind: other
        ref: "npm --prefix app run lint"
        status: pass
      - kind: other
        ref: "npm --prefix app run build"
        status: pass
      - kind: unit
        ref: "npm --prefix app run test (22 files / 143 tests)"
        status: pass
    human_judgment: true
    rationale: "Revalidation of /pastor/care/[groupId] and /leader/care/[groupId] after a pastor status change is not asserted by an automated test in this plan; plan 01-07 Playwright spec exercises pastor transitions end to end."
  - id: D2
    description: "Pastor group care page pastor-follow-ups card shows three status labels, contextual next-step buttons with per-follow-up testids and status trail, while read-only pastor-timeline only maps the status label"
    requirement: FOLLOW-01
    verification:
      - kind: other
        ref: "npm --prefix app run typecheck"
        status: pass
      - kind: unit
        ref: "npm --prefix app run test -- src/__tests__/messages.test.ts src/__tests__/copy.test.ts (5 tests)"
        status: pass
      - kind: other
        ref: "npm --prefix app run lint"
        status: pass
      - kind: other
        ref: "npm --prefix app run build"
        status: pass
      - kind: unit
        ref: "npm --prefix app run test (22 files / 143 tests)"
        status: pass
    human_judgment: true
    rationale: "Exact UI-SPEC markup/classes, actor fallback edge cases and the absence of controls/testids in read-only pastor-timeline are not asserted by automated UI tests yet; plan 01-07 Playwright spec and UAT confirm."
  - id: D3
    description: "Pastor hub timeline follow-up rows show three status labels, contextual next-step buttons with per-follow-up testids and the status trail while preserving hub-timeline, hub-page, redacted branch, imports and runs"
    requirement: FOLLOW-03
    verification:
      - kind: other
        ref: "npm --prefix app run typecheck"
        status: pass
      - kind: unit
        ref: "npm --prefix app run test -- src/__tests__/messages.test.ts src/__tests__/copy.test.ts (5 tests)"
        status: pass
      - kind: other
        ref: "npm --prefix app run lint"
        status: pass
      - kind: other
        ref: "npm --prefix app run build"
        status: pass
      - kind: unit
        ref: "npm --prefix app run test (22 files / 143 tests)"
        status: pass
    human_judgment: true
    rationale: "Hub timeline button/trail markup and actor/time rendering await the plan 01-07 Playwright spec and verifier/UAT confirmation."

# Metrics
duration: 1 min
completed: 2026-12-20
status: complete
---

# Phase 1 Plan 4: Pastor Follow-up Lifecycle Controls, Trail and Group Revalidation Summary

**Pastor group care and hub timelines now render FollowUpStatus contextual controls and Hong Kong-time status trails with per-follow-up testids, while pastor status actions revalidate the server-derived groupId**

## Performance

- **Duration:** 1 min
- **Started:** 2026-12-20T10:33:22Z
- **Completed:** 2026-12-20T10:35:20Z
- **Tasks:** 2
- **Files modified:** 3 (0 created, 3 modified)

## Accomplishments

- Widened `setHubFollowUpStatusAction`, `setHubFollowUpStatusFormAction` and `setHubFollowUpStatusStateAction` in `app/src/app/pastor/care/actions.ts` to `FollowUpStatus`; `setHubFollowUpStatusAction` now captures `{ groupId }` from `setFollowUpStatus` and calls `revalidateAll(result.groupId)`, revalidating `/pastor/care/[groupId]` and `/leader/care/[groupId]`.
- Updated `app/src/app/pastor/care/[groupId]/page.tsx`: added `getFormatter` and a `statusLabel` helper; the read-only `pastor-timeline` only maps the follow-up status label to Open/Contacted/Done; the Follow-ups card now carries `data-testid="pastor-follow-ups"` with `follow-up-row-{id}`, `follow-up-status-{id}`, `follow-up-actions-{id}` wrapping contextual `ActionButton`s in fixed order (Open: Mark contacted, Mark done; Contacted: Mark done, Reopen; Done: Reopen) with `follow-up-mark-contacted-{id}` / `follow-up-mark-done-{id}` / `follow-up-reopen-{id}` testids.
- Added the `follow-up-trail-{id}` block rendered only when `statusHistory` is non-empty: heading `Status history`, oldest-first `<ol>` with `break-words` entries, status word, actor `{byName} ({role})` using `care.staffRole` labels with role-only fallback for blank/missing name, name-only for missing `byRole`, actor omitted when neither exists, and Hong Kong time via `getFormatter().dateTime(..., { dateStyle: "medium", timeStyle: "short" })`.
- Updated `app/src/app/pastor/hub/page.tsx` with the same `getFormatter`/`statusLabel` wiring and the same row/status/actions/buttons/trail testids on the `hub-timeline` follow-up rows, leaving `hub-timeline`, `hub-page`, the redacted branch, connectors/import form, manual form and runs table untouched.

## Task Commits

Each task was committed atomically:

1. **Task 1: Pastor group care follow-ups card lifecycle controls + trail and group-accurate revalidation** - `59c7e67` (feat)
2. **Task 2: Pastor hub timeline lifecycle controls + trail with per-follow-up testids** - `379f1aa` (feat)

**Plan metadata:** completed in the plan metadata commit (docs: complete 01-04 plan)

## Files Created/Modified

- `app/src/app/pastor/care/actions.ts` - `FollowUpStatus` import, widened status actions, `revalidateAll(result.groupId)`
- `app/src/app/pastor/care/[groupId]/page.tsx` - `pastor-follow-ups` card, status labels, contextual buttons, status trail, read-only `pastor-timeline` label mapping, `getFormatter` Hong Kong time
- `app/src/app/pastor/hub/page.tsx` - `hub-timeline` status labels, contextual buttons, status trail and per-follow-up testids with `getFormatter` Hong Kong time

## Decisions Made

- Followed the approved UI-SPEC and leader surface markup for labels, button order, wrapper classes, trail classes and testids exactly; revalidation uses the groupId returned by the service, never a client-supplied group.
- Kept `pastor-timeline` read-only: only its follow-up status label changed, with no buttons, trail block or per-follow-up testids.
- Did not add new message keys or touch `messages/*.json`; reused the existing `pastorCare`/`hub`/`care.staffRole` keys from plan 01-08.

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered

None.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- Pastor group care and hub lifecycle UI/trail are in place and verified: typecheck, `messages.test.ts`, `copy.test.ts`, lint and build exit 0; full Vitest suite 22 files / 143 tests passed.
- `01-07` (pastor/hub Playwright e2e) can drive the new `follow-up-*` testids and `pastor-follow-ups` card; `requirements.ready-ids` decides whether FOLLOW-01/02/03 stay blocked by incomplete sibling plans.
- No packages added; `package.json` and lockfile unchanged. FOLLOW-07 migration remains unapplied per plan 01-06.

## Self-Check: PASSED

- All 3 key files exist on disk (verified with `[ -f ]`): `app/src/app/pastor/care/actions.ts`, `app/src/app/pastor/care/[groupId]/page.tsx`, `app/src/app/pastor/hub/page.tsx`.
- Task commits `59c7e67` and `379f1aa` are ancestors of HEAD (verified with `git merge-base --is-ancestor`).
- Plan ledger measured `commits: 2` between `plan_head_before` `2917715` and `plan_head_after` `379f1aa`.
