# Walking Skeleton — Leading Well (Care Hub Depth, Phase 1)

**Phase:** 1
**Generated:** 2026-12-20

> Brownfield Walking Skeleton: this project already has a running Next.js/Supabase app in `app/`. This file records the existing architectural backbone contract that the Phase 1 tracer extends end-to-end rather than re-scaffolding a new project.

## Capability Proven End-to-End

> One sentence: the smallest user-visible capability that exercises the full stack.

A small-group leader moves a care follow-up on `/leader/care/[groupId]` through Open -> Contacted -> Done and reopens it in offline demo mode, and each change appends an actor/timestamp trail entry that persists in DemoRepo and renders in Hong Kong local time.

## Architectural Decisions

| Decision | Choice | Rationale |
|---|---|---|
| Framework | Next.js 16.4.6 App Router (async Server Components + `"use server"` actions + `revalidatePath`) | Existing app runtime; pages call services and mutate through route-level actions. |
| Data layer | Dual runtime under `CareRepo`: `DemoRepo` JSON store (offline/demo) and `SupabaseCareRepo` (Postgres + RLS/RPCs, service-role payload patch); both implement `app/src/lib/care/repo.ts` | Keeps demo/test/e2e working offline and keeps hosted behavior parity-tested (`supabase-repo-parity`). |
| Persistence shape for follow-up lifecycle | `FollowUpEvidence` fields `status: open|contacted|done`, `contactedAt`, `completedAt`, append-only `statusHistory: [{ status, byId, byName, byRole?, at }]`; Supabase row columns stay `status` + `completed_at`, trail/contactedAt live in the `payload` JSON | No new tables/columns/RPCs; one `CareRepo.updateFollowUp(id, FollowUpStatusUpdate)` object contract for both runtimes. |
| Auth | Existing Supabase magic link + demo cookie (`demo_user`), page guards `requireRole`/`requireGroupAccess`, service access checks (`ownedGroup`, `accessibleGroup`, `requirePastor`); leader owns group, pastor same church + `shareWithPastor` | Phase 1 adds no auth changes; `setFollowUpStatus` makes the leader branch explicit and rejects other roles. |
| Privacy projection | All evidence visibility through `projectForViewer` / `visibleTimeline` / `visibleFollowUps` in `app/src/lib/care/privacy.ts`; pages consume projected data only | Existing invariant; follow-up trail rides on the projected `FollowUpEvidence` object without new filtering. |
| Deterministic engine | `analyzeCare` in `app/src/lib/care/engine.ts` owns severity/signals/thresholds; Phase 1 changes only the two not-done follow-up predicates (`open` + `contacted`) | AI cannot change severity or ranking; thresholds stay constants. |
| Migration governance | Timestamped SQL files in `app/supabase/migrations/`, mirrored in `REQUIRED_MIGRATIONS` (`app/src/lib/pilot/preflight.ts`), hosted e2e ledger and pilot docs; schema changes require explicit human approval | FOLLOW-07 migration is drafted and ledger-synced only; applying is a blocking product-owner checkpoint (plan 01-06). |
| i18n | `next-intl` without a `[locale]` route segment; messages in `app/messages/en.json` and `app/messages/zh-Hant.json` with identical key trees; new Phase 1 strings authored in English and mirrored into zh-Hant; timezone `Asia/Hong_Kong` | Existing pattern; `messages.test.ts` enforces key parity and used-key existence; trail times use `getFormatter().dateTime`. |
| UI system | Server components by default; small `"use client"` islands (`ActionButton`/`ActionForm`); Tailwind v4 tokens in `app/src/app/globals.css`; primitives in `app/src/components/ui/`; type scale `text-compact`/`text-body`/... only | Reuse `ActionButton` for status transitions; follow approved `01-UI-SPEC.md` copy/classes/data-testids. |
| Deployment target | Existing Vercel setup (root directory `app`); local full-stack run via `npm --prefix app run dev` and production build/e2e via `npm --prefix app run build` + `npm --prefix app run e2e` (port 3100 offline demo) | No new infrastructure; hosted Supabase applies stay manual behind approval. |
| Directory layout | Routes `app/src/app/**`; care domain `app/src/lib/care/**`; repos `app/src/lib/data/**`; shared UI `app/src/components/**`; tests `app/src/**/__tests__/**`; e2e `app/e2e/**`; SQL `app/supabase/**` | Existing layering is preserved; `app/src/lib` never imports from `app/src/app`. |

## Stack Touched in Phase 1

- [x] Project scaffold (framework, build, lint, test runner) — existing Next.js 16 / TypeScript / Vitest / Playwright; Phase 1 adds no dependencies and no new config
- [x] Routing — existing routes `/leader/care/[groupId]`, `/pastor/care/[groupId]`, `/pastor/hub` extended with lifecycle controls and trail
- [x] Database — real read AND write exercised through DemoRepo in demo mode; Supabase mapping + contract parity tests cover hosted; FOLLOW-07 migration drafted but not applied until approval
- [x] UI — contextual `ActionButton` status controls and trail wired to server actions (`setFollowUpStatusStateAction`, `setHubFollowUpStatusStateAction`)
- [x] Deployment — no remote deploy this phase; documented local full-stack commands (`npm --prefix app run dev`, `npm --prefix app run build`, `npm --prefix app run e2e`) and staging apply steps documented behind the approval gate

## Out of Scope (Deferred to Later Slices)

- Weekly leader action list on `/leader` and cross-role digest revalidation (Phase 2)
- Copyable plain-text weekly digest summary and clipboard fallback (Phase 3)
- Pastor ranked attention queue on `/pastor/care` and single-fetch overview loading (Phase 4)
- Quality-gate cross-runtime sweep, message key parity verification and dependency check (Phase 5)
- Applying the FOLLOW-07 migration, hosted staging verification and RLS SQL lane until product-owner approval and staging credentials exist
- Follow-up owner assignment, due-date reminders, one-step contact logging, snooze, push delivery, AI ranking/reasons, live connectors (v2 / milestone out of scope)

## Subsequent Slice Plan

Each later phase adds one vertical slice on top of this skeleton without altering its architectural decisions:

- Phase 2: Weekly leader action list on `/leader` (Hong Kong Monday-to-Monday window) from projected evidence + deterministic analysis, refreshed by leader/pastor mutations
- Phase 3: One-button copy of the weekly digest as a privacy-safe English plain-text summary with accessible confirmation and clipboard fallback
- Phase 4: Deterministic ranked pastor attention queue on `/pastor/care` with one-line reasons and a single church-evidence fetch grouped by groupId
- Phase 5: Quality gate and cross-runtime verification (unit/privacy/e2e, i18n key parity, no new dependencies, demo + Supabase parity)
