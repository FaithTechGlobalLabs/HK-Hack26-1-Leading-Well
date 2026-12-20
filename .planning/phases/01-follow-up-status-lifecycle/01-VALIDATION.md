---
phase: "1"
slug: "follow-up-status-lifecycle"
# status lifecycle: draft (seeded by plan-phase) → validated (set by validate-phase §6)
# audit-milestone §5.5 distinguishes NOT-VALIDATED (draft) from PARTIAL (validated + nyquist_compliant: false) (#2117)
status: validated
nyquist_compliant: true
wave_0_complete: true
created: "2026-12-20"
updated: "2026-12-20"
---

# Phase 1 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | Vitest 5.1.0 (unit/service/parity) + Playwright 1.65.1 (e2e) |
| **Config file** | `app/vitest.config.ts` (Node env, clears OpenAI/Supabase env), `app/playwright.config.ts` (demo build on port 3100) |
| **Quick run command** | `cd app && npx vitest run src/lib/care/__tests__/engine.test.ts src/lib/care/__tests__/connectors.test.ts src/lib/care/__tests__/follow-up-status.test.ts src/lib/care/__tests__/supabase-repo-parity.test.ts` |
| **Full suite command** | `cd app && npm test` (phase gate adds `npm run typecheck && npm run lint && npm run build && npm run e2e`) |
| **Estimated runtime** | ~30 seconds quick; full phase gate several minutes |

---

## Sampling Rate

- **After every task commit:** Run quick Vitest command above (plus `npm run typecheck`)
- **After every plan wave:** Run `cd app && npm test`
- **Before `/gsd-verify-work`:** Full suite must be green (`npm test`, `npm run typecheck`, `npm run lint`, `npm run build`, `npm run e2e`)
- **Max feedback latency:** 30 seconds for quick unit commands

---

## Per-Task Verification Map

| Task ID | Plan | Wave | Requirement | Threat Ref | Secure Behavior | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|------------|-----------------|-----------|-------------------|-------------|--------|
| 01-01-T1 | 01-01 | 1 | FOLLOW-01, FOLLOW-03, FOLLOW-08 | T-01-01..06 | Access checks before transitions, server-derived actor/timestamp trail, repo persistence map | unit + typecheck | `npm --prefix app run test -- src/lib/care/__tests__/follow-up-status.test.ts` / `npm --prefix app run typecheck` | ✅ | ✅ green |
| 01-01-T2 | 01-01 | 1 | FOLLOW-01, FOLLOW-02, FOLLOW-03, FOLLOW-08 | T-01-01..06 | Rejections leave stored evidence unchanged; legacy rows default to null/[] with no fabricated trail | unit | `npm --prefix app run test -- src/lib/care/__tests__/follow-up-status.test.ts` | ✅ | ✅ green |
| 01-05-T1 | 01-05 | 1 | FOLLOW-07 | T-01-20..23 | Approval-gated draft migration + ledger synced to nine migrations, no automated apply | unit + static | `npm --prefix app run test -- src/lib/pilot/__tests__/preflight.test.ts` | ✅ | ✅ green |
| 01-05-T2 | 01-05 | 1 | FOLLOW-07 | T-01-21, T-01-22 | Static SQL assertions accept `contacted` and reject unknown status; no backfill | static + manual | `grep -c "contacted-followup" app/supabase/tests/care_hub.sql` | ✅ | ✅ green (static; hosted psql manual) |
| 01-02-T1 | 01-02 | 2 | FOLLOW-06 | T-01-09 | `contacted` counts as not-done in stats/overdue; thresholds unchanged | unit | `npm --prefix app run test -- src/lib/care/__tests__/engine.test.ts` | ✅ | ✅ green |
| 01-02-T2 | 01-02 | 2 | FOLLOW-05 | T-01-08, T-01-10 | Shared enum allow-list, all-or-nothing validation, no fabricated timestamps | unit | `npm --prefix app run test -- src/lib/care/__tests__/connectors.test.ts` | ✅ | ✅ green |
| 01-03-T1 | 01-03 | 2 | FOLLOW-04, FOLLOW-08 | T-01-14 | Missing/invalid ids, statuses and roles reject before any write; repeated update is idempotent | unit | `npm --prefix app run test -- src/lib/care/__tests__/follow-up-status.test.ts` | ✅ | ✅ green |
| 01-03-T2 | 01-03 | 2 | FOLLOW-03, FOLLOW-04 | T-01-12, T-01-13 | Supabase patch limited to status/completed_at + payload fields; legacy normalization parity | unit | `npm --prefix app run test -- src/lib/care/__tests__/supabase-repo-parity.test.ts` | ✅ | ✅ green |
| 01-06-T1 | 01-06 | 2 | FOLLOW-07 | T-01-24, T-01-25 | Explicit product-owner decision recorded; no SQL/apply executed | manual checkpoint | Recorded `approve-apply` decision in `01-06-SUMMARY.md` | ✅ | ✅ green (decision recorded) |
| 01-08-T1 | 01-08 | 2 | FOLLOW-01, FOLLOW-02, FOLLOW-03 | T-01-28..30 | Leader controls/trail, role fallback, mirrored messages, no email/raw id leakage | typecheck + e2e | `npm --prefix app run typecheck` + e2e below | ✅ | ✅ green |
| 01-08-T2 | 01-08 | 2 | FOLLOW-01, FOLLOW-02, FOLLOW-03 | T-01-28..31 | Leader e2e persistence; trail border exclusion scoped to `follow-up-trail-*` only | e2e | `npm --prefix app run e2e -- e2e/follow-up-lifecycle.spec.ts e2e/frontend-quality.spec.ts` | ✅ | ✅ green |
| 01-04-T1 | 01-04 | 3 | FOLLOW-01, FOLLOW-02, FOLLOW-03 | T-01-15..17 | Pastor access re-checked in service; contextual controls/trail; revalidateAll(groupId) | e2e + typecheck | `npm --prefix app run e2e -- e2e/follow-up-lifecycle.spec.ts` | ✅ | ✅ green |
| 01-04-T2 | 01-04 | 3 | FOLLOW-01, FOLLOW-03 | T-01-15..19 | Hub timeline controls/trail with per-follow-up testids; read-only timeline stays label-only | e2e | `npm --prefix app run e2e -- e2e/follow-up-lifecycle.spec.ts` | ✅ | ✅ green |
| 01-07-T1 | 01-07 | 4 | FOLLOW-01, FOLLOW-02, FOLLOW-03 | T-01-26, T-01-27 | Pastor group e2e transitions/trail + read-only timeline status label, unique titles | e2e | `npm --prefix app run e2e -- e2e/follow-up-lifecycle.spec.ts` | ✅ | ✅ green |
| 01-07-T2 | 01-07 | 4 | FOLLOW-01, FOLLOW-03, FOLLOW-04 | T-01-26, T-01-27 | Hub e2e transitions, trail and reload persistence, shared-store isolation | e2e | `npm --prefix app run e2e -- e2e/follow-up-lifecycle.spec.ts e2e/frontend-quality.spec.ts` | ✅ | ✅ green |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

- [x] `app/src/lib/care/__tests__/follow-up-status.test.ts` — service tests for FOLLOW-01, FOLLOW-02, FOLLOW-03, FOLLOW-08 (transitions, reopen clears timestamps, trail actor capture/fallback/null display name, invalid role/group/transition, legacy rows, creation starts empty trail)
- [x] `app/e2e/follow-up-lifecycle.spec.ts` — Playwright spec for leader and pastor transitions + trail on `/leader/care/[groupId]`, `/pastor/care/[groupId]` follow-ups card (and read-only `pastor-timeline` label), `/pastor/hub`, and persistence across reload
- [x] Update `app/src/lib/care/__tests__/fixtures.ts` `followUp` builder (`FollowUpStatus`, `contactedAt`, `statusHistory`, optional contacted status)
- [x] Update existing `engine.test.ts`, `connectors.test.ts`, `supabase-repo-parity.test.ts` (including stateful/mocked service-client update parity)
- [x] Migration file `app/supabase/migrations/20261220000000_care_hub_contacted_status.sql` + `REQUIRED_MIGRATIONS` + `e2e/care-hub-hosted.spec.ts` ledger list sync (draft; approval gate for applying)
- [x] No framework install required — Vitest and Playwright already configured

*Existing infrastructure covers the runner/framework; Wave 0 adds the new test files and fixtures above.*

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Apply `care_evidence.status` constraint migration and verify hosted `contacted` writes | FOLLOW-07 | Product-owner approval gate plus no Supabase CLI/staging credentials or Docker daemon in this environment; product owner selected `approve-apply` in plan 01-06 | After explicit approval, confirm the real constraint name with `select conname, pg_get_constraintdef(oid) from pg_constraint where conrelid = 'care_evidence'::regclass and contype = 'c';`, apply the migration on staging, run `psql -f supabase/tests/care_hub.sql`, and verify a `contacted` follow-up write in hosted mode |

---

## Validation Sign-Off

- [x] All tasks have `<automated>` verify or Wave 0 dependencies (01-06 is a checkpoint-only plan with no code changes)
- [x] Sampling continuity: no 3 consecutive tasks without automated verify
- [x] Wave 0 covers all MISSING references
- [x] No watch-mode flags
- [x] Feedback latency < 30s
- [x] `nyquist_compliant: true` set in frontmatter

**Approval:** approved 2026-12-20 (plan-time VALIDATION audited against 8 SUMMARY.md artifacts and green Vitest/typecheck/lint/build/Playwright evidence)

## Validation Audit 2026-12-20

| Metric | Count |
|---|---|
| Gaps found | 0 |
| Resolved | 0 |
| Escalated | 0 |
