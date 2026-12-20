---
phase: 01-follow-up-status-lifecycle
reviewed: 2026-12-20T12:10:52Z
depth: standard
files_reviewed: 27
files_reviewed_list:
  - app/docs/pilot/onboarding.md
  - app/docs/pilot/staging-verification.md
  - app/e2e/care-hub-hosted.spec.ts
  - app/e2e/follow-up-lifecycle.spec.ts
  - app/e2e/frontend-quality.spec.ts
  - app/messages/en.json
  - app/messages/zh-Hant.json
  - app/src/app/leader/care/[groupId]/page.tsx
  - app/src/app/leader/care/actions.ts
  - app/src/app/pastor/care/[groupId]/page.tsx
  - app/src/app/pastor/care/actions.ts
  - app/src/app/pastor/hub/page.tsx
  - app/src/lib/care/__tests__/connectors.test.ts
  - app/src/lib/care/__tests__/engine.test.ts
  - app/src/lib/care/__tests__/fixtures.ts
  - app/src/lib/care/__tests__/follow-up-status.test.ts
  - app/src/lib/care/__tests__/supabase-repo-parity.test.ts
  - app/src/lib/care/connectors.ts
  - app/src/lib/care/engine.ts
  - app/src/lib/care/repo.ts
  - app/src/lib/care/service.ts
  - app/src/lib/care/types.ts
  - app/src/lib/data/demo.ts
  - app/src/lib/data/supabase.ts
  - app/src/lib/pilot/preflight.ts
  - app/supabase/migrations/20261220000000_care_hub_contacted_status.sql
  - app/supabase/tests/care_hub.sql
findings:
  critical: 0
  warning: 7
  info: 4
  total: 11
  necessity: 0
status: issues_found
---

# Phase 1: Code Review Report

**Reviewed:** 2026-12-20T12:10:52Z
**Depth:** standard
**Files Reviewed:** 27
**Status:** issues_found

## Summary

Reviewed all 27 scoped files for the follow-up status lifecycle: service/engine/connector changes, demo and Supabase persistence, three staff surfaces, server actions, message catalogs, migration, SQL assertions, docs, and tests. Core transition logic (`ALLOWED_NEXT`, access checks, reopen timestamp clearing, legacy-row normalization, CSV validation, engine contacted semantics, and the approval-gated migration ledger) matches the phase contract; no critical authorization, injection, or secret-handling defects were found. Local `npm run typecheck`, `npm run lint`, and targeted Vitest (6 files / 42 tests) pass.

The main risks are demo/hosted parity and privacy-projection bypasses in follow-up counts, non-atomic trail updates, and several UI/error/i18n quality defects. Playwright e2e and hosted/Supabase SQL lanes were not run (no staging credentials); the migration remains unapplied pending product-owner approval. Necessity review was performed; no necessity findings were identified.

## Narrative Findings (AI reviewer)

No structural pre-pass findings were supplied. All findings below come from direct source review.

## Warnings

### WR-01: Pastor hub open-follow-up tile counts private follow-ups in demo mode

**File:** `app/src/lib/care/service.ts:871-873`
**Severity:** Warning
**Issue:** `getHubPageData` projects `timeline` through `projectForViewer` (lines 859-862), but computes `stats.openFollowUps` from raw `evidence`. `DemoRepo.listChurchEvidence` returns every row in the church, including leader follow-ups with `shareWithPastor: false`, while hosted `evidence_for_pastor` only returns shared follow-ups (`app/supabase/migrations/20261218010100_care_hub_rls.sql:211`). The pastor hub tile therefore leaks the existence of private follow-ups in demo mode and disagrees with hosted mode, bypassing the privacy projection invariant.
**Fix:** Derive the stat from the already-projected `timeline`:
```ts
openFollowUps: timeline.filter(
  (p) =>
    p.evidence.kind === "follow_up" &&
    (p.evidence.status === "open" || p.evidence.status === "contacted"),
).length,
```

### WR-02: Pastor-scope analysis counts unshared follow-ups in demo mode

**File:** `app/src/lib/care/engine.ts:183-188` (also lines 222-224)
**Severity:** Warning
**Issue:** `analyzeCare` computes overdue signals and `openFollowUps` over every `follow_up` in `evidence` regardless of `shareWithPastor`. `getPastorCareOverview` and `getPastorGroupCare` (`app/src/lib/care/service.ts:796,825`) pass raw DemoRepo group evidence, which includes leader-private follow-ups, whereas hosted `listGroupEvidence` for a pastor uses `evidence_for_pastor` and excludes unshared follow-ups. A private overdue/contacted follow-up can therefore raise the pastor's demo severity/summary while hosted mode ignores it, breaking the demo/hosted parity constraint and the privacy projection.
**Fix:** Restrict follow-up counting to shared rows when `scope === "pastor"` (or pass projected evidence from the callers):
```ts
const followUps = evidence.filter(
  (e): e is FollowUpEvidence =>
    e.kind === "follow_up" && (scope !== "pastor" || e.shareWithPastor),
);
```
Then use `followUps` for the `overdue` filter and `openFollowUps` count.

### WR-03: Follow-up status updates are a non-atomic read-modify-write and can lose trail entries

**File:** `app/src/lib/care/service.ts:519-545` (also `app/src/lib/data/supabase.ts:256-274`)
**Severity:** Warning
**Issue:** `setFollowUpStatus` reads the whole evidence list, builds `[...statusHistory, newEntry]`, then overwrites `status`, `contactedAt`, `completedAt`, and the entire `statusHistory` array. Two actors (for example leader and pastor on a shared follow-up, or two tabs) can both read the same base history and the second write discards the first actor's entry and transition; in Supabase, `mutatePayload` adds another read-modify-write gap. A stale write can also revert status (for example `done` followed by a stale `contacted` write ends as `contacted`). For an audit trail this is a lost-update/data-loss path.
**Fix:** Add an optimistic concurrency guard to `updateFollowUp` (e.g., pass the expected current status and update with `.eq("status", expectedStatus)` / verify the selected row's status before assigning in `DemoRepo`, rejecting or retrying on mismatch), or append history atomically in a SQL RPC with row locking.

### WR-04: Stale action error survives sibling status transitions

**File:** `app/src/app/leader/care/[groupId]/page.tsx:299-327` (same pattern at `app/src/app/pastor/care/[groupId]/page.tsx:191-219` and `app/src/app/pastor/hub/page.tsx:237-265`)
**Severity:** Warning
**Issue:** The three conditional `ActionButton`s are unkeyed siblings reconciled by slot, and `ActionButton` owns its `useActionState` error state (`app/src/components/care/action-form.tsx:88-99`). If "Mark done" fails, then "Mark contacted" succeeds, the reused "Mark done" button keeps the old error alert under the now-Contacted row. Keying only by target status would still preserve the reused "done" button across the transition.
**Fix:** Remount the action group when the row status changes, e.g. key each `ActionButton` with the current status plus target (`key={`${e.status}-done`}`), or reset `ActionButton` state when its bound action/target changes.

### WR-05: Status transitions drop keyboard focus and are not announced

**File:** `app/src/app/leader/care/[groupId]/page.tsx:299-327` (same pattern at `app/src/app/pastor/care/[groupId]/page.tsx:191-219` and `app/src/app/pastor/hub/page.tsx:237-265`)
**Severity:** Warning
**Issue:** The clicked status button unmounts after revalidation/status change, moving keyboard focus to `<body>`. The status label and trail are not live regions, so keyboard and screen-reader users receive no confirmation that the phase's core action succeeded.
**Fix:** Announce the updated status/trail via a visually hidden `role="status" aria-live="polite"` region (or move focus to the row status label with `tabIndex={-1}` after success), and add a keyboard-driven e2e assertion.

### WR-06: All status action failures collapse to the misleading "check the fields" error

**File:** `app/src/app/leader/care/actions.ts:228-235` (also `app/src/app/pastor/care/actions.ts:152-159`)
**Severity:** Warning
**Issue:** Both state actions catch every error and return `{ ok: false, error: "invalid" }`. `ActionButton` renders `common.formError` ("That did not save. Please check the fields and try again.") for anything other than `"unavailable"` (`app/src/components/care/action-form.tsx:95-99`). Access denials, invalid transitions, and database outages on fieldless status buttons therefore all tell users to check non-existent fields; `common.formErrorUnavailable` is unreachable. Also, `setFollowUpStatus` throws a generic `Error` for invalid transitions while validation failures throw `AccessError`, so the exported non-state form actions (`setFollowUpStatusFormAction` at `app/src/app/leader/care/actions.ts:149-156`, `setHubFollowUpStatusFormAction` at `app/src/app/pastor/care/actions.ts:81-83`) propagate invalid transitions as unhandled server errors if used.
**Fix:** Distinguish validation/access errors from unexpected failures: return `"unavailable"` for unexpected/infrastructure errors (or add a transition-specific error key), and use a typed transition error so actions can map it to `"invalid"`.

### WR-07: zh-Hant follow-up controls and staff roles render English text

**File:** `app/messages/zh-Hant.json:644-646` (also lines 710-712, 827-829, 471-474)
**Severity:** Warning
**Issue:** New keys `contacted`, `markContacted`, `statusHistory`, and `care.staffRole.{leader,pastor}` mirror English values in zh-Hant, so Chinese rows render `Contacted` beside `待處理`/`已完成`/`標記為完成` and trails render `Status history` / `(Leader)` in English. This matches decision D-01's "English text mirrored", but it is a user-facing localization defect for the supported `zh-Hant` locale.
**Fix:** Translate the keys consistently with existing zh-Hant terminology (e.g., `已聯絡` / `標記為已聯絡` / `狀態紀錄`, and existing `組長` / `牧者` terms), or record an explicit contract exception if English mirroring is intentional.

## Info

### IN-01: Follow-up trail markup and status label are duplicated across three pages

**File:** `app/src/app/leader/care/[groupId]/page.tsx:328-357` (also `app/src/app/pastor/care/[groupId]/page.tsx:220-249`, `app/src/app/pastor/hub/page.tsx:266-295`)
**Severity:** Info
**Issue:** The ~30-line trail block and `statusLabel` helper are copy-pasted on all three surfaces; fixes for actor formatting, accessibility, or keys must be applied three times and can drift.
**Fix:** Extract a shared `FollowUpTrail` server component and shared status-label helper; pass the surface translator/namespace label function.

### IN-02: Leader status action revalidates caller-supplied groupId instead of service result

**File:** `app/src/app/leader/care/actions.ts:89-94`
**Severity:** Info
**Issue:** `setFollowUpStatus` now returns the follow-up's real `{ groupId }`, but the leader action ignores it and calls `revalidateGroup(groupId)` with the client-supplied group id. The pastor action uses `result.groupId` (`app/src/app/pastor/care/actions.ts:75-79`). Normal UI always passes the correct id, but a stale/tampered argument revalidates the wrong path.
**Fix:** Destructure the result and revalidate the server-derived id:
```ts
const { groupId: targetGroupId } = await setFollowUpStatus(followUpId, status, user, repo);
revalidateGroup(targetGroupId);
```

### IN-03: Trail entry key can collide for same-status transitions in the same millisecond

**File:** `app/src/app/leader/care/[groupId]/page.tsx:342` (also `app/src/app/pastor/care/[groupId]/page.tsx:234`, `app/src/app/pastor/hub/page.tsx:280`)
**Severity:** Info
**Issue:** `key={`${entry.status}-${entry.at}`}` is not guaranteed unique if two transitions with the same status land on the same `nowIso()` timestamp (e.g., open → contacted → open → contacted within a millisecond in tests or batched actions), causing duplicate React keys.
**Fix:** Include the index or a generated entry id in the key, e.g. `key={`${entry.at}-${entry.status}-${index}`}`.

### IN-04: Migration constraint drop fails open if the constraint name differs

**File:** `app/supabase/migrations/20261220000000_care_hub_contacted_status.sql:3-8`
**Severity:** Info
**Issue:** `drop constraint if exists care_evidence_status_check` silently no-ops if the existing check has a different name, then adds the new constraint; the migration records as applied while the old constraint still rejects `contacted` writes. The name is deterministic for databases built from `20261218010000_care_hub.sql:28` (inline check auto-named `care_evidence_status_check`), and the approval docs require a pre-apply `pg_constraint` check, so the risk is low, but the fail-open `if exists` masks a mismatch.
**Fix:** Drop without `if exists` (so a name mismatch fails the migration) or add a `do $$ ... assert exists (select 1 from pg_constraint where conname = 'care_evidence_status_check') $$;` guard before dropping/re-adding.

---

_Reviewed: 2026-12-20T12:10:52Z_
_Reviewer: the agent (gsd-code-reviewer)_
_Depth: standard_
