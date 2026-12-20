---
last_mapped_commit: dc7dfaaeebbf7cbcf278ad82df05d3ed72353998
last_mapped_at: 2026-12-20
---
# Technology Stack

**Analysis Date:** 2026-12-20

## Languages

**Primary:**
- TypeScript 5.9.3 (strict) — all application code in `app/src/`, route handlers and server actions, CLI scripts in `app/scripts/`, E2E specs in `app/e2e/`. Compiler settings in `app/tsconfig.json`: `target: "ES2017"`, `moduleResolution: "bundler"`, `jsx: "react-jsx"`, `strict: true`, `noEmit: true`, `incremental: true`, path alias `@/*` → `./src/*`, `exclude: ["node_modules", "verify"]`.
- TSX / React 19 components — server components and client islands under `app/src/app/**/page.tsx` and `app/src/components/**`.

**Secondary:**
- SQL (PostgreSQL) — Supabase migrations in `app/supabase/migrations/*.sql` (tables, RLS, pgvector, `SECURITY DEFINER` RPCs) and SQL assertions in `app/supabase/tests/care_hub.sql`.
- CSS — Tailwind CSS v4 plus custom properties and type scale in `app/src/app/globals.css`.
- JavaScript — config files `app/next.config.ts`, `app/eslint.config.mjs`.
- JSON — i18n catalogs `app/messages/en.json` and `app/messages/zh-Hant.json` (830 lines each, key parity enforced by `app/src/__tests__/messages.test.ts`); catalog seed `app/data/bibleproject.json`.

## Runtime

**Environment:**
- Node.js — no `engines` field in `app/package.json` and no `.nvmrc`; local toolchain is Node 26.13.0 / npm 12.2.1. Next.js server runtime (Node) for App Router pages, server actions, and route handlers; no `export const runtime` overrides.
- `app/verify/pii-scrub.ts` runs directly under Node's TypeScript execution (`node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON verify/pii-scrub.ts`); it is excluded from `app/tsconfig.json`.

**Package Manager:**
- npm 12.2.1
- Lockfile: present at `app/package-lock.json` (lockfileVersion 3)

## Frameworks

**Core:**
- Next.js 16.4.6 — App Router, server components, `"use server"` actions, route handlers; config in `app/next.config.ts` (`next-intl` plugin, Turbopack CSS loader rule, `outputFileTracingIncludes` for `./data/**/*`).
- React 19.3.0 / React DOM 19.3.0 — server-first UI; client components marked `"use client"` under `app/src/components/`.
- next-intl 4.15.1 — request-scoped locale with no `[locale]` route segment (`app/src/i18n/locale.ts`, `app/src/i18n/request.ts`): `locale` cookie → `Accept-Language` → `en`; locales `en` and `zh-Hant`; `timeZone: "Asia/Hong_Kong"`; messages from `app/messages/en.json` and `app/messages/zh-Hant.json`.
- Tailwind CSS 4.3.3 with `@tailwindcss/turbopack` 4.3.3 — `@import "tailwindcss"` in `app/src/app/globals.css`; loader configured under `turbopack.rules` in `app/next.config.ts`; no `postcss.config.*`.
- Zod 4.6.7 — input and AI-output validation in `app/src/lib/services.ts`, `app/src/lib/care/service.ts`, `app/src/lib/ai/index.ts`, `app/src/lib/survey/questions.ts`.

**Testing:**
- Vitest 5.1.0 — `app/vitest.config.ts`: `environment: "node"`, includes `src/**/*.test.{ts,tsx}`, `@` alias, clears `OPENAI_API_KEY` and `NEXT_PUBLIC_SUPABASE_URL` so tests run in mock/demo mode; component tests render with `react-dom/server` (`app/src/components/ui/__tests__/design-system.test.tsx`).
- Playwright 1.65.1 — `app/playwright.config.ts`: builds and starts a production server on port 3100 (`npm run build && npx next start -p 3100`), waits on `/api/health`, sets `MOCK_AI=1` and empty Supabase env for the default lane plus a throwaway `DEMO_DATA_FILE`; default browser channel `chrome` (`E2E_BROWSER_CHANNEL` overrides).

**Build/Dev:**
- TypeScript 5.9.3 — `npm run typecheck` (`tsc --noEmit`).
- ESLint 9.39.5 + `eslint-config-next` 16.4.6 (core-web-vitals and TypeScript configs) — `app/eslint.config.mjs`; `@typescript-eslint/no-unused-vars` is a warning with `_`-prefixed names ignored. No Prettier config or formatting script.
- tsx 4.23.15 — executes `app/scripts/*.ts`; dotenv 18.0.10 loads `.env.local` in scripts.
- Turbopack — Next 16 dev/build pipeline with the CSS loader rule in `app/next.config.ts`.

## Key Dependencies

**Critical:**
- `next` 16.4.6, `react` 19.3.0, `react-dom` 19.3.0 — application runtime.
- `@supabase/supabase-js` 2.119.0 — Postgres/auth client in `app/src/lib/data/supabase.ts`, `app/src/lib/supabase/admin.ts`, `app/scripts/`, `app/e2e/`.
- `@supabase/ssr` 0.12.7 — cookie-bound server client in `app/src/lib/supabase/server.ts`.
- `openai` 7.57.0 — Chat Completions structured outputs and embeddings in `app/src/lib/ai/index.ts`; deterministic fallback in `app/src/lib/ai/mock.ts`.
- `next-intl` 4.15.1 — bilingual UI and server-side translations.
- `zod` 4.6.7 — boundary and model-output validation.

**Infrastructure:**
- `qrcode` 1.5.4 (+ `@types/qrcode` 1.5.6) — server-generated QR data URLs for share links in `app/src/app/leader/care/[groupId]/page.tsx` and `app/src/app/leader/seasons/[id]/page.tsx`.
- `lucide-react` 1.73.0 — icon components.
- `clsx` 2.1.1 + `tailwind-merge` 3.7.0 — `cn()` helper in `app/src/lib/utils.ts` with custom type-scale merge groups.
- `class-variance-authority` 0.7.1 — component variants (e.g., `app/src/components/ui/button.tsx`).
- `@types/node` 24.x, `@types/react` 19.3.0, `@types/react-dom` 19.3.0 — type definitions.

**Not used:** no client data-fetching/state library, no ORM, no logging library, no charting library, no CSS-in-JS, no form library. Server components plus server actions are the data path; styling is Tailwind utilities with tokens in `app/src/app/globals.css`.

## Configuration

**Environment:**
- `app/.env.example` is present as a template (contents not inspected); local secrets belong in `app/.env.local`, gitignored via the `.env*` rule in `app/.gitignore` (with `!.env.example`).
- With no Supabase env, `supabaseConfigured()` in `app/src/lib/supabase/server.ts` is false and `getRepo()` in `app/src/lib/data/index.ts` selects `DemoRepo` (`app/src/lib/data/demo.ts`). With no `OPENAI_API_KEY` or with `MOCK_AI=1`, `aiEnabled()` in `app/src/lib/ai/index.ts` is false and deterministic mocks are used.
- Env vars referenced in code: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `NEXT_PUBLIC_SITE_URL`, `OPENAI_API_KEY`, `OPENAI_MODEL`, `OPENAI_EMBEDDING_MODEL`, `MOCK_AI`, `DEMO_DATA_FILE`, `PILOT_OPERATOR_EMAILS`, `VERCEL`; staging/test: `STAGING_SUPABASE_URL`, `STAGING_SUPABASE_ANON_KEY`, `STAGING_SUPABASE_SERVICE_ROLE_KEY`, `PRODUCTION_SUPABASE_URL`, `E2E_*`, `BENCH_*`.
- `GET /api/health` (`app/src/app/api/health/route.ts`) reports active `storage` (`supabase` | `demo`) and `ai` (`openai` | `mock`).

**Build:**
- `app/next.config.ts` — `createNextIntlPlugin("./src/i18n/request.ts")`; Turbopack rule mapping `*.css` through `@tailwindcss/turbopack`; `outputFileTracingIncludes: { "/**": ["./data/**/*"] }` so the demo store can read catalog seed files at runtime.
- `app/tsconfig.json` — strict, `noEmit`, `incremental`, `paths` alias `@/*`, excludes `verify/`.
- `app/vitest.config.ts` — Node test environment, `@` alias, cleared OpenAI/Supabase env.
- `app/playwright.config.ts` — deletes the throwaway demo store before runs; `webServer` env sets demo/mock values unless `E2E_HOSTED` maps `STAGING_*` into the server.
- `app/eslint.config.mjs` — flat config; ignores `.next`, `out`, `build`, `playwright-report`, `test-results`.

**Scripts (`app/package.json`):** `dev`, `build`, `start`, `lint`, `typecheck`, `test`, `test:watch`, `e2e`, `seed:catalog`, `demo:responses`, `verify:rls`, `pilot:provision`, `pilot:preflight`, `pilot:staging-check`.

## Platform Requirements

**Development:**
- Node.js + npm; run commands from `app/` (`npm install`, `npm run dev` → `http://localhost:3000`). Demo mode needs no credentials.
- E2E uses installed Google Chrome by default; set `E2E_BROWSER_CHANNEL=""` to use bundled Chromium after `npx playwright install chromium`.
- Staging verification expects the Supabase CLI and `psql` for migrations and `app/supabase/tests/care_hub.sql` (`app/docs/pilot/staging-verification.md`).

**Production:**
- Vercel (per `app/README.md`: root directory `app`, same env vars, `NEXT_PUBLIC_SITE_URL` set to deployed URL). No `vercel.json`, Dockerfile, or CI workflow file in the repo.
- Supabase project (Postgres with pgvector, Auth email magic link) with the 8 migrations in `app/supabase/migrations/` applied; OpenAI optional.
- Demo store writes to `os.tmpdir()` on Vercel (`VERCEL` check in `app/src/lib/data/demo.ts`), so it is ephemeral per instance.

---

*Stack analysis: 2026-12-20*
