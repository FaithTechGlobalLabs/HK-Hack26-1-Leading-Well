---
phase: 01-follow-up-status-lifecycle
plan: 08
subsystem: care-follow-up-lifecycle
tags: [typescript, nextjs, next-intl, playwright-e2e, care-hub, follow-up, status-history, i18n]

# Dependency graph
requires:
  - phase: 01-follow-up-status-lifecycle
    plan: 01
    provides: "FollowUpStatus/FOLLOW_UP_STATUSES, FollowUpStatusChange, FollowUpEvidence.contactedAt/statusHistory, setFollowUpStatus returning { groupId }"
provides:
  - "FollowUpStatus-typed leader setFollowUpStatusAction, setFollowUpStatusFormAction and setFollowUpStatusStateAction"
  - "Leader group care page contextual controls (Open: Mark contacted + Mark done; Contacted: Mark done + Reopen; Done: Reopen) with status labels and follow-up-row/status/actions/button/trail test ids"
  - "Leader status trail markup with actor role fallback, Hong Kong time via getFormatter().dateTime and hidden block for empty statusHistory"
  - "Mirrored contacted, markContacted, statusHistory and care.staffRole.leader/pastor keys in both message catalogs"
  - "Demo-mode Playwright leader lifecycle spec (open -> contacted -> done -> open with trail and reload persistence)"
  - "frontend-quality timelineBorders assertion excluding only the approved follow-up-trail-* bordered well"
affects: [01-04, 01-07, phase-02-digest, phase-04-triage]

# Actuals (#2632) - chars/4 over the realized diff, measured commits via plan ledger (#3968)
actuals:
  tokens: 4232
  tasks: 2
  commits: 2
plan_head_before: fec5aa74143fa88df7dd8b42530a73f403ce9b8e
plan_head_after: 46864db6751cb9b6b5cfb2e410ca3e6de880cd9d

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "Contextual follow-up ActionButtons rendered only for valid next steps in fixed order inside flex flex-wrap items-start gap-2 wrapper"
    - "Append-only status trail block rendered only when statusHistory is non-empty, with trimmed byName + role-label fallback and Hong Kong formatted getFormatter().dateTime"
    - "Bilingual catalogs mirror English copy for new keys in both en.json and zh-Hant.json"
    - "Playwright lifecycle spec creates a unique follow-up title and scopes row/testid assertions; frontend-quality excludes only the approved trail bordered well"

key-files:
  created:
    - app/e2e/follow-up-lifecycle.spec.ts
  modified:
    - app/src/app/leader/care/actions.ts
    - app/src/app/leader/care/[groupId]/page.tsx
    - app/messages/en.json
    - app/messages/zh-Hant.json
    - app/e2e/frontend-quality.spec.ts

key-decisions:
  - "Leader follow-up rows render only valid next steps in fixed order (Open: Mark contacted, Mark done; Contacted: Mark done, Reopen; Done: Reopen) via ActionButton outline/sm, with no optimistic update or confirmation dialog"
  - "Trail actor renders trimmed byName (role) using care.staffRole labels; blank/missing byName renders role label alone, missing byRole renders name without suffix, neither omits actor; email and raw actor ids never render"
  - "Trail time uses getFormatter().dateTime(new Date(at), { dateStyle: \"medium\", timeStyle: \"short\" }) in the Asia/Hong_Kong request timezone; empty statusHistory renders no trail block"
  - "New leaderHub/pastorCare/hub keys (contacted, markContacted, statusHistory) and care.staffRole.{leader,pastor} mirror English values in zh-Hant; existing open/done/markDone/reopen keys unchanged"
  - "frontend-quality.spec.ts timelineBorders excludes only [data-testid^=\"follow-up-trail-\"] per the user-approved SPEC §8 exception; all other assertions stay intact"

patterns-established:
  - "ActionButton testId passthrough for contextual status controls (follow-up-mark-contacted/done/reopen-{id})"
  - "getFormatter from next-intl/server for locale/timezone-aware timestamps in server components"
  - "Unique follow-up titles + data-testid row lookup in shared-demo-store Playwright specs"

requirements-completed: [FOLLOW-01, FOLLOW-02, FOLLOW-03]

# Coverage metadata (#1602) - one entry per shipped deliverable
coverage:
  - id: D1
    description: "Leader group care page exposes three status labels, valid-next-step contextual ActionButtons with new testids, and FollowUpStatus-typed leader actions"
    requirement: FOLLOW-01
    verification:
      - kind: e2e
        ref: "app/e2e/follow-up-lifecycle.spec.ts#leader follow-up lifecycle: open -> contacted -> done -> open with status trail"
        status: pass
      - kind: other
        ref: "npm --prefix app run typecheck"
        status: pass
      - kind: other
        ref: "npm --prefix app run lint"
        status: pass
      - kind: other
        ref: "npm --prefix app run build"
        status: pass
    human_judgment: false
  - id: D2
    description: "Leader status trail renders under follow-ups only when statusHistory is non-empty, with actor role fallback and Hong Kong formatted time, and survives reload"
    requirement: FOLLOW-03
    verification:
      - kind: e2e
        ref: "app/e2e/follow-up-lifecycle.spec.ts#leader follow-up lifecycle: open -> contacted -> done -> open with status trail (trail entry Contacted, Leader Demo (Leader), time pattern, 2 entries after reload, 3 entries after reopen)"
        status: pass
    human_judgment: true
    rationale: "Automated e2e covers the populated trail, actor string and time pattern; exact markup classes, blank/whitespace-name role fallback and empty-history absence are not directly asserted by an automated UI test and need verifier/UAT confirmation."
  - id: D3
    description: "Mirrored contacted, markContacted, statusHistory and care.staffRole keys in both message catalogs with existing keys unchanged and no banned copy"
    requirement: FOLLOW-03
    verification:
      - kind: unit
        ref: "app/src/__tests__/messages.test.ts#has identical keys in en and zh-Hant"
        status: pass
      - kind: unit
        ref: "app/src/__tests__/messages.test.ts#defines every key used in the source"
        status: pass
      - kind: unit
        ref: "app/src/__tests__/copy.test.ts#keeps messages free of prose dashes, filler and legacy spec headings"
        status: pass
    human_judgment: false
  - id: D4
    description: "Demo-mode leader lifecycle e2e proves Open -> Contacted -> Done -> Open with reload persistence; frontend-quality assertion excludes only the approved follow-up-trail-* bordered well and passes after the lifecycle spec"
    requirement: FOLLOW-02
    verification:
      - kind: e2e
        ref: "npm --prefix app run e2e -- e2e/follow-up-lifecycle.spec.ts e2e/frontend-quality.spec.ts (8 passed, including staff workspaces keep calm surfaces, fewer badges and 13px text)"
        status: pass
      - kind: unit
        ref: "npm --prefix app run test (22 files / 143 tests)"
        status: pass
    human_judgment: false

# Metrics
duration: 2 min
completed: 2026-12-20
status: complete
---

# Phase 1 Plan 8: Leader Lifecycle Controls, Status Trail and E2E Summary

**Leader group care page now renders FollowUpStatus contextual controls and a Hong Kong-time status trail with mirrored i18n, proven by a demo-mode Playwright lifecycle spec and the scoped frontend-quality trail-well exclusion**

## Performance

- **Duration:** 2 min
- **Started:** 2026-12-20T10:28:44Z
- **Completed:** 2026-12-20T10:31:03Z
- **Tasks:** 2
- **Files modified:** 6 (1 created, 5 modified)

## Accomplishments

- Widened `setFollowUpStatusAction`, `setFollowUpStatusFormAction` and `setFollowUpStatusStateAction` in `app/src/app/leader/care/actions.ts` to `FollowUpStatus`, keeping `setFollowUpStatus` → `revalidateGroup(groupId)` wiring.
- Updated `app/src/app/leader/care/[groupId]/page.tsx`: status labels map `open/contacted/done`; the existing single toggle is replaced by a `follow-up-actions-{id}` wrapper rendering only valid next steps in fixed order (Open: Mark contacted, Mark done; Contacted: Mark done, Reopen; Done: Reopen) with `ActionButton` outline/sm and the `follow-up-mark-contacted-{id}` / `follow-up-mark-done-{id}` / `follow-up-reopen-{id}` buttons; follow-up rows carry `follow-up-row-{id}` and `follow-up-status-{id}`.
- Added the `follow-up-trail-{id}` block rendered only when `statusHistory` is non-empty: heading `Status history`, oldest-first `<ol>` with `break-words` entries, status word, actor `{byName} ({role})` with role-label-only fallback for blank/missing name, name-only for missing `byRole`, actor omitted when neither exists, and Hong Kong time via `getFormatter().dateTime(..., { dateStyle: "medium", timeStyle: "short" })`. No email or raw actor id is rendered.
- Added English-mirrored `contacted`, `markContacted`, `statusHistory` keys under `leaderHub`, `pastorCare` and `hub`, plus `care.staffRole.leader` / `care.staffRole.pastor`, to both `app/messages/en.json` and `app/messages/zh-Hant.json`; existing `open`/`done`/`markDone`/`reopen` keys and zh-Hant translations are unchanged.
- Created `app/e2e/follow-up-lifecycle.spec.ts`: creates a unique follow-up, drives Open -> Contacted -> Done -> reload -> Reopen, asserts button sets, status labels, trail entries (status, `Leader Demo (Leader)`, time pattern) and reload persistence.
- Updated `app/e2e/frontend-quality.spec.ts` so `timelineBorders` filters out only elements inside `[data-testid^="follow-up-trail-"]`, leaving every other calm-surface/badge/text-size assertion unchanged.

## Task Commits

Each task was committed atomically:

1. **Task 1: Leader lifecycle UI, contextual controls, status trail and mirrored messages** - `8343f32` (feat)
2. **Task 2: Leader lifecycle Playwright e2e and frontend-quality trail-border assertion** - `46864db` (test)

**Plan metadata:** completed in the plan metadata commit (docs: complete 01-08 plan)

## Files Created/Modified

- `app/src/app/leader/care/actions.ts` - `FollowUpStatus` import and widened status action signatures
- `app/src/app/leader/care/[groupId]/page.tsx` - Status labels, contextual buttons, status trail, `getFormatter` Hong Kong time, new testids
- `app/messages/en.json` - `contacted`, `markContacted`, `statusHistory` keys in three namespaces and `care.staffRole`
- `app/messages/zh-Hant.json` - Same key tree with English values mirrored
- `app/e2e/follow-up-lifecycle.spec.ts` - New demo-mode leader lifecycle and trail Playwright spec
- `app/e2e/frontend-quality.spec.ts` - `timelineBorders` excludes only the approved `follow-up-trail-*` bordered well

## Decisions Made

- Rendered only valid status transitions in the fixed order from CONTEXT D-01 inside a `flex flex-wrap items-start gap-2` wrapper, with no optimistic update, dropdown or confirmation dialog.
- Rendered the trail block only when `statusHistory` is non-empty; actor falls back to the role label alone for blank/missing names, shows name without suffix when `byRole` is missing, and omits the actor segment when neither exists; never renders email or raw actor id.
- Used `getFormatter().dateTime` from `next-intl/server` so trail times render in the request `Asia/Hong_Kong` timezone as `dateStyle: "medium", timeStyle: "short"`.
- Mirrored the English values for the new keys in `zh-Hant.json` per QUAL-01 and left existing keys untouched.
- Updated only the user-approved `frontend-quality.spec.ts` `timelineBorders` expression (SPEC §8 ask-first exception recorded 2026-12-20) to ignore the approved trail well while keeping all other assertions.

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered

None.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- Leader lifecycle UI and trail are in place and verified: typecheck, `messages.test.ts`, `copy.test.ts`, lint and build exit 0; targeted e2e run of `follow-up-lifecycle.spec.ts` + `frontend-quality.spec.ts` passed 8/8; full Vitest suite passed 22 files / 143 tests.
- `01-04` (pastor group care card, shared timeline status label, pastor hub) and `01-07` (pastor/hub e2e) can reuse the same buttons/trail markup, mirrored message keys and `follow-up-*` testid conventions.
- `requirements.ready-ids` reported FOLLOW-01, FOLLOW-02 and FOLLOW-03 blocked by incomplete sibling plans 01-04 and 01-07, so none were marked complete in `REQUIREMENTS.md` yet.
- No packages added; `package.json` and lockfile unchanged. FOLLOW-07 migration remains unapplied per plan 01-06.

## Self-Check: PASSED

- All 6 key files exist on disk (verified with `[ -f ]`): actions.ts, page.tsx, en.json, zh-Hant.json, follow-up-lifecycle.spec.ts, frontend-quality.spec.ts.
- Task commits `8343f32` and `46864db` are ancestors of HEAD (verified with `git merge-base --is-ancestor`).
- Plan ledger measured `commits: 2` between `plan_head_before` `fec5aa7` and `plan_head_after` `46864db`.
