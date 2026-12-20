---
last_mapped_commit: dc7dfaaeebbf7cbcf278ad82df05d3ed72353998
last_mapped_at: 2026-12-20
---
# Coding Conventions

**Analysis Date:** 2026-12-20

## Naming Patterns

**Files:**
- kebab-case for components and modules: `app/src/components/care/pulse-form.tsx`, `app/src/components/ui/choice-group.tsx`, `app/src/lib/care/connectors.ts`, `app/src/lib/supabase/guards.ts`.
- Next.js route files use framework names: `page.tsx`, `layout.tsx`, `route.ts`, `not-found.tsx`, `actions.ts` colocated beside the route (`app/src/app/care/[token]/actions.ts`, `app/src/app/leader/care/actions.ts`, `app/src/app/pastor/care/actions.ts`, `app/src/app/pastor/actions.ts`, `app/src/app/auth/actions.ts`, `app/src/app/leader/actions.ts`, `app/src/app/s/[token]/actions.ts`, `app/src/i18n/actions.ts`).
- Tests are `<subject>.test.ts` / `.test.tsx` inside a sibling `__tests__/` directory; shared builders live in `__tests__/fixtures.ts` (not matched by `*.test.*`). E2E specs are `app/e2e/<feature>.spec.ts`.

**Functions:**
- camelCase verb phrases: `getRepo`, `requireUser`, `submitMemberCheckin`, `projectForViewer`, `analyzeCare`, `scrubPII`, `parseConnectorCsv`, `buildPilotScorecard`.
- Server actions are suffixed `Action`, with `FormAction` for `FormData` wrappers and `StateAction` for `useActionState` actions: `submitLeaderCheckinAction`, `createFollowUpFormAction`, `createCareNoteStateAction` (`app/src/app/leader/care/actions.ts`).
- Predicate helpers start with `is`/`can`/`has`: `aiEnabled`, `isRoleAllowed`, `canAccessGroupAs`, `hasAcceptedConsent`, `supabaseConfigured`.

**Variables:**
- camelCase locals and parameters.
- Module-level constants use UPPER_SNAKE_CASE: `DEMO_COOKIE`, `DEMO_TOKEN`, `PILOT_CONSENT_VERSION`, `IMPORT_CONNECTORS`, `REQUIRED_MIGRATIONS`, `SCORE_WEIGHTS`, `MIN_RESPONSES`, `LOCALES`, `LOCALE_COOKIE`, `RESOURCE_CSV_COLUMNS`.
- Unused parameters are prefixed with `_` and ignored by ESLint (`_form`, `_prev`, `_d`): `app/eslint.config.mjs`.

**Types:**
- PascalCase interfaces and type aliases: `CheckinEvidence`, `CareAnalysis`, `ProjectedEvidence`, `Evidence`, `Repo`, `CareRepo`, `ActionState`, `FormActionState`, `PreflightSnapshot`.
- String-literal unions for closed sets: `Severity = "ok" | "watch" | "concern" | "crisis"`, `Rating = 1 | 2 | 3 | 4 | 5`, `Locale = "en" | "zh-Hant"`, `GuardRole`, `SuggestionCode`.
- Component prop types are inline or named `*Props` (`ButtonProps`, `ChoiceGroupProps`); result contracts are named `SubmitResult`, `ImportResult`, `PulseResult`.
- Care-domain localized content uses `LocalizedText = { en: string; zh: string }` (`app/src/lib/care/types.ts`) — note the key is `zh`, while the app locale identifier is `zh-Hant`.

## Code Style

**Formatting:**
- No formatter config (no Prettier/Biome/EditorConfig). Match surrounding hand-formatted style: double quotes, semicolons, 2-space indentation, trailing commas, lines roughly 100–120 chars.
- TypeScript `strict: true`, `noEmit: true`, `moduleResolution: "bundler"`, `jsx: "react-jsx"` (`app/tsconfig.json`). `app/verify/` is excluded from typecheck and runs directly with Node.
- Server components are the default. Add `"use client"` on line 1 only for interactive components (`app/src/components/care/pulse-form.tsx`, `app/src/components/survey/survey-form.tsx`, `app/src/components/care/action-form.tsx`); add `"use server"` on line 1 of server action modules.
- File-level `/* eslint-disable @typescript-eslint/no-explicit-any */` is used in DB row-mapping and staging-script files (`app/src/lib/data/supabase.ts`, `app/src/lib/pilot/operator.ts`, `app/scripts/verify-rls.ts`, `app/scripts/provision-church.ts`) and one test (`app/src/lib/care/__tests__/supabase-repo-parity.test.ts`). Do not spread `any` into domain/UI modules.

**Linting:**
- ESLint 9 flat config `app/eslint.config.mjs` extends `eslint-config-next/core-web-vitals` and `eslint-config-next/typescript`.
- Only override: `@typescript-eslint/no-unused-vars` is `warn` with `argsIgnorePattern: "^_"`, `varsIgnorePattern: "^_"`, `destructuredArrayIgnorePattern: "^_"`.
- Ignores `.next/**`, `out/**`, `build/**`, `next-env.d.ts`, `playwright-report/**`, `test-results/**`.
- Run `npm run lint` and `npm run typecheck` from `app/` (see `app/package.json`).

**Styling and design system:**
- Tailwind CSS v4 through `@tailwindcss/turbopack` (`app/next.config.ts`). Color tokens and the type scale live in `app/src/app/globals.css` (`:root` oklch variables + `@theme`).
- Use type-scale utilities only: `text-compact` (13px), `text-body` (14px), `text-prose` (16px), `text-title` (18px), `text-heading` (24px), `text-display` (32px). UI primitives must not contain `text-xs` or `uppercase` (enforced by `app/src/components/ui/__tests__/design-system.test.tsx`).
- Merge classes with `cn()` from `app/src/lib/utils.ts` (clsx + tailwind-merge extended for the custom text-size groups).
- Reuse primitives from `app/src/components/ui/` (`button`, `card`, `badge`, `input`, `checkbox`, `choice-group`, `bar`). Variants use `class-variance-authority` (`buttonVariants`, `badgeVariants`).
- Accessibility conventions: visible `focus-visible` rings on interactive primitives, `size-6` (24px) checkboxes, native radio/checkbox inputs via `ChoiceGroup`, `role="meter"` on `Bar`, `role="alert"`/`role="status"` and `aria-busy` on async forms, reduced motion disabled in `globals.css`.
- Preserve and pass through `data-testid` attributes; E2E depends on them heavily (e.g., `care-brief`, `pulse-submit`, `pastor-care-page`).

**Privacy, safety, and domain invariants:**
- Free text is scrubbed with `scrubPII` before storage and before any LLM call; crisis detection combines LLM with the `keywordCrisis` keyword safety net (`app/src/lib/engine/pii.ts`).
- Care evidence visibility must be computed through `projectForViewer` / `visibleTimeline` / `visiblePrayerBoard` in `app/src/lib/care/privacy.ts`; never filter privacy tiers inside components or pages.
- Import connectors validate all rows and are all-or-nothing; dedupe keys make re-imports idempotent (`app/src/lib/care/ingest.ts`).
- Deterministic early-warning analysis (`app/src/lib/care/engine.ts`) owns severity and signals; AI may only polish summary wording.
- Crisis support lines render before thank-you or error copy (`app/src/components/survey/crisis-resources.tsx`, verified by `app/src/components/survey/__tests__/survey-help.test.tsx`).

**i18n and copy:**
- `next-intl` without a locale route segment. Server: `await getTranslations("ns")`; client: `useTranslations("ns")`; messages in `app/messages/en.json` and `app/messages/zh-Hant.json`.
- Translation keys must be string literals bound to a `const t = ...getTranslations/useTranslations("ns")` variable so `app/src/__tests__/messages.test.ts` can verify every used key exists and en/zh key trees match.
- Locale resolution is request-scoped in `app/src/i18n/locale.ts` (cookie `locale` → `Accept-Language` → `en`); timezone is `Asia/Hong_Kong`. Use `setLocaleAction` in `app/src/i18n/actions.ts` for switching.
- Copy hygiene is enforced by `app/src/__tests__/copy.test.ts`: no em dashes (`\u2014`), no spaced en dashes, no filler/marketing words (`seamless`, `unlock`, `leverage`, etc.), no legacy pilot headings or engineering-demo wording in messages, TSX, consent, survey questions, or catalog parsing.

## Import Organization

**Order:**
1. Node builtins (`node:fs`, `node:path`, `node:crypto`).
2. Third-party packages (`next/...`, `next-intl`, `zod`, `@supabase/...`, `react`).
3. App modules via `@/` alias (`@/lib/...`, `@/components/...`, `@/app/...`) or relative paths (`./`, `../`), with type-only imports inline via `type` (`import { getRepo, type AppUser } from "../data"`).

**Path Aliases:**
- `@/*` → `./src/*` in `app/tsconfig.json`; mirrored in `app/vitest.config.ts`.
- Use relative imports within a domain folder (`../engine`, `./fixtures`); use `@/` across domains, components, and app routes.
- Client components import server actions directly (`import { submitSurveyAction } from "@/app/s/[token]/actions"`).

## Error Handling

**Patterns:**
- Domain access failures throw typed errors: `AccessError` (`app/src/lib/services.ts`) for auth/ownership/not-found in the service layer, and `CareUnavailableError` via `requireCareRepo` (`app/src/lib/care/service.ts`) when the active repo has no `care` implementation.
- Pages translate access errors to HTTP semantics: catch `AccessError` and call `notFound()` (`app/src/app/leader/care/[groupId]/page.tsx`, `app/src/app/pastor/care/[groupId]/page.tsx`); check `if (!repo.care) return <CareUnavailable />` for hosted mode (`app/src/components/care/unavailable.tsx`).
- Role guards redirect before querying: `requireRole` and `requireGroupAccess` in `app/src/lib/supabase/guards.ts`; unauthenticated requests are redirected by `pageUser` in `app/src/lib/page-auth.ts`.
- Validate untrusted input with Zod at service/action boundaries (`app/src/lib/care/service.ts`, `app/src/lib/services.ts`, `app/src/lib/ai/index.ts`).
- Server actions catch and return structured results rather than throwing to the client: `SubmitResult = { ok: boolean; crisis: boolean; error?: "invalid" | "unavailable" }` and `FormActionState = { ok?, error?, values? }`. If submission fails, actions recompute `crisis` from the raw input with `keywordCrisis` so crisis UI never disappears on error (`app/src/app/care/[token]/actions.ts`, `app/src/app/leader/care/actions.ts`, `app/src/app/s/[token]/actions.ts`). Successful mutations call `revalidatePath`.
- AI calls fall back to deterministic templates/mocks on failure or when disabled (`app/src/lib/ai/index.ts`, `app/src/lib/ai/mock.ts`).
- Data layer throws `Error` from Supabase error responses (`check()` in `app/src/lib/data/supabase.ts`); scripts throw on missing staging env (`app/src/lib/supabase/admin.ts`).
- Client forms use `useActionState` / `useTransition`; keep typed values on failure, announce errors with `role="alert"`, guard duplicate submits with `pending`/`aria-busy`, and surface thrown actions as `"unavailable"` (`app/src/components/care/action-form.tsx`, `app/src/components/care/pulse-form.tsx`).

## Logging

**Framework:** Native `console` only — no logging or telemetry library.

**Patterns:**
- `console.error` only at fallback/failure boundaries: AI fallback paths in `app/src/lib/ai/index.ts` (`tagResource failed, using keyword fallback`, `analyseFreeText failed...`, `explainRecommendations...`, `generateSessionPlan...`, `polishCareSummary...`) and survey submit failure in `app/src/app/s/[token]/actions.ts` (logs `e instanceof Error ? e.message : e`).
- Never log raw free text, member data, or secrets. Preflight output is tested to never print the service-role key (`app/src/lib/pilot/__tests__/preflight.test.ts`).
- User-facing errors are returned as codes and translated via message keys (e.g., `error = "invalid" | "unavailable"` → `t("formError")`).
- CLI scripts (`app/scripts/`) print human-readable `PASS`/`FAIL`/plan lines to stdout/stderr.

## Comments

**When to Comment:**
- No `TODO`/`FIXME`/`HACK` comments in `app/src`.
- Inline `//` comments explain non-obvious workarounds or invariants, e.g. cookie set failure in Server Components (`app/src/lib/supabase/server.ts`), privacy and suppression rules (`app/src/lib/care/privacy.ts`), and threshold rationale at the top of `app/src/lib/care/engine.ts`.
- Note: `app/src/__tests__/copy.test.ts` strips comments before scanning TSX for banned copy, so comment prose is not user-facing copy.

**JSDoc/TSDoc:**
- JSDoc block comments for module/function purpose and contracts: `app/src/lib/engine/pii.ts` header, `scrubPII` doc comment, `app/src/lib/ai/index.ts` (`/** Tag a catalog resource... */`, `/** Analyse already PII-scrubbed free text... */`), `app/src/lib/supabase/admin.ts` service-role warning, `app/src/components/submit-button.tsx`, `app/src/components/ui/choice-group.tsx`.
- Keep docs short and behavior-focused; explain why/invariants rather than restating code.

## Function Design

**Size:** Pure deterministic engine/analysis functions in `app/src/lib/care/engine.ts`, `app/src/lib/engine/*.ts`, and `app/src/lib/pilot/*.ts`; thresholds and weights are named constants at the top of each file (`MIN_COHORT`, `WINDOW_DAYS`, `SCORE_WEIGHTS`).

**Parameters:** Explicit options objects for time/context injection (`analyzeCare(evidence, { now, scope })`, `weeklyPulse(..., { now })`, `buildPilotScorecard(input)`). Repos are passed as a trailing parameter with a default: `repo: Repo = getRepo()`, `repo: CareRepo = requireCareRepo()`.

**Return Values:** Typed result objects rather than throwing for expected outcomes in actions (`{ ok, crisis, error }`, `{ ok: false, error: "range" }`, `ImportResult`). Pure functions return new values without mutating inputs; `engine` summaries carry both `en` and `zh` strings.

## Module Design

**Exports:**
- Named exports for components, services, and helpers (`export function`, `export const`).
- `export default` only where Next.js requires it (`page.tsx`, `layout.tsx`, `not-found.tsx`, `app/src/i18n/request.ts`).

**Barrel Files:**
- Limited: `app/src/lib/data/index.ts` re-exports data types and owns `getRepo()`/`canAccessGroup`; `app/src/lib/ai/index.ts` is the AI entry point re-exporting types from `mock.ts`. Other domains import specific files (`@/lib/care/service`, `@/lib/care/privacy`, `@/lib/engine/pii`).

**Boundaries:**
- Server-only code: `app/src/lib/supabase/server.ts` (cookie-bound, RLS) and `app/src/lib/supabase/admin.ts` (service role); never import admin from client components.
- Pages are server components that call `app/src/lib/care/service.ts` or `app/src/lib/services.ts`; interactive behavior lives in `app/src/components/care/`, `app/src/components/hub/`, `app/src/components/pilot/`, and `app/src/components/survey/`.
- Shared form plumbing: `ActionForm` / `ActionButton` (`app/src/components/care/action-form.tsx`) and `SubmitButton` (`app/src/components/submit-button.tsx`).

---

*Convention analysis: 2026-12-20*
