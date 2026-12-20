<!-- GSD:project-start source:PROJECT.md -->

## Project

**Leading Well**

Leading Well is a care hub for Hong Kong churches that helps small-group leaders and pastors keep in touch with members. Members use a no-login care link to check in and post prayers; leaders see their group's pulse, shared check-ins, care timeline and follow-ups; pastors get a deterministic early-warning overview plus a hub for importing care notes, events, attendance and follow-ups. The original Care Group Planner (anonymous survey → needs → recommendations → session plan) remains as a secondary tool.

**Core Value:** Leaders and pastors act on flagged care needs within 48 hours — turning scattered signals into a clear next action for the right person.

### Constraints

- **Privacy invariant**: All evidence visibility goes through `projectForViewer` and `visible*` helpers in `app/src/lib/care/privacy.ts`; never filter in pages/components. Unshared anonymous crisis/contact rows appear only as redacted flags.
- **PII**: Free text is scrubbed with `scrubPII` before storage and before any LLM call; `keywordCrisis` runs on the original text as a safety net.
- **Determinism**: AI may polish wording only; it cannot change early-warning severity/signals or thresholds in `app/src/lib/care/engine.ts`.
- **Dual runtime**: Offline demo mode (`DemoRepo` + mock AI, `MOCK_AI=1`) must keep working alongside Supabase mode; `supabase-repo-parity` tests must stay green.
- **i18n**: Every new UI string goes into both `app/messages/en.json` and `app/messages/zh-Hant.json`; key parity is tested; no `[locale]` route segment.
- **Verification**: From `app/`, `npm test`, `npm run typecheck`, `npm run lint`, `npm run build` and `npm run e2e` must pass.
- **Human gates**: Ask before changing database schema/migrations, authentication/authorization, secrets/env config, or dependencies. The follow-up lifecycle likely needs a migration.
- **Existing patterns**: Server components by default, client islands only for forms; reuse `app/src/components/ui/*` primitives; preserve `data-testid` attributes used by Playwright.

<!-- GSD:project-end -->

<!-- GSD:stack-start source:codebase/STACK.md -->

## Technology Stack

## Languages

- TypeScript 5.9.3 (strict) — all application code in `app/src/`, route handlers and server actions, CLI scripts in `app/scripts/`, E2E specs in `app/e2e/`. Compiler settings in `app/tsconfig.json`: `target: "ES2017"`, `moduleResolution: "bundler"`, `jsx: "react-jsx"`, `strict: true`, `noEmit: true`, `incremental: true`, path alias `@/*` → `./src/*`, `exclude: ["node_modules", "verify"]`.
- TSX / React 19 components — server components and client islands under `app/src/app/**/page.tsx` and `app/src/components/**`.
- SQL (PostgreSQL) — Supabase migrations in `app/supabase/migrations/*.sql` (tables, RLS, pgvector, `SECURITY DEFINER` RPCs) and SQL assertions in `app/supabase/tests/care_hub.sql`.
- CSS — Tailwind CSS v4 plus custom properties and type scale in `app/src/app/globals.css`.
- JavaScript — config files `app/next.config.ts`, `app/eslint.config.mjs`.
- JSON — i18n catalogs `app/messages/en.json` and `app/messages/zh-Hant.json` (830 lines each, key parity enforced by `app/src/__tests__/messages.test.ts`); catalog seed `app/data/bibleproject.json`.

## Runtime

- Node.js — no `engines` field in `app/package.json` and no `.nvmrc`; local toolchain is Node 26.13.0 / npm 12.2.1. Next.js server runtime (Node) for App Router pages, server actions, and route handlers; no `export const runtime` overrides.
- `app/verify/pii-scrub.ts` runs directly under Node's TypeScript execution (`node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON verify/pii-scrub.ts`); it is excluded from `app/tsconfig.json`.
- npm 12.2.1
- Lockfile: present at `app/package-lock.json` (lockfileVersion 3)

## Frameworks

- Next.js 16.4.6 — App Router, server components, `"use server"` actions, route handlers; config in `app/next.config.ts` (`next-intl` plugin, Turbopack CSS loader rule, `outputFileTracingIncludes` for `./data/**/*`).
- React 19.3.0 / React DOM 19.3.0 — server-first UI; client components marked `"use client"` under `app/src/components/`.
- next-intl 4.15.1 — request-scoped locale with no `[locale]` route segment (`app/src/i18n/locale.ts`, `app/src/i18n/request.ts`): `locale` cookie → `Accept-Language` → `en`; locales `en` and `zh-Hant`; `timeZone: "Asia/Hong_Kong"`; messages from `app/messages/en.json` and `app/messages/zh-Hant.json`.
- Tailwind CSS 4.3.3 with `@tailwindcss/turbopack` 4.3.3 — `@import "tailwindcss"` in `app/src/app/globals.css`; loader configured under `turbopack.rules` in `app/next.config.ts`; no `postcss.config.*`.
- Zod 4.6.7 — input and AI-output validation in `app/src/lib/services.ts`, `app/src/lib/care/service.ts`, `app/src/lib/ai/index.ts`, `app/src/lib/survey/questions.ts`.
- Vitest 5.1.0 — `app/vitest.config.ts`: `environment: "node"`, includes `src/**/*.test.{ts,tsx}`, `@` alias, clears `OPENAI_API_KEY` and `NEXT_PUBLIC_SUPABASE_URL` so tests run in mock/demo mode; component tests render with `react-dom/server` (`app/src/components/ui/__tests__/design-system.test.tsx`).
- Playwright 1.65.1 — `app/playwright.config.ts`: builds and starts a production server on port 3100 (`npm run build && npx next start -p 3100`), waits on `/api/health`, sets `MOCK_AI=1` and empty Supabase env for the default lane plus a throwaway `DEMO_DATA_FILE`; default browser channel `chrome` (`E2E_BROWSER_CHANNEL` overrides).
- TypeScript 5.9.3 — `npm run typecheck` (`tsc --noEmit`).
- ESLint 9.39.5 + `eslint-config-next` 16.4.6 (core-web-vitals and TypeScript configs) — `app/eslint.config.mjs`; `@typescript-eslint/no-unused-vars` is a warning with `_`-prefixed names ignored. No Prettier config or formatting script.
- tsx 4.23.15 — executes `app/scripts/*.ts`; dotenv 18.0.10 loads `.env.local` in scripts.
- Turbopack — Next 16 dev/build pipeline with the CSS loader rule in `app/next.config.ts`.

## Key Dependencies

- `next` 16.4.6, `react` 19.3.0, `react-dom` 19.3.0 — application runtime.
- `@supabase/supabase-js` 2.119.0 — Postgres/auth client in `app/src/lib/data/supabase.ts`, `app/src/lib/supabase/admin.ts`, `app/scripts/`, `app/e2e/`.
- `@supabase/ssr` 0.12.7 — cookie-bound server client in `app/src/lib/supabase/server.ts`.
- `openai` 7.57.0 — Chat Completions structured outputs and embeddings in `app/src/lib/ai/index.ts`; deterministic fallback in `app/src/lib/ai/mock.ts`.
- `next-intl` 4.15.1 — bilingual UI and server-side translations.
- `zod` 4.6.7 — boundary and model-output validation.
- `qrcode` 1.5.4 (+ `@types/qrcode` 1.5.6) — server-generated QR data URLs for share links in `app/src/app/leader/care/[groupId]/page.tsx` and `app/src/app/leader/seasons/[id]/page.tsx`.
- `lucide-react` 1.73.0 — icon components.
- `clsx` 2.1.1 + `tailwind-merge` 3.7.0 — `cn()` helper in `app/src/lib/utils.ts` with custom type-scale merge groups.
- `class-variance-authority` 0.7.1 — component variants (e.g., `app/src/components/ui/button.tsx`).
- `@types/node` 24.x, `@types/react` 19.3.0, `@types/react-dom` 19.3.0 — type definitions.

## Configuration

- `app/.env.example` is present as a template (contents not inspected); local secrets belong in `app/.env.local`, gitignored via the `.env*` rule in `app/.gitignore` (with `!.env.example`).
- With no Supabase env, `supabaseConfigured()` in `app/src/lib/supabase/server.ts` is false and `getRepo()` in `app/src/lib/data/index.ts` selects `DemoRepo` (`app/src/lib/data/demo.ts`). With no `OPENAI_API_KEY` or with `MOCK_AI=1`, `aiEnabled()` in `app/src/lib/ai/index.ts` is false and deterministic mocks are used.
- Env vars referenced in code: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `NEXT_PUBLIC_SITE_URL`, `OPENAI_API_KEY`, `OPENAI_MODEL`, `OPENAI_EMBEDDING_MODEL`, `MOCK_AI`, `DEMO_DATA_FILE`, `PILOT_OPERATOR_EMAILS`, `VERCEL`; staging/test: `STAGING_SUPABASE_URL`, `STAGING_SUPABASE_ANON_KEY`, `STAGING_SUPABASE_SERVICE_ROLE_KEY`, `PRODUCTION_SUPABASE_URL`, `E2E_*`, `BENCH_*`.
- `GET /api/health` (`app/src/app/api/health/route.ts`) reports active `storage` (`supabase` | `demo`) and `ai` (`openai` | `mock`).
- `app/next.config.ts` — `createNextIntlPlugin("./src/i18n/request.ts")`; Turbopack rule mapping `*.css` through `@tailwindcss/turbopack`; `outputFileTracingIncludes: { "/**": ["./data/**/*"] }` so the demo store can read catalog seed files at runtime.
- `app/tsconfig.json` — strict, `noEmit`, `incremental`, `paths` alias `@/*`, excludes `verify/`.
- `app/vitest.config.ts` — Node test environment, `@` alias, cleared OpenAI/Supabase env.
- `app/playwright.config.ts` — deletes the throwaway demo store before runs; `webServer` env sets demo/mock values unless `E2E_HOSTED` maps `STAGING_*` into the server.
- `app/eslint.config.mjs` — flat config; ignores `.next`, `out`, `build`, `playwright-report`, `test-results`.

## Platform Requirements

- Node.js + npm; run commands from `app/` (`npm install`, `npm run dev` → `http://localhost:3000`). Demo mode needs no credentials.
- E2E uses installed Google Chrome by default; set `E2E_BROWSER_CHANNEL=""` to use bundled Chromium after `npx playwright install chromium`.
- Staging verification expects the Supabase CLI and `psql` for migrations and `app/supabase/tests/care_hub.sql` (`app/docs/pilot/staging-verification.md`).
- Vercel (per `app/README.md`: root directory `app`, same env vars, `NEXT_PUBLIC_SITE_URL` set to deployed URL). No `vercel.json`, Dockerfile, or CI workflow file in the repo.
- Supabase project (Postgres with pgvector, Auth email magic link) with the 8 migrations in `app/supabase/migrations/` applied; OpenAI optional.
- Demo store writes to `os.tmpdir()` on Vercel (`VERCEL` check in `app/src/lib/data/demo.ts`), so it is ephemeral per instance.

<!-- GSD:stack-end -->

<!-- GSD:conventions-start source:CONVENTIONS.md -->

## Conventions

## Naming Patterns

- kebab-case for components and modules: `app/src/components/care/pulse-form.tsx`, `app/src/components/ui/choice-group.tsx`, `app/src/lib/care/connectors.ts`, `app/src/lib/supabase/guards.ts`.
- Next.js route files use framework names: `page.tsx`, `layout.tsx`, `route.ts`, `not-found.tsx`, `actions.ts` colocated beside the route (`app/src/app/care/[token]/actions.ts`, `app/src/app/leader/care/actions.ts`, `app/src/app/pastor/care/actions.ts`, `app/src/app/pastor/actions.ts`, `app/src/app/auth/actions.ts`, `app/src/app/leader/actions.ts`, `app/src/app/s/[token]/actions.ts`, `app/src/i18n/actions.ts`).
- Tests are `<subject>.test.ts` / `.test.tsx` inside a sibling `__tests__/` directory; shared builders live in `__tests__/fixtures.ts` (not matched by `*.test.*`). E2E specs are `app/e2e/<feature>.spec.ts`.
- camelCase verb phrases: `getRepo`, `requireUser`, `submitMemberCheckin`, `projectForViewer`, `analyzeCare`, `scrubPII`, `parseConnectorCsv`, `buildPilotScorecard`.
- Server actions are suffixed `Action`, with `FormAction` for `FormData` wrappers and `StateAction` for `useActionState` actions: `submitLeaderCheckinAction`, `createFollowUpFormAction`, `createCareNoteStateAction` (`app/src/app/leader/care/actions.ts`).
- Predicate helpers start with `is`/`can`/`has`: `aiEnabled`, `isRoleAllowed`, `canAccessGroupAs`, `hasAcceptedConsent`, `supabaseConfigured`.
- camelCase locals and parameters.
- Module-level constants use UPPER_SNAKE_CASE: `DEMO_COOKIE`, `DEMO_TOKEN`, `PILOT_CONSENT_VERSION`, `IMPORT_CONNECTORS`, `REQUIRED_MIGRATIONS`, `SCORE_WEIGHTS`, `MIN_RESPONSES`, `LOCALES`, `LOCALE_COOKIE`, `RESOURCE_CSV_COLUMNS`.
- Unused parameters are prefixed with `_` and ignored by ESLint (`_form`, `_prev`, `_d`): `app/eslint.config.mjs`.
- PascalCase interfaces and type aliases: `CheckinEvidence`, `CareAnalysis`, `ProjectedEvidence`, `Evidence`, `Repo`, `CareRepo`, `ActionState`, `FormActionState`, `PreflightSnapshot`.
- String-literal unions for closed sets: `Severity = "ok" | "watch" | "concern" | "crisis"`, `Rating = 1 | 2 | 3 | 4 | 5`, `Locale = "en" | "zh-Hant"`, `GuardRole`, `SuggestionCode`.
- Component prop types are inline or named `*Props` (`ButtonProps`, `ChoiceGroupProps`); result contracts are named `SubmitResult`, `ImportResult`, `PulseResult`.
- Care-domain localized content uses `LocalizedText = { en: string; zh: string }` (`app/src/lib/care/types.ts`) — note the key is `zh`, while the app locale identifier is `zh-Hant`.

## Code Style

- No formatter config (no Prettier/Biome/EditorConfig). Match surrounding hand-formatted style: double quotes, semicolons, 2-space indentation, trailing commas, lines roughly 100–120 chars.
- TypeScript `strict: true`, `noEmit: true`, `moduleResolution: "bundler"`, `jsx: "react-jsx"` (`app/tsconfig.json`). `app/verify/` is excluded from typecheck and runs directly with Node.
- Server components are the default. Add `"use client"` on line 1 only for interactive components (`app/src/components/care/pulse-form.tsx`, `app/src/components/survey/survey-form.tsx`, `app/src/components/care/action-form.tsx`); add `"use server"` on line 1 of server action modules.
- File-level `/* eslint-disable @typescript-eslint/no-explicit-any */` is used in DB row-mapping and staging-script files (`app/src/lib/data/supabase.ts`, `app/src/lib/pilot/operator.ts`, `app/scripts/verify-rls.ts`, `app/scripts/provision-church.ts`) and one test (`app/src/lib/care/__tests__/supabase-repo-parity.test.ts`). Do not spread `any` into domain/UI modules.
- ESLint 9 flat config `app/eslint.config.mjs` extends `eslint-config-next/core-web-vitals` and `eslint-config-next/typescript`.
- Only override: `@typescript-eslint/no-unused-vars` is `warn` with `argsIgnorePattern: "^_"`, `varsIgnorePattern: "^_"`, `destructuredArrayIgnorePattern: "^_"`.
- Ignores `.next/**`, `out/**`, `build/**`, `next-env.d.ts`, `playwright-report/**`, `test-results/**`.
- Run `npm run lint` and `npm run typecheck` from `app/` (see `app/package.json`).
- Tailwind CSS v4 through `@tailwindcss/turbopack` (`app/next.config.ts`). Color tokens and the type scale live in `app/src/app/globals.css` (`:root` oklch variables + `@theme`).
- Use type-scale utilities only: `text-compact` (13px), `text-body` (14px), `text-prose` (16px), `text-title` (18px), `text-heading` (24px), `text-display` (32px). UI primitives must not contain `text-xs` or `uppercase` (enforced by `app/src/components/ui/__tests__/design-system.test.tsx`).
- Merge classes with `cn()` from `app/src/lib/utils.ts` (clsx + tailwind-merge extended for the custom text-size groups).
- Reuse primitives from `app/src/components/ui/` (`button`, `card`, `badge`, `input`, `checkbox`, `choice-group`, `bar`). Variants use `class-variance-authority` (`buttonVariants`, `badgeVariants`).
- Accessibility conventions: visible `focus-visible` rings on interactive primitives, `size-6` (24px) checkboxes, native radio/checkbox inputs via `ChoiceGroup`, `role="meter"` on `Bar`, `role="alert"`/`role="status"` and `aria-busy` on async forms, reduced motion disabled in `globals.css`.
- Preserve and pass through `data-testid` attributes; E2E depends on them heavily (e.g., `care-brief`, `pulse-submit`, `pastor-care-page`).
- Free text is scrubbed with `scrubPII` before storage and before any LLM call; crisis detection combines LLM with the `keywordCrisis` keyword safety net (`app/src/lib/engine/pii.ts`).
- Care evidence visibility must be computed through `projectForViewer` / `visibleTimeline` / `visiblePrayerBoard` in `app/src/lib/care/privacy.ts`; never filter privacy tiers inside components or pages.
- Import connectors validate all rows and are all-or-nothing; dedupe keys make re-imports idempotent (`app/src/lib/care/ingest.ts`).
- Deterministic early-warning analysis (`app/src/lib/care/engine.ts`) owns severity and signals; AI may only polish summary wording.
- Crisis support lines render before thank-you or error copy (`app/src/components/survey/crisis-resources.tsx`, verified by `app/src/components/survey/__tests__/survey-help.test.tsx`).
- `next-intl` without a locale route segment. Server: `await getTranslations("ns")`; client: `useTranslations("ns")`; messages in `app/messages/en.json` and `app/messages/zh-Hant.json`.
- Translation keys must be string literals bound to a `const t = ...getTranslations/useTranslations("ns")` variable so `app/src/__tests__/messages.test.ts` can verify every used key exists and en/zh key trees match.
- Locale resolution is request-scoped in `app/src/i18n/locale.ts` (cookie `locale` → `Accept-Language` → `en`); timezone is `Asia/Hong_Kong`. Use `setLocaleAction` in `app/src/i18n/actions.ts` for switching.
- Copy hygiene is enforced by `app/src/__tests__/copy.test.ts`: no em dashes (`\u2014`), no spaced en dashes, no filler/marketing words (`seamless`, `unlock`, `leverage`, etc.), no legacy pilot headings or engineering-demo wording in messages, TSX, consent, survey questions, or catalog parsing.

## Import Organization

- `@/*` → `./src/*` in `app/tsconfig.json`; mirrored in `app/vitest.config.ts`.
- Use relative imports within a domain folder (`../engine`, `./fixtures`); use `@/` across domains, components, and app routes.
- Client components import server actions directly (`import { submitSurveyAction } from "@/app/s/[token]/actions"`).

## Error Handling

- Domain access failures throw typed errors: `AccessError` (`app/src/lib/services.ts`) for auth/ownership/not-found in the service layer, and `CareUnavailableError` via `requireCareRepo` (`app/src/lib/care/service.ts`) when the active repo has no `care` implementation.
- Pages translate access errors to HTTP semantics: catch `AccessError` and call `notFound()` (`app/src/app/leader/care/[groupId]/page.tsx`, `app/src/app/pastor/care/[groupId]/page.tsx`); check `if (!repo.care) return <CareUnavailable />` for hosted mode (`app/src/components/care/unavailable.tsx`).
- Role guards redirect before querying: `requireRole` and `requireGroupAccess` in `app/src/lib/supabase/guards.ts`; unauthenticated requests are redirected by `pageUser` in `app/src/lib/page-auth.ts`.
- Validate untrusted input with Zod at service/action boundaries (`app/src/lib/care/service.ts`, `app/src/lib/services.ts`, `app/src/lib/ai/index.ts`).
- Server actions catch and return structured results rather than throwing to the client: `SubmitResult = { ok: boolean; crisis: boolean; error?: "invalid" | "unavailable" }` and `FormActionState = { ok?, error?, values? }`. If submission fails, actions recompute `crisis` from the raw input with `keywordCrisis` so crisis UI never disappears on error (`app/src/app/care/[token]/actions.ts`, `app/src/app/leader/care/actions.ts`, `app/src/app/s/[token]/actions.ts`). Successful mutations call `revalidatePath`.
- AI calls fall back to deterministic templates/mocks on failure or when disabled (`app/src/lib/ai/index.ts`, `app/src/lib/ai/mock.ts`).
- Data layer throws `Error` from Supabase error responses (`check()` in `app/src/lib/data/supabase.ts`); scripts throw on missing staging env (`app/src/lib/supabase/admin.ts`).
- Client forms use `useActionState` / `useTransition`; keep typed values on failure, announce errors with `role="alert"`, guard duplicate submits with `pending`/`aria-busy`, and surface thrown actions as `"unavailable"` (`app/src/components/care/action-form.tsx`, `app/src/components/care/pulse-form.tsx`).

## Logging

- `console.error` only at fallback/failure boundaries: AI fallback paths in `app/src/lib/ai/index.ts` (`tagResource failed, using keyword fallback`, `analyseFreeText failed...`, `explainRecommendations...`, `generateSessionPlan...`, `polishCareSummary...`) and survey submit failure in `app/src/app/s/[token]/actions.ts` (logs `e instanceof Error ? e.message : e`).
- Never log raw free text, member data, or secrets. Preflight output is tested to never print the service-role key (`app/src/lib/pilot/__tests__/preflight.test.ts`).
- User-facing errors are returned as codes and translated via message keys (e.g., `error = "invalid" | "unavailable"` → `t("formError")`).
- CLI scripts (`app/scripts/`) print human-readable `PASS`/`FAIL`/plan lines to stdout/stderr.

## Comments

- No `TODO`/`FIXME`/`HACK` comments in `app/src`.
- Inline `//` comments explain non-obvious workarounds or invariants, e.g. cookie set failure in Server Components (`app/src/lib/supabase/server.ts`), privacy and suppression rules (`app/src/lib/care/privacy.ts`), and threshold rationale at the top of `app/src/lib/care/engine.ts`.
- Note: `app/src/__tests__/copy.test.ts` strips comments before scanning TSX for banned copy, so comment prose is not user-facing copy.
- JSDoc block comments for module/function purpose and contracts: `app/src/lib/engine/pii.ts` header, `scrubPII` doc comment, `app/src/lib/ai/index.ts` (`/** Tag a catalog resource... */`, `/** Analyse already PII-scrubbed free text... */`), `app/src/lib/supabase/admin.ts` service-role warning, `app/src/components/submit-button.tsx`, `app/src/components/ui/choice-group.tsx`.
- Keep docs short and behavior-focused; explain why/invariants rather than restating code.

## Function Design

## Module Design

- Named exports for components, services, and helpers (`export function`, `export const`).
- `export default` only where Next.js requires it (`page.tsx`, `layout.tsx`, `not-found.tsx`, `app/src/i18n/request.ts`).
- Limited: `app/src/lib/data/index.ts` re-exports data types and owns `getRepo()`/`canAccessGroup`; `app/src/lib/ai/index.ts` is the AI entry point re-exporting types from `mock.ts`. Other domains import specific files (`@/lib/care/service`, `@/lib/care/privacy`, `@/lib/engine/pii`).
- Server-only code: `app/src/lib/supabase/server.ts` (cookie-bound, RLS) and `app/src/lib/supabase/admin.ts` (service role); never import admin from client components.
- Pages are server components that call `app/src/lib/care/service.ts` or `app/src/lib/services.ts`; interactive behavior lives in `app/src/components/care/`, `app/src/components/hub/`, `app/src/components/pilot/`, and `app/src/components/survey/`.
- Shared form plumbing: `ActionForm` / `ActionButton` (`app/src/components/care/action-form.tsx`) and `SubmitButton` (`app/src/components/submit-button.tsx`).

<!-- GSD:conventions-end -->

<!-- GSD:architecture-start source:ARCHITECTURE.md -->

## Architecture

## System Overview

```text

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

- Server Components fetch through service functions; interactivity lives in small `"use client"` islands; mutations are Server Actions (`"use server"`) or route handlers.
- `getRepo()` returns the same `Repo` interface for Supabase and the local JSON demo store; the care hub is exposed as `repo.care` (`CareRepo`).
- Care reads/writes are wrapped by `app/src/lib/care/service.ts`: Zod validation at the boundary, PII scrubbing before storage/LLM, keyword crisis safety net, consent-version checks, privacy projection, then deterministic engine analysis.
- Supabase enforces authorization at the database boundary (RLS + `SECURITY DEFINER` RPCs, `care_evidence` has no direct select policy); service-layer checks and `projectForViewer` provide defense in depth.
- AI is an optional enhancement: without `OPENAI_API_KEY` or with `MOCK_AI=1`, every AI function has a deterministic fallback; care summaries may be polished by AI but severity/signals are fixed by the deterministic engine.
- No locale route segment: locale is resolved per request from cookie/Accept-Language; messages are `en` and `zh-Hant`.
- All pages/actions live under `app/src/app`; business logic lives under `app/src/lib`; shared UI under `app/src/components`.

## Layers

- Purpose: Render localized pages and forms, enforce page-level auth/role redirects, provide accessible UI primitives.
- Location: `app/src/app/**/page.tsx`, `app/src/app/layout.tsx`, `app/src/components/**`
- Contains: server-rendered pages, client form components (`PulseForm`, `PrayerForm`, `SurveyForm`, `HubImportForm`, `LeaderSurveyForm`, etc.), UI primitives.
- Depends on: `app/src/lib/*` service functions, guards, i18n helpers, and server actions for mutations.
- Used by: end users (leader, pastor, member, operator, anonymous respondent).
- Purpose: Validate/auth-guard incoming form or JSON payloads, call services, revalidate paths, return action state or file/JSON responses.
- Location: `app/src/app/**/actions.ts`, `app/src/app/api/**/route.ts`, `app/src/app/auth/callback/route.ts`, `app/src/app/pastor/template.csv/route.ts`
- Contains: `"use server"` actions (often paired `FooAction`/`FooStateAction` variants for `useActionState`), auth actions (`signInWithEmail`, `demoSignIn`, `createChurch`, `joinChurch`, `signOut`), export/template/health routes.
- Depends on: `app/src/lib/care/service.ts`, `app/src/lib/services.ts`, `app/src/lib/pilot/*`, `app/src/lib/data`.
- Used by: client components (`useActionState`, plain `<form action>`), browser navigation, scripts/E2E health checks.
- Purpose: Orchestrate validation, access checks, PII scrubbing, domain calls, persistence, and view assembly.
- Location: `app/src/lib/care/service.ts`, `app/src/lib/services.ts`, `app/src/lib/pilot/operator.ts`, `app/src/lib/supabase/guards.ts`, `app/src/lib/page-auth.ts`
- Contains: exported service functions returning view data or result objects; access helpers `requireUser`, `requireSeason`, `requireGroup`, `ownedGroup`, `accessibleGroup`, `requirePastor`, `activeLink`, `requireCareRepo`, `requireRole`, `requireGroupAccess`, `pageUser`, `siteOrigin`, `requireOperator`.
- Depends on: domain engines, `Repo`/`CareRepo`, `app/src/lib/ai`, `app/src/lib/engine/pii.ts`.
- Used by: pages, server actions, route handlers, scripts.
- Purpose: Deterministic computation over plain data.
- Location: `app/src/lib/care/{engine,privacy,connectors,ingest,text}.ts`, `app/src/lib/engine/{needs,recommend,pii,text,results,synthetic}.ts`, `app/src/lib/taxonomy.ts`, `app/src/lib/survey/questions.ts`, `app/src/lib/catalog/{load,parse}.ts`, `app/src/lib/csv.ts`, `app/src/lib/pilot/{consent,scorecard,survey,preflight,provisioning}.ts`
- Contains: early-warning signal detection, weekly pulse, privacy projection, CSV connector specs/parsers, dedupe keys, planning need/scoring/MMR algorithms, PII scrub and keyword crisis, catalog parsing, pilot scorecard math and provisioning plans.
- Depends on: only types/standard library (no DB, no React, no `next/*` except none).
- Used by: service layer, repo implementations (e.g., demo seed, Supabase wrapper uses `scorecard`), scripts, tests.
- Purpose: Wrap OpenAI structured outputs/embeddings behind functions with mock fallbacks.
- Location: `app/src/lib/ai/index.ts`, `app/src/lib/ai/mock.ts`
- Contains: `aiEnabled`, `embed`, `tagResource`, `analyseFreeText`, `explainRecommendations`, `generateSessionPlan`, `polishCareSummary`; deterministic fallbacks in `mock.ts`, `engine/text.ts`, `care/text.ts`.
- Depends on: `openai`, `zod`, taxonomy/engine helpers.
- Used by: service layer, repo (`SupabaseRepo.vectorRank` embeds query), scripts (`seed-catalog.ts`).
- Purpose: Persist/retrieve data behind `Repo` and `CareRepo`, translate between DB rows and domain types.
- Location: `app/src/lib/data/types.ts`, `app/src/lib/data/index.ts`, `app/src/lib/data/demo.ts`, `app/src/lib/data/supabase.ts`, `app/src/lib/care/repo.ts`, `app/src/lib/supabase/server.ts`, `app/src/lib/supabase/admin.ts`
- Contains: `Repo` interface, `CareRepo` interface, `DemoRepo` (JSON file, in-memory cache, all seed data), `SupabaseRepo` (cookie server client for RLS tables/RPCs; service-role client for `submitResponse`), `SupabaseCareRepo` (care RPCs + updates).
- Depends on: `@supabase/ssr`, `@supabase/supabase-js`, domain types/helpers.
- Used by: service layer, actions/pages via `getRepo()`, scripts.
- Purpose: Schema, RLS policies, RPCs, catalog seed data, translations, deployment config.
- Location: `app/supabase/migrations/*.sql`, `app/supabase/tests/care_hub.sql`, `app/data/*`, `app/messages/*.json`, `app/next.config.ts`
- Contains: 8 SQL migrations (init schema, locked survey submit RPC, care hub tables, care hub RLS/RPCs, RLS hardening, pilot consent, pilot provisioning, pilot leader surveys); catalog seed JSON/CSV; `en.json` / `zh-Hant.json`; Next/Tailwind config and runtime file tracing include.
- Depends on: Supabase Postgres + pgvector; Next.js runtime.
- Used by: Supabase repo; catalog scripts; i18n request config.

## Data Flow

### Member Care Link (no login)

### Leader / Pastor Care Views

### Original Survey -> Needs -> Recommendations -> Session Plan

### Hub CSV Import

### Pilot Scorecard & Operator Flow

### Authentication & Onboarding

- No global client store. URL `searchParams` carry filters, pagination, and date ranges (`/pastor`, `/pastor/scorecard`, `/ops/pilot`).
- Server Components read fresh data via services; client forms use `useActionState` and `router.refresh()`; actions call `revalidatePath` after mutations.
- Cookies hold auth/demo session, operator demo session, and locale.
- Demo data is a module-level cache persisted to JSON (`DemoRepo` in `app/src/lib/data/demo.ts`); Supabase data is authoritative in Postgres.

## Key Abstractions

- Purpose: Single storage contract for both runtimes so pages/services work unchanged in demo and Supabase modes.
- Examples: `app/src/lib/data/types.ts` (interface), `app/src/lib/data/index.ts` (`getRepo`, `canAccessGroup`), `app/src/lib/data/demo.ts` (`DemoRepo`), `app/src/lib/data/supabase.ts` (`SupabaseRepo`).
- Pattern: Repository + runtime factory. Optional methods (`getStaffConsent`, `getLeaderSurvey`, `getPilotScorecard`, etc.) keep feature availability explicit.
- Purpose: Care-hub persistence contract (links, evidence, follow-ups, prayers, prayers count, support requests, connector runs).
- Examples: `app/src/lib/care/repo.ts`; `DemoRepo` implements `Repo, CareRepo` with `readonly care = this` (`app/src/lib/data/demo.ts:522`); `SupabaseRepo` sets `this.care = new SupabaseCareRepo(...)` (`app/src/lib/data/supabase.ts:321`, class at line 158).
- Pattern: Optional capability on `Repo`; `requireCareRepo` throws `CareUnavailableError` when absent, pages render `<CareUnavailable />`. Supabase migration adds `care_links`, `care_evidence`, `connector_runs` with RLS/RPC access.
- Purpose: Typed care records (`checkin`, `prayer`, `care_note`, `support_request`, `event`, `attendance`, `follow_up`) with provenance (`source`: native channel vs import connector/batch), consent version, and `dedupeKey`.
- Examples: `app/src/lib/care/types.ts` (lines 14-126), DB mapping in `app/src/lib/data/supabase.ts` (`toCareRow`, `toEvidence`, `carePayload`).
- Pattern: Discriminated union in TS; in Postgres stored in `care_evidence` with shared columns plus JSON `payload` (`app/docs/pilot/care-hub-schema.md`).
- Purpose: The single decision point for what a member/leader/pastor may see; returns redacted placeholder rows (no name/body/themes/scores) for hidden crisis/contact flags.
- Examples: `app/src/lib/care/privacy.ts` (`projectForViewer`, `visibleTimeline`, `visiblePrayerBoard`, `visibleFollowUps`), used throughout `app/src/lib/care/service.ts`.
- Pattern: Pure projection over evidence list; enforced again at DB boundary by `evidence_for_leader`/`evidence_for_pastor` RPCs (`app/supabase/migrations/20261218010100_care_hub_rls.sql`).
- Purpose: Deterministic severity/signals/stats/summaries for a group.
- Examples: `app/src/lib/care/engine.ts` (`analyzeCare`, `weeklyPulse`, thresholds `WINDOW_DAYS=28`, `HALF=14`, `MIN_COHORT=3`, `LOW_COMPOSITE=2.0`, `TREND_DROP=0.75`, `TREND_CEILING=3.0`, `CRISIS_DAYS=14`, `SUPPORT_DAYS=14`, follow-up and attendance thresholds); text in `app/src/lib/care/text.ts`; types in `app/src/lib/care/types.ts` lines 148-215.
- Pattern: Pure deterministic analysis; AI only polishes `summary` text via `polishAnalysis` in `app/src/lib/care/service.ts` (severity/signals unchanged).
- Purpose: Declarative CSV connector registry with per-connector column specs, sample CSV, and parser; planned connectors represented as cards.
- Examples: `app/src/lib/care/connectors.ts` (registry at lines 365-426, `parseConnectorCsv` at 438, `getImportConnector` at 434), ingest helpers `app/src/lib/care/ingest.ts`.
- Pattern: Registry + parser per connector, all-or-nothing validation, dedupe keys for idempotent re-import.
- Purpose: Compute member/group need profiles, retrieve and score resources, select diverse recommendations, project leader-safe results.
- Examples: `app/src/lib/engine/needs.ts` (`computeMemberProfile`, `computeGroupProfile`, `MIN_RESPONSES=3`, `PERCENT_MIN_RESPONSES=5`, `canShowBreakdown`), `app/src/lib/engine/recommend.ts` (`recommendOutcome`, `SCORE_WEIGHTS`, `RRF_K`, `RETRIEVE_N`, `MMR_LAMBDA`, `cosine`, `mmrSelect`), `app/src/lib/engine/results.ts` (`projectSeasonResults`), `app/src/lib/engine/synthetic.ts`.
- Pattern: Pure functions; orchestrated in `app/src/lib/services.ts`.
- Purpose: Remove emails, HK phones, HKIDs, EN/ZH names before storage or LLM calls; keyword safety net for crisis detection.
- Examples: `app/src/lib/engine/pii.ts`; used in `app/src/lib/services.ts` (`submitSurvey`), `app/src/lib/care/service.ts` (`analyseText`, `createCareNote`, `createFollowUp`, `requestSupport`), `app/src/lib/pilot/survey.ts` (`scrubSurveyComment`), and server-action fallbacks (`app/src/app/care/[token]/actions.ts`, `app/src/app/leader/care/actions.ts`).
- Pattern: Scrub on server boundary, analyse scrubbed text, check original text with keyword net as fallback on parse failure.
- Purpose: Optional OpenAI features with deterministic fallback and strict output schemas.
- Examples: `app/src/lib/ai/index.ts` (`aiEnabled`, `embed`, `tagResource`, `analyseFreeText`, `explainRecommendations`, `generateSessionPlan`, `polishCareSummary`), fallbacks in `app/src/lib/ai/mock.ts`, `app/src/lib/engine/text.ts`.
- Pattern: Adapter with runtime toggle; structured JSON Schema responses parsed by Zod; fallback results identical in shape.
- Purpose: Request-scoped `en` / `zh-Hant` UI, plus `{ en, zh }` localized care text and DB `_en`/`_zh` columns.
- Examples: `app/src/i18n/locale.ts` (`LOCALES`, `LOCALE_COOKIE`, `getLocale`), `app/src/i18n/request.ts`, `app/src/i18n/actions.ts` (`setLocaleAction`), `messages/en.json` + `messages/zh-Hant.json`, `LocalizedText` in `app/src/lib/care/types.ts`.
- Pattern: `next-intl` without locale route segment; namespace-based translations; key parity enforced by `app/src/__tests__/messages.test.ts`.
- Purpose: Measure pilot outcomes (48-hour flag contact, weekly leader check-ins, prayer activity, matched before/after surveys) and gate staff UI behind consent.
- Examples: `app/src/lib/pilot/scorecard.ts` (`SCORECARD_THRESHOLDS`, `buildPilotScorecard`, `toScorecardCsv`, `periodFromQuery`), `app/src/lib/pilot/consent.ts` (`PILOT_CONSENT_VERSION`, `copyFor`, `hasAcceptedConsent`), `app/src/lib/pilot/survey.ts`, `app/src/lib/pilot/operator.ts`, `app/src/lib/pilot/preflight.ts`, `app/src/lib/pilot/provisioning.ts`.
- Pattern: Pure computation in lib; repo supplies scorecard rows; scripts drive provisioning/preflight/RLS verification.

## Entry Points

- `/` — `app/src/app/page.tsx` (landing, demo sign-in/reset, demo links).
- `/care/[token]` — `app/src/app/care/[token]/page.tsx` (member no-login care page; `metadata.robots` noindex).
- `/leader` — `app/src/app/leader/page.tsx`; `/leader/care/[groupId]` — `app/src/app/leader/care/[groupId]/page.tsx`; `/leader/seasons/[id]` — `app/src/app/leader/seasons/[id]/page.tsx`; `/leader/pilot-survey` — `app/src/app/leader/pilot-survey/page.tsx`.
- `/pastor/care` — `app/src/app/pastor/care/page.tsx`; `/pastor/care/[groupId]` — `app/src/app/pastor/care/[groupId]/page.tsx`; `/pastor/hub` — `app/src/app/pastor/hub/page.tsx`; `/pastor` — `app/src/app/pastor/page.tsx`; `/pastor/resources/[id]` — `app/src/app/pastor/resources/[id]/page.tsx`; `/pastor/scorecard` — `app/src/app/pastor/scorecard/page.tsx`.
- `/ops/pilot` — `app/src/app/ops/pilot/page.tsx` (with `app/src/app/ops/pilot/not-found.tsx`).
- `/s/[token]` — `app/src/app/s/[token]/page.tsx` (original survey; noindex).
- `/onboarding` — `app/src/app/onboarding/page.tsx`; `/privacy` — `app/src/app/privacy/page.tsx`.
- `GET /api/health` — `app/src/app/api/health/route.ts` (reports storage `supabase|demo`, ai `openai|mock`).
- `GET /api/care/template/[connector]` — `app/src/app/api/care/template/[connector]/route.ts` (CSV template).
- `GET /api/pastor/scorecard/export` — `app/src/app/api/pastor/scorecard/export/route.ts` (pastor CSV, consent-gated).
- `GET /api/ops/pilot/export` — `app/src/app/api/ops/pilot/export/route.ts` (operator CSV, operator-gated).
- `GET /auth/callback` — `app/src/app/auth/callback/route.ts` (Supabase code exchange).
- `GET /pastor/template.csv` — `app/src/app/pastor/template.csv/route.ts` (catalog CSV template).
- Auth/onboarding: `app/src/app/auth/actions.ts` (`signInWithEmail`, `demoSignIn`, `demoOperatorSignIn`, `resetDemo`, `signOut`, `createChurch`, `joinChurch`).
- Original survey: `app/src/app/s/[token]/actions.ts` (`submitSurveyAction`).
- Leader planning: `app/src/app/leader/actions.ts` (groups, seasons, observations, needs, recommendations, feedback; plain + `*StateAction` variants).
- Leader care: `app/src/app/leader/care/actions.ts` (`submitLeaderCheckinAction`, `submitLeaderPrayerAction`, `prayForGroupRequestAction`, `setPrayerStatusAction`, `createFollowUpAction`, `setFollowUpStatusAction`, `createCareNoteAction`, `requestSupportAction`, `resolveSupportRequestAction` + form/state variants).
- Pastor care/hub: `app/src/app/pastor/care/actions.ts` (`importConnectorAction`, `createHubFollowUpAction`, `setHubFollowUpStatusAction`, `resolveSupportRequestAction`, `createHubManualAction` + form/state variants).
- Pastor catalog: `app/src/app/pastor/actions.ts` (`importCsvAction`, `updateCatalogEntryAction`, `bulkAllowAction`, `saveResourceTagsAction` + state variants).
- Member care: `app/src/app/care/[token]/actions.ts` (`submitMemberCheckinAction`, `submitMemberPrayerAction`, `prayForRequestAction`).
- `app/scripts/seed-catalog.ts` (`npm run seed:catalog`) — load `data/bibleproject.json` + `data/rightnow-sample.csv`, tag/embed, upsert.
- `app/scripts/generate-responses.ts` (`npm run demo:responses`) — synthetic survey responses through `submitSurvey`.
- `app/scripts/verify-rls.ts` (`npm run verify:rls`) — cross-church isolation checks against staging.
- `app/scripts/provision-church.ts` (`npm run pilot:provision`), `app/scripts/pilot-preflight.ts` (`npm run pilot:preflight`), `app/scripts/check-staging-env.ts` — pilot ops.
- `app/verify/pii-scrub.ts` — standalone Node PII-leak checker (excluded from `tsconfig.json`).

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

### Calling AI on raw user text

### Writing care evidence with direct Supabase table calls

### Querying Supabase directly from pages instead of `getRepo()`

### Trusting AI output for care severity or signals

### Partially importing a CSV or auto-creating groups

### Adding a `[locale]` route segment or hardcoding translations

### Skipping Zod validation or consent version checks in actions

## Error Handling

- Result objects: `SubmitResult` (`{ ok, crisis, error? }`) in `app/src/lib/care/service.ts` and `app/src/lib/services.ts`; `ImportResult` (`{ imported, skipped, errors, error? }`); action state types (`FormActionState`, `ActionState`, `ImportState`) consumed by client forms with `useActionState`.
- Typed exceptions: `AccessError` (`app/src/lib/services.ts`) for not-allowed/not-found, `CareUnavailableError` (`app/src/lib/care/service.ts`) when `repo.care` is missing. Pages catch `AccessError` and call `notFound()`; missing care capability renders `<CareUnavailable />` (`app/src/components/care/unavailable.tsx`).
- Page guards redirect: `requireRole` redirects wrong roles to their home or `/`; `pageUser` redirects unauthenticated users to `/` or `/onboarding` (`app/src/lib/page-auth.ts`, `app/src/lib/supabase/guards.ts`).
- Crisis safety fallback: actions wrap submissions in try/catch and run `keywordCrisis` on raw input when parsing/processing throws (`fallbackCrisis` in `app/src/app/care/[token]/actions.ts`, `noteFallback` in `app/src/app/leader/care/actions.ts`).
- Server action wrappers: most actions catch errors and return generic `{ error: "unavailable" | "invalid" }` so UI can render an alert instead of crashing (`app/src/app/pastor/care/actions.ts`, `app/src/app/leader/care/actions.ts`).
- DB errors: `check()` in `app/src/lib/data/supabase.ts` throws `Error(res.error.message)`; vector ranking failure is tolerated with `.catch(() => undefined)` in `app/src/lib/services.ts#generateRecommendations`.
- HTTP handlers: return `new Response("Forbidden", { status: 403 })` / `"Not found"` / `404`, redirects via `NextResponse.redirect` (`app/src/app/auth/callback/route.ts`, export routes, template route).
- `not-found` UI: `app/src/app/ops/pilot/not-found.tsx` for operator route.

## Cross-Cutting Concerns

<!-- GSD:architecture-end -->

<!-- GSD:skills-start source:skills/ -->

## Project Skills

| Skill | Description | Path |
|-------|-------------|------|
| verify-pii-scrub | Verify that survey free-text PII scrubbing removes every generated contact identifier (email, HK/international phone, HKID, messenger handle). Use when changing app/src/lib/engine/pii.ts, the survey submission path, or anything that claims respondent anonymity. | `.claude/skills/verify-pii-scrub/SKILL.md` |
<!-- GSD:skills-end -->

<!-- GSD:workflow-start source:GSD defaults -->

## GSD Workflow Enforcement

Before using Edit, Write, or other file-changing tools, start work through a GSD command so planning artifacts and execution context stay in sync.

Use these entry points:
- `/gsd-fast` for a trivial task inline, with no subagents and no PLAN.md
- `/gsd-quick` for small fixes, doc updates, and ad-hoc tasks
- `/gsd-debug` for investigation and bug fixing
- `/gsd-execute-phase` for planned phase work

Do not make direct repo edits outside a GSD workflow unless the user explicitly asks to bypass it.
<!-- GSD:workflow-end -->

<!-- GSD:profile-start -->

## Developer Profile

> Profile not yet configured. Run `/gsd-profile-user` to generate your developer profile.
> This section is managed by `generate-claude-profile` -- do not edit manually.
<!-- GSD:profile-end -->
