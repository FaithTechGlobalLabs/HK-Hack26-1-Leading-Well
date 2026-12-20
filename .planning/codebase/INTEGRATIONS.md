---
last_mapped_commit: dc7dfaaeebbf7cbcf278ad82df05d3ed72353998
last_mapped_at: 2026-12-20
---
# External Integrations

**Analysis Date:** 2026-12-20

## APIs & External Services

**AI / LLM:**
- OpenAI — server-only calls from `app/src/lib/ai/index.ts`
  - SDK: `openai` 7.57.0 (default OpenAI endpoint; no custom base URL)
  - Auth: `OPENAI_API_KEY`; disabled when unset or when `MOCK_AI=1` (`aiEnabled()`)
  - Chat: `chat.completions.create` with `response_format: { type: "json_schema", strict: true }`; model `OPENAI_MODEL` default `gpt-4.1-mini`; temperature 0.3
  - Embeddings: `embeddings.create`; model `OPENAI_EMBEDDING_MODEL` default `text-embedding-3-small` (1536 dims); batches of 100 in `embed()` and 64 in the seed script
  - Functions: `tagResource`, `analyseFreeText` (taxonomy tags + `crisis`), `explainRecommendations`, `generateSessionPlan`, `polishCareSummary`
  - Fallbacks: deterministic mock/keyword/embedding logic in `app/src/lib/ai/mock.ts` and `app/src/lib/engine/text.ts`; failures log `console.error` and fall back
  - PII: callers pass scrubbed text; `scrubPII` in `app/src/lib/engine/pii.ts` runs before storage and before LLM calls in `app/src/lib/services.ts` and `app/src/lib/care/service.ts`
  - Not used: streaming, Assistants/Responses API, function calling, fine-tuning, batch API

**Content catalog sources (bundled files, not live APIs):**
- BibleProject — `app/data/bibleproject.json` (163 entries); parsed by `app/src/lib/catalog/parse.ts`; attribution references `bibleproject.com`; free access, English-only entries
- RightNow Media — `app/data/rightnow-sample.csv` (51 rows: 31 on `app.rightnowmedia.org`, 20 on `www.rightnowmedia.org` with `url_verified=false`); metadata and links only, `access: "subscription"`; parsed by `parseResourceCsv`
- Loader: `app/src/lib/catalog/load.ts` reads `app/data/`; seeded into Supabase by `app/scripts/seed-catalog.ts` (`npm run seed:catalog`) using `SUPABASE_SERVICE_ROLE_KEY` and optional OpenAI
- Pastors import custom/RightNow-style CSVs from `/pastor`; template download via `app/src/app/pastor/template.csv/route.ts`

**Member-facing outbound links (no API calls):**
- Hong Kong support helplines as `tel:` links and Open Up (`https://www.openup.hk`, WhatsApp 9101 2012) in `app/src/components/survey/crisis-resources.tsx`

**Care hub connectors:**
- Implemented: CSV/paste imports only — `care_notes`, `events`, `attendance`, `follow_ups`, plus `teaching_resources` through the existing catalog CSV (`IMPORT_CONNECTORS` in `app/src/lib/care/connectors.ts`). All-or-nothing per file (512 KB / 1000 rows), idempotent via `dedupeKey` (external id or SHA-256 of normalized row) in `app/src/lib/care/ingest.ts`. Template downloads via `GET /api/care/template/[connector]` (`app/src/app/api/care/template/[connector]/route.ts`).
- Planned only (UI cards, no transport code): Google Sheets (OAuth), WhatsApp (webhook), church management systems (CSV/API) — `PLANNED_CONNECTORS` in `app/src/lib/care/connectors.ts`.

## Data Storage

**Databases:**
- Supabase Postgres (hosted)
  - Connection: `NEXT_PUBLIC_SUPABASE_URL`; session/anon key `NEXT_PUBLIC_SUPABASE_ANON_KEY`; server bypass key `SUPABASE_SERVICE_ROLE_KEY`
  - Client: `@supabase/supabase-js` 2.119.0 via `app/src/lib/data/supabase.ts` (`SupabaseRepo`, `SupabaseCareRepo`); cookie-bound server client in `app/src/lib/supabase/server.ts` (`@supabase/ssr`); service-role client in `app/src/lib/supabase/admin.ts` (`persistSession: false`, `autoRefreshToken: false`)
  - Access pattern: no ORM; Supabase query builder plus RPCs. Service-role client used for survey submission, care link/check-in/prayer writes, operator dashboard, and scripts; RLS applies to cookie-bound clients
  - Extensions: `vector` (pgvector) and `pgcrypto` (`app/supabase/migrations/20261114000000_init.sql`)
  - Migrations (8 files in `app/supabase/migrations/`): `20261114000000_init.sql` (core tables, RLS, RPCs, HNSW index), `20261114010000_lock_submit_rpc.sql`, `20261218010000_care_hub.sql` (`care_links`, `care_evidence`, `connector_runs`), `20261218010100_care_hub_rls.sql`, `20261218030000_harden_rls.sql`, `20261218040000_pilot_consent.sql` (`pilot_consents`), `20261218041000_pilot_provisioning.sql`, `20261218050000_pilot_leader_surveys.sql` (`pilot_leader_surveys`)
  - Core tables: `churches`, `profiles`, `groups`, `seasons`, `tags`, `survey_questions`, `survey_responses`, `leader_observations`, `group_need_profiles`, `resources` (`embedding vector(1536)`), `resource_tags`, `church_catalog`, `recommendations`, `session_plans`, `feedback` (`app/supabase/migrations/20261114000000_init.sql`)
  - Vector search: `match_resources(vector(1536), int, uuid[])` cosine distance over `resources.embedding` with HNSW index `resources_embedding_idx`; called from `app/src/lib/data/supabase.ts`
  - Auth/onboarding RPCs: `get_survey`, `submit_survey_response` (service-role only), `create_church`, `join_church`, `pilot_church_by_key`, `pilot_leader_survey_aggregates`, `pilot_consent_accepted`, `record_member_pilot_consent`
  - Care RPCs (`app/supabase/migrations/20261218010100_care_hub_rls.sql`): `get_care_link`, `list_group_prayers`, `increment_prayed`, `evidence_for_leader`, `evidence_for_pastor` (redacted, `SECURITY DEFINER`); `submit_care_prayer` and `submit_care_checkin` (service-role only)
  - Verification scripts: `app/scripts/verify-rls.ts` (`npm run verify:rls`), `app/scripts/pilot-preflight.ts`, `app/scripts/provision-church.ts`; SQL assertions in `app/supabase/tests/care_hub.sql`
  - Operator-only direct Postgres access: `psql` against staging for `app/supabase/tests/care_hub.sql` (`app/docs/pilot/staging-verification.md`)

**Demo store (fallback when Supabase env unset):**
- Local JSON file at `DEMO_DATA_FILE` or `app/.data/demo-db.json`; `os.tmpdir()` when `VERCEL` is set — `app/src/lib/data/demo.ts` (`DemoRepo`, DB_VERSION 5)
- Seeded with a church, two groups (`Tuesday Night Care Group`, `Friday Women's Group`), synthetic survey responses, care evidence, prayers, hub records, and connector runs; catalog seeds loaded from `app/data/`
- Selected via `getRepo()` in `app/src/lib/data/index.ts`

**File Storage:**
- None — no Supabase Storage buckets or object-store SDK. Static assets live in `app/public/`; catalog seeds in `app/data/`; demo DB on local disk or temp dir.

**Caching:**
- None external. Next.js cache invalidation only via `revalidatePath` after server actions (e.g., `app/src/app/leader/care/actions.ts`, `app/src/app/pastor/care/actions.ts`, `app/src/app/care/[token]/actions.ts`).

## Authentication & Identity

**Auth Provider:**
- Supabase Auth — email magic link (`sb.auth.signInWithOtp` with `emailRedirectTo: <origin>/auth/callback`) in `app/src/app/auth/actions.ts`; email delivery is handled by the Supabase project (no custom SMTP/email SDK)
- Callback: `GET /auth/callback` (`app/src/app/auth/callback/route.ts`) exchanges the code for a session (`exchangeCodeForSession`) and routes to `/ops/pilot` (operator allowlist with no profile), `/onboarding` (no profile), `/pastor/care` (pastor), or `/leader`
- Session: cookie-bound `@supabase/ssr` client in `app/src/lib/supabase/server.ts`; there is no `middleware.ts` in the repo
- Roles/church membership: `profiles` table (`role` = `leader` | `pastor`, `church_id`); onboarding via `create_church` / `join_church` RPCs in `app/src/app/auth/actions.ts` and `app/src/app/onboarding/page.tsx`
- Authorization: page/domain guards in `app/src/lib/page-auth.ts`, `app/src/lib/supabase/guards.ts`, `app/src/lib/services.ts` (`requireUser`, `requireSeason`, `requireGroup`), and `app/src/lib/care/service.ts`; database RLS in `app/supabase/migrations/`
- Demo auth: `demo_user` cookie set by `demoSignIn` in `app/src/app/auth/actions.ts`; operator cookie `pilot_operator`
- Operator allowlist: `PILOT_OPERATOR_EMAILS` parsed in `app/src/lib/pilot/operator.ts`; enforced by `app/src/app/ops/pilot/page.tsx` and `app/src/app/api/ops/pilot/export/route.ts`
- Staging test users: password-based users created via the Supabase admin API in `app/scripts/verify-rls.ts` (test-only, not app auth)

## Monitoring & Observability

**Error Tracking:**
- None — no Sentry/telemetry SDK. AI call failures log via `console.error` and fall back (`app/src/lib/ai/index.ts`).

**Logs:**
- `console.log` / `console.error` in scripts and AI fallbacks only; no structured logger.
- Health check: `GET /api/health` (`app/src/app/api/health/route.ts`, `dynamic = "force-dynamic"`) returns `{ ok, storage, ai }`; Playwright waits on this URL (`app/playwright.config.ts`).

## CI/CD & Deployment

**Hosting:**
- Vercel — documented in `app/README.md` (root directory `app`, same env vars, `NEXT_PUBLIC_SITE_URL` set to deployed URL). No `vercel.json`, Dockerfile, or IaC in the repo.
- Git remote: `https://github.com/FaithTechGlobalLabs/HK-Hack26-1-Leading-Well.git`; no `.github/workflows` CI pipeline in the repo. `app/playwright.config.ts` has CI-only reporter/retries, but nothing in-repo invokes it.

**CI Pipeline:**
- Not detected in repo. Manual/operator gates documented in `app/docs/pilot/staging-verification.md`: `npm run pilot:staging-check`, `psql -f supabase/tests/care_hub.sql`, `npm run verify:rls`, `npm run pilot:preflight`, `npm run pilot:provision`, and hosted Playwright with `E2E_HOSTED=1` (`app/e2e/care-hub-hosted.spec.ts`).
- Jira (CGAI) status sync is a manual convention only (`app/docs/pilot/jira-sync.md`); no Jira API integration.

## Environment Configuration

**Required env vars:**
- `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` — hosted storage/auth (`app/src/lib/supabase/server.ts`, `app/src/lib/supabase/admin.ts`); also required by `app/src/lib/pilot/preflight.ts`
- `NEXT_PUBLIC_SITE_URL` — auth redirect origin and share links (`app/src/app/auth/actions.ts`, `app/src/lib/page-auth.ts`, `app/scripts/provision-church.ts`)
- `OPENAI_API_KEY`, `OPENAI_MODEL`, `OPENAI_EMBEDDING_MODEL` — AI tagging, analysis, rationales, session plans, care summary wording (`app/src/lib/ai/index.ts`)
- `MOCK_AI` (`"1"` forces mock), `DEMO_DATA_FILE`, `PILOT_OPERATOR_EMAILS`
- Staging/test only: `STAGING_SUPABASE_URL`, `STAGING_SUPABASE_ANON_KEY`, `STAGING_SUPABASE_SERVICE_ROLE_KEY`, `PRODUCTION_SUPABASE_URL`, `E2E_HOSTED`, `E2E_CARE_TOKEN`, `E2E_LEADER_EMAIL`, `E2E_PASTOR_EMAIL`, `E2E_STAFF_PASSWORD`, `E2E_GROUP_ID`, `E2E_PORT`, `E2E_BROWSER_CHANNEL`, `BENCH_SCREENSHOTS`, `BENCH_SCREENSHOT_DIR`, `BENCH_SCREENSHOT_PREFIX`
- Provider-set: `VERCEL` — switches the demo store to `os.tmpdir()` in `app/src/lib/data/demo.ts`

**Secrets location:**
- Local: `app/.env.local` (gitignored; `app/.env.example` template exists, contents not inspected). Scripts load it via `dotenv` (`app/scripts/seed-catalog.ts`, `app/scripts/generate-responses.ts`).
- Hosted: Vercel project environment variables (`app/README.md`).
- `SUPABASE_SERVICE_ROLE_KEY` is server-only by convention (`app/src/lib/supabase/admin.ts` JSDoc); no `server-only` package import enforces it. `app/scripts/check-staging-env.ts` fails if `SUPABASE_SERVICE_ROLE_KEY` is set alongside `STAGING_*` or if the staging URL matches production.

## Webhooks & Callbacks

**Incoming:**
- None — no webhook receiver endpoints.
- Auth callback: `GET /auth/callback` (`app/src/app/auth/callback/route.ts`) — Supabase magic-link code exchange.
- Read-only downloads: `GET /api/care/template/[connector]` (`app/src/app/api/care/template/[connector]/route.ts`), `GET /api/pastor/scorecard/export` (`app/src/app/api/pastor/scorecard/export/route.ts`), `GET /api/ops/pilot/export` (`app/src/app/api/ops/pilot/export/route.ts`), `GET /pastor/template.csv` (`app/src/app/pastor/template.csv/route.ts`).
- Health probe: `GET /api/health` (`app/src/app/api/health/route.ts`).

**Outgoing:**
- None — no outbound webhooks. Outbound network calls are limited to OpenAI and Supabase from server code and scripts.

---

*Integration audit: 2026-12-20*
