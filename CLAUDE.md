# CLAUDE.md

Behavioral guidelines to reduce common LLM coding mistakes. Merge with project-specific instructions as needed.

**Tradeoff:** These guidelines bias toward caution over speed. For trivial tasks, use judgment.

## 1. Think Before Coding

**Don't assume. Don't hide confusion. Surface tradeoffs.**

Before implementing:
- State your assumptions explicitly. If uncertain, ask.
- If multiple interpretations exist, present them - don't pick silently.
- If a simpler approach exists, say so. Push back when warranted.
- If something is unclear, stop. Name what's confusing. Ask.

## 2. Simplicity First

**Minimum code that solves the problem. Nothing speculative.**

- No features beyond what was asked.
- No abstractions for single-use code.
- No "flexibility" or "configurability" that wasn't requested.
- No error handling for impossible scenarios.
- If you write 200 lines and it could be 50, rewrite it.

Ask yourself: "Would a senior engineer say this is overcomplicated?" If yes, simplify.

## 3. Surgical Changes

**Touch only what you must. Clean up only your own mess.**

When editing existing code:
- Don't "improve" adjacent code, comments, or formatting.
- Don't refactor things that aren't broken.
- Match existing style, even if you'd do it differently.
- If you notice unrelated dead code, mention it - don't delete it.

When your changes create orphans:
- Remove imports/variables/functions that YOUR changes made unused.
- Don't remove pre-existing dead code unless asked.

The test: Every changed line should trace directly to the user's request.

## 4. Goal-Driven Execution

**Define success criteria. Loop until verified.**

Transform tasks into verifiable goals:
- "Add validation" → "Write tests for invalid inputs, then make them pass"
- "Fix the bug" → "Write a test that reproduces it, then make it pass"
- "Refactor X" → "Ensure tests pass before and after"

For multi-step tasks, state a brief plan:
```
1. [Step] → verify: [check]
2. [Step] → verify: [check]
3. [Step] → verify: [check]
```

Strong success criteria let you loop independently. Weak criteria ("make it work") require constant clarification.

---

## Jira Sync Rules
- **Cloud URL:** https://atlassian.net
- **Project Key:** help me CGAI
- When starting work on a ticket, transition its status to "In Progress".
- After completing code changes or passing tests for a ticket, add a summary comment of the modified files to the Jira issue and move it to "In Review".


**These guidelines are working if:** fewer unnecessary changes in diffs, fewer rewrites due to overcomplication, and clarifying questions come before implementation rather than after mistakes.



## Repository layout

- `app/` — the Next.js 16 (App Router) + React 19 application. Run all commands from this directory.
- `app/README.md` — current product and architecture documentation for **Leading Well** (Care Hub + original Care Group Planner). Read the Care hub, privacy, and connector sections before changing those areas. The root `README.md` is the older, narrower Care Group Planner overview.
- `PRD.md` / `PRD.zh-TW.md` and the statechart PDFs — product background and state transitions.
- `Plan/continue-transient-babbage.md` — post-remediation PR-addressing plan for design batches F1–F5 (GitHub PRs #17–#21), whose code is already merged in `origin/main`; see `Plan/MASTER-REMAINING-ROADMAP.md` for current closeout status.
- `.claude/skills/verify-pii-scrub/SKILL.md` — verification protocol for any change touching anonymity/PII scrubbing.
- `app/verify/` — standalone PII scrub verifier, baseline, and screenshots. Excluded from `tsconfig.json`; run directly with Node.

## Commands (from `app/`)

| Command | Purpose |
|---|---|
| `npm install` | Install dependencies (package-lock.json). |
| `npm run dev` | Dev server at `http://localhost:3000`. |
| `npm run build` / `npm run start` | Production build / serve. |
| `npm run lint` | ESLint (Next core-web-vitals + TypeScript; unused vars warn, `_`-prefixed ignored). |
| `npm run typecheck` | `tsc --noEmit` (excludes `verify/`). |
| `npm test` | Vitest once (`vitest.config.ts` runs `src/**/*.test.ts` in Node with OpenAI/Supabase env cleared). |
| `npx vitest run src/lib/care/__tests__/privacy.test.ts` | Single test file. Add `-t "name"` for a single test. |
| `npm run e2e` | Playwright: builds and starts production on port 3100 in offline demo mode (`MOCK_AI=1`, empty Supabase/OpenAI env, throwaway `DEMO_DATA_FILE`), waits for `/api/health`. Uses installed Google Chrome; set `E2E_BROWSER_CHANNEL=""` to use bundled Chromium after `npx playwright install chromium`. |
| `npm run seed:catalog [-- --dry-run] [-- --limit N]` | Load `data/bibleproject.json` + `data/rightnow-sample.csv` → tag → embed → upsert global resources. Dry run without Supabase env or with `--dry-run`. |
| `npm run demo:responses -- --token demo [--count 8] [--knowledge 0.4] [--themes anxiety,rest]` | Submit synthetic survey responses through the real scrub/analysis pipeline (Supabase if service key set, else demo store). |
| `node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON verify/pii-scrub.ts` | Full PII-leak check (from `app/`). Add `--baseline verify/pii-scrub-baseline.json` for the regression gate. Read the local `verify-pii-scrub` skill first; baseline findings are real leaks, not accepted behavior. |

Environment (`app/.env.example`): with `NEXT_PUBLIC_SUPABASE_URL`/`NEXT_PUBLIC_SUPABASE_ANON_KEY` unset, the app runs in **demo mode**; with `OPENAI_API_KEY` unset or `MOCK_AI=1`, AI calls use deterministic mocks. `GET /api/health` reports which storage and AI mode are active.

## Architecture

### Dual runtime: demo vs Supabase, mock vs OpenAI

- `src/lib/data/index.ts#getRepo()` returns `SupabaseRepo` when Supabase is configured, otherwise `DemoRepo`. Both implement the `Repo` interface in `src/lib/data/types.ts`.
- `DemoRepo` (`src/lib/data/demo.ts`) persists JSON at `DEMO_DATA_FILE` or `.data/demo-db.json` (`os.tmpdir()` on Vercel). It is seeded (DB version 3) with two groups — `Tuesday Night Care Group` (crisis flag, declining pulse, support request, overdue follow-up, attendance drop) and `Friday Women's Group` (steady) — care links `demo-care` / `demo-care-2`, survey token `demo`, and synthetic responses. `"Reset demo data"` restores it. Demo auth is the `demo_user` cookie set by `demoSignIn` in `src/app/auth/actions.ts`.
- The Care hub uses a separate `CareRepo` interface (`src/lib/care/repo.ts`) exposed as `Repo.care`, implemented by both `DemoRepo` and `SupabaseRepo` (`SupabaseCareRepo`). `requireCareRepo()` in `src/lib/care/service.ts` throws `CareUnavailableError` only when `repo.care` is absent; hosted Supabase care still enforces RLS, staff consent, and migration preconditions (`CareUnavailable` renders where `repo.care` is unavailable, e.g. assistant guard).
- Server code in Supabase mode uses `src/lib/supabase/server.ts` (cookie-bound client, RLS applies) or `src/lib/supabase/admin.ts` (service-role client; server-only, bypasses RLS; required for survey submissions because `submit_survey_response` is locked to `service_role`).
- Auth: Supabase magic link with `/auth/callback`, onboarding creates/joins a church. `src/lib/page-auth.ts#pageUser` redirects unauthenticated requests to `/` (or `/onboarding` in Supabase mode). Domain-level authorization lives in `src/lib/services.ts` (`requireUser`, `requireSeason`, `requireGroup`, `AccessError`) and in `src/lib/care/service.ts` (`ownedGroup`, `accessibleGroup`, `requirePastor`, `activeLink`).

### Care hub domain (`src/lib/care/`)

- `types.ts` — evidence union (`checkin`, `prayer`, `care_note`, `support_request`, `event`, `attendance`, `follow_up`), signals, `CareAnalysis`, connectors.
- `service.ts` — the only entry point pages and server actions call. Validates input with Zod, PII-scrubs free text before storage/LLM, runs `analyseFreeText` plus `keywordCrisis` safety net, enforces role/group/link access, computes views through the privacy projection, and invokes the engine. Mutations are exposed from route-level `actions.ts` files (`"use server"`).
- `privacy.ts` — `projectForViewer` is the single source of truth for what members, leaders, and pastors may see. Unshared anonymous crisis check-ins/prayers appear only as fully redacted flags (no note, name, themes, or scores). Members see group prayers only, never crisis-flagged ones. `visibleTimeline` / `visiblePrayerBoard` / `visibleFollowUps` wrap it.
- `engine.ts` — deterministic early-warning analysis (`analyzeCare`, `weeklyPulse`). Thresholds are constants at the top of the file (28-day window, 14-day halves, `MIN_COHORT = 3`, low composite ≤ 2.0, trend drop ≥ 0.75 and ceiling ≤ 3.0, 14-day crisis/support windows, follow-up and attendance thresholds). AI may polish wording via `polishCareSummary` but cannot change severity or signals.
- `connectors.ts` — CSV connector specs, per-connector parsing/validation, `IMPORT_CONNECTORS`, `PLANNED_CONNECTORS`, group-name exact matching, and required/optional columns. `ingest.ts` builds deterministic `dedupeKey`s (`connector:externalId` or SHA-256 of the normalized row) and `mergeEvidence` skips duplicates. `importConnectorCsv` is all-or-nothing per file, max 512 KB / 1000 rows, and never auto-creates groups.
- `text.ts` — deterministic localized care summaries (`en` / `zh`) and signal/suggestion i18n keys.

Routes: `/care/[token]` (member, no login; capability token), `/leader` and `/leader/care/[groupId]` (leader; also `leader` has original planning group cards), `/pastor/care`, `/pastor/care/[groupId]` (pastor, same church), `/pastor/hub` (connectors, CSV import, manual records), `/pastor` (study catalog), `/leader/seasons/[id]` (original planning dashboard), `/s/[token]` (original survey). Pages are server components that call `src/lib/care/service.ts` or `src/lib/services.ts`; client interactivity is in `src/components/care/` and `src/components/hub/`. E2E relies heavily on `data-testid` attributes — preserve them when editing markup.

### Original Care Group Planner flow

- `src/lib/services.ts` orchestrates the survey → needs → recommendations → session plan pipeline (`submitSurvey`, `recomputeNeeds`, `generateRecommendations`, `pickRecommendation`, `recordFeedback`).
- `src/lib/engine/` — pure algorithms: `needs.ts` (member/group need profiles with Beta-shrunk quiz accuracy), `recommend.ts` (filter → tag overlap + vector search merged by RRF → weighted score → MMR selection), `pii.ts` (`scrubPII`, `keywordCrisis`), `text.ts` (offline keyword tagging and mock embeddings), `synthetic.ts` (synthetic survey answers for demos/tests).
- `src/lib/ai/` — OpenAI structured outputs (`index.ts`) with deterministic fallbacks (`mock.ts`). `aiEnabled()` is false without `OPENAI_API_KEY` or with `MOCK_AI=1`.
- `src/lib/catalog/` — catalog seed loading/parsing; `src/lib/survey/questions.ts` and `src/lib/taxonomy.ts` define survey questions and the fixed need-tag taxonomy.
- `supabase/migrations/` — append-only migrations including `20261114000000_init.sql`, `20261114010000_lock_submit_rpc.sql`, and care-hub migrations `20261218*` (schema, RLS, consent, provisioning, leader surveys), plus `20261220000000_care_hub_contacted_status.sql`, `20261228000000_prayer_board_journey.sql` (never to be applied), and unapplied `20261231000000_whatsapp_leader_bindings.sql`. Applying migrations or changing schema/RLS/RPCs is a human approval gate.

### i18n

- `next-intl` without a `[locale]` route segment: locale is request-scoped from the `locale` cookie, then `Accept-Language`, else English (`src/i18n/locale.ts`, `src/i18n/request.ts`, timezone `Asia/Hong_Kong`). `setLocaleAction` in `src/i18n/actions.ts` sets the cookie.
- Messages live in `messages/en.json` and `messages/zh-Hant.json` with identical key trees. `src/__tests__/messages.test.ts` fails if keys diverge or if any literal key passed to a translator bound via `const t = await getTranslations("ns")` / `useTranslations("ns")` is missing. Care domain `LocalizedText` fields use `{ en, zh }` (note `zh`, not `zh-Hant`).

### UI and styling

- Tailwind CSS v4 through `@tailwindcss/turbopack` (configured in `next.config.ts`), design tokens in `src/app/globals.css`, primitives in `src/components/ui/`. Server components by default; forms use server actions with `SubmitButton`.
- `outputFileTracingIncludes` in `next.config.ts` keeps `./data/**/*` available to the demo store at runtime.

## Invariants to preserve

- **Anonymity/PII:** free text is scrubbed with `scrubPII` before storage and before any LLM call. Survey submissions go only through the server action/service path; the Supabase RPC is service-role-only. Crisis detection is LLM plus a keyword safety net on the original text, and crisis UI must show Hong Kong support lines before thank-you copy.
- **Care privacy tiers and redaction** are enforced by `src/lib/care/privacy.ts`; any new evidence kind or view must go through `projectForViewer` rather than filtering in components/pages. Group aggregates hide breakdowns below 3 responses/check-ins.
- **Imports** are all-or-nothing and validated before appending; dedupe keys make re-imports idempotent.
- **AI** must not change early-warning severity/signals and recommendation rationales may only reference supplied resources/stats.
- Tests: engine, privacy, connectors, PII scrub, and i18n are covered under `src/**/__tests__` and `src/__tests__/`; E2E in `e2e/` (`smoke.spec.ts`, `care-hub.spec.ts`, which also writes screenshots to `verify/screenshots`).
