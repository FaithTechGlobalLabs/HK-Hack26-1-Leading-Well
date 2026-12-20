# Milestone v1.0 — Project Summary

**Generated:** 2026-12-20
**Purpose:** Team onboarding and project review

---

## 1. Project Overview

**Leading Well** is a care hub for Hong Kong churches that helps small-group leaders and pastors keep in touch with members. Members use a no-login care link to check in and post prayers; leaders see their group's pulse, shared check-ins, care timeline and follow-ups; pastors get a deterministic early-warning overview plus a hub for importing care notes, events, attendance and follow-ups. The original Care Group Planner (anonymous survey → needs → recommendations → session plan) remains as a secondary tool.

**Core value:** Leaders and pastors act on flagged care needs within 48 hours — turning scattered signals into a clear next action for the right person.

**Target users:** small-group leaders, pastors, members (via tokenised care links without login), and a pilot operator (cross-church scorecard).

**Milestone scope — Care Hub Depth:** deepen the existing care hub from a member care link, leader group view, pastor overview and CSV hub into a closed follow-up loop: a follow-up status lifecycle (`open → contacted → done`, with actor/timestamp trail), a weekly leader action list with a copyable plain-text summary, and a ranked pastor attention queue with deterministic one-line reasons.

**Mid-milestone status (current):** Phase 1 of 5 — **Follow-up Status Lifecycle** — is executed (8/8 plans) and verified with status `human_needed` (39/40 must-have truths verified, 3 human verification items pending). Phases 2–5 are planned but not started.

---

## 2. Architecture & Technical Decisions

**Base stack (existing codebase in `app/`):** Next.js 16 App Router, React 19, TypeScript (strict), Tailwind CSS v4, next-intl (no `[locale]` route segment), Supabase (Postgres/RLS/RPCs) in hosted mode, `DemoRepo` JSON store in offline demo mode (`MOCK_AI=1`), optional OpenAI with deterministic mocks. Pages are server components; interactivity lives in small `"use client"` islands; mutations are Server Actions. Layering is `service.ts` → `CareRepo` → `privacy.ts` / `engine.ts`; privacy projection (`projectForViewer` and `visible*`) is the single decision point for evidence visibility, and `analyzeCare` owns deterministic severity/signals (AI may polish wording only).

Decisions made in Phase 1:

- **Decision:** One shared `FOLLOW_UP_STATUSES` tuple (`open | contacted | done`) drives the `FollowUpStatus` union, the Zod enum, the CSV allow-list and fixtures.
  - **Why:** Avoids status split-brain across types, validation, DB, repos and CSV (research Pitfall 1).
  - **Phase:** 1 (plan 01-01, 01-02)

- **Decision:** Status trail is an append-only `statusHistory` server-captured from the authenticated `AppUser`: `{ status, byId, byName, byRole, at }`, with `byName = user.display_name?.trim() || null` (never email), `byRole` = acting role and `at` = server ISO timestamp. History starts with the first status transition; creation is not logged.
  - **Why:** Audit trail needs trusted actor and time; email/raw actor id must never render.
  - **Phase:** 1 (plan 01-01; CONTEXT D-02)

- **Decision:** Valid transitions are a server-side table: `open → contacted | done`, `contacted → done | open`, `done → open` (same-status rejected). Access checks run before transition checks; both run before persistence.
  - **Why:** Server-side authorization and transition validation reject invalid requests without mutating stored evidence (FOLLOW-08, security threats T-01-01..03).
  - **Phase:** 1 (plan 01-01)

- **Decision:** Reopen clears both `contactedAt` and `completedAt` to `null`; prior trail entries remain. CSV-imported follow-ups set `contactedAt: null`, `completedAt: null`, `statusHistory: []` (no fabricated timestamps).
  - **Why:** Row reflects current open state; append-only trail preserves history; no invented data for imports/legacy rows.
  - **Phase:** 1 (CONTEXT D-03; plan 01-02)

- **Decision:** `CareRepo.updateFollowUp(id, FollowUpStatusUpdate)` is a shared object contract implemented identically by `DemoRepo` and `SupabaseCareRepo`. Supabase persists `contactedAt`/`statusHistory` only in the `care_evidence.payload` JSON; row columns stay `status` and `completed_at` (no `contacted_at` column); `toEvidence` defaults legacy rows to `null` / `[]`.
  - **Why:** Dual-runtime parity with minimal schema surface; legacy rows render gracefully without a migration backfill.
  - **Phase:** 1 (plans 01-01, 01-03)

- **Decision:** The deterministic engine treats `contacted` as not-done only in the overdue filter and `stats.openFollowUps` (`e.status === "open" || e.status === "contacted"`). Thresholds, signal ordering and level logic are untouched; `getHubPageData` uses the same predicate.
  - **Why:** Keeps the 48-hour early-warning semantics while counting contacted-but-not-closed follow-ups as open; avoids drift between engine and hub tile.
  - **Phase:** 1 (plan 01-02)

- **Decision:** CSV `parseFollowUps` trims status, defaults blank to `open`, validates against the shared tuple and rejects unknown values with `invalid_enum`, keeping all-or-nothing import and unchanged dedupe keys.
  - **Why:** Consistent status semantics at the trust boundary without breaking idempotent re-imports.
  - **Phase:** 1 (plan 01-02)

- **Decision:** Follow-up rows show contextual `ActionButton`s with only valid next steps in fixed order (Open: Mark contacted, Mark done; Contacted: Mark done, Reopen; Done: Reopen), reusing `ActionButton` (outline/sm), with no optimistic update or confirmation dialog. The trail block appears on `/leader/care/[groupId]`, `/pastor/care/[groupId]` and `/pastor/hub` only when `statusHistory` is non-empty; time renders via `getFormatter().dateTime` in `Asia/Hong_Kong`. Read-only `pastor-timeline` shows only the status label.
  - **Why:** Smallest UI consistent with existing patterns and `data-testid` conventions; legacy rows show no placeholder.
  - **Phase:** 1 (CONTEXT D-01/D-02; plans 01-04, 01-08)

- **Decision:** New message keys (`contacted`, `markContacted`, `statusHistory` under `leaderHub`/`pastorCare`/`hub`; `care.staffRole.leader`/`pastor`) mirror English values in `zh-Hant.json`.
  - **Why:** QUAL-01 milestone contract (identical key trees, English authored and mirrored); full Traditional Chinese translation deferred as v2 QUAL-07.
  - **Phase:** 1 (plan 01-08)

- **Decision:** The `care_evidence.status` constraint migration (`app/supabase/migrations/20261220000000_care_hub_contacted_status.sql`) is an approval-gated draft: product owner selected `approve-apply` in plan 01-06, but the migration remains unapplied. Ledger sync covers `REQUIRED_MIGRATIONS` (now nine), hosted e2e ledger list, `app/docs/pilot/staging-verification.md` and `onboarding.md`; SQL assertions live in `app/supabase/tests/care_hub.sql`.
  - **Why:** Human gate for database schema changes; a credentialed operator applies via pre-apply `pg_constraint` check → `supabase db push` on staging → `psql -f supabase/tests/care_hub.sql` → `npm run pilot:preflight`.
  - **Phase:** 1 (plans 01-05, 01-06)

- **Decision:** Tests cover each concern at the right level: service transition/access/rejection/legacy tests (`follow-up-status.test.ts`), engine and connector tests, Supabase write parity via a stateful `vi.mock("../../supabase/admin")` fake and legacy read parity fixtures (`supabase-repo-parity.test.ts`), and demo-mode Playwright lifecycle specs creating unique follow-ups in the shared demo store. `frontend-quality.spec.ts` excludes only `[data-testid^="follow-up-trail-"]` from the calm-surface border assertion.
  - **Why:** Pins the CareRepo contract in both runtimes without touching production code or requiring staging credentials; keeps shared-store e2e deterministic.
  - **Phase:** 1 (plans 01-03, 01-07, 01-08)

---

## 3. Phases Delivered

| Phase | Name | Status | One-Liner |
|-------|------|--------|-----------|
| 1 | Follow-up Status Lifecycle | Executed (8/8 plans) — verification `human_needed` | Leaders and pastors move follow-ups `open → contacted → done` (+ reopen) with an actor/timestamp trail across demo and Supabase runtimes, engine counts and CSV import; migration drafted and approval-gated. |
| 2 | Weekly Leader Action List | Not started | Per-group weekly action list on `/leader` for the Hong Kong Monday-to-Monday window, built from projected evidence and analysis. |
| 3 | Copyable Weekly Digest Summary | Not started | One-button copy of a privacy-safe plain-text weekly digest with clipboard fallback and accessible confirmation. |
| 4 | Pastor Ranked Attention Queue | Not started | Deterministic ranked queue of groups and open/contacted shared follow-ups on `/pastor/care`, with single-fetch overview loading. |
| 5 | Quality Gate & Cross-Runtime Verification | Not started | i18n key parity, privacy/unit/e2e suites, dependency check and demo/Supabase parity verification. |

Phase 1 verification detail: 39/40 must-have truths verified; 1 truth present-and-behavior-unverified (FOLLOW-04 concurrency backstop); 32/32 required artifacts; 23/25 key links verified by tool, 2 manually confirmed; full Vitest suite 22 files / 143 tests, typecheck, lint, build and Playwright lifecycle/quality/care-hub e2e all green. Phase 1 has 3 pending UAT tests (`01-UAT.md`).

---

## 4. Requirements Coverage

v1 milestone requirements: 25 total, 25 mapped to phases, 0 unmapped.

### Phase 1 — Follow-up Lifecycle (verification report statuses)

- ✅ **FOLLOW-01** — Leader can move a group follow-up `open → contacted → done`, pastor can do the same for shared follow-ups.
- ✅ **FOLLOW-02** — Reopen `contacted`/`done` back to `open` (timestamps cleared, trail kept).
- ✅ **FOLLOW-03** — Every change records actor id + display name/role + timestamp; trail shown on leader and pastor views.
- ✅ **FOLLOW-04** — DemoRepo and SupabaseRepo persist status/trail/`contactedAt`/`completedAt` under the same contract with parity tests; legacy rows render gracefully. ⚠️ Multi-writer concurrency backstop remains behavior-unverified (last-writer-wins).
- ✅ **FOLLOW-05** — CSV import accepts/validates `open`, `contacted`, `done`; all-or-nothing validation and idempotent dedupe.
- ✅ **FOLLOW-06** — Engine counts `contacted` as not-done in `openFollowUps` and `overdue_follow_ups`; all other thresholds/signals unchanged.
- ⚠️ **FOLLOW-07** — **Needs human:** draft migration + approval (`approve-apply`) + ledger sync in place; staging/hosted apply and hosted `contacted` write verification remain for a credentialed operator.
- ✅ **FOLLOW-08** — `setFollowUpStatus` enforces access rules and valid transitions server-side, rejecting invalid requests.

### Phases 2–5 (pending)

- ⬜ **DIGEST-01..06** (Phase 2: 01, 02, 03, 06; Phase 3: 04, 05) — Weekly Leader Action List and Copyable Weekly Digest Summary.
- ⬜ **TRIAGE-01..05** (Phase 4) — Pastor Ranked Attention Queue.
- ⬜ **QUAL-01..06** (Phase 5) — Quality gate and cross-runtime verification.

**Audit verdict:** No `MILESTONE-AUDIT.md` exists yet (milestone mid-progress). Phase 1 verification verdict is `human_needed`, with all non-human gates passing.

---

## 5. Key Decisions Log

| ID | Decision | Phase / Plan | Rationale |
|----|----------|--------------|-----------|
| D-01 | Contextual action buttons showing only valid next steps: Open → Mark contacted + Mark done; Contacted → Mark done + Reopen; Done → Reopen; preserve `data-testid`s and add mirrored message keys. | Phase 1 / CONTEXT, 01-08 | Reuses `ActionButton`; prevents invalid transitions in the UI; contract-approved design. |
| D-02 | Full status trail under each follow-up on `/leader/care/[groupId]`, `/pastor/care/[groupId]` and `/pastor/hub`: status, actor name + role, Hong Kong time; legacy rows render no trail block. | Phase 1 / CONTEXT, 01-04, 01-08 | Audit visibility on every follow-up surface with no fabricated history. |
| D-03 | Reopen clears `contactedAt` and `completedAt` to `null`; append-only trail keeps history; CSV-imported rows keep no timestamps or trail. | Phase 1 / CONTEXT, 01-02 | Row reflects current state; no fabricated data. |
| D-04 | Single `FOLLOW_UP_STATUSES` tuple is the source of truth for types, Zod, CSV and fixtures. | Phase 1 / 01-01, 01-02 | Prevents status split-brain. |
| D-05 | Server-side transition table and access-before-transition order; actor captured from authenticated `AppUser`, never email/raw id in UI. | Phase 1 / 01-01 | Security boundary and audit integrity. |
| D-06 | Supabase stores `contactedAt`/`statusHistory` in `care_evidence.payload` JSON only; row columns stay `status`/`completed_at`. | Phase 1 / 01-01, 01-03 | Minimal schema change; parity with DemoRepo; legacy defaults. |
| D-07 | Engine `contacted`-as-not-done change limited to two predicates; hub tile mirrors predicate. | Phase 1 / 01-02 | Preserves existing deterministic thresholds and signal ordering. |
| D-08 | CSV `parseFollowUps` trims, defaults blank to `open`, validates shared enum, all-or-nothing import preserved. | Phase 1 / 01-02 | Trust-boundary validation with idempotent dedupe. |
| D-09 | New i18n keys mirrored in `en.json` and `zh-Hant.json` (English text in zh-Hant); full translations deferred to v2 QUAL-07. | Phase 1 / 01-08 | QUAL-01 key-parity contract. |
| D-10 | FOLLOW-07 migration is draft-only until a credentialed operator applies it; product-owner `approve-apply` recorded, pre-apply `pg_constraint` check documented. | Phase 1 / 01-05, 01-06 | Database schema human gate; no automated SQL apply. |
| D-11 | Stateful Supabase admin mock for write-parity tests; legacy read fixtures; unique follow-up titles in shared-store e2e; scoped trail-well border exclusion. | Phase 1 / 01-03, 01-07, 01-08 | Tests pin parity and determinism without production code changes or staging credentials. |

---

## 6. Tech Debt & Deferred Items

### Open code-review warnings (`01-REVIEW.md`, all disposition `open`)

- **WR-01** — Pastor hub `stats.openFollowUps` counts raw `evidence` including demo-private unshared follow-ups, diverging from hosted shared-only RPCs and bypassing privacy projection. Fix: derive from projected `timeline`.
- **WR-02** — Pastor-scope `analyzeCare` counts unshared follow-ups in demo mode; hosted excludes them. Fix: filter `shareWithPastor` for pastor scope or pass projected evidence.
- **WR-03** — Follow-up status updates are non-atomic read-modify-write; concurrent writers can lose trail entries (last-writer-wins). Needs optimistic guard/row lock or explicit product acceptance (Human Verification #2).
- **WR-04** — Stale action error can survive a sibling status transition (unkeyed `ActionButton` slots).
- **WR-05** — Status transitions drop keyboard focus and are not announced (`aria-live`/focus handling missing).
- **WR-06** — All status action failures collapse to `error: "invalid"` → misleading "check the fields" copy; `formErrorUnavailable` unreachable.
- **WR-07** — `zh-Hant` renders English for the new keys (per D-01/QUAL-01 mirror); full translations tracked as v2 QUAL-07.

### Info-only review findings

- **IN-01** — Trail markup duplicated across three pages (extract shared `FollowUpTrail` component later).
- **IN-02** — Leader status action revalidates caller-supplied `groupId` rather than the service result.
- **IN-03** — Trail entry key can collide for same-status transitions in the same millisecond.
- **IN-04** — Migration `drop constraint if exists` fails open if the constraint name differs; mitigated by documented pre-apply `pg_constraint` check.

### Human verification items still pending (`01-UAT.md`, 3 pending)

1. Confirm `approve-apply`, run `pg_constraint` check on staging, apply `20261220000000_care_hub_contacted_status.sql` out-of-band, run `psql -f app/supabase/tests/care_hub.sql`, verify hosted `contacted` write, re-run `npm run pilot:preflight`.
2. Decide acceptance of concurrent status update last-writer-wins behavior against real Supabase.
3. Browser keyboard-only status transition, simulated failure state, `zh-Hant` rendering, narrow-width trail wrapping.

### UI review (`01-UI-REVIEW.md`: 21/24, code-only, no screenshots)

- Priority fixes mirror WR-05 (keyboard/screen-reader feedback), WR-07 (zh-Hant half-translated), WR-04/WR-06 (stale error + misleading copy).
- Trail well adds nested bordered boxes inside timeline cards; calm-surface guard needed the scoped `follow-up-trail-*` exception (approved design decision to revisit).
- Status de-emphasis on hub timeline at narrow widths unverified.
- Trail heading is a `<p>` without `aria-labelledby`; no keyboard-driven e2e assertion.

### Security (`01-SECURITY.md`)

- 32 threats, 32 closed, 0 open (ASVS L1). Accepted risks: R-01 (no grant/RLS change in Phase 1; service-role server actions only) and R-02 (hub open-follow-ups tile is derived stats only, no audit claim). No new runtime dependencies.

### Process / planning notes

- **MVP mode discrepancy:** `ROADMAP.md` marks Phase 1 `Mode: mvp` but the phase goal is not in user-story format; `/gsd-mvp-phase 1` can reformat it.
- **Phase 1 UAT** not completed yet (`status: testing`, 3 pending).
- **RETROSPECTIVE.md** does not exist yet; no phase-retrospective lessons recorded.
- **Out-of-scope known debt (project level):** PII scrubber misses Chinese-name constructions and single English given names; `subject` fields and feedback comments bypass scrubbing; member accounts/consent withdrawal, live connectors and email/WhatsApp digest delivery remain out of scope.
- **v2 backlog:** FOLLOW-09..12 (owner assignment, reminders, one-step log contact, snooze), DIGEST-07..09 (email/WhatsApp delivery, archive, week picker), TRIAGE-06..07 (direct actions, snooze/dismiss), QUAL-07 (full zh-Hant translations).

---

## 7. Getting Started

- **Run the project:** From `app/`, `npm install` then `npm run dev` → `http://localhost:3000`. Offline demo mode needs no credentials (no Supabase/OpenAI env, `MOCK_AI=1`). `GET /api/health` reports active `storage` (`supabase` | `demo`) and `ai` (`openai` | `mock`).
- **Key directories:**
  - `app/src/lib/care/` — service, engine, privacy projection, connectors, ingest, types (`types.ts`, `repo.ts`, `service.ts`, `engine.ts`, `privacy.ts`, `connectors.ts`).
  - `app/src/lib/data/` — `DemoRepo` and `SupabaseRepo` (care hub contract in `app/src/lib/care/repo.ts`); `app/src/lib/supabase/` — cookie server client and service-role admin client.
  - `app/src/app/{leader,pastor,care}/` — route pages, server actions and `[groupId]` care views; `app/src/components/{care,ui}/` — care components and UI primitives.
  - `app/messages/en.json`, `app/messages/zh-Hant.json` — i18n catalogs (key parity tested).
  - `app/supabase/migrations/` — SQL migrations; `app/supabase/tests/care_hub.sql` — SQL assertions.
  - `app/e2e/` — Playwright specs (incl. `follow-up-lifecycle.spec.ts`); `app/docs/pilot/` — pilot runbook/schema/staging docs.
  - `.planning/` — PROJECT, REQUIREMENTS, ROADMAP, STATE, SPEC, codebase map, research, phase artifacts, reports.
- **Tests (from `app/`):**
  - `npm test` (Vitest), `npm run typecheck`, `npm run lint`, `npm run build`, `npm run e2e` (Playwright; demo build on port 3100, Chrome by default).
  - Quick targeted run: `npx vitest run src/lib/care/__tests__/engine.test.ts src/lib/care/__tests__/connectors.test.ts src/lib/care/__tests__/follow-up-status.test.ts src/lib/care/__tests__/supabase-repo-parity.test.ts`.
  - Phase 1 e2e: `npm run e2e -- e2e/follow-up-lifecycle.spec.ts e2e/frontend-quality.spec.ts`.
- **Where to look first:**
  - `app/src/lib/care/types.ts` — `FOLLOW_UP_STATUSES`, `FollowUpStatus`, `FollowUpStatusChange`, `FollowUpEvidence.statusHistory/contactedAt`.
  - `app/src/lib/care/service.ts` — `setFollowUpStatus` (`ALLOWED_NEXT`, access checks, trail capture) and `getHubPageData`.
  - `app/src/lib/care/repo.ts` — `FollowUpStatusUpdate` contract; `app/src/lib/data/{demo,supabase}.ts` — persistence mappings.
  - `app/src/lib/care/engine.ts` — deterministic early-warning predicates; `app/src/lib/care/privacy.ts` — `projectForViewer`/`visible*`.
  - `app/src/app/leader/care/[groupId]/page.tsx`, `app/src/app/pastor/care/[groupId]/page.tsx`, `app/src/app/pastor/hub/page.tsx` — controls and status trail.
  - `app/supabase/migrations/20261220000000_care_hub_contacted_status.sql` — approval-gated migration (unapplied; see 01-06-SUMMARY for sequence).
- **Human gates / cautions:** Database schema/migrations, auth/authorization, secrets/env config and dependencies need explicit approval. Do not apply the FOLLOW-07 migration without the recorded approval and credentialed staging access. Keep `REQUIRED_MIGRATIONS` (`app/src/lib/pilot/preflight.ts`) in sync with migration files.

---

## Stats

- **Timeline:** 2026-12-20 10:36 → 2026-12-20 20:26 (about 9 h 50 min; single-day builder session)
- **Phases:** 1 executed / 5 total (Phase 1 verification `human_needed`, 0 phases closed complete)
- **Commits:** 54 (milestone commits from `7b92e50` codebase map to `HEAD`)
- **Files changed:** 77 (+10,608 / −68); of which `app/` code/docs/config: 27 files (+1,108 / −68)
- **Contributors:** Ronald (54)
- **Note:** All figures are for the current milestone work in progress, not an archived milestone.
