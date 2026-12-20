---
last_mapped_commit: dc7dfaaeebbf7cbcf278ad82df05d3ed72353998
last_mapped_at: 2026-12-20
---
# Codebase Structure

**Analysis Date:** 2026-12-20

## Directory Layout

```text
HK-Hack26-1-Leading-Well/
├── CLAUDE.md                       # Agent/project guidance (architecture, invariants, commands)
├── README.md                       # Older Care Group Planner overview (app/README.md is current)
├── PRD.md / PRD.zh-TW.md           # Product background (EN / 繁中)
├── Care-Group-Planner-Season-Statechart.pdf
├── Leading-Well-statecharts.pdf
├── Plan/
│   └── continue-transient-babbage.md   # 3-church pilot backlog plan (not implemented in app)
├── .claude/
│   └── skills/verify-pii-scrub/SKILL.md  # PII scrub verification protocol
├── .planning/
│   └── codebase/                   # These codebase analysis documents
└── app/                            # Next.js 16 App Router application (all npm commands run here)
    ├── package.json / package-lock.json
    ├── next.config.ts              # next-intl plugin, Tailwind turbopack loader, data file tracing
    ├── tsconfig.json               # strict TS, "@/*" -> "./src/*", excludes verify/
    ├── eslint.config.mjs           # ESLint flat config (Next core-web-vitals + TS)
    ├── vitest.config.ts            # Unit/integration tests under src/**/*.test.{ts,tsx}
    ├── playwright.config.ts        # E2E on port 3100, offline demo + MOCK_AI=1
    ├── README.md                   # Current product, routes, privacy, pilot docs index
    ├── .env.example                # Env template (committed; real .env* files are gitignored)
    ├── data/                       # Committed catalog seeds: bibleproject.json, rightnow-sample.csv, rightnow-template.csv
    ├── docs/
    │   └── pilot/                  # Pilot onboarding/runbook/scorecard/schema/staging/benchmark docs, reviews/, media/
    ├── e2e/                        # Playwright specs (*.spec.ts)
    ├── messages/                   # en.json, zh-Hant.json (identical key trees)
    ├── public/                     # Static SVG assets
    ├── scripts/                    # tsx CLI/ops scripts (seed, demo, verify-rls, pilot provisioning/preflight)
    ├── supabase/
    │   ├── migrations/             # Timestamped SQL migrations (schema, RLS, RPCs, pilot)
    │   └── tests/care_hub.sql      # Care hub SQL checks
    ├── verify/                     # Standalone Node PII scrub verifier, baseline JSON, screenshots/ (excluded from TS)
    └── src/
        ├── __tests__/              # Cross-cutting tests: copy, guards, messages parity
        ├── app/                    # App Router routes, layouts, server actions, route handlers
        ├── components/             # Server + client UI components
        ├── i18n/                   # Locale resolution, next-intl request config, locale action, tests
        └── lib/                    # Domain logic, services, AI, data repos, pilot, Supabase clients, tests
```

## Directory Purposes

**`app/`:**
- Purpose: The complete Next.js 16 (App Router) + React 19 application; npm scripts run from here.
- Contains: configs, `src/`, `data/`, `messages/`, `supabase/`, `scripts/`, `e2e/`, `verify/`, `docs/`.
- Key files: `app/package.json`, `app/next.config.ts`, `app/README.md`, `app/tsconfig.json`.

**`app/src/app/`:**
- Purpose: All routes and server mutations.
- Contains: Server Component pages (`page.tsx`), root `layout.tsx` and `globals.css`, route-level `"use server"` actions files (`actions.ts`), route handlers (`api/**/route.ts`, `auth/callback/route.ts`, `pastor/template.csv/route.ts`), `not-found.tsx`.
- Key files: `app/src/app/page.tsx`, `app/src/app/layout.tsx`, `app/src/app/care/[token]/page.tsx`, `app/src/app/leader/page.tsx`, `app/src/app/pastor/care/page.tsx`, `app/src/app/ops/pilot/page.tsx`.

**`app/src/components/`:**
- Purpose: Shared UI, grouped by feature area.
- Contains:
  - `ui/` — design-system primitives: `badge.tsx`, `bar.tsx`, `button.tsx`, `card.tsx`, `checkbox.tsx`, `choice-group.tsx`, `input.tsx` (+ `ui/__tests__/`).
  - `care/` — care hub forms/views: `action-form.tsx` (ActionForm/ActionButton), `care-brief-card.tsx`, `pray-button.tsx`, `prayer-form.tsx`, `pulse-form.tsx`, `pulse-trend.tsx`, `severity-badge.tsx`, `unavailable.tsx`.
  - `hub/import-form.tsx` — care-hub CSV import form.
  - `pilot/` — `consent-gate.tsx`, `leader-survey-form.tsx`, `scorecard.tsx`.
  - `survey/` — `survey-form.tsx`, `crisis-resources.tsx` (+ `__tests__/survey-help.test.tsx`).
  - Root-level shared: `site-header.tsx`, `mobile-nav.tsx`, `nav-link.tsx`, `language-toggle.tsx`, `login-form.tsx`, `onboarding-forms.tsx`, `import-form.tsx`, `copy-button.tsx`, `submit-button.tsx`, `relevance-input.tsx`.
- Key files: `app/src/components/ui/choice-group.tsx`, `app/src/components/care/action-form.tsx`, `app/src/components/survey/crisis-resources.tsx`.

**`app/src/lib/`:**
- Purpose: All non-UI application logic, framework-agnostic domain code, data access, and server services.
- Contains:
  - `care/` — care hub: `types.ts`, `repo.ts`, `privacy.ts`, `engine.ts`, `connectors.ts`, `ingest.ts`, `text.ts`, `service.ts`, `__tests__/`.
  - `engine/` — original planner algorithms: `needs.ts`, `recommend.ts`, `pii.ts`, `text.ts`, `results.ts`, `synthetic.ts`, `__tests__/`.
  - `ai/` — OpenAI adapter `index.ts` + deterministic `mock.ts`.
  - `data/` — `types.ts` (`Repo`), `index.ts` (`getRepo`), `demo.ts` (`DemoRepo` + seed), `supabase.ts` (`SupabaseRepo`, `SupabaseCareRepo`).
  - `pilot/` — `consent.ts`, `operator.ts`, `preflight.ts`, `provisioning.ts`, `scorecard.ts`, `survey.ts`, `__tests__/`.
  - `supabase/` — `server.ts` (cookie client, `supabaseConfigured`), `admin.ts` (service-role client), `guards.ts` (page role/group guards).
  - `catalog/` — `load.ts`, `parse.ts` (data seed loading and CSV/BibleProject parsing).
  - `survey/questions.ts`, `taxonomy.ts` — questionnaire and fixed tag taxonomy.
  - `services.ts` — original planner orchestration, `AccessError`, `requireUser`/`requireSeason`/`requireGroup`.
  - `page-auth.ts` — `pageUser`, `siteOrigin`.
  - `csv.ts`, `utils.ts` — CSV parser/serializer, `cn` class helper.
- Key files: `app/src/lib/care/service.ts` (largest service, 893 lines), `app/src/lib/care/privacy.ts`, `app/src/lib/care/engine.ts`, `app/src/lib/data/index.ts`, `app/src/lib/data/types.ts`, `app/src/lib/services.ts`.

**`app/src/i18n/`:**
- Purpose: Request-scoped locale handling without locale route segments.
- Contains: `locale.ts` (LOCALES, cookie/Accept-Language resolution), `request.ts` (next-intl config, `Asia/Hong_Kong` timezone), `actions.ts` (`setLocaleAction`), `__tests__/locale.test.ts`.
- Key files: `app/src/i18n/locale.ts`, `app/src/i18n/request.ts`.

**`app/src/__tests__/`:**
- Purpose: Cross-cutting tests.
- Contains: `copy.test.ts`, `guards.test.ts`, `messages.test.ts` (i18n key-tree parity and missing keys).

**`app/supabase/`:**
- Purpose: Database schema, RLS, RPCs, SQL tests.
- Contains: `migrations/20261114000000_init.sql`, `20261114010000_lock_submit_rpc.sql`, `20261218010000_care_hub.sql`, `20261218010100_care_hub_rls.sql`, `20261218030000_harden_rls.sql`, `20261218040000_pilot_consent.sql`, `20261218041000_pilot_provisioning.sql`, `20261218050000_pilot_leader_surveys.sql`; `tests/care_hub.sql`.
- Key files: `app/supabase/migrations/20261218010100_care_hub_rls.sql`, `app/supabase/migrations/20261114010000_lock_submit_rpc.sql`.

**`app/scripts/`:**
- Purpose: CLI/operator scripts run with `tsx` via npm scripts.
- Contains: `seed-catalog.ts`, `generate-responses.ts`, `verify-rls.ts`, `provision-church.ts`, `pilot-preflight.ts`, `check-staging-env.ts`.
- Key files: `app/scripts/seed-catalog.ts`, `app/scripts/verify-rls.ts`.

**`app/e2e/`:**
- Purpose: Playwright end-to-end coverage (offline demo mode by default; hosted lane when `E2E_HOSTED`/`STAGING_SUPABASE_*` set).
- Contains: `smoke.spec.ts`, `care-hub.spec.ts`, `care-hub-hosted.spec.ts`, `navigation.spec.ts`, `frontend-quality.spec.ts`, `member-care-mobile.spec.ts`, `season-privacy.spec.ts`, `checkbox-targets.spec.ts`, `benchmark-screenshots.spec.ts`.
- Key files: `app/e2e/care-hub.spec.ts`, `app/e2e/care-hub-hosted.spec.ts`, `app/e2e/frontend-quality.spec.ts`.

**`app/verify/`:**
- Purpose: Standalone PII-leak verifier and evidence artifacts; excluded from `tsconfig.json`.
- Contains: `pii-scrub.ts`, `pii-scrub-baseline.json`, `screenshots/`.
- Key files: `app/verify/pii-scrub.ts`.

**`app/docs/pilot/`:**
- Purpose: Pilot operations, scoring, schema docs, and benchmark records.
- Contains: `onboarding.md`, `runbook.md`, `scorecard.md`, `care-hub-schema.md`, `staging-verification.md`, `quality-benchmark.md`, `jira-sync.md`, `reviews/` (critic reports + rounds), `media/` (screenshots/videos).

**`app/data/`:**
- Purpose: Committed seed catalog inputs read at runtime/seed time.
- Contains: `bibleproject.json`, `rightnow-sample.csv`, `rightnow-template.csv`.

**`app/messages/`:**
- Purpose: UI translation catalogs for next-intl.
- Contains: `en.json`, `zh-Hant.json` (namespaces: `nav`, `common`, `landing`, `onboarding`, `leader`, `season`, `pastor`, `survey`, `pilot`, `scorecard`, `ops`, `care`, `member`, `leaderHub`, `pastorCare`, `hub`, `privacy`).

**`app/public/`:**
- Purpose: Static assets served at root (Next starter SVGs only; no custom assets detected).

**`Plan/`:**
- Purpose: Backlog planning document (`continue-transient-babbage.md`); not wired into the app.

**`.claude/skills/verify-pii-scrub/`:**
- Purpose: Project skill instructing how to run and interpret the PII scrub verification.

## Key File Locations

**Entry Points:**
- `app/src/app/layout.tsx`: Root layout, locale/messages provider, skip link, `SiteHeader`, footer.
- `app/src/app/page.tsx`: Landing page with demo sign-in/reset and demo route links.
- `app/src/app/care/[token]/page.tsx`: Member care link page (no login).
- `app/src/app/leader/page.tsx`: Leader care-first groups page.
- `app/src/app/leader/care/[groupId]/page.tsx`: Leader group care dashboard.
- `app/src/app/leader/seasons/[id]/page.tsx`: Original planning season dashboard.
- `app/src/app/pastor/care/page.tsx`: Pastor early-warning overview.
- `app/src/app/pastor/care/[groupId]/page.tsx`: Pastor group care brief.
- `app/src/app/pastor/hub/page.tsx`: Care hub (connectors, imports, manual records, timeline).
- `app/src/app/pastor/page.tsx`: Catalog management.
- `app/src/app/pastor/scorecard/page.tsx`: Pastor pilot scorecard.
- `app/src/app/ops/pilot/page.tsx`: Operator pilot overview.
- `app/src/app/s/[token]/page.tsx`: Original member survey.
- `app/src/app/onboarding/page.tsx`: Church create/join onboarding.
- `app/src/app/api/health/route.ts`: Runtime mode health check.
- `app/src/app/auth/callback/route.ts`: Supabase magic-link callback.
- `app/src/app/auth/actions.ts`: Auth, demo, onboarding server actions.

**Configuration:**
- `app/package.json`: Dependencies and scripts (`dev`, `build`, `lint`, `typecheck`, `test`, `e2e`, `seed:catalog`, `demo:responses`, `verify:rls`, `pilot:provision`, `pilot:preflight`, `pilot:staging-check`).
- `app/next.config.ts`: next-intl plugin, Tailwind v4 turbopack rule, `outputFileTracingIncludes` for `./data/**/*`.
- `app/tsconfig.json`: Path alias `@/*` -> `./src/*`, strict, excludes `verify`.
- `app/eslint.config.mjs`: Next core-web-vitals + TypeScript, `_`-prefixed unused vars ignored.
- `app/vitest.config.ts`: Node env, `src/**/*.test.{ts,tsx}`, AI/Supabase env cleared.
- `app/playwright.config.ts`: Port 3100, production build + start, offline demo env or `E2E_HOSTED` staging env.
- `app/.env.example`: Environment variable template (existence noted; contents not read). Real `.env*` files are gitignored.

**Core Logic:**
- `app/src/lib/care/service.ts`: Care hub validation, privacy, mutations, views, imports.
- `app/src/lib/care/engine.ts`: Deterministic early-warning analysis and weekly pulse.
- `app/src/lib/care/privacy.ts`: `projectForViewer` and visibility wrappers.
- `app/src/lib/care/connectors.ts`: CSV connector specs and parsers.
- `app/src/lib/care/ingest.ts`: Dedupe key hashing and merge.
- `app/src/lib/care/text.ts`: Deterministic localized care summaries/labels.
- `app/src/lib/care/types.ts`: Evidence union and analysis types.
- `app/src/lib/care/repo.ts`: `CareRepo` interface.
- `app/src/lib/services.ts`: Planner orchestration and access checks.
- `app/src/lib/engine/needs.ts`: Member/group need computation.
- `app/src/lib/engine/recommend.ts`: Filtering, RRF, scoring, MMR.
- `app/src/lib/engine/pii.ts`: `scrubPII`, `keywordCrisis`.
- `app/src/lib/ai/index.ts` / `mock.ts`: AI adapter + fallbacks.
- `app/src/lib/data/types.ts` / `index.ts` / `demo.ts` / `supabase.ts`: Repo abstraction and implementations.
- `app/src/lib/supabase/server.ts` / `admin.ts` / `guards.ts`: Supabase clients and page guards.
- `app/src/lib/pilot/scorecard.ts` / `consent.ts` / `survey.ts` / `operator.ts`: Pilot domain logic.
- `app/src/lib/pilot/preflight.ts` / `provisioning.ts`: Pilot ops helpers (required env/migrations, config parsing/plan).
- `app/src/lib/taxonomy.ts` / `survey/questions.ts`: Tag and questionnaire definitions.

**Testing:**
- `app/src/lib/care/__tests__/` — `engine.test.ts`, `privacy.test.ts`, `connectors.test.ts`, `supabase-repo-parity.test.ts`, `fixtures.ts`.
- `app/src/lib/engine/__tests__/` — `needs.test.ts`, `recommend.test.ts`, `pii.test.ts`, `text.test.ts`, `results.test.ts`.
- `app/src/lib/pilot/__tests__/` — `consent.test.ts`, `operator.test.ts`, `preflight.test.ts`, `provisioning.test.ts`, `scorecard.test.ts`, `survey.test.ts`.
- `app/src/components/survey/__tests__/survey-help.test.tsx`, `app/src/components/ui/__tests__/design-system.test.tsx`.
- `app/src/i18n/__tests__/locale.test.ts`, `app/src/__tests__/{copy,guards,messages}.test.ts`.
- `app/e2e/*.spec.ts` — Playwright.
- `app/supabase/tests/care_hub.sql` — SQL-level checks.
- `app/verify/pii-scrub.ts` — standalone PII verifier.

## Naming Conventions

**Files:**
- App Router special files: `page.tsx`, `layout.tsx`, `route.ts`, `actions.ts`, `not-found.tsx`, `globals.css`; routes use lowercase segments with bracket params (`[token]`, `[groupId]`, `[id]`, `[connector]`).
- Components: kebab-case files (`pulse-form.tsx`, `care-brief-card.tsx`, `leader-survey-form.tsx`), PascalCase exported functions/components (`PulseForm`, `CareBriefCard`, `LeaderSurveyForm`).
- Lib modules: lowercase single-word or compound concept names (`needs.ts`, `recommend.ts`, `connectors.ts`, `ingest.ts`, `privacy.ts`, `provisioning.ts`).
- Server actions: suffixed `Action` (`submitSurveyAction`, `createCareNoteAction`); `useActionState`-compatible variants suffixed `StateAction` (`createGroupStateAction`, `setHubFollowUpStatusStateAction`) or form variants `FormAction`; state types `FormActionState`, `ActionState`, `ImportState`, `SubmitResult`, `ImportResult`.
- Tests: `*.test.ts` / `*.test.tsx` under adjacent `__tests__/`; fixtures `fixtures.ts`; E2E `*.spec.ts` under `app/e2e/`.
- Scripts: kebab-case `.ts` under `app/scripts/`; npm scripts use colon namespaces (`seed:catalog`, `demo:responses`, `verify:rls`, `pilot:preflight`).
- Migrations: `YYYYMMDDHHMMSS_snake_case.sql` under `app/supabase/migrations/`.
- Docs: kebab-case `.md` under `app/docs/pilot/`.

**Functions:**
- camelCase; service functions are verb-first (`getLeaderGroupCare`, `submitMemberCheckin`, `createCareNote`, `importConnectorCsv`, `recomputeNeeds`, `generateRecommendations`).
- Access guards: `require*` (`requireUser`, `requireSeason`, `requireGroup`, `requirePastor`, `requireRole`, `requireGroupAccess`, `requireOperator`, `requireCareRepo`, `requireCare`).
- Visibility helpers: `visible*` / `project*` (`visibleTimeline`, `visiblePrayerBoard`, `visibleFollowUps`, `projectForViewer`, `projectSeasonResults`).
- Pure engine functions: `analyzeCare`, `weeklyPulse`, `computeMemberProfile`, `computeGroupProfile`, `recommendOutcome`, `scrubPII`, `keywordCrisis`, `buildPilotScorecard`, `buildPlan`.
- Repo mappers in `app/src/lib/data/supabase.ts`: `toResource`, `toRecommendation`, `toCareRow`, `toEvidence`, `toCareLink`, `toConnectorRun`, `toLeaderSurvey`.

**Variables:**
- camelCase; constants UPPER_SNAKE at module top (`WINDOW_DAYS`, `HALF`, `MIN_COHORT`, `LOW_COMPOSITE`, `TREND_DROP`, `TREND_CEILING`, `CRISIS_DAYS`, `SUPPORT_DAYS`, `SCORE_WEIGHTS`, `RRF_K`, `RETRIEVE_N`, `MMR_LAMBDA`, `MIN_RESPONSES`, `PERCENT_MIN_RESPONSES`, `PILOT_CONSENT_VERSION`, `SCORECARD_THRESHOLDS`, `IMPORT_CONNECTORS`, `PLANNED_CONNECTORS`, `REQUIRED_ENV`, `REQUIRED_MIGRATIONS`, `OPERATOR_COOKIE`, `DEMO_COOKIE`, `DEMO_TOKEN`, `LOCALE_COOKIE`).
- SQL/DB columns snake_case (mapped to camelCase TS types in `app/src/lib/data/supabase.ts`).
- Localized data: DB columns/fields use `_en` / `_zh` / `_zh-Hant` (`title_zh`, `description_zh`, `label_en`, `label_zh`); care domain `LocalizedText` uses `{ en, zh }` (`app/src/lib/care/types.ts`).

**Types:**
- PascalCase interfaces/types (`Repo`, `CareRepo`, `Evidence`, `NewEvidence`, `CareAnalysis`, `Signal`, `SuggestionCode`, `CareViewer`, `ProjectedEvidence`, `GroupNeedProfile`, `RecommendationOutcome`, `PilotScorecard`, `SurveyAnswers`, `LeaderSurveyResponse`).
- Discriminated unions on `kind` (`Evidence`) or `role` (`CareViewer`, `CheckinAuthor`, `PrayerAuthor`); string literal unions for enums (`Severity`, `ImportConnectorId`, `FollowUpStatus`, `SeasonStatus`, `Role`, `Locale`).
- Validation schemas camelCase with `Schema` suffix (`surveyInputSchema`, `memberCheckinSchema`, `careNoteSchema`, `manualHubSchema`).

**Messages (i18n):**
- Namespaces camelCase (`pastorCare`, `leaderHub`, `care`, `member`, `hub`, `pilot`, `scorecard`, `ops`); nested keys are dot paths and camelCase (`t("stats.groupsAttention")`, `t("signals.crisis")`); key trees must match between `en.json` and `zh-Hant.json`.

## Where to Add New Code

**New Feature (Care Hub or Planner):**
- Business logic: add/extend a service in `app/src/lib/care/service.ts` (care hub) or `app/src/lib/services.ts` (planner). Keep Zod validation, PII scrub, access checks, and privacy projection here.
- Pure algorithms/types: `app/src/lib/care/*` (care hub) or `app/src/lib/engine/*` (planner), with tests under the matching `__tests__/`.
- Route: create `app/src/app/<segment>/page.tsx` (Server Component) and sibling `actions.ts` (`"use server"`) for mutations; use guards from `app/src/lib/supabase/guards.ts` (`requireRole`, `requireGroupAccess`) and consent check `repo.getStaffConsent(user, PILOT_CONSENT_VERSION)` for staff pages.
- UI: feature components under `app/src/components/<area>/` (e.g., `care/`, `pilot/`, `survey/`); shared primitives under `app/src/components/ui/`.
- Strings: add keys to both `app/messages/en.json` and `app/messages/zh-Hant.json`.
- Tests: unit tests under `__tests__/` next to the module; add E2E flow in `app/e2e/*.spec.ts`.

**New Evidence Kind / Care Data Field:**
- Types: `app/src/lib/care/types.ts` (union member + visibility flags + `NewEvidence`).
- Persistence: `CareRepo` in `app/src/lib/care/repo.ts`; implement in `DemoRepo` (`app/src/lib/data/demo.ts`) and `SupabaseCareRepo` (`app/src/lib/data/supabase.ts`); add migration under `app/supabase/migrations/` (table check constraint/payload handling/RLS/RPCs) and update `REQUIRED_MIGRATIONS` in `app/src/lib/pilot/preflight.ts`.
- Privacy: update `projectForViewer` in `app/src/lib/care/privacy.ts` (mandatory).
- Analysis/text: `app/src/lib/care/engine.ts` and `app/src/lib/care/text.ts`; error/label i18n keys in `app/messages/*.json`.
- Tests: `app/src/lib/care/__tests__/privacy.test.ts`, `engine.test.ts`, `supabase-repo-parity.test.ts`, plus SQL checks in `app/supabase/tests/care_hub.sql`.

**New CSV Connector:**
- Add parser + spec to `app/src/lib/care/connectors.ts` and register in `IMPORT_CONNECTORS` (or `PLANNED_CONNECTORS`); template endpoint `/api/care/template/[connector]` serves `spec.sample` automatically; add tests to `app/src/lib/care/__tests__/connectors.test.ts`.
- Live future connectors: update `ImportConnectorId` / `PlannedConnectorId` in `app/src/lib/care/types.ts`.

**New Page or API Route:**
- Page: `app/src/app/<path>/page.tsx` (Server Component by default; add `"use client"` only for interactive leaf components). Use `getTranslations` from `next-intl/server`.
- Mutation: sibling `actions.ts` with `"use server"` or a route handler `route.ts`; wrap errors and call `revalidatePath`/`revalidatePath("/...", "layout")` as needed.
- Route handler: `app/src/app/api/<name>/route.ts` (or `app/src/app/<path>/route.ts` for file responses); check auth/role explicitly and return `Response` with status.
- Page-specific client components: `app/src/components/<area>/<name>.tsx`.
- Navigation: if user-facing top-level, update `app/src/components/site-header.tsx` (role-based `baseLinks`).

**New Shared UI Primitive:**
- Implementation: `app/src/components/ui/<name>.tsx`; follow existing Tailwind tokens/typography steps from `app/src/app/globals.css`; test in `app/src/components/ui/__tests__/`.

**New Planning Engine Rule or Scoring Change:**
- Pure logic: `app/src/lib/engine/needs.ts`, `app/src/lib/engine/recommend.ts`, or `app/src/lib/engine/results.ts`; constants at top of file; add/adjust tests in `app/src/lib/engine/__tests__/`.
- Orchestration: `app/src/lib/services.ts`; persistence methods in `Repo` (`app/src/lib/data/types.ts`) implemented by both `DemoRepo` and `SupabaseRepo`.

**New AI Capability:**
- Add wrapper in `app/src/lib/ai/index.ts` with Zod/JSON-schema validation and `aiEnabled()` check; provide deterministic fallback in `app/src/lib/ai/mock.ts` (or `engine/text.ts` / `care/text.ts`). Never send unscrubbed text; never let AI alter deterministic severity/signals/thresholds.

**New Pilot/Ops Feature:**
- Pure logic: `app/src/lib/pilot/*.ts` with tests in `app/src/lib/pilot/__tests__/`.
- Repo hooks: optional methods on `Repo` (`app/src/lib/data/types.ts`) implemented in both repos; migration in `app/supabase/migrations/`; add to `REQUIRED_MIGRATIONS` if pilot-gated.
- Operator-gated routes: use `requireOperator` / `getOperatorSession` (`app/src/lib/pilot/operator.ts`), keep `/ops/pilot` allowlisted via `PILOT_OPERATOR_EMAILS`.
- Script: add `app/scripts/<name>.ts` and an npm script in `app/package.json`; env checks via `app/scripts/check-staging-env.ts` when staging-specific.

**New Test:**
- Unit/integration: co-locate in `__tests__/<module>.test.ts(x)` under `app/src/lib/<area>/`, `app/src/components/<area>/`, `app/src/i18n/`, or `app/src/__tests__/` for cross-cutting checks. Vitest config clears `OPENAI_API_KEY` / `NEXT_PUBLIC_SUPABASE_URL` and excludes `e2e/`.
- E2E: `app/e2e/<flow>.spec.ts` using `data-testid` selectors; hosted-only tests skip when `STAGING_SUPABASE_*` is unset (`app/e2e/care-hub-hosted.spec.ts`).
- SQL: `app/supabase/tests/care_hub.sql`.

**New Script/CLI:**
- File: `app/scripts/<kebab-name>.ts`; add npm script in `app/package.json`; load env with `dotenv` only inside scripts.

**New Migration:**
- File: `app/supabase/migrations/<YYYYMMDDHHMMSS>_<snake_name>.sql`; apply in order; update `REQUIRED_MIGRATIONS` in `app/src/lib/pilot/preflight.ts`; document changes in `app/docs/pilot/care-hub-schema.md` when touching care schema.

**New i18n Strings:**
- Add the key to both `app/messages/en.json` and `app/messages/zh-Hant.json` under the appropriate namespace; verify with `npm test` (messages test checks parity and missing keys for statically bound `getTranslations`/`useTranslations` namespaces).

**New Documentation:**
- Product/architecture: `app/README.md` (current), root `README.md`, `CLAUDE.md`, `PRD.md`/`PRD.zh-TW.md`.
- Pilot ops: `app/docs/pilot/*.md` (templates in `onboarding.md`, `runbook.md`, `scorecard.md`, `staging-verification.md`).

## Special Directories

**`app/.next/`:**
- Purpose: Next.js build/dev cache.
- Generated: Yes.
- Committed: No (gitignored).

**`app/node_modules/`:**
- Purpose: Installed dependencies.
- Generated: Yes.
- Committed: No (gitignored).

**`app/.data/`:**
- Purpose: Local JSON demo store (`demo-db.json`) used by `DemoRepo` when Supabase env is absent.
- Generated: Yes (created on first seed/write; override path with `DEMO_DATA_FILE`; on Vercel defaults to `os.tmpdir()`).
- Committed: No (gitignored via `/.data/`).

**`app/test-results/` and `app/playwright-report/`:**
- Purpose: Playwright output artifacts.
- Generated: Yes.
- Committed: No (gitignored).

**`app/tsconfig.tsbuildinfo` / `next-env.d.ts`:**
- Purpose: TypeScript incremental build info and Next-generated types.
- Generated: Yes.
- Committed: No (gitignored).

**`app/verify/`:**
- Purpose: Standalone PII scrub verifier, baseline JSON, screenshot artifacts; excluded from `tsconfig.json` (run directly with Node from `app/`).
- Generated: No (source committed; screenshots refreshed by tooling).
- Committed: Yes.

**`app/data/`:**
- Purpose: Catalog seed JSON/CSV read by `app/src/lib/catalog/load.ts` and seed scripts; traced into runtime via `outputFileTracingIncludes` in `app/next.config.ts`.
- Generated: No.
- Committed: Yes.

**`app/messages/`:**
- Purpose: Translation catalogs loaded by `app/src/i18n/request.ts`.
- Generated: No.
- Committed: Yes.

**`app/docs/pilot/media/` and `reviews/`:**
- Purpose: Benchmark screenshots/videos and critic review records.
- Generated: Captures generated by E2E/screenshot runs; reports authored manually.
- Committed: Yes.

**`app/supabase/`:**
- Purpose: SQL migrations and SQL tests (applied with `supabase db push` or manually; also verified by scripts).
- Generated: No.
- Committed: Yes.

**`app/public/`:**
- Purpose: Static files served by Next.js (currently only starter SVGs).
- Generated: No.
- Committed: Yes.

**`app/.env.example` and `.env*` (env files):**
- Purpose: Environment configuration template; real env files hold secrets and are gitignored (`.env*` ignored except `.env.example`).
- Generated: No.
- Committed: Only `.env.example` (contents not read; secrets noted as present/absent only).

**`.claude/`:**
- Purpose: Local Claude/agent config and the `verify-pii-scrub` skill. `app/docs/pilot/*` and `Plan/` are committed reference docs.

---

*Structure analysis: 2026-12-20*
