---
gsd_state_version: "1.0"
current_phase: 01
current_phase_name: Follow-up Status Lifecycle
status: verifying
stopped_at: Phase 2 UI-SPEC approved
last_updated: "2026-12-21T05:04:06.506Z"
last_activity: 2026-12-20
last_activity_desc: Phase 01 execution started
state_head: 8bbf370c502739a15ae3c2c9ea944b5a85784943
progress:
  total_phases: 5
  completed_phases: 0
  total_plans: 8
  completed_plans: 8
  percent: 0
---

# Project State

## Project Reference

See: .planning/PROJECT.md (updated 2026-12-20)

**Core value:** Leaders and pastors act on flagged care needs within 48 hours — turning scattered signals into a clear next action for the right person.
**Current focus:** Phase 01 — Follow-up Status Lifecycle

## Current Position

Phase: 01 (Follow-up Status Lifecycle) — EXECUTING
Plan: 8 of 8
Status: Phase complete — ready for verification
Last activity: 2026-12-20 — Phase 01 execution started

Progress: [░░░░░░░░░░] 0%
## Performance Metrics

**Velocity:**
- Total plans completed: 0
- Average duration: 0 min
- Total execution time: 0.0 hours

**By Phase:**

| Phase | Plans | Total | Avg/Plan |
|-------|-------|-------|----------|
| - | - | - | - |

**Recent Trend:**
- Last 5 plans: -
- Trend: Stable

*Updated after each plan completion*
**Per-Plan Metrics:**

| Plan | Duration | Tasks | Files |
|------|----------|-------|-------|
| Phase 01 P01 | 6 min | 2 tasks | 8 files |
| Phase 01 P05 | 0 min | 2 tasks | 6 files |
| Phase 01 P02 | 0 min | 2 tasks | 5 files |
| Phase 01 P03 | 4 min | 2 tasks | 2 files |
| Phase 01 P06 | 0 min | 1 tasks | 0 files |
| Phase 01 P08 | 2 min | 2 tasks | 6 files |
| Phase 01 P04 | 1 min | 2 tasks | 3 files |
| Phase 01 P07 | 2 min | 2 tasks | 1 files |

## Accumulated Context

### Decisions

Decisions are logged in PROJECT.md Key Decisions table.
Recent decisions affecting current work:
- [Roadmap]: Follow-up status lifecycle ships first (Phase 1) because the weekly digest and pastor triage read `contacted` status and actor trail.
- [Phase 1]: Widening `care_evidence.status` for `contacted` (FOLLOW-07) requires explicit product-owner approval before the migration is applied.
- [Phase 01]: Follow-up statusHistory captures byId=user.id, byName=user.display_name?.trim() || null (never email), byRole=user.role and server at timestamp; reopen clears contactedAt/completedAt while keeping trail.
- [Phase 01]: SupabaseCareRepo persists contactedAt/statusHistory only in the care_evidence payload JSON; row columns stay status and completed_at (no contacted_at column), with toEvidence defaulting legacy rows to null/[].
- [Phase 01]: FOLLOW-07 migration kept draft-only; nothing applied, product-owner approval gate is plan 01-06; hosted contacted writes remain rejected until applied
- [Phase 01]: Constraint name care_evidence_status_check remains a flagged assumption to confirm via pg_constraint before any apply; no row backfill
- [Phase 01]: SQL assertions in care_hub.sql are static-only here and run with psql on staging after approval and apply; reset role added before service-role seed insert
- [Phase 01]: Engine treats contacted as not-done only in overdue filter and openFollowUps count; thresholds, signal ordering and level logic unchanged
- [Phase 01]: getHubPageData stats.openFollowUps uses same open-or-contacted predicate as the engine
- [Phase 01]: CSV parseFollowUps trims status, defaults blank to open, validates against FOLLOW_UP_STATUSES and rejects unknown values with invalid_enum
- [Phase 01]: CSV imported contacted rows set contactedAt null, completedAt null and statusHistory [] with unchanged dedupe keys
- [Phase 01]: Idempotency test calls demo.updateFollowUp twice with the identical FollowUpStatusUpdate built from the post-transition snapshot; repository appends nothing to statusHistory
- [Phase 01]: Supabase write parity mocks ../../supabase/admin with a stateful fake; production code and the admin env guard stay unchanged
- [Phase 01]: Legacy follow-up read parity normalizes only id/createdAt/consentVersion and requires contactedAt null, statusHistory [] and full projection match with DemoRepo defaults
- [Phase 01]: Shared-ID gate keeps FOLLOW-03 and FOLLOW-04 blocked until sibling plans complete; only FOLLOW-08 marked complete by plan 01-03
- [Phase 01]: Product owner selected approve-apply for FOLLOW-07 migration 20261220000000: apply to hosted Supabase on staging first, out-of-band, after the pre-apply pg_constraint check confirms care_evidence_status_check
- [Phase 01]: FOLLOW-07 migration remains unapplied: no SQL, supabase db push or psql was executed and no applied-state claim recorded; credentialed operator must complete the manual apply sequence (pg_constraint check, supabase db push on staging, psql -f supabase/tests/care_hub.sql, npm run pilot:preflight)
- [Phase 01]: Leader follow-up rows render only valid next steps in fixed order (Open: Mark contacted, Mark done; Contacted: Mark done, Reopen; Done: Reopen) via ActionButton outline/sm, with no optimistic update or confirmation dialog
- [Phase 01]: Trail actor renders trimmed byName (role) using care.staffRole labels; blank/missing byName renders role label alone, missing byRole renders name without suffix, neither omits actor; email and raw actor ids never render
- [Phase 01]: Trail time uses getFormatter().dateTime(dateStyle medium, timeStyle short) in Asia/Hong_Kong; empty statusHistory renders no trail block
- [Phase 01]: New leaderHub/pastorCare/hub keys (contacted, markContacted, statusHistory) and care.staffRole.{leader,pastor} mirror English in zh-Hant; existing open/done/markDone/reopen keys unchanged
- [Phase 01]: frontend-quality timelineBorders excludes only [data-testid^="follow-up-trail-"] per user-approved SPEC §8 exception; lifecycle e2e leaves trail present and assertion stays 0
- [Phase 01]: Pastor status actions use FollowUpStatus and setHubFollowUpStatusAction revalidates revalidateAll(result.groupId) from setFollowUpStatus so group pages refresh
- [Phase 01]: Read-only pastor-timeline only maps follow-up status labels to Open/Contacted/Done; per-follow-up testids, buttons and trail live only in pastor-follow-ups and hub-timeline
- [Phase 01]: Pastor trail markup/classes, actor role fallback and Hong Kong getFormatter time match the leader surface; empty statusHistory renders no trail block
- [Phase 01]: Pastor group care and hub lifecycle e2e create unique follow-ups through pastor-follow-up-form and scope row/hub assertions by per-follow-up testids, with a scrubPII-safe title (PastorCare lifecycle) so stored row text matches
- [Phase 01]: Read-only pastor-timeline e2e asserts the updated Contacted label and absence of per-id action testids; hub timeline assertions are scoped to hub-timeline with reload persistence

### Pending Todos

None yet.
### Blockers/Concerns

- Phase 1: `care_evidence.status` migration approval is a human gate; do not apply the SQL without explicit product-owner approval — escalate if approval stalls.
- Phase 5: Hosted Supabase verification needs staging credentials not present in this environment; parity is covered by contract tests (`supabase-repo-parity`) and the migration is applied only on approval.

## Deferred Items

Items acknowledged and deferred at milestone close, most recent first:

| Category | Item | Status | Deferred At | Milestone |
|----------|------|--------|-------------|-----------|
| *(none)* | | | | |
## Session Continuity

Last session: 2026-12-21T05:04:06.472Z
Stopped at: Phase 2 UI-SPEC approved
Resume file: /Users/yellow-fever/Project Folders/Christian Explore and Development /HK-Hack26-1-Leading-Well/.planning/phases/02-weekly-leader-action-list/02-UI-SPEC.md

## Session Status 2026-12-25

Replanned and executed the production-ready English-church demo MVP on branch `New-Milestone`:

- Phase 2a demo guard and one-command demo: `c87d9b7`, `af71da4`
- Phase 2b connectors and local MCP server: `b86b41c`, `8118b5e`
- Phase 3 weekly leader action list: `9a6fa2d`
- Phase 4 copyable weekly digest summary: `e1f13ae`
- Phase 5 pastor ranked attention queue: `d40a79a`
- Phase 6 leader wellbeing and growth insights: `bfe91a6`, `2ece696`

Verification at this head: `npm test` (37 files, 268 tests), `npm run typecheck`, `npm run lint`, `npx next build --webpack` pass. Playwright e2e specs are written but must run outside the port-binding sandbox. Hosted verification and the FOLLOW-07 migration gate remain open.
