# Phase 1: Follow-up Status Lifecycle - Context

**Gathered:** 2026-12-20
**Status:** Ready for planning

<domain>
## Phase Boundary

Move a care follow-up through `open → contacted → done` (plus reopen to `open`), recording who made each status change and when, persisted identically in demo (`DemoRepo`) and Supabase (`SupabaseRepo`) runtimes, reflected in the deterministic early-warning engine and follow-up CSV import, and shown in the leader and pastor care views. Includes drafting the `care_evidence.status` check-constraint migration; applying it remains a human gate requiring explicit product-owner approval.

</domain>

<decisions>
## Implementation Decisions

### Status controls
- **D-01:** Show contextual action buttons on leader and pastor follow-up rows, rendering only the valid next steps with the existing `ActionButton` pattern: Open → "Mark contacted" + "Mark done"; Contacted → "Mark done" + "Reopen"; Done → "Reopen". Preserve existing `data-testid`s and add new message keys (e.g. "Mark contacted") to both `app/messages/en.json` and `app/messages/zh-Hant.json` (English text mirrored).

### Trail display
- **D-02:** Show the full status history under each follow-up on all follow-up surfaces: `/leader/care/[groupId]` (care-hub timeline), `/pastor/care/[groupId]` (follow-ups card), and `/pastor/hub` (linked-records timeline). Each entry displays the new status, actor display name + role, and the change time in Hong Kong local time. Legacy rows with no history render without a trail block (no placeholder, no fabricated entries).

### Reopen timestamp semantics
- **D-03:** Reopening a `contacted` or `done` follow-up to `open` clears both `contactedAt` and `completedAt` to `null` so the row reflects its current open state; the append-only trail preserves the history. CSV-imported follow-ups keep `completedAt: null` and no trail entries (no fabricated timestamps).

### Agent's Discretion
- Exact trail markup and Hong Kong date/time format (follow the existing `Asia/Hong_Kong` conventions).
- Follow-up creation is not logged as a trail entry; history starts with the first status transition (legacy rows default to an empty trail).
- Role-label fallback when a staff display name is missing; never show staff email addresses.

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Project and plan
- `.planning/ROADMAP.md` § Phase 1 — phase goal, success criteria, human gate for the migration
- `.planning/REQUIREMENTS.md` § Follow-up Lifecycle — FOLLOW-01..FOLLOW-08 acceptance and v2/out-of-scope boundaries
- `.planning/PROJECT.md` — core value, constraints, key decisions
- `.planning/SPEC.md` §8 Boundaries, §9.1 Follow-up lifecycle, §10 Phase 1 — locked design details (allowed transitions, trail shape `{status, byId, byName, at}`, repo fields `statusHistory`/`contactedAt`/`completedAt`, migration approval rule, engine/CSV rules)
- `AGENTS.md` — privacy/PII/determinism/dual-runtime/i18n invariants and verification commands
- `CLAUDE.md` — repository layout, commands, architecture invariants

### Existing code
- `app/src/lib/care/types.ts` — `FollowUpStatus`, `FollowUpEvidence` (`status`, `completedAt`, `shareWithPastor`)
- `app/src/lib/care/repo.ts` — `CareRepo.updateFollowUp` contract
- `app/src/lib/care/service.ts` — `setFollowUpStatus` (access checks + status update), `createFollowUp`, `displayNameOf`
- `app/src/lib/care/engine.ts` — `overdue_follow_ups` and `openFollowUps` counting
- `app/src/lib/care/connectors.ts` — `parseFollowUps` CSV validation (`open`/`done` today)
- `app/src/lib/care/privacy.ts` — `projectForViewer`, `visibleFollowUps`
- `app/src/lib/data/demo.ts` — `DemoRepo.updateFollowUp`, seeded follow-ups
- `app/src/lib/data/supabase.ts` — `toCareRow`/`toEvidence`/`mutatePayload`/`SupabaseCareRepo.updateFollowUp`
- `app/src/app/leader/care/[groupId]/page.tsx` — leader follow-up rows in care-hub timeline
- `app/src/app/pastor/care/[groupId]/page.tsx` — pastor follow-ups card
- `app/src/app/pastor/hub/page.tsx` — pastor care-hub timeline follow-ups
- `app/src/app/leader/care/actions.ts` — `setFollowUpStatusAction` / `setFollowUpStatusStateAction`
- `app/src/app/pastor/care/actions.ts` — `setHubFollowUpStatusAction` / `setHubFollowUpStatusStateAction`
- `app/src/components/care/action-form.tsx` — `ActionForm` / `ActionButton`
- `app/src/lib/care/__tests__/supabase-repo-parity.test.ts` — repo parity contract tests
- `app/src/lib/care/__tests__/engine.test.ts`, `app/src/lib/care/__tests__/connectors.test.ts`, `app/src/lib/care/__tests__/fixtures.ts`
- `app/src/lib/pilot/preflight.ts` — `REQUIRED_MIGRATIONS` list (update when a new migration is added)

### Schema, migrations and pilot docs
- `app/docs/pilot/care-hub-schema.md` — `care_evidence` schema, RLS and read paths
- `app/supabase/migrations/20261218010000_care_hub.sql` — current `status` check constraint (`open`, `answered`, `done`, `resolved`)
- `app/supabase/migrations/20261218010100_care_hub_rls.sql` — `evidence_for_leader` / `evidence_for_pastor` read RPCs
- `app/supabase/tests/care_hub.sql` — SQL assertions for care hub
- `app/messages/en.json`, `app/messages/zh-Hant.json` — i18n catalogs (key parity tested)
- `app/e2e/care-hub.spec.ts`, `app/playwright.config.ts` — e2e lane and preserved `data-testid`s

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- `ActionButton` and `ActionForm` (`app/src/components/care/action-form.tsx`): single-button staff action with `useActionState`, pending state and inline alert; reuse for status transition buttons.
- UI primitives in `app/src/components/ui/*` (`Button`, `Badge`, `Card`) and type-scale utilities; no `text-xs`/`uppercase`.
- Existing message keys `done`, `open`, `markDone`, `reopen` in the `leaderCare`, `pastorCare` and `hub` namespaces; add new keys in both catalogs.
- `nowIso` / `displayNameOf` helpers in `app/src/lib/care/service.ts`; `projectForViewer` / `visibleFollowUps` in `app/src/lib/care/privacy.ts`.

### Established Patterns
- Server components by default; mutations via `"use server"` actions returning `FormActionState` or `void`, with `*StateAction` wrappers consumed by `ActionButton` via `useActionState` and `revalidatePath` after mutation.
- Access checks in the service layer (`ownedGroup` for leaders, `accessibleGroup` + `shareWithPastor` for pastors) and Zod validation at boundaries.
- `DemoRepo` and `SupabaseRepo` implement `CareRepo` identically; parity tests build SQL row shapes and assert projected output.
- Follow-up CSV import is all-or-nothing with dedupe keys; content is PII-scrubbed.
- i18n without a locale route segment; locale cookie / `Accept-Language`; timezone `Asia/Hong_Kong`.

### Integration Points
- `FollowUpStatus` and `FollowUpEvidence` in `app/src/lib/care/types.ts` (add `contacted`, `contactedAt`, `statusHistory`).
- `CareRepo.updateFollowUp` (`app/src/lib/care/repo.ts`) and both repo implementations plus `toCareRow` / `toEvidence` / `mutatePayload` in `app/src/lib/data/supabase.ts`.
- `setFollowUpStatus` in `app/src/lib/care/service.ts`: allowed transitions, actor capture from `AppUser`, clearing/setting timestamps, append-only trail.
- `app/src/lib/care/engine.ts`: `openFollowUps` includes `open` + `contacted`; `overdue_follow_ups` counts any not-done past-due follow-up; other thresholds unchanged.
- `app/src/lib/care/connectors.ts` `parseFollowUps`: accept/validate `contacted` alongside `open`/`done`.
- Leader/pastor pages and actions listed in canonical refs for contextual buttons and trail rendering.
- New migration in `app/supabase/migrations/` widening the `care_evidence.status` check constraint (draft only; apply only after explicit approval) and `REQUIRED_MIGRATIONS` in `app/src/lib/pilot/preflight.ts`.
- Tests: `engine.test.ts`, `connectors.test.ts`, `supabase-repo-parity.test.ts`, new unit tests for transitions/trail; Playwright e2e in `app/e2e/` (existing `data-testid`s preserved).

</code_context>

<specifics>
## Specific Ideas

- Controls: Open shows `Mark contacted` and `Mark done`; Contacted shows `Mark done` and `Reopen`; Done shows `Reopen`. Reuse `ActionButton` and its existing testid conventions.
- Trail: every status change line shows new status, actor display name + role, and Hong Kong date/time; follow-ups on `/leader/care/[groupId]`, `/pastor/care/[groupId]`, and `/pastor/hub` all carry it.
- Reopen clears `contactedAt` and `completedAt`; history stays in the trail.

</specifics>

<deferred>
## Deferred Ideas

None — discussion stayed within phase scope.
</deferred>

---

*Phase: 1-Follow-up Status Lifecycle*
*Context gathered: 2026-12-20*
