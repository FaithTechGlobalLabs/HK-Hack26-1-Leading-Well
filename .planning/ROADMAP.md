# Roadmap: Leading Well

## Overview

This milestone deepens the existing Leading Well care hub in `app/` from a member care link, leader group view, pastor overview and CSV hub into a closed follow-up loop: a follow-up status lifecycle (`open → contacted → done`, with actor/timestamp trail), a weekly leader action list with a copyable plain-text summary, and a ranked pastor attention queue with deterministic one-line reasons. Every phase is a vertical slice through the existing `service.ts` → `CareRepo` → `privacy.ts`/`engine.ts` layering, works in both offline demo mode (`DemoRepo` + mock AI) and Supabase mode, and keeps the 48-hour contact success metric and privacy invariants intact.

**Human gate:** Widening `care_evidence.status` to allow `contacted` (FOLLOW-07, Phase 1) is a database migration and requires explicit product-owner approval before it is applied.

## Replan 2026-12-25: production-ready English-church demo MVP

After grilling with the product owner the sequence was widened to seven phases. The original phase details below remain as the record for the Care Hub Depth milestone; the new numbering maps as shown.

| New # | Phase | Status |
|---|---|---|
| 1 | Follow-up Status Lifecycle (original Phase 1) | Built; verification and hosted migration gate still open |
| 2 | Demo Hardening + Onboarding Connectors (Connector/MCP) | Built: runtime guard, one-command demo, Google/Typeform/Rock RMS sample connectors, local stdio MCP server |
| 3 | Weekly Leader Action List (original Phase 2) | Built |
| 4 | Copyable Weekly Digest Summary (original Phase 3) | Built |
| 5 | Leadership-care Attention Queue (original Phase 4 widened) | Built: ranked queue plus open leader support requests, single-fetch overview |
| 6 | Leader Wellbeing & Growth Insights | Built: CBI-6 verbatim, opt-in consent, default-private sharing, 3-wave trend, floor-5 aggregates, growth pulse, founder view and de-identified partner CSV |
| 7 | Demo-ready Quality Gate | Unit, typecheck, lint and webpack build pass; Playwright suite pending a run outside the sandbox |

Out of scope until hosting with real data: hosted OAuth connectors, partner logins, CI, monitoring, backups, rate limiting, session-refresh middleware, security headers, PII scrubber expansion, CSV formula-injection fix, full zh-Hant translation, billing, giving.

## Phases

**Phase Numbering:**
- Integer phases (1, 2, 3): Planned milestone work
- Decimal phases (2.1, 2.2): Urgent insertions (marked with INSERTED)

Decimal phases appear between their surrounding integers in numeric order.

- [ ] **Phase 1: Follow-up Status Lifecycle** - `open → contacted → done` (+ reopen) with actor/timestamp trail, repo parity, engine semantics, CSV import and the approved status migration
- [ ] **Phase 2: Weekly Leader Action List** - Per-group weekly action list on `/leader` using the Hong Kong Monday-to-Monday window, with links and cross-role revalidation
- [ ] **Phase 3: Copyable Weekly Digest Summary** - One-button copy of a privacy-safe plain-text weekly digest with clipboard fallback and accessible confirmation
- [ ] **Phase 4: Pastor Ranked Attention Queue** - Deterministic ranked queue of groups and open/contacted shared follow-ups on `/pastor/care`, with single-fetch overview loading
- [ ] **Phase 5: Quality Gate & Cross-Runtime Verification** - i18n key parity, privacy/unit/e2e suites, dependency check and demo/Supabase parity verification

## Phase Details

### Phase 1: Follow-up Status Lifecycle
**Goal**: Leaders and pastors can move a follow-up through `open → contacted → done` (and reopen it) with every change recording who and when, persisted across demo and Supabase runtimes and reflected in engine counts and CSV import. (Human gate: the `care_evidence.status` constraint migration for `contacted` — FOLLOW-07 — requires explicit product-owner approval before applying.)
**Mode:** mvp
**Depends on**: Nothing (first phase)
**Requirements**: FOLLOW-01, FOLLOW-02, FOLLOW-03, FOLLOW-04, FOLLOW-05, FOLLOW-06, FOLLOW-07, FOLLOW-08
**Success Criteria** (what must be TRUE):
  1. A leader on `/leader/care/[groupId]` can move a group follow-up `open → contacted → done`, and a pastor on `/pastor/care/[groupId]` can do the same for shared follow-ups; both can reopen a `contacted` or `done` follow-up back to `open`.
  2. Every status change shows who changed it (actor id plus display name/role) and when on the follow-up in leader and pastor views, and legacy rows without a trail render gracefully.
  3. `DemoRepo` and `SupabaseRepo` persist status, actor/timestamp trail, and `contactedAt`/`completedAt` identically under the `CareRepo` contract with parity tests; invalid roles, unauthorized groups and invalid transitions are rejected server-side.
  4. The deterministic engine counts `contacted` as not done (`openFollowUps` includes `open` + `contacted`; any not-done past-due follow-up counts toward `overdue_follow_ups`) with all other thresholds and signals unchanged, and follow-up CSV import accepts and validates `open`, `contacted`, `done` with all-or-nothing validation and idempotent dedupe.
  5. A Supabase migration widens the `care_evidence.status` check constraint to allow `contacted`; it is applied only after explicit product-owner approval, and no timestamps are fabricated for legacy rows.
**Plans**: 8/8 plans executed
Plans:
**Wave 1**
- [x] 01-01-PLAN.md — Status contract, transition/trail service, Demo/Supabase mapping, connector/fixture updates and service tests
- [x] 01-05-PLAN.md — Draft FOLLOW-07 migration, ledger sync, SQL assertions (not applied)

**Wave 2** *(blocked on Wave 1 completion)*
- [x] 01-02-PLAN.md — Engine not-done semantics for contacted + follow-up CSV status validation
- [x] 01-03-PLAN.md — Demo/Supabase parity tests, legacy rows, rejection and idempotency edge tests
- [x] 01-06-PLAN.md — Product-owner approval gate for applying the FOLLOW-07 migration
- [x] 01-08-PLAN.md — Leader lifecycle UI, mirrored messages, leader e2e and frontend-quality trail-border assertion

**Wave 3** *(blocked on Wave 2 completion)*
- [x] 01-04-PLAN.md — Pastor group care card + read-only timeline label + pastor hub lifecycle controls and trail

**Wave 4** *(blocked on Wave 3 completion)*
- [x] 01-07-PLAN.md — Pastor group care and hub Playwright e2e lifecycle/trail coverage

**UI hint**: yes

### Phase 2: Weekly Leader Action List
**Goal**: A leader opening `/leader` sees a weekly action list for each of their groups covering the current Hong Kong Monday-to-Monday week, built only from projected evidence and deterministic analysis.
**Mode:** mvp
**Depends on**: Phase 1
**Requirements**: DIGEST-01, DIGEST-02, DIGEST-03, DIGEST-06
**Success Criteria** (what must be TRUE):
  1. `/leader` shows a weekly action list for each of the leader's groups for the current Hong Kong Monday 00:00 → next Monday 00:00 window, with an empty state when nothing needs action.
  2. Each group's list includes visible open/contacted follow-ups that are due or overdue, open support requests, and active group warning signals from projected evidence and analysis.
  3. Each item states what needs action (follow-up title/status/due date, support request, or localized signal) and links to `/leader/care/[groupId]`; redacted/anonymous member details never appear.
  4. Status changes or new action items from leader or pastor flows appear in the `/leader` digest on next render.
**Plans:** 2 plans
Plans:
**Wave 1**
- [ ] 02-01-PLAN.md — Weekly action list builder, service read model, server component, /leader wiring, message keys, unit tests and seeded e2e

**Wave 2** *(blocked on Wave 1 completion)*
- [ ] 02-02-PLAN.md — Weekly digest rendering rules and leader/pastor revalidation Playwright e2e

**UI hint**: yes

### Phase 3: Copyable Weekly Digest Summary
**Goal**: A leader can copy the weekly digest as a shareable, privacy-safe English plain-text summary from `/leader`, with an accessible success confirmation and a fallback if clipboard access fails.
**Mode:** mvp
**Depends on**: Phase 2
**Requirements**: DIGEST-04, DIGEST-05
**Success Criteria** (what must be TRUE):
  1. One action copies the leader's weekly digest as a plain-text summary; success is confirmed accessibly (`aria-live`), and if the Clipboard API fails a fallback exposes selectable text.
  2. The copied text is English, includes group name(s), the week range, and action items consistent with the on-screen digest.
  3. The copied text contains no hidden member note bodies, prayer text, or redacted details.
**Plans**: TBD
**UI hint**: yes

### Phase 4: Pastor Ranked Attention Queue
**Goal**: A pastor opening `/pastor/care` sees a deterministic ranked attention queue of groups and open/contacted shared follow-ups across the church, each with a one-line reason and link, while the overview loads church evidence once per request.
**Mode:** mvp
**Depends on**: Phase 1
**Requirements**: TRIAGE-01, TRIAGE-02, TRIAGE-03, TRIAGE-04, TRIAGE-05
**Success Criteria** (what must be TRUE):
  1. `/pastor/care` shows a ranked attention queue containing groups and open/contacted follow-ups across the pastor's church; each item links to `/pastor/care/[groupId]`, and existing overview tiles, group briefs, support requests, prayers and `data-testid` attributes remain intact.
  2. Each queue item displays a one-line deterministic reason derived from existing `CareAnalysis` signals/stats and follow-up state; no AI-generated ranking or reasons are used.
  3. Ordering is deterministic: severity band first (crisis > concern > watch > ok), then tie-breakers (crisis flag count, open support requests, overdue follow-up count, oldest overdue days, group name A–Z); follow-up items inherit their group's severity and rank overdue urgency within it.
  4. The queue includes only shared follow-ups and respects cohort suppression (`MIN_COHORT = 3`) and privacy projection rules; no unshared or redacted details appear.
  5. `getPastorCareOverview` loads church evidence once per request and groups it by `groupId` (no per-group church-wide RPC calls) while preserving existing overview data.
**Plans**: TBD
**UI hint**: yes

### Phase 5: Quality Gate & Cross-Runtime Verification
**Goal**: Prove the milestone ships safely: every new behavior is covered by unit, privacy and Playwright e2e tests, both message catalogs stay key-identical, offline demo mode works end-to-end for all three features, and `DemoRepo`/`SupabaseRepo` parity passes with no new runtime dependencies.
**Mode:** mvp
**Depends on**: Phase 3, Phase 4
**Requirements**: QUAL-01, QUAL-02, QUAL-03, QUAL-04, QUAL-05, QUAL-06
**Success Criteria** (what must be TRUE):
  1. From `app/`, `npm test`, `npm run typecheck`, `npm run lint`, `npm run build`, and `npm run e2e` all pass; Playwright e2e covers follow-up status transitions and actor/timestamp trail for leader and pastor, the weekly digest with its copyable summary, and the ranked triage queue, with existing `data-testid` attributes preserved.
  2. `messages/en.json` and `messages/zh-Hant.json` have identical key trees; every new string key exists in both (English text mirrored into `zh-Hant.json`) and `src/__tests__/messages.test.ts` stays green.
  3. Privacy tests prove unshared anonymous crisis check-ins and prayers (redacted rows) never leak name, note, body, or themes into the weekly digest, triage queue, or copied text; digest and triage consume only `projectForViewer`/`visible*` outputs and `CareAnalysis` stats.
  4. Vitest unit tests cover the engine predicate/status trail, digest selection and plain-text summary builder, triage ranking and reasons, privacy, connectors, and repo parity; `package.json` has no new runtime dependencies.
  5. Offline demo mode (no Supabase/OpenAI env, `MOCK_AI=1`) works end-to-end for the follow-up lifecycle, weekly digest and triage queue, and `supabase-repo-parity` tests pass with RLS/RPC invariants unchanged.
**Plans**: TBD

## Progress

**Execution Order:**
Phases execute in numeric order: 1 → 2 → 3 → 4 → 5. Phase 4 depends only on Phase 1 and may run in parallel with Phases 2–3.

| Phase | Plans Complete | Status | Completed |
|-------|----------------|--------|-----------|
| 1. Follow-up Status Lifecycle | 8/8 | In Progress | - |
| 2. Weekly Leader Action List | 0/0 | Not started | - |
| 3. Copyable Weekly Digest Summary | 0/0 | Not started | - |
| 4. Pastor Ranked Attention Queue | 0/0 | Not started | - |
| 5. Quality Gate & Cross-Runtime Verification | 0/0 | Not started | - |
