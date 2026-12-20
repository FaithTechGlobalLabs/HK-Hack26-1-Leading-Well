---
phase: "1"
slug: "follow-up-status-lifecycle"
# status lifecycle: draft (seeded by plan-phase) → validated (set by validate-phase §6)
# audit-milestone §5.5 distinguishes NOT-VALIDATED (draft) from PARTIAL (validated + nyquist_compliant: false) (#2117)
status: draft
nyquist_compliant: false
wave_0_complete: false
created: "2026-12-20"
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
| TBD | TBD | TBD | FOLLOW-01..08 | TBD | Task-level rows are populated by the planner/validate-phase | unit + e2e | See `01-RESEARCH.md` § Validation Architecture | ❌ W0 / ✅ | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

- [ ] `app/src/lib/care/__tests__/follow-up-status.test.ts` — service tests for FOLLOW-01, FOLLOW-02, FOLLOW-03, FOLLOW-08 (transitions, reopen clears timestamps, trail actor capture/fallback/null display name, invalid role/group/transition, legacy rows, creation starts empty trail)
- [ ] `app/e2e/follow-up-lifecycle.spec.ts` — Playwright spec for leader and pastor transitions + trail on `/leader/care/[groupId]`, `/pastor/care/[groupId]` follow-ups card (and read-only `pastor-timeline` label), `/pastor/hub`, and persistence across reload
- [ ] Update `app/src/lib/care/__tests__/fixtures.ts` `followUp` builder (`FollowUpStatus`, `contactedAt`, `statusHistory`, optional contacted status)
- [ ] Update existing `engine.test.ts`, `connectors.test.ts`, `supabase-repo-parity.test.ts` (including stateful/mocked service-client update parity)
- [ ] Migration file `app/supabase/migrations/20261220000000_care_hub_contacted_status.sql` + `REQUIRED_MIGRATIONS` + `e2e/care-hub-hosted.spec.ts` ledger list sync (draft; approval gate for applying)
- [ ] No framework install required — Vitest and Playwright already configured

*Existing infrastructure covers the runner/framework; Wave 0 adds the new test files and fixtures above.*

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Apply `care_evidence.status` constraint migration and verify hosted `contacted` writes | FOLLOW-07 | Product-owner approval gate plus no Supabase CLI/staging credentials or Docker daemon in this environment | After explicit approval, confirm the real constraint name with `select conname, pg_get_constraintdef(oid) from pg_constraint where conrelid = 'care_evidence'::regclass and contype = 'c';`, apply the migration on staging, run `psql -f supabase/tests/care_hub.sql`, and verify a `contacted` follow-up write in hosted mode |

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency < 30s
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
