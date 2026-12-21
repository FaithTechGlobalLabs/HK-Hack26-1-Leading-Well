---
phase: "2"
slug: "weekly-leader-action-list"
# status lifecycle: draft (seeded by plan-phase) → validated (set by validate-phase §6)
# audit-milestone §5.5 distinguishes NOT-VALIDATED (draft) from PARTIAL (validated + nyquist_compliant: false) (#2117)
status: draft
nyquist_compliant: false
wave_0_complete: false
created: "2026-12-21"
---

# Phase 2 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | Vitest 5.1.0 (unit/service/parity) + Playwright 1.65.1 (e2e) |
| **Config file** | `app/vitest.config.ts` (Node env, clears OpenAI/Supabase env), `app/playwright.config.ts` (production build on port 3100, demo/mock env, fresh `DEMO_DATA_FILE`) |
| **Quick run command** | `cd app && npx vitest run src/lib/care/__tests__/digest.test.ts src/__tests__/messages.test.ts src/__tests__/copy.test.ts` |
| **Full suite command** | `cd app && npm test` (phase gate adds `npm run typecheck && npm run lint && npm run build && npm run e2e`) |
| **Estimated runtime** | ~30 seconds quick; full phase gate several minutes |

---

## Sampling Rate

- **After every task commit:** Run quick Vitest command above (plus `npm run typecheck` when types change)
- **After every plan wave:** Run `cd app && npm test`
- **Before `/gsd-verify-work`:** Full suite must be green (`npm test`, `npm run typecheck`, `npm run lint`, `npm run build`, `npm run e2e`)
- **Max feedback latency:** 30 seconds for quick unit commands

---

## Per-Task Verification Map

| Task ID | Plan | Wave | Requirement | Threat Ref | Secure Behavior | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|------------|-----------------|-----------|-------------------|-------------|--------|
| TBD | TBD | TBD | DIGEST-01, DIGEST-02, DIGEST-03, DIGEST-06 | TBD | Task-level rows are populated by the planner/validate-phase | unit + e2e | See `02-RESEARCH.md` § Validation Architecture | ❌ W0 / ✅ | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

- [ ] `app/src/lib/care/__tests__/digest.test.ts` — covers DIGEST-01/02/03 (HK Monday week window, follow-up due cutoff, selection, ordering, overdue-signal suppression, empty state, privacy projection)
- [ ] `app/e2e/weekly-digest.spec.ts` — covers DIGEST-01/02/03/06 in demo mode (section markup/testids, item links, empty state, cross-role revalidation)
- [ ] New implementation files `app/src/lib/care/digest.ts` and `app/src/components/care/weekly-action-list.tsx` reuse `app/src/lib/care/__tests__/fixtures.ts` and existing UI primitives
- [ ] No framework install required — Vitest and Playwright already configured and include `src/**/*.test.{ts,tsx}` and `e2e/*.spec.ts`

*Existing infrastructure covers the runner/framework; Wave 0 adds the new test files and fixtures above.*

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| *(none)* | — | — | — |

*All phase behaviors have automated verification (unit tests plus demo-mode Playwright e2e).*

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency < 30s
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
