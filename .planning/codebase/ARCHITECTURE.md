---
last_mapped_commit: dc7dfaaeebbf7cbcf278ad82df05d3ed72353998
last_mapped_at: 2026-12-20
---
<!-- refreshed: 2026-12-20 -->
# Architecture

**Analysis Date:** 2026-12-20

## System Overview

```text
┌──────────────────────────────────────────────────────────────────────────┐
│                    Next.js App Router (server-first)                     │
│  Pages / RSC: app/src/app/**/page.tsx, layout.tsx                        │
│  Client islands ("use client"): app/src/components/**                    │
│  Mutations: app/src/app/**/actions.ts ("use server")                     │
│  HTTP handlers: app/src/app/api/**/route.ts, auth/callback/route.ts      │
└───────────────┬──────────────────────────────────────────────────────────┘
                │ calls service functions (never the DB directly from UI)
                ▼
┌──────────────────────────────────────────────────────────────────────────┐
│                 Application / Service layer                              │
│  Care Hub:   app/src/lib/care/service.ts                                 │
│  Planner:    app/src/lib/services.ts                                     │
│  Pilot/Ops:  app/src/lib/pilot/{operator,scorecard,survey,preflight,     │
│              provisioning,consent}.ts                                    │
│  Guards:     app/src/lib/supabase/guards.ts, app/src/lib/page-auth.ts    │
└───────┬──────────────────────────────┬───────────────────────────────────┘
        │ pure domain calls            │ persistence calls
        ▼                              ▼
┌───────────────────────────┐  ┌──────────────────────────────────────────┐
│ Domain engines (pure TS)  │  │ Repository abstraction                   │
│ app/src/lib/care/         │  │ app/src/lib/data/index.ts#getRepo()      │
│   engine.ts privacy.ts    │  │   Repo + CareRepo                        │
│   connectors.ts ingest.ts │  │   ├─ DemoRepo      (JSON file)           │
│   text.ts types.ts        │  │   └─ SupabaseRepo  (+ SupabaseCareRepo)  │
│ app/src/lib/engine/*      │  │ app/src/lib/care/repo.ts (CareRepo)      │
│ app/src/lib/ai/* (AI or   │  └───────┬────────────────────┬─────────────┘
│   deterministic mock)     │          │                    │
│ taxonomy.ts, survey/      │          ▼                    ▼
└───────────────────────────┘  ┌────────────────┐  ┌────────────────────────┐
                               │ Supabase       │  │ Local demo store       │
                               │ Postgres + RLS │  │ app/.data/demo-db.json │
                               │ + pgvector     │  │ (or DEMO_DATA_FILE /   │
                               │ + RPCs         │  │  os.tmpdir on Vercel)  │
                               │ app/supabase/  │  └────────────────────────┘
                               │ migrations/    │
                               └────────────────┘
        AI boundary: app/src/lib/ai/index.ts -> OpenAI structured outputs
        when OPENAI_API_KEY set and MOCK_AI != "1"; otherwise mock.ts
```

## Component Responsibilities

| Component | Responsibility | File |
|-----------|----------------|------|
| Root layout | Locale/messages provider, skip link, site header, footer | `app/src/app/layout.tsx` |
| Landing page | Role-aware entry, demo sign-in/reset, links to demo care/survey | `app/src/app/page.tsx` |
| Member care route | No-login capability link: prayer board, check-in/prayer forms, crisis UI | `app/src/app/care/[token]/page.tsx`, `app/src/app/care/[token]/actions.ts` |
| Leader routes | Care-first group cards, group care dashboard, planning seasons, leader pilot survey | `app/src/app/leader/page.tsx`, `app/src/app/leader/care/[groupId]/page.tsx`, `app/src/app/leader/seasons/[id]/page.tsx`, `app/src/app/leader/pilot-survey/page.tsx` |
| Pastor routes | Early-warning overview, group care brief, care hub/imports, catalog, resource tags, scorecard | `app/src/app/pastor/care/page.tsx`, `app/src/app/pastor/care/[groupId]/page.tsx`, `app/src/app/pastor/hub/page.tsx`, `app/src/app/pastor/page.tsx`, `app/src/app/pastor/resources/[id]/page.tsx`, `app/src/app/pastor/scorecard/page.tsx` |
| Operator route | Allowlisted cross-church pilot scorecard | `app/src/app/ops/pilot/page.tsx` |
| Original survey route | Anonymous member survey form | `app/src/app/s/[token]/page.tsx`, `app/src/app/s/[token]/actions.ts` |
| Onboarding / privacy | Church create/join flow; pilot consent/privacy copy | `app/src/app/onboarding/page.tsx`, `app/src/app/privacy/page.tsx` |
| Auth callback | Supabase magic-link code exchange and role-based redirect | `app/src/app/auth/callback/route.ts` |
| Care service | Zod validation, PII scrub, consent check, privacy projection, analysis, imports, views | `app/src/lib/care/service.ts` |
| Planner service | Survey submission, need recompute, recommendations, picks, feedback | `app/src/lib/services.ts` |
| Care engine | Deterministic early-warning signals, severity, stats, weekly pulse | `app/src/lib/care/engine.ts` |
| Privacy projection | Single source of truth for viewer visibility/redaction | `app/src/lib/care/privacy.ts` |
| Care types | `Evidence` union, signals, `CareAnalysis`, connector/run types | `app/src/lib/care/types.ts` |
| Connectors | CSV spec registry, per-connector parsers, row validation | `app/src/lib/care/connectors.ts` |
| Ingest helpers | Row hashing, dedupe keys, merge/skip duplicates | `app/src/lib/care/ingest.ts` |
| Care text | Deterministic localized summary and signal/suggestion i18n keys | `app/src/lib/care/text.ts` |
| Planning engine | Need profiles (`needs.ts`), scoring/retrieval/MMR (`recommend.ts`), PII/crisis (`pii.ts`), keyword tag/embedding mocks (`text.ts`), synthetic answers, result projection | `app/src/lib/engine/*.ts` |
| AI adapter | OpenAI structured outputs + embeddings with deterministic fallbacks | `app/src/lib/ai/index.ts`, `app/src/lib/ai/mock.ts` |
| Repo switch | Chooses `SupabaseRepo` vs `DemoRepo`; exports `canAccessGroup` | `app/src/lib/data/index.ts` |
| Demo repo | In-memory cached JSON store implementing `Repo` and `CareRepo`; seeded data | `app/src/lib/data/demo.ts` |
| Supabase repos | Cookie-bound `SupabaseRepo` + `SupabaseCareRepo` via RLS/RPCs; service-role RPC submission | `app/src/lib/data/supabase.ts` |
| Supabase clients | Cookie server client (`server.ts`) and service-role admin client (`admin.ts`) | `app/src/lib/supabase/server.ts`, `app/src/lib/supabase/admin.ts` |
| Pilot domain | Consent copy/version, operator allowlist, scorecard computation/CSV, phase timing, provisioning/preflight pure logic | `app/src/lib/pilot/*.ts` |
| i18n | Request-scoped locale (cookie -> Accept-Language -> en), messages loading, toggle action | `app/src/i18n/locale.ts`, `app/src/i18n/request.ts`, `app/src/i18n/actions.ts` |
| UI primitives | Design-system components (Button, Card, Badge, Checkbox, ChoiceGroup, Input, Bar) | `app/src/components/ui/*.tsx` |
| Care components | ActionForm/ActionButton, brief card, forms, pulse trend, severity badge, unavailable | `app/src/components/care/*.tsx` |
| Pilot components | ConsentGate, LeaderSurveyForm, Scorecard | `app/src/components/pilot/*.tsx` |
| Shared components | SiteHeader, MobileNav, LoginForm, OnboardingForms, ImportForm, CopyButton, LanguageToggle, etc. | `app/src/components/*.tsx` |

## Pattern Overview

**Overall:** Layered server-first Next.js App Router application with a repository abstraction for dual runtime (demo vs Supabase), pure deterministic domain engines, an optional AI adapter, and privacy enforced by projection plus database RLS.

**Key Characteristics:**
- Server Components fetch through service functions; interactivity lives in small `"use client"` islands; mutations are Server Actions (`"use server"`) or route handlers.
- `getRepo()` returns the same `Repo` interface for Supabase and the local JSON demo store; the care hub is exposed as `repo.care` (`CareRepo`).
- Care reads/writes are wrapped by `app/src/lib/care/service.ts`: Zod validation at the boundary, PII scrubbing before storage/LLM, keyword crisis safety net, consent-version checks, privacy projection, then deterministic engine analysis.
- Supabase enforces authorization at the database boundary (RLS + `SECURITY DEFINER` RPCs, `care_evidence` has no direct select policy); service-layer checks and `projectForViewer` provide defense in depth.
- AI is an optional enhancement: without `OPENAI_API_KEY` or with `MOCK_AI=1`, every AI function has a deterministic fallback; care summaries may be polished by AI but severity/signals are fixed by the deterministic engine.
- No locale route segment: locale is resolved per request from cookie/Accept-Language; messages are `en` and `zh-Hant`.
- All pages/actions live under `app/src/app`; business logic lives under `app/src/lib`; shared UI under `app/src/components`.

## Layers

**Presentation (Server Components + Client Islands):**
- Purpose: Render localized pages and forms, enforce page-level auth/role redirects, provide accessible UI primitives.
- Location: `app/src/app/**/page.tsx`, `app/src/app/layout.tsx`, `app/src/components/**`
- Contains: server-rendered pages, client form components (`PulseForm`, `PrayerForm`, `SurveyForm`, `HubImportForm`, `LeaderSurveyForm`, etc.), UI primitives.
- Depends on: `app/src/lib/*` service functions, guards, i18n helpers, and server actions for mutations.
- Used by: end users (leader, pastor, member, operator, anonymous respondent).

**Server Actions & Route Handlers (mutations / HTTP boundary):**
- Purpose: Validate/auth-guard incoming form or JSON payloads, call services, revalidate paths, return action state or file/JSON responses.
- Location: `app/src/app/**/actions.ts`, `app/src/app/api/**/route.ts`, `app/src/app/auth/callback/route.ts`, `app/src/app/pastor/template.csv/route.ts`
- Contains: `"use server"` actions (often paired `FooAction`/`FooStateAction` variants for `useActionState`), auth actions (`signInWithEmail`, `demoSignIn`, `createChurch`, `joinChurch`, `signOut`), export/template/health routes.
- Depends on: `app/src/lib/care/service.ts`, `app/src/lib/services.ts`, `app/src/lib/pilot/*`, `app/src/lib/data`.
- Used by: client components (`useActionState`, plain `<form action>`), browser navigation, scripts/E2E health checks.

**Application / Service:**
- Purpose: Orchestrate validation, access checks, PII scrubbing, domain calls, persistence, and view assembly.
- Location: `app/src/lib/care/service.ts`, `app/src/lib/services.ts`, `app/src/lib/pilot/operator.ts`, `app/src/lib/supabase/guards.ts`, `app/src/lib/page-auth.ts`
- Contains: exported service functions returning view data or result objects; access helpers `requireUser`, `requireSeason`, `requireGroup`, `ownedGroup`, `accessibleGroup`, `requirePastor`, `activeLink`, `requireCareRepo`, `requireRole`, `requireGroupAccess`, `pageUser`, `siteOrigin`, `requireOperator`.
- Depends on: domain engines, `Repo`/`CareRepo`, `app/src/lib/ai`, `app/src/lib/engine/pii.ts`.
- Used by: pages, server actions, route handlers, scripts.

**Domain / Engines (pure):**
- Purpose: Deterministic computation over plain data.
- Location: `app/src/lib/care/{engine,privacy,connectors,ingest,text}.ts`, `app/src/lib/engine/{needs,recommend,pii,text,results,synthetic}.ts`, `app/src/lib/taxonomy.ts`, `app/src/lib/survey/questions.ts`, `app/src/lib/catalog/{load,parse}.ts`, `app/src/lib/csv.ts`, `app/src/lib/pilot/{consent,scorecard,survey,preflight,provisioning}.ts`
- Contains: early-warning signal detection, weekly pulse, privacy projection, CSV connector specs/parsers, dedupe keys, planning need/scoring/MMR algorithms, PII scrub and keyword crisis, catalog parsing, pilot scorecard math and provisioning plans.
- Depends on: only types/standard library (no DB, no React, no `next/*` except none).
- Used by: service layer, repo implementations (e.g., demo seed, Supabase wrapper uses `scorecard`), scripts, tests.

**AI Adapter:**
- Purpose: Wrap OpenAI structured outputs/embeddings behind functions with mock fallbacks.
- Location: `app/src/lib/ai/index.ts`, `app/src/lib/ai/mock.ts`
- Contains: `aiEnabled`, `embed`, `tagResource`, `analyseFreeText`, `explainRecommendations`, `generateSessionPlan`, `polishCareSummary`; deterministic fallbacks in `mock.ts`, `engine/text.ts`, `care/text.ts`.
- Depends on: `openai`, `zod`, taxonomy/engine helpers.
- Used by: service layer, repo (`SupabaseRepo.vectorRank` embeds query), scripts (`seed-catalog.ts`).

**Data Access:**
- Purpose: Persist/retrieve data behind `Repo` and `CareRepo`, translate between DB rows and domain types.
- Location: `app/src/lib/data/types.ts`, `app/src/lib/data/index.ts`, `app/src/lib/data/demo.ts`, `app/src/lib/data/supabase.ts`, `app/src/lib/care/repo.ts`, `app/src/lib/supabase/server.ts`, `app/src/lib/supabase/admin.ts`
- Contains: `Repo` interface, `CareRepo` interface, `DemoRepo` (JSON file, in-memory cache, all seed data), `SupabaseRepo` (cookie server client for RLS tables/RPCs; service-role client for `submitResponse`), `SupabaseCareRepo` (care RPCs + updates).
- Depends on: `@supabase/ssr`, `@supabase/supabase-js`, domain types/helpers.
- Used by: service layer, actions/pages via `getRepo()`, scripts.

**Persistence / Infrastructure:**
- Purpose: Schema, RLS policies, RPCs, catalog seed data, translations, deployment config.
- Location: `app/supabase/migrations/*.sql`, `app/supabase/tests/care_hub.sql`, `app/data/*`, `app/messages/*.json`, `app/next.config.ts`
- Contains: 8 SQL migrations (init schema, locked survey submit RPC, care hub tables, care hub RLS/RPCs, RLS hardening, pilot consent, pilot provisioning, pilot leader surveys); catalog seed JSON/CSV; `en.json` / `zh-Hant.json`; Next/Tailwind config and runtime file tracing include.
- Depends on: Supabase Postgres + pgvector; Next.js runtime.
- Used by: Supabase repo; catalog scripts; i18n request config.

## Data Flow

### Member Care Link (no login)

1. Page `/care/[token]` (`app/src/app/care/[token]/page.tsx`) calls `getMemberCarePage(token, repo)`.
2. `activeLink` validates token shape (`^[A-Za-z0-9_-]{1,64}$`), loads `care_links` via `repo.care.getCareLink`, requires `active` and a matching group/church. On Supabase, reads go through `get_care_link` and `list_group_prayers` RPCs.
3. `visiblePrayerBoard({ role: "member", groupId }, evidence)` in `app/src/lib/care/privacy.ts` returns only group-visible, non-crisis prayers with author/body.
4. Client forms `PulseForm` / `PrayerForm` (`app/src/components/care/`) invoke server actions in `app/src/app/care/[token]/actions.ts`.
5. `submitMemberCheckin` / `submitMemberPrayer` (`app/src/lib/care/service.ts`) parse with Zod, require `consentVersion === PILOT_CONSENT_VERSION`, resolve active link, scrub free text with `scrubPII`, call `analyseFreeText` (or mock) plus `keywordCrisis` on the original, build `NewEvidence` (`kind: "checkin" | "prayer"`), and call `care.appendEvidence`.
6. Supabase persists through service-role-only RPCs (`submit_care_checkin`, `submit_care_prayer`) defined in `app/supabase/migrations/20261218010100_care_hub_rls.sql`; demo mode mutates `app/.data/demo-db.json`.
7. Action calls `revalidatePath(/care/[token])`; response returns `{ ok, crisis }`; crisis UI renders Hong Kong support lines via `app/src/components/survey/crisis-resources.tsx`.

### Leader / Pastor Care Views

1. Pages call `requireRole` (`app/src/lib/supabase/guards.ts`) or `pageUser`/`requireUser`, then `requireGroupAccess` where group-scoped (`app/src/app/leader/care/[groupId]/page.tsx`, `app/src/app/pastor/care/[groupId]/page.tsx`).
2. Staff pages check `repo.getStaffConsent(user, PILOT_CONSENT_VERSION)`; if not accepted they render `ConsentGate` (`app/src/components/pilot/consent-gate.tsx`) instead of data.
3. If `!repo.care` they render `CareUnavailable` (`app/src/components/care/unavailable.tsx`).
4. `getLeaderGroupCare` / `getPastorGroupCare` / `getPastorCareOverview` / `getHubPageData` (`app/src/lib/care/service.ts`):
   - Load evidence via `care.listGroupEvidence` or `care.listChurchEvidence` (Supabase RPCs `evidence_for_leader` / `evidence_for_pastor` already redact at DB boundary).
   - Run `analyzeCare(evidence, { now, scope })` (`app/src/lib/care/engine.ts`), then `polishAnalysis` (optional AI wording via `polishCareSummary`, preserving severity/signals).
   - Build visible views through `visibleTimeline` / `visiblePrayerBoard` (`projectForViewer` in `app/src/lib/care/privacy.ts`), and `weeklyPulse`.
5. Leader/pastor actions in `app/src/app/leader/care/actions.ts`, `app/src/app/pastor/care/actions.ts`, `app/src/app/pastor/actions.ts` call service mutations (`createCareNote`, `createFollowUp`, `setFollowUpStatus`, `setPrayerStatus`, `prayForRequest`, `requestSupport`, `resolveSupportRequest`, `importConnectorCsv`, `createManualHubRecord`, catalog tag/import functions), then `revalidatePath` relevant routes.

### Original Survey -> Needs -> Recommendations -> Session Plan

1. `/s/[token]` (`app/src/app/s/[token]/page.tsx`) validates token shape and loads `getSurveyByToken`; renders `SurveyForm` (`app/src/components/survey/survey-form.tsx`).
2. `submitSurveyAction` (`app/src/app/s/[token]/actions.ts`) calls `submitSurvey` (`app/src/lib/services.ts`): Zod `surveyInputSchema`, token/open check, `scrubPII`, `analyseFreeText` on scrubbed text, keyword crisis safety net on original, then `repo.submitResponse` (Supabase uses `createSupabaseServiceClient().rpc("submit_survey_response", ...)` because the RPC is `service_role`-only per `app/supabase/migrations/20261114010000_lock_submit_rpc.sql`).
3. Leader season page actions (`app/src/app/leader/actions.ts`, `app/src/app/leader/seasons/[id]/actions.ts`) call:
   - `recomputeNeeds`: `computeMemberProfile` per response -> `computeGroupProfile` (`app/src/lib/engine/needs.ts`) -> `saveNeedProfile`.
   - `generateRecommendations`: `recommendOutcome` (`app/src/lib/engine/recommend.ts`: filter -> tag overlap + vector ranking via RRF -> weighted score -> MMR) with `vectorRank` (pgvector `match_resources` or demo cosine), then `explainRecommendations` -> `replaceRecommendations`.
   - `pickRecommendation`: `generateSessionPlan` -> `saveSessionPlan`; `recordFeedback` via `addFeedback`.
4. Leader-facing results are projected through `projectSeasonResults` (`app/src/lib/engine/results.ts`) so no names/raw free text leave the server.

### Hub CSV Import

1. `/pastor/hub` renders `HubImportForm` (`app/src/components/hub/import-form.tsx`) and connector cards from `IMPORT_CONNECTORS` / `PLANNED_CONNECTORS` (`app/src/lib/care/connectors.ts`).
2. `importConnectorAction` (`app/src/app/pastor/care/actions.ts`) enforces pastor role, size check, and calls `importConnectorCsv(user, connectorId, csv, repo)` (`app/src/lib/care/service.ts`).
3. `importConnectorCsv`: rejects `teaching_resources` here (handled in `/pastor` catalog import); validates connector, 512 KB cap, 1000-row cap; `parseConnectorCsv` parses every row against connector spec (exact group-name match, required columns, types); if any row errors, nothing is appended and a `ConnectorRun` with error count is recorded.
4. On success `care.appendEvidence` inserts with dedupe keys (`connectorId:externalId` or `connectorId:SHA-256(normalized row)` from `dedupeKeyFor`/`hashRow` in `app/src/lib/care/ingest.ts`), skipping existing keys; `recordConnectorRun` records an audit row; actions revalidate care routes.
5. Templates are generated by `GET /api/care/template/[connector]` (`app/src/app/api/care/template/[connector]/route.ts`); catalog template at `GET /pastor/template.csv` (`app/src/app/pastor/template.csv/route.ts`).

### Pilot Scorecard & Operator Flow

1. `/pastor/scorecard` (`app/src/app/pastor/scorecard/page.tsx`) requires pastor role + staff consent and calls `repo.getPilotScorecard(churchId, period)`, which in both repos builds a scorecard with `buildPilotScorecard` (`app/src/lib/pilot/scorecard.ts`).
2. `/ops/pilot` (`app/src/app/ops/pilot/page.tsx`) and `/api/ops/pilot/export` call `requireOperator` / `getOperatorSession` (`app/src/lib/pilot/operator.ts`): allowlist from `PILOT_OPERATOR_EMAILS`; in Supabase mode authenticated user email must be allowlisted, in demo mode the `pilot_operator` cookie (set by `demoOperatorSignIn`) is used. `loadOperatorData` aggregates per-church scorecards and open flags; `toOperatorCsv` exports.
3. Leader before/after surveys: `/leader/pilot-survey` (`app/src/app/leader/pilot-survey/page.tsx`) uses `phaseFor`/`timingFromChurch`/`isPhaseOpen` (`app/src/lib/pilot/survey.ts`) and repo methods `getLeaderSurvey`/`upsertLeaderSurvey`; comments are scrubbed with `scrubSurveyComment`.
4. CSV exports: `/api/pastor/scorecard/export` and `/api/ops/pilot/export` return `text/csv` attachments.

### Authentication & Onboarding

1. Supabase mode: `signInWithEmail` (`app/src/app/auth/actions.ts`) sends a magic link; `app/src/app/auth/callback/route.ts` exchanges the code for a session and redirects to `/ops/pilot` (operator without profile), `/onboarding` (no profile), `/pastor/care` (pastor), or `/leader` (leader).
2. `/onboarding` (`app/src/app/onboarding/page.tsx`) shows `OnboardingForms`; `createChurch` / `joinChurch` actions call Supabase RPCs `create_church` / `join_church` (with optional `pilot_key` lookup via `pilot_church_by_key`).
3. Demo mode: `demoSignIn(role)` sets `demo_user` cookie to seeded user id; `demoOperatorSignIn` sets `pilot_operator`; `resetDemo` restores `buildDemoDb()`.

**State Management:**
- No global client store. URL `searchParams` carry filters, pagination, and date ranges (`/pastor`, `/pastor/scorecard`, `/ops/pilot`).
- Server Components read fresh data via services; client forms use `useActionState` and `router.refresh()`; actions call `revalidatePath` after mutations.
- Cookies hold auth/demo session, operator demo session, and locale.
- Demo data is a module-level cache persisted to JSON (`DemoRepo` in `app/src/lib/data/demo.ts`); Supabase data is authoritative in Postgres.

## Key Abstractions

**`Repo` and `getRepo()`:**
- Purpose: Single storage contract for both runtimes so pages/services work unchanged in demo and Supabase modes.
- Examples: `app/src/lib/data/types.ts` (interface), `app/src/lib/data/index.ts` (`getRepo`, `canAccessGroup`), `app/src/lib/data/demo.ts` (`DemoRepo`), `app/src/lib/data/supabase.ts` (`SupabaseRepo`).
- Pattern: Repository + runtime factory. Optional methods (`getStaffConsent`, `getLeaderSurvey`, `getPilotScorecard`, etc.) keep feature availability explicit.

**`CareRepo` and `repo.care`:**
- Purpose: Care-hub persistence contract (links, evidence, follow-ups, prayers, prayers count, support requests, connector runs).
- Examples: `app/src/lib/care/repo.ts`; `DemoRepo` implements `Repo, CareRepo` with `readonly care = this` (`app/src/lib/data/demo.ts:522`); `SupabaseRepo` sets `this.care = new SupabaseCareRepo(...)` (`app/src/lib/data/supabase.ts:321`, class at line 158).
- Pattern: Optional capability on `Repo`; `requireCareRepo` throws `CareUnavailableError` when absent, pages render `<CareUnavailable />`. Supabase migration adds `care_links`, `care_evidence`, `connector_runs` with RLS/RPC access.

**`Evidence` union and `NewEvidence`:**
- Purpose: Typed care records (`checkin`, `prayer`, `care_note`, `support_request`, `event`, `attendance`, `follow_up`) with provenance (`source`: native channel vs import connector/batch), consent version, and `dedupeKey`.
- Examples: `app/src/lib/care/types.ts` (lines 14-126), DB mapping in `app/src/lib/data/supabase.ts` (`toCareRow`, `toEvidence`, `carePayload`).
- Pattern: Discriminated union in TS; in Postgres stored in `care_evidence` with shared columns plus JSON `payload` (`app/docs/pilot/care-hub-schema.md`).

**Privacy Projection (`CareViewer`, `ProjectedEvidence`):**
- Purpose: The single decision point for what a member/leader/pastor may see; returns redacted placeholder rows (no name/body/themes/scores) for hidden crisis/contact flags.
- Examples: `app/src/lib/care/privacy.ts` (`projectForViewer`, `visibleTimeline`, `visiblePrayerBoard`, `visibleFollowUps`), used throughout `app/src/lib/care/service.ts`.
- Pattern: Pure projection over evidence list; enforced again at DB boundary by `evidence_for_leader`/`evidence_for_pastor` RPCs (`app/supabase/migrations/20261218010100_care_hub_rls.sql`).

**Early-Warning Engine (`CareAnalysis`, `Signal`, `SuggestionCode`):**
- Purpose: Deterministic severity/signals/stats/summaries for a group.
- Examples: `app/src/lib/care/engine.ts` (`analyzeCare`, `weeklyPulse`, thresholds `WINDOW_DAYS=28`, `HALF=14`, `MIN_COHORT=3`, `LOW_COMPOSITE=2.0`, `TREND_DROP=0.75`, `TREND_CEILING=3.0`, `CRISIS_DAYS=14`, `SUPPORT_DAYS=14`, follow-up and attendance thresholds); text in `app/src/lib/care/text.ts`; types in `app/src/lib/care/types.ts` lines 148-215.
- Pattern: Pure deterministic analysis; AI only polishes `summary` text via `polishAnalysis` in `app/src/lib/care/service.ts` (severity/signals unchanged).

**Connectors (`ImportConnector`, `IMPORT_CONNECTORS`, `PLANNED_CONNECTORS`):**
- Purpose: Declarative CSV connector registry with per-connector column specs, sample CSV, and parser; planned connectors represented as cards.
- Examples: `app/src/lib/care/connectors.ts` (registry at lines 365-426, `parseConnectorCsv` at 438, `getImportConnector` at 434), ingest helpers `app/src/lib/care/ingest.ts`.
- Pattern: Registry + parser per connector, all-or-nothing validation, dedupe keys for idempotent re-import.

**Planning Engine (`GroupNeedProfile`, `RecommendationOutcome`, `Resource`, `CatalogEntry`):**
- Purpose: Compute member/group need profiles, retrieve and score resources, select diverse recommendations, project leader-safe results.
- Examples: `app/src/lib/engine/needs.ts` (`computeMemberProfile`, `computeGroupProfile`, `MIN_RESPONSES=3`, `PERCENT_MIN_RESPONSES=5`, `canShowBreakdown`), `app/src/lib/engine/recommend.ts` (`recommendOutcome`, `SCORE_WEIGHTS`, `RRF_K`, `RETRIEVE_N`, `MMR_LAMBDA`, `cosine`, `mmrSelect`), `app/src/lib/engine/results.ts` (`projectSeasonResults`), `app/src/lib/engine/synthetic.ts`.
- Pattern: Pure functions; orchestrated in `app/src/lib/services.ts`.

**PII & Crisis (`scrubPII`, `keywordCrisis`):**
- Purpose: Remove emails, HK phones, HKIDs, EN/ZH names before storage or LLM calls; keyword safety net for crisis detection.
- Examples: `app/src/lib/engine/pii.ts`; used in `app/src/lib/services.ts` (`submitSurvey`), `app/src/lib/care/service.ts` (`analyseText`, `createCareNote`, `createFollowUp`, `requestSupport`), `app/src/lib/pilot/survey.ts` (`scrubSurveyComment`), and server-action fallbacks (`app/src/app/care/[token]/actions.ts`, `app/src/app/leader/care/actions.ts`).
- Pattern: Scrub on server boundary, analyse scrubbed text, check original text with keyword net as fallback on parse failure.

**AI Boundary (`aiEnabled`, structured helpers):**
- Purpose: Optional OpenAI features with deterministic fallback and strict output schemas.
- Examples: `app/src/lib/ai/index.ts` (`aiEnabled`, `embed`, `tagResource`, `analyseFreeText`, `explainRecommendations`, `generateSessionPlan`, `polishCareSummary`), fallbacks in `app/src/lib/ai/mock.ts`, `app/src/lib/engine/text.ts`.
- Pattern: Adapter with runtime toggle; structured JSON Schema responses parsed by Zod; fallback results identical in shape.

**i18n (`Locale`, `LocalizedText`):**
- Purpose: Request-scoped `en` / `zh-Hant` UI, plus `{ en, zh }` localized care text and DB `_en`/`_zh` columns.
- Examples: `app/src/i18n/locale.ts` (`LOCALES`, `LOCALE_COOKIE`, `getLocale`), `app/src/i18n/request.ts`, `app/src/i18n/actions.ts` (`setLocaleAction`), `messages/en.json` + `messages/zh-Hant.json`, `LocalizedText` in `app/src/lib/care/types.ts`.
- Pattern: `next-intl` without locale route segment; namespace-based translations; key parity enforced by `app/src/__tests__/messages.test.ts`.

**Pilot Scorecard / Consent / Operator:**
- Purpose: Measure pilot outcomes (48-hour flag contact, weekly leader check-ins, prayer activity, matched before/after surveys) and gate staff UI behind consent.
- Examples: `app/src/lib/pilot/scorecard.ts` (`SCORECARD_THRESHOLDS`, `buildPilotScorecard`, `toScorecardCsv`, `periodFromQuery`), `app/src/lib/pilot/consent.ts` (`PILOT_CONSENT_VERSION`, `copyFor`, `hasAcceptedConsent`), `app/src/lib/pilot/survey.ts`, `app/src/lib/pilot/operator.ts`, `app/src/lib/pilot/preflight.ts`, `app/src/lib/pilot/provisioning.ts`.
- Pattern: Pure computation in lib; repo supplies scorecard rows; scripts drive provisioning/preflight/RLS verification.

## Entry Points

**Next.js pages (`app/src/app`):**
- `/` — `app/src/app/page.tsx` (landing, demo sign-in/reset, demo links).
- `/care/[token]` — `app/src/app/care/[token]/page.tsx` (member no-login care page; `metadata.robots` noindex).
- `/leader` — `app/src/app/leader/page.tsx`; `/leader/care/[groupId]` — `app/src/app/leader/care/[groupId]/page.tsx`; `/leader/seasons/[id]` — `app/src/app/leader/seasons/[id]/page.tsx`; `/leader/pilot-survey` — `app/src/app/leader/pilot-survey/page.tsx`.
- `/pastor/care` — `app/src/app/pastor/care/page.tsx`; `/pastor/care/[groupId]` — `app/src/app/pastor/care/[groupId]/page.tsx`; `/pastor/hub` — `app/src/app/pastor/hub/page.tsx`; `/pastor` — `app/src/app/pastor/page.tsx`; `/pastor/resources/[id]` — `app/src/app/pastor/resources/[id]/page.tsx`; `/pastor/scorecard` — `app/src/app/pastor/scorecard/page.tsx`.
- `/ops/pilot` — `app/src/app/ops/pilot/page.tsx` (with `app/src/app/ops/pilot/not-found.tsx`).
- `/s/[token]` — `app/src/app/s/[token]/page.tsx` (original survey; noindex).
- `/onboarding` — `app/src/app/onboarding/page.tsx`; `/privacy` — `app/src/app/privacy/page.tsx`.

**Route handlers:**
- `GET /api/health` — `app/src/app/api/health/route.ts` (reports storage `supabase|demo`, ai `openai|mock`).
- `GET /api/care/template/[connector]` — `app/src/app/api/care/template/[connector]/route.ts` (CSV template).
- `GET /api/pastor/scorecard/export` — `app/src/app/api/pastor/scorecard/export/route.ts` (pastor CSV, consent-gated).
- `GET /api/ops/pilot/export` — `app/src/app/api/ops/pilot/export/route.ts` (operator CSV, operator-gated).
- `GET /auth/callback` — `app/src/app/auth/callback/route.ts` (Supabase code exchange).
- `GET /pastor/template.csv` — `app/src/app/pastor/template.csv/route.ts` (catalog CSV template).

**Server Actions (`"use server"`):**
- Auth/onboarding: `app/src/app/auth/actions.ts` (`signInWithEmail`, `demoSignIn`, `demoOperatorSignIn`, `resetDemo`, `signOut`, `createChurch`, `joinChurch`).
- Original survey: `app/src/app/s/[token]/actions.ts` (`submitSurveyAction`).
- Leader planning: `app/src/app/leader/actions.ts` (groups, seasons, observations, needs, recommendations, feedback; plain + `*StateAction` variants).
- Leader care: `app/src/app/leader/care/actions.ts` (`submitLeaderCheckinAction`, `submitLeaderPrayerAction`, `prayForGroupRequestAction`, `setPrayerStatusAction`, `createFollowUpAction`, `setFollowUpStatusAction`, `createCareNoteAction`, `requestSupportAction`, `resolveSupportRequestAction` + form/state variants).
- Pastor care/hub: `app/src/app/pastor/care/actions.ts` (`importConnectorAction`, `createHubFollowUpAction`, `setHubFollowUpStatusAction`, `resolveSupportRequestAction`, `createHubManualAction` + form/state variants).
- Pastor catalog: `app/src/app/pastor/actions.ts` (`importCsvAction`, `updateCatalogEntryAction`, `bulkAllowAction`, `saveResourceTagsAction` + state variants).
- Member care: `app/src/app/care/[token]/actions.ts` (`submitMemberCheckinAction`, `submitMemberPrayerAction`, `prayForRequestAction`).

**CLI scripts (`app/scripts`, package scripts in `app/package.json`):**
- `app/scripts/seed-catalog.ts` (`npm run seed:catalog`) — load `data/bibleproject.json` + `data/rightnow-sample.csv`, tag/embed, upsert.
- `app/scripts/generate-responses.ts` (`npm run demo:responses`) — synthetic survey responses through `submitSurvey`.
- `app/scripts/verify-rls.ts` (`npm run verify:rls`) — cross-church isolation checks against staging.
- `app/scripts/provision-church.ts` (`npm run pilot:provision`), `app/scripts/pilot-preflight.ts` (`npm run pilot:preflight`), `app/scripts/check-staging-env.ts` — pilot ops.
- `app/verify/pii-scrub.ts` — standalone Node PII-leak checker (excluded from `tsconfig.json`).

**Documentation entry points:** `app/README.md` (current product/architecture overview), root `README.md`, `PRD.md` / `PRD.zh-TW.md`, `CLAUDE.md`, `app/docs/pilot/*.md` (onboarding, runbook, scorecard, care-hub-schema, staging-verification, quality-benchmark, jira-sync), `Plan/continue-transient-babbage.md` (backlog plan, not implemented in app).

## Architectural Constraints

- **Server-first rendering:** Pages are async Server Components; only form/toggle components are `"use client"` (`app/src/components/care/action-form.tsx`, `pray-form`, `pulse-form`, `hub/import-form.tsx`, `import-form.tsx`, `survey/survey-form.tsx`, `pilot/leader-survey-form.tsx`, `login-form.tsx`, `onboarding-forms.tsx`, `language-toggle.tsx`, `mobile-nav.tsx`, `nav-link.tsx`, `copy-button.tsx`, `relevance-input.tsx`, `submit-button.tsx`, `survey/crisis-resources.tsx`).
- **Module direction:** `app/src/lib` never imports from `app/src/app`; client components import server actions from `@/app/**/actions` (server actions are imported into client components as action references); server pages import from `@/lib/*`.
- **Dual runtime:** `getRepo()` switches on `supabaseConfigured()` (`NEXT_PUBLIC_SUPABASE_URL` + `NEXT_PUBLIC_SUPABASE_ANON_KEY`); both repos must keep parity (checked by `app/src/lib/care/__tests__/supabase-repo-parity.test.ts`). `DemoRepo` also implements `CareRepo`; `SupabaseRepo` supplies `SupabaseCareRepo`.
- **Authorization layers:** Page guards (`app/src/lib/supabase/guards.ts#requireRole`, `requireGroupAccess`; `app/src/lib/page-auth.ts#pageUser`), service checks (`app/src/lib/services.ts#requireUser`, `requireSeason`, `requireGroup`; `app/src/lib/care/service.ts#ownedGroup`, `accessibleGroup`, `requirePastor`, `activeLink`), and DB RLS/RPCs (`app/supabase/migrations/20261114000000_init.sql`, `20261218010100_care_hub_rls.sql`, `20261218030000_harden_rls.sql`, `20261218050000_pilot_leader_surveys.sql`). `submit_survey_response` is `service_role`-only (`20261114010000_lock_submit_rpc.sql`).
- **Supabase clients:** `createSupabaseServerClient` (`app/src/lib/supabase/server.ts`) is cookie-bound and subject to RLS; `createSupabaseServiceClient` (`app/src/lib/supabase/admin.ts`) bypasses RLS and must stay server-only (shell scripts, server actions, routes, `SupabaseRepo.submitResponse`).
- **Privacy invariants:** Evidence visibility/redaction goes through `projectForViewer`/`visible*` (`app/src/lib/care/privacy.ts`); unshared anonymous crisis/contact items appear only as redacted flags; members never see crisis prayers; crisis UI shows support lines first. Free text is scrubbed before storage and before LLM calls; `keywordCrisis` runs on original text as a net. Group breakdowns hidden below `MIN_RESPONSES=3` and percentages below `PERCENT_MIN_RESPONSES=5` (`app/src/lib/engine/needs.ts`).
- **Determinism vs AI:** `analyzeCare` thresholds in `app/src/lib/care/engine.ts` determine severity/signals; `polishCareSummary` may only change summary wording (`polishAnalysis` preserves everything else). Planner scoring weights/retrieval/MMR are pure constants in `app/src/lib/engine/recommend.ts`.
- **Consent versioning:** Care submissions require `consentVersion` equal to `PILOT_CONSENT_VERSION` (`app/src/lib/pilot/consent.ts`); staff pages check `repo.getStaffConsent(user, PILOT_CONSENT_VERSION)` and render `ConsentGate`; repo method `acceptStaffConsent` records acceptance.
- **Imports all-or-nothing:** `importConnectorCsv` validates every row before appending; exact group-name matching only (never auto-creates groups); idempotent via dedupe keys. Limits: 512 KB / 1000 rows.
- **i18n constraints:** No `[locale]` route segment; locale from `locale` cookie -> `Accept-Language` -> `en` (`app/src/i18n/locale.ts`); timezone `Asia/Hong_Kong` (`app/src/i18n/request.ts`); messages key trees must match between `app/messages/en.json` and `app/messages/zh-Hant.json` (`app/src/__tests__/messages.test.ts`); care `LocalizedText` uses `{ en, zh }` (note `zh`, not `zh-Hant`).
- **Build/config constraints:** `app/next.config.ts` wires `next-intl` (`./src/i18n/request.ts`), Tailwind v4 via `@tailwindcss/turbopack` loader, and `outputFileTracingIncludes: { "/**": ["./data/**/*"] }` so catalog seed files exist in demo mode. `app/tsconfig.json` maps `@/*` to `./src/*` and excludes `verify`; `app/vitest.config.ts` sets `environment: "node"` with OpenAI/Supabase env cleared and includes `src/**/*.test.{ts,tsx}`; `app/playwright.config.ts` starts production build on port 3100 with mocked AI, empty Supabase env (unless `E2E_HOSTED`), and throwaway `DEMO_DATA_FILE`.
- **Migrations:** Schema changes go through timestamped files in `app/supabase/migrations/`; `REQUIRED_MIGRATIONS` in `app/src/lib/pilot/preflight.ts` lists all 8 migrations and must be kept in sync; `app/supabase/tests/care_hub.sql` holds care-hub SQL checks.
- **No external state store:** No Redis/session DB; state is cookies + Supabase/JSON. No logging framework; `console.error` only in selected server actions/scripts.

## Anti-Patterns

### Filtering evidence visibility in pages or components

**What happens:** Reading raw `Evidence` and hiding fields/rows with ad-hoc checks in a page or UI component.
**Why it's wrong:** Privacy rules differ per viewer (`member` / `leader` / `pastor`) and must match redaction in DB RPCs; scattered filtering risks leaking names, notes, themes or scores.
**Do this instead:** Route all care reads through `app/src/lib/care/service.ts`, which uses `projectForViewer` / `visibleTimeline` / `visiblePrayerBoard` / `visibleFollowUps` from `app/src/lib/care/privacy.ts`; DB reads go through `evidence_for_leader` / `evidence_for_pastor`.

### Calling AI on raw user text

**What happens:** Passing unscrubbed free text/notes to `analyseFreeText` or other AI helpers.
**Why it's wrong:** PII could leave the server or reach logs; anonymity invariant is broken.
**Do this instead:** Scrub first with `scrubPII` (`analyseText` in `app/src/lib/care/service.ts`), send scrubbed text to AI, keep `keywordCrisis` on original as a safety net; store scrubbed text.

### Writing care evidence with direct Supabase table calls

**What happens:** Inserting/selecting `care_evidence` directly via the authenticated client.
**Why it's wrong:** `care_evidence` has no direct select policy or insert/update grants; writes must go through validated RPCs or the service role, and member writes are token-scoped service-role RPCs.
**Do this instead:** Use `CareRepo` methods via `repo.care` (`appendEvidence`, `updateFollowUp`, `updatePrayerStatus`, `incrementPrayed`, `resolveSupportRequest`), which map to the RPCs in `app/supabase/migrations/20261218010100_care_hub_rls.sql` / service-role client.

### Querying Supabase directly from pages instead of `getRepo()`

**What happens:** Bypassing `app/src/lib/data` in a page/action.
**Why it's wrong:** Breaks demo mode (where `DemoRepo` serves seeded data and cookies) and duplicates RLS/authorization logic.
**Do this instead:** Call service functions or `getRepo()`; only onboarding/auth routes (`app/src/app/onboarding/page.tsx`, `app/src/app/auth/callback/route.ts`, `app/src/app/auth/actions.ts`) use `createSupabaseServerClient()` directly, guarded by `supabaseConfigured()`.

### Trusting AI output for care severity or signals

**What happens:** Letting `polishCareSummary` or another LLM call alter `severity`, `signals`, or stats.
**Why it's wrong:** Early-warning thresholds are deterministic constants in `app/src/lib/care/engine.ts`; inconsistency would change who gets flagged.
**Do this instead:** Keep `polishAnalysis` replacing only `summary` (`app/src/lib/care/service.ts`), and keep planner rationales limited to provided resources/stats (`explainRecommendations`).

### Partially importing a CSV or auto-creating groups

**What happens:** Appending valid rows while skipping invalid ones, or creating groups from unknown CSV names.
**Why it's wrong:** Violates the all-or-nothing import invariant and hides data-quality errors; group matching is exact by design.
**Do this instead:** Return row errors before any append (`parseConnectorCsv` + `importConnectorCsv` in `app/src/lib/care/connectors.ts` / `app/src/lib/care/service.ts`), record a `ConnectorRun` with `errors`, and require existing exact group names.

### Adding a `[locale]` route segment or hardcoding translations

**What happens:** Moving routes under `app/src/app/[locale]` or putting literal UI strings in components.
**Why it's wrong:** Locale is request-scoped by cookie/Accept-Language (`app/src/i18n/locale.ts`); messages key parity tests expect `messages/en.json` and `messages/zh-Hant.json` trees to match.
**Do this instead:** Use `getTranslations` / `useTranslations` with namespaces, and add keys to both message files (`app/src/__tests__/messages.test.ts` guards missing keys).

### Skipping Zod validation or consent version checks in actions

**What happens:** Passing `FormData`/JSON straight to repo methods or omitting `consentVersion`.
**Why it's wrong:** Supabase service-role paths bypass RLS and action payloads are untrusted input.
**Do this instead:** Validate with the Zod schemas in `app/src/lib/care/service.ts` / `app/src/lib/services.ts`, verify tokens (`^[A-Za-z0-9_-]{1,64}$`), require `PILOT_CONSENT_VERSION`, and use `AccessError`/`notFound()` patterns.

## Error Handling

**Strategy:** Expected domain/validation failures return discriminated result objects; authorization/lookup failures throw typed errors handled at the page/service boundary; HTTP handlers return status codes.

**Patterns:**
- Result objects: `SubmitResult` (`{ ok, crisis, error? }`) in `app/src/lib/care/service.ts` and `app/src/lib/services.ts`; `ImportResult` (`{ imported, skipped, errors, error? }`); action state types (`FormActionState`, `ActionState`, `ImportState`) consumed by client forms with `useActionState`.
- Typed exceptions: `AccessError` (`app/src/lib/services.ts`) for not-allowed/not-found, `CareUnavailableError` (`app/src/lib/care/service.ts`) when `repo.care` is missing. Pages catch `AccessError` and call `notFound()`; missing care capability renders `<CareUnavailable />` (`app/src/components/care/unavailable.tsx`).
- Page guards redirect: `requireRole` redirects wrong roles to their home or `/`; `pageUser` redirects unauthenticated users to `/` or `/onboarding` (`app/src/lib/page-auth.ts`, `app/src/lib/supabase/guards.ts`).
- Crisis safety fallback: actions wrap submissions in try/catch and run `keywordCrisis` on raw input when parsing/processing throws (`fallbackCrisis` in `app/src/app/care/[token]/actions.ts`, `noteFallback` in `app/src/app/leader/care/actions.ts`).
- Server action wrappers: most actions catch errors and return generic `{ error: "unavailable" | "invalid" }` so UI can render an alert instead of crashing (`app/src/app/pastor/care/actions.ts`, `app/src/app/leader/care/actions.ts`).
- DB errors: `check()` in `app/src/lib/data/supabase.ts` throws `Error(res.error.message)`; vector ranking failure is tolerated with `.catch(() => undefined)` in `app/src/lib/services.ts#generateRecommendations`.
- HTTP handlers: return `new Response("Forbidden", { status: 403 })` / `"Not found"` / `404`, redirects via `NextResponse.redirect` (`app/src/app/auth/callback/route.ts`, export routes, template route).
- `not-found` UI: `app/src/app/ops/pilot/not-found.tsx` for operator route.

## Cross-Cutting Concerns

**Logging:** No logging library; `console.error` / `console.log` in scripts and selected action catch blocks (`app/src/app/s/[token]/actions.ts`); `/api/health` reports active modes (`app/src/app/api/health/route.ts`).

**Validation:** Zod schemas at service entry points (`app/src/lib/services.ts#surveyInputSchema`, schemas in `app/src/lib/care/service.ts`), token/length regex guards, CSV size/row limits (`importConnectorCsv`), CSV row parsers (`app/src/lib/care/connectors.ts`), DB CHECK/RLS/RPC enforcement (`app/supabase/migrations/*.sql`).

**Authentication:** Supabase magic link (`app/src/app/auth/actions.ts`, `app/src/app/auth/callback/route.ts`) with profiles/roles/church; demo cookie `demo_user` (`app/src/lib/data/demo.ts`); operator allowlist via `PILOT_OPERATOR_EMAILS` + `pilot_operator` demo cookie (`app/src/lib/pilot/operator.ts`); member access via capability `care_links.token` / survey token (no account); staff and member consent versions (`app/src/lib/pilot/consent.ts`, migration `20261218040000_pilot_consent.sql`).

**i18n:** `next-intl` request-scoped locale (`app/src/i18n/locale.ts`, `app/src/i18n/request.ts`), messages in `app/messages/en.json` and `app/messages/zh-Hant.json`, `LanguageToggle` (`app/src/components/language-toggle.tsx`) calls `setLocaleAction`; care domain localized summaries in `app/src/lib/care/text.ts` (`LocalizedText` `{ en, zh }`), resource titles/descriptions have `_zh` columns.

**Accessibility:** Skip link and `<main id="main-content">` in `app/src/app/layout.tsx`; shared `ChoiceGroup` native radio/checkbox control with fieldset/legend and keyboard behavior (`app/src/components/ui/choice-group.tsx`); reduced-motion CSS in `app/src/app/globals.css`; `data-testid` attributes used broadly for E2E; crisis resources shown before thank-you copy (`app/src/components/survey/crisis-resources.tsx`).

---

*Architecture analysis: 2026-12-20*
