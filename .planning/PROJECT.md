# Leading Well

## What This Is

Leading Well is a care hub for Hong Kong churches that helps small-group leaders and pastors keep in touch with members. Members use a no-login care link to check in and post prayers; leaders see their group's pulse, shared check-ins, care timeline and follow-ups; pastors get a deterministic early-warning overview plus a hub for importing care notes, events, attendance and follow-ups. The original Care Group Planner (anonymous survey → needs → recommendations → session plan) remains as a secondary tool.

## Core Value

Leaders and pastors act on flagged care needs within 48 hours — turning scattered signals into a clear next action for the right person.

## Requirements

### Validated

- ✓ Member care link `/care/[token]` — no-login check-in and prayer board with privacy choices and Hong Kong crisis support lines — existing
- ✓ Leader group care view `/leader/care/[groupId]` — group pulse, shared member check-ins, leader check-in, support request, prayer board, timeline, follow-ups and resources — existing
- ✓ Pastor early-warning overview `/pastor/care` and group brief `/pastor/care/[groupId]` — deterministic severity/signals with redacted unshared rows — existing
- ✓ Care hub `/pastor/hub` — CSV/paste connectors for care notes, events, attendance and follow-ups plus manual records, all-or-nothing validation and idempotent dedupe — existing
- ✓ Privacy projection (`projectForViewer`), PII scrubbing, keyword crisis safety net and consent-version gating — existing
- ✓ Deterministic early-warning engine (28-day window, 14-day halves, `MIN_COHORT = 3`, crisis/support windows, overdue follow-ups, attendance drop) — existing
- ✓ Original planner: anonymous survey `/s/[token]` → need profiles → recommendations → session plan → feedback — existing
- ✓ Bilingual UI (`en` / `zh-Hant`), offline demo mode (`DemoRepo` + mock AI) and hosted Supabase mode — existing

### Active

- [ ] Follow-up status lifecycle: a follow-up can move `open → contacted → done`, recording who changed it and when
- [ ] Weekly leader digest: an in-app weekly action list at `/leader` with a copyable/shareable summary
- [ ] Pastor triage: a ranked attention queue of groups and open follow-ups by urgency, each with a one-line reason

### Out of Scope

- Live connectors (Google Sheets, WhatsApp, church management) — stay planned UI cards; not built this milestone
- Email or WhatsApp delivery of the weekly digest — digest is in-app + copyable text only
- Follow-up owner assignment, due-date reminders and one-step contact logging — not selected for v1; status lifecycle only
- Pastor actions directly from the overview (mark reviewed, assign, log contact) and "why + next step" annotations — not selected for v1; ranked queue only
- Member accounts and consent-withdrawal management — deferred; noted as a known gap
- PII scrubber expansion for Chinese-name constructions and single English given names — not selected for this milestone; known privacy debt remains (see `.planning/codebase/CONCERNS.md`)
- Hosted staging verification and RLS SQL test lane — requires staging credentials not present in this environment

## Context

- Brownfield codebase in `app/`: Next.js 16 App Router, React 19, TypeScript (strict), Tailwind CSS v4, next-intl; Supabase (Postgres/RLS/RPCs) in hosted mode, `DemoRepo` JSON store in demo mode; optional OpenAI with deterministic mocks.
- Codebase map at `.planning/codebase/` (7 documents, committed `7b92e50`); see `ARCHITECTURE.md` and `CONCERNS.md`.
- Existing care domain: `app/src/lib/care/service.ts` (service), `engine.ts` (deterministic analysis), `privacy.ts` (projection), `connectors.ts`/`ingest.ts` (imports); storage in `app/src/lib/data/{demo,supabase}.ts`; routes under `app/src/app/{care,leader,pastor}/`.
- Known gaps relevant to this milestone:
  - `FollowUpStatus` is `open | done` in `app/src/lib/care/types.ts` while the DB check allows `open | answered | done | resolved`; adding `contacted` needs a migration and parity across RLS RPCs; no actor/timestamp is recorded for status changes.
  - `getPastorCareOverview` in `app/src/lib/care/service.ts` double-loads church evidence per group (O(groups × rows)); relevant to triage performance.
  - No notification/reminder infrastructure; demo store rewrites one JSON file per mutation.
  - PII scrubber misses Chinese-name constructions and single English given names; care note/follow-up `subject` and feedback `comment` bypass scrubbing (privacy debt, out of scope this milestone).
  - Planned connectors are UI-only; CSV import requires exact group names and caps at 512 KB / 1000 rows.
- Pilot docs in `app/docs/pilot/` (onboarding, runbook, scorecard, care-hub-schema, staging-verification, quality-benchmark); the 48-hour contact metric already exists in `app/src/lib/pilot/scorecard.ts` (leader/pastor care notes or follow-ups in the same group).
- The product owner asked for a `SPEC.md` aligned with Addy Osmani's "How to write a good spec for AI agents" (https://addyosmani.com/blog/good-spec/): objective, stack, commands, testing, project structure, code style, git workflow, three-tier boundaries (always / ask first / never), and a step-by-step plan. Created at `.planning/SPEC.md` (2026-12-20).

## Constraints

- **Privacy invariant**: All evidence visibility goes through `projectForViewer` and `visible*` helpers in `app/src/lib/care/privacy.ts`; never filter in pages/components. Unshared anonymous crisis/contact rows appear only as redacted flags.
- **PII**: Free text is scrubbed with `scrubPII` before storage and before any LLM call; `keywordCrisis` runs on the original text as a safety net.
- **Determinism**: AI may polish wording only; it cannot change early-warning severity/signals or thresholds in `app/src/lib/care/engine.ts`.
- **Dual runtime**: Offline demo mode (`DemoRepo` + mock AI, `MOCK_AI=1`) must keep working alongside Supabase mode; `supabase-repo-parity` tests must stay green.
- **i18n**: Every new UI string goes into both `app/messages/en.json` and `app/messages/zh-Hant.json`; key parity is tested; no `[locale]` route segment.
- **Verification**: From `app/`, `npm test`, `npm run typecheck`, `npm run lint`, `npm run build` and `npm run e2e` must pass.
- **Human gates**: Ask before changing database schema/migrations, authentication/authorization, secrets/env config, or dependencies. The follow-up lifecycle likely needs a migration.
- **Existing patterns**: Server components by default, client islands only for forms; reuse `app/src/components/ui/*` primitives; preserve `data-testid` attributes used by Playwright.

## Key Decisions

| Decision | Rationale | Outcome |
|----------|-----------|---------|
| Focus this milestone on care hub depth for pilot church leaders and pastors | The care hub is the primary product; pilot users need day-to-day usefulness | — Pending |
| Tackle follow-up loop, weekly leader digest and pastor triage first | Chosen by the product owner from the mapped pain points | — Pending |
| Follow-up v1 scope is the status lifecycle only | Smallest slice that tracks whether a follow-up was acted on; ownership, reminders and one-step logging deferred | — Pending |
| Weekly digest is in-app plus a copyable/shareable summary, not email or WhatsApp | No notification infrastructure; fits how Hong Kong leaders already share via WhatsApp | — Pending |
| Pastor triage v1 is a ranked attention queue with a one-line reason | Chosen as the triage gap; action stays on the group page for now | — Pending |
| Success is leaders acting on flagged needs within 48 hours | Matches the existing pilot 48-hour contact metric in `app/src/lib/pilot/scorecard.ts` | — Pending |
| PR bodies include PRD-style sections; a `SPEC.md` follows Addy Osmani's good-spec guide | Requested by the product owner during workflow preferences | — `.planning/SPEC.md` created 2026-12-20 |

## Evolution

This document evolves at phase transitions and milestone boundaries.

**After each phase transition** (via `/gsd-transition`):
1. Requirements invalidated? → Move to Out of Scope with reason
2. Requirements validated? → Move to Validated with phase reference
3. New requirements emerged? → Add to Active
4. Decisions to log? → Add to Key Decisions
5. "What This Is" still accurate? → Update if drifted

**After each milestone** (via `/gsd-complete-milestone`):
1. Full review of all sections
2. Core Value check — still the right priority?
3. Audit Out of Scope — reasons still valid?
4. Update Context with current state

---
*Last updated: 2026-12-20 after initialization*
