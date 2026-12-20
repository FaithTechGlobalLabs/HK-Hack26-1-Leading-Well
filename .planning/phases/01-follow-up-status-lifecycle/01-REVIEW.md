---
phase: 01-follow-up-status-lifecycle
reviewed: 2026-12-20T12:10:22Z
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
  warning: 5
  info: 2
  total: 7
  necessity: 0
status: issues_found
---

# Phase 01: Code Review Report

**Reviewed:** 2026-12-20T12:10:22Z
**Depth:** standard
**Files Reviewed:** 27
**Status:** issues_found

## Summary

Reviewed the 27 files for the follow-up status lifecycle phase (contacted state, append-only status trail, contextual controls, engine/connector semantics, migration/ledger sync, and tests). `npm test` (143 tests), `npm run typecheck`, and `npm run lint` pass.

The data-layer contract is consistent across `DemoRepo` and `SupabaseCareRepo`, legacy rows are normalized on read, `contacted` is counted as not-done in the engine and hub tile, CSV validation reuses `FOLLOW_UP_STATUSES`, and authorization checks reject non-owner leaders, unshared/other-church pastor actions, and non-staff roles. No critical (security/crash/data-destruction) issues were found.

The main weaknesses are user-facing: the new zh-Hant copy is still English, the conditional status buttons can retain a stale error alert, all status-action failures collapse to field-oriented "check the fields" copy, keyboard focus/announcements are lost after a transition, and the Supabase status update is a non-atomic read-modify-write that can drop a concurrent trail entry. Two smaller quality items cover duplicated trail markup and migration hardening.

## Narrative Findings (AI reviewer)

### Warnings

#### WR-01: New follow-up controls and trail labels are left in English in zh-Hant

**File:** `app/messages/zh-Hant.json:471-474`, `app/messages/zh-Hant.json:644-646`, `app/messages/zh-Hant.json:710-712`, `app/messages/zh-Hant.json:827-829`
**Issue:** The new keys `care.staffRole.leader/pastor`, and `contacted`, `markContacted`, `statusHistory` under `leaderHub`, `pastorCare`, and `hub` exist in both catalogs (key parity passes), but the zh-Hant values are copied verbatim from English. A zh-Hant follow-up row therefore renders `Contacted` / `Mark contacted` next to translated `待處理` / `標記為完成` / `重新開啟`, and the trail renders `Status history` and `Leader Demo (Leader)`. This violates the project i18n convention that new UI strings are localized in both catalogs; `src/__tests__/messages.test.ts` only checks key parity so it does not catch this. The phase UI-SPEC/QUAL-01 currently says to mirror English into zh-Hant, so this needs either a translation or an explicit, recorded exception.
**Fix:** Translate the 11 new zh-Hant values using existing terminology, for example:
```json
"staffRole": { "leader": "組長", "pastor": "牧者" },
"contacted": "已聯絡",
"markContacted": "標記為已聯絡",
"statusHistory": "狀態紀錄"
```
and update QUAL-01/UI-SPEC wording if translation (rather than mirroring) is approved.

#### WR-02: Unkeyed conditional status buttons retain stale error state after a sibling transition

**File:** `app/src/app/leader/care/[groupId]/page.tsx:300-326`, `app/src/app/pastor/care/[groupId]/page.tsx:192-218`, `app/src/app/pastor/hub/page.tsx:238-264`, `app/src/components/care/action-form.tsx:88-99`
**Issue:** `ActionButton` owns its own `useActionState` state, while the three conditional buttons are rendered in fixed, unkeyed JSX slots (slot 0: contacted, slot 1: done, slot 2: open). React reconciles surviving slots by position, so state leaks across statuses. Example: on an Open row, "Mark done" fails and renders an inline `role="alert"`; the user then clicks "Mark contacted", which succeeds. The row is now Contacted, but slot 1 is still the same `ActionButton` instance for "Mark done" with its old `state.error`, so the stale failure alert stays visible under a button that was never clicked in the new state. The same happens on Contacted → Done for a failed Reopen alert in slot 2.
**Fix:** Key each transition button by follow-up and target status (or render the button list from an array keyed by target status), and/or add a reset when the bound `action` changes in `ActionButton`. Add a test that fails "Mark done", then succeeds "Mark contacted", and asserts no stale alert remains.

#### WR-03: Status-action failures all collapse to `invalid` and show field-oriented error copy

**File:** `app/src/lib/care/service.ts:530`, `app/src/app/leader/care/actions.ts:228-235`, `app/src/app/pastor/care/actions.ts:152-159`, `app/src/components/care/action-form.tsx:95-99`, `app/messages/en.json:25-26`
**Issue:** `setFollowUpStatus` throws a bare `Error("Invalid follow-up transition")` for invalid transitions while all other rejections throw `AccessError`. Both `setFollowUpStatusStateAction` and `setHubFollowUpStatusStateAction` catch every error and return `{ ok: false, error: "invalid" }`, so DB outages, auth failures, and stale-transition conflicts all render `common.formError` ("That did not save. Please check the fields and try again.") on a fieldless button, and `common.formErrorUnavailable` is unreachable. The exported non-state form actions (`setFollowUpStatusFormAction` at `app/src/app/leader/care/actions.ts:149-156`, `setHubFollowUpStatusFormAction` at `app/src/app/pastor/care/actions.ts:81-83`) also do not catch, so an invalid transition propagates as an unhandled server error if those wrappers are ever used.
**Fix:** Use a typed error (e.g., `AccessError` or a dedicated `InvalidTransitionError`) for transition rejection, map unexpected failures to `error: "unavailable"` in the state actions, and give `ActionButton` a neutral fieldless error string (or dedicated code) instead of the "check the fields" copy. Add tests for both the invalid-transition and unexpected-failure paths.

#### WR-04: Keyboard focus is dropped and the transition is not announced after a status change

**File:** `app/src/app/leader/care/[groupId]/page.tsx:283-326`, `app/src/app/pastor/care/[groupId]/page.tsx:186-218`, `app/src/app/pastor/hub/page.tsx:221-264`
**Issue:** The clicked `ActionButton` is conditionally mounted only for its source status. After revalidation the button unmounts, dropping keyboard focus to `<body>`, and neither the status span nor the new trail entry is an `aria-live` region or focus target. Keyboard and screen-reader users lose their place and get no confirmation that the phase's core action succeeded, and the new trail has no focusable/announced summary. This conflicts with the project's accessibility conventions (`role="alert"`/`role="status"` announcements, visible focus behavior).
**Fix:** Add a polite live announcement for the row status/trail (e.g., `aria-live="polite"` on the status label or a visually hidden status announcer populated after the action), and/or move focus to the row's status label (`tabIndex={-1}`) after a successful transition via a small client wrapper. Add a keyboard-driven Playwright assertion.

#### WR-05: Follow-up status updates use a non-atomic read-modify-write and can lose concurrent trail entries

**File:** `app/src/lib/care/service.ts:519-545`, `app/src/lib/data/supabase.ts:256-274`
**Issue:** `setFollowUpStatus` reads a snapshot via `listChurchEvidence`, validates `ALLOWED_NEXT` and builds the next `statusHistory` array in memory, then writes the whole array. `SupabaseCareRepo.updateFollowUp` → `mutatePayload` re-reads the current payload but overwrites `payload.statusHistory` wholesale with the caller's stale array, and the update is conditioned only on `id`. If a leader and a pastor (or two tabs) act on the same follow-up concurrently from the same snapshot, both pass `ALLOWED_NEXT`; whichever writes last drops the other's status entry and can leave the final status inconsistent (for example, `done` followed by a stale `contacted` write ends as `contacted`). This breaks the append-only audit-trail guarantee for shared follow-ups.
**Fix:** Make the update optimistic/atomic: condition the write on the expected current status (e.g., `.update(...).eq("id", id).eq("status", oldStatus).select("id")` and treat zero rows as a conflict) or add a transactional RPC that appends one history entry and updates timestamps server-side. Return a conflict/error and re-read on mismatch, and add a test that simulates a stale snapshot.

### Info

#### IN-01: Status label and trail markup are duplicated across three pages

**File:** `app/src/app/leader/care/[groupId]/page.tsx:54-58` and `:328-357`; `app/src/app/pastor/care/[groupId]/page.tsx:38-42` and `:220-249`; `app/src/app/pastor/hub/page.tsx:29-33` and `:266-295`
**Issue:** The `statusLabel` helper, actor/role string construction, and the ~30-line trail block are copy-pasted across the leader group care page, the pastor group care page, and the hub timeline. Any fix to the trail (accessibility, keys, copy, formatting) must be applied three times and has already produced three near-identical blocks.
**Fix:** Extract a shared server component such as `FollowUpTrail` (taking `statusHistory`, using `getTranslations("care")`/`getFormatter()` internally) and a shared `followUpStatusLabel` helper, then render both from all three pages.

#### IN-02: Migration silently succeeds if the status constraint has an unexpected name

**File:** `app/supabase/migrations/20261220000000_care_hub_contacted_status.sql:3-8`
**Issue:** The migration uses `drop constraint if exists care_evidence_status_check` followed by `add constraint care_evidence_status_check`. If the existing check constraint has a different name, the drop silently no-ops, the add creates a second check constraint, and the old constraint still rejects `status = 'contacted'` while the migration reports success. The docs require the operator to confirm the constraint name with a `pg_constraint` query before applying, and the PostgreSQL default name for this inline column check is indeed `care_evidence_status_check`, but the migration itself does not enforce the assumption.
**Fix:** Make the migration self-verifying: either drop the constraint without `if exists` after the manual verification, or wrap the change in a `DO` block that looks up the check constraint(s) on `care_evidence.status` in `pg_constraint`, raises if the expected constraint is absent, and then recreates it.

---

_Reviewed: 2026-12-20T12:10:22Z_
_Reviewer: the agent (gsd-code-reviewer)_
_Depth: standard_
