---
last_mapped_commit: dc7dfaaeebbf7cbcf278ad82df05d3ed72353998
last_mapped_at: 2026-12-20
---
# Testing Patterns

**Analysis Date:** 2026-12-20

## Test Framework

**Runner:**
- Vitest ^5.1.0 (`app/package.json`)
- Config: `app/vitest.config.ts` — `environment: "node"`, `include: ["src/**/*.test.{ts,tsx}"]`, `exclude: ["e2e/**", "node_modules/**"]`, alias `@` → `./src`, and `env: { OPENAI_API_KEY: "", NEXT_PUBLIC_SUPABASE_URL: "" }` so unit tests always run in offline/mock mode.

**Assertion Library:**
- Vitest built-in `expect` (no separate assertion library, no DOM testing library, no jest-dom, no snapshot tests).
- React component tests use `renderToStaticMarkup` from `react-dom/server` and assert on the HTML string.
- E2E uses `@playwright/test` ^1.65.1 with config `app/playwright.config.ts`.

**Run Commands:**
```bash
cd app
npm test                         # vitest run (all unit tests)
npm run test:watch               # vitest watch mode
npx vitest run src/lib/care/__tests__/privacy.test.ts
npx vitest run -t "crisis"       # single test by name
npm run typecheck                # tsc --noEmit (excludes verify/)
npm run lint                     # eslint
npm run e2e                      # playwright test (builds and serves demo mode on :3100)
npm run e2e -- e2e/care-hub.spec.ts

# Standalone PII scrub verification (Node runs TS directly; from app/)
node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON verify/pii-scrub.ts
node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON verify/pii-scrub.ts --baseline verify/pii-scrub-baseline.json

# Staging-only checks (need STAGING_SUPABASE_*)
npm run verify:rls
npm run pilot:preflight
npm run pilot:staging-check
```

**E2E runner details (`app/playwright.config.ts`):**
- `testDir: "./e2e"`, port 3100 (`E2E_PORT`), timeout 60s, expect timeout 15s, `fullyParallel: false`, `workers: 1`, CI: `retries: 2`, `forbidOnly: true`, reporter `github` in CI else `list`.
- `webServer` runs `npm run build && npx next start -p ${PORT}` and waits on `/api/health`. It never reuses an existing server.
- Fresh demo store per run: `DEMO_DATA_FILE` at `os.tmpdir()/care-group-e2e-${PORT}.json`, deleted at startup in the main process; env `MOCK_AI=1`, empty OpenAI and Supabase vars (unless `E2E_HOSTED` swaps in `STAGING_SUPABASE_*`).
- Browser: installed Google Chrome by default (`channel: process.env.E2E_BROWSER_CHANNEL ?? "chrome"`); set `E2E_BROWSER_CHANNEL=""` to use bundled Chromium.

## Test File Organization

**Location:**
- Unit tests are colocated in sibling `__tests__/` directories:
  - `app/src/lib/care/__tests__/` (engine, privacy, connectors, repo parity)
  - `app/src/lib/engine/__tests__/` (needs, recommend, results, text, pii)
  - `app/src/lib/pilot/__tests__/` (consent, survey, scorecard, operator, preflight, provisioning)
  - `app/src/components/ui/__tests__/design-system.test.tsx`
  - `app/src/components/survey/__tests__/survey-help.test.tsx`
  - `app/src/i18n/__tests__/locale.test.ts`
  - `app/src/__tests__/` for repo-wide guards (messages, copy, guards)
- E2E specs live in `app/e2e/*.spec.ts` (9 files).
- Standalone verifier lives in `app/verify/pii-scrub.ts` with reviewed findings in `app/verify/pii-scrub-baseline.json`; `app/verify/` is excluded from `tsconfig.json`.

**Naming:**
- Unit files: `<subject>.test.ts` or `.test.tsx`; describe blocks use plain lowercase subjects (`"privacy projection"`, `"pilot preflight"`, `"role and group guards"`, `"i18n messages"`).
- E2E files: `<feature>.spec.ts` (`care-hub.spec.ts`, `frontend-quality.spec.ts`, `navigation.spec.ts`, `season-privacy.spec.ts`).

**Structure:**
```
app/src/lib/care/__tests__/
  fixtures.ts                       # shared care evidence factories
  engine.test.ts
  privacy.test.ts
  connectors.test.ts
  supabase-repo-parity.test.ts
app/e2e/
  smoke.spec.ts
  care-hub.spec.ts
  care-hub-hosted.spec.ts           # skips unless E2E_HOSTED + STAGING_SUPABASE_* + E2E_CARE_TOKEN
  frontend-quality.spec.ts
  navigation.spec.ts
  checkbox-targets.spec.ts
  member-care-mobile.spec.ts
  season-privacy.spec.ts
  benchmark-screenshots.spec.ts     # skips unless BENCH_SCREENSHOTS=1
app/verify/
  pii-scrub.ts
  pii-scrub-baseline.json
```

## Test Structure

**Suite Organization:**
```typescript
import { describe, expect, it } from "vitest";
import { analyzeCare, weeklyPulse } from "../engine";
import { NOW, answers, attendance, checkin, followUp, prayer } from "./fixtures";

const opts = (scope: "leader" | "pastor" = "pastor") => ({ now: NOW, scope });

describe("care early-warning engine", () => {
  it("flags a recent crisis first and ignores crisis older than 14 days", () => {
    const recent = analyzeCare([checkin("c1", 1, { crisis: true })], opts());
    expect(recent.severity).toBe("crisis");
    expect(recent.signals[0].code).toBe("crisis");
  });
});
```

**Patterns:**
- Arrange/act/assert with explicit expected values; test names state the behavior and boundary (`"meets the 48-hour rule at 47h59m and misses at 48h01m"`, `"requires 3 recent check-ins"`, `"returns insufficient_responses when fewer than 3 responses exist"`).
- Deterministic time is injected, never read from the clock: fixtures define `NOW = "2026-12-18T12:00:00.000Z"`, `DAY = 86_400_000`, `daysAgo(days)` in `app/src/lib/care/__tests__/fixtures.ts`; pilot tests define `T` / `at(hours)` locally; engines accept `{ now }`.
- Table-driven cases use `it.each([...])(...)`, e.g. PII scrubbing in `app/src/lib/engine/__tests__/pii.test.ts` and `app/src/lib/engine/__tests__/text.test.ts`.
- Security/privacy tests assert both shape and absence: `expect(p?.body).toBeNull()`, `expect(json).not.toContain("Peter Chan")`, `expect(html).not.toContain("wrestling with doubt")`, `not.toMatch(/\d/)` for scrubbed phone digits, and `not.toContain("service-role-secret-value")` for preflight output.
- React SSR component tests render real markup and assert on `data-testid`, ARIA attributes, text ordering (`indexOf` helper `before()` in `app/src/components/survey/__tests__/survey-help.test.tsx`), and output HTML: `renderToStaticMarkup(<NextIntlClientProvider locale messages timeZone="Asia/Hong_Kong">...)` using actual `messages/en.json` / `messages/zh-Hant.json`.
- Design-system tests parse `app/src/app/globals.css` oklch tokens and compute WCAG contrast in TypeScript (no browser): warning meter ≥ 3:1, placeholder/muted text ≥ 4.5:1; assert `@theme` type steps are defined once, `prefers-reduced-motion` exists, UI primitives lack `text-xs`/`uppercase`/`aria-pressed`, and `focus-visible` is present (`app/src/components/ui/__tests__/design-system.test.tsx`).
- Static guard tests read repository files with `node:fs`:
  - `app/src/__tests__/messages.test.ts` verifies identical key trees in `en.json` and `zh-Hant.json` and that every literal key passed to a namespace-bound translator exists.
  - `app/src/__tests__/copy.test.ts` scans messages, TSX (comments stripped), consent, survey questions, and catalog parsing for banned dashes, filler words, legacy headings, and engineering-demo wording.
- Mutable global setup is rare and confined: `beforeAll` in `app/src/lib/care/__tests__/supabase-repo-parity.test.ts` resets the demo DB and seeds a temp `DEMO_DATA_FILE`; tests set `process.env.DEMO_DATA_FILE` to `os.tmpdir()`.

## Mocking

**Framework:** None — no `vi.mock`, no Jest, no MSW. Tests use deterministic in-memory implementations and hand-written stubs instead of module mocking.

**Patterns:**
```typescript
// AI is disabled by clearing env in app/vitest.config.ts, so mockEmbedding and mock AI fallbacks run.
import { mockEmbedding } from "../text";

// Hand-written Supabase client stub implementing rpc/from chains:
import { SupabaseCareRepo } from "../../data/supabase";
const supabase = new SupabaseCareRepo(
  async () => mockClient(leaderRows(all)) as any,
  async () => leader,
);
expect(normalize(viewer, await supabase.listGroupEvidence("group-demo"), wanted))
  .toEqual(normalize(viewer, demoEvidence, wanted));
```

```typescript
// DemoRepo persistence redirected to a temp JSON file:
const tempFile = path.join(os.tmpdir(), `care-parity-${process.pid}.json`);
process.env.DEMO_DATA_FILE = tempFile;
resetDemoDb();
const demo = new DemoRepo();
await demo.appendEvidence(all as NewEvidence[]);
```

**What to Mock:**
- External boundaries only: OpenAI (cleared `OPENAI_API_KEY` or `MOCK_AI=1` → `app/src/lib/ai/mock.ts`, `mockEmbedding`, keyword tagger in `app/src/lib/engine/text.ts`), Supabase network (`mockClient` stub or `DemoRepo` with temp file), and the demo store file.
- In E2E, the whole app runs in offline demo mode against seeded demo data with mocked AI.

**What NOT to Mock:**
- Domain logic, privacy projection (`projectForViewer`), care engine, connectors/ingest, PII scrubber, scorecard, and React rendering are exercised for real.
- `app/verify/pii-scrub.ts` imports and calls the real `scrubPII` from `app/src/lib/engine/pii.ts`; it is not a model of the function.

## Fixtures and Factories

**Test Data:**
```typescript
// app/src/lib/care/__tests__/fixtures.ts
export const NOW = "2026-12-18T12:00:00.000Z";
export const DAY = 86_400_000;
export function daysAgo(days: number): string {
  return new Date(Date.parse(NOW) - days * DAY).toISOString();
}
export function checkin(id: string, days: number, opts: { crisis?: boolean; ... } = {}): CheckinEvidence { ... }
export function answers(walk = 4, prayer = 4, fellowship = 4, peace = 4, capacity?: number): PulseAnswers { ... }
```

**Location:**
- Shared care builders: `app/src/lib/care/__tests__/fixtures.ts` (`checkin`, `leaderCheckin`, `prayer`, `supportRequest`, `careNote`, `followUp`, `attendance`, `event`, `answers`, `NOW`, `DAY`, `daysAgo`). Also imported by pilot scorecard/operator tests.
- Inline factories for module-specific shapes: `res()` / `tn()` / `profile()` / `ctx()` in `app/src/lib/engine/__tests__/recommend.test.ts`; `week()` / `item()` / `church()` in `app/src/lib/pilot/__tests__/operator.test.ts`; `answers(n)` in `app/src/lib/pilot/__tests__/survey.test.ts`; `snapshot(over)` in `app/src/lib/pilot/__tests__/preflight.test.ts`; `input(evidence, over)` in `app/src/lib/pilot/__tests__/scorecard.test.ts`.
- E2E has no shared fixture module; each spec defines local helpers (`acceptConsentIfShown`, `assertCheckboxTargets`, `headerLayout`, `signInStaff`, `minTextSizeInViewport`).

## Coverage

**Requirements:** None enforced. No coverage provider or `test:coverage` script is configured in `app/package.json` (`/coverage` is ignored in `app/.gitignore`).

**View Coverage:**
- Not configured. Quality gates are exercised through `npm test`, `npm run e2e`, `npm run typecheck`, `npm run lint`, and the standalone `verify/pii-scrub.ts` baseline check.
- `app/docs/pilot/quality-benchmark.md` records the latest receipts: 21 unit files / 128 tests, Playwright suite with hosted specs skipped when `STAGING_*` is unset and benchmark screenshot spec skipped unless `BENCH_SCREENSHOTS=1`.

## Test Types

**Unit Tests:**
- Pure algorithms: `app/src/lib/engine/` (`needs`, `recommend`, `results`, `text`, `pii`), `app/src/lib/care/` (`engine`, `privacy`, `connectors`/`ingest`), `app/src/lib/pilot/` (`consent`, `survey`, `scorecard`, `operator`, `preflight`, `provisioning`), `app/src/i18n/__tests__/locale.test.ts`.
- Static/guard tests: `app/src/__tests__/messages.test.ts`, `copy.test.ts`, `guards.test.ts`, `app/src/components/ui/__tests__/design-system.test.tsx`.
- Component SSR tests: `app/src/components/survey/__tests__/survey-help.test.tsx`.

**Integration Tests:**
- Repository parity without a network: `app/src/lib/care/__tests__/supabase-repo-parity.test.ts` compares `DemoRepo` and `SupabaseCareRepo` (via a stubbed client) privacy projections for leader and pastor views, including redacted crisis rows.
- Hosted staging checks (skipped locally): `app/e2e/care-hub-hosted.spec.ts` requires `E2E_HOSTED`, `STAGING_SUPABASE_*`, `E2E_CARE_TOKEN`; verifies migration ledger, anon isolation, staff sign-in, consent gate, scorecard export, and runs `npm run verify:rls`, asserting stdout contains `PASS` and not `FAIL`.
- Staging scripts: `app/scripts/verify-rls.ts` (cross-church RLS assertions), `pilot-preflight.ts`, `check-staging-env.ts`, `provision-church.ts`.

**E2E Tests:**
- Framework: Playwright against a production build in offline demo mode.
- Specs and coverage:
  - `app/e2e/smoke.spec.ts` — survey submit → leader dashboard → recommendations → session plan.
  - `app/e2e/care-hub.spec.ts` — member care link, prayer/check-in, crisis-first resources, leader care, support request, pastor overview/group care redaction, hub CSV import, screenshots to `E2E_SCREENSHOT_DIR` or tmp.
  - `app/e2e/frontend-quality.spec.ts` — keyboard radios/checkboxes, ≥13px above-fold text, no prose dashes, staff surface/badge density, scorecard horizontal scroll + localized headers, reduced motion, form value retention on failure.
  - `app/e2e/navigation.spec.ts` — single-row header, landing primary action, operator entry, locale cookie/Accept-Language fallback, auth callback error alert.
  - `app/e2e/checkbox-targets.spec.ts` — every checkbox ≥ 24×24 across member/survey/staff pages.
  - `app/e2e/member-care-mobile.spec.ts` — 320×568 and 390×844 first-viewport support visibility, no horizontal scroll.
  - `app/e2e/season-privacy.spec.ts` — season results never render member names or comments; aggregate-only copy.
  - `app/e2e/benchmark-screenshots.spec.ts` — gated on `BENCH_SCREENSHOTS=1`; captures before/after screenshots into `docs/pilot/media`.

**Standalone Property Verification:**
- `app/verify/pii-scrub.ts` is run directly by Node (from `app/`) over about 1,493 generated cases and prints per-key findings. Exit codes: `0` no leak / baseline holds, `1` leak or regression or stale baseline, `2` usage/baseline read error. `--baseline verify/pii-scrub-baseline.json` is the regression gate; `--write-baseline` updates after review. Known leaks are recorded as findings (not accepted behavior); procedure is documented in `.claude/skills/verify-pii-scrub/SKILL.md`.
- Run this verifier whenever changing `app/src/lib/engine/pii.ts` or the survey submission path.

## Common Patterns

**Async Testing:**
```typescript
await expect(...); // Playwright auto-waits; no arbitrary sleeps except one 300ms wait in scroll test
const a = await demo.listGroupEvidence("group-demo");
expect(a).toHaveLength(...);
```
- Unit tests await repo/service promises directly; no fake timers. E2E relies on Playwright web-first assertions (`toBeVisible`, `toContainText`, `waitForURL`) and `data-testid` locators rather than CSS/text queries where possible.
- E2E sets locale deterministically with `context.addCookies([{ name: "locale", value: "en", url: "http://localhost" }])`; consent gate handled with `if (await page.getByTestId("consent-accept").count()) ...` or `acceptConsentIfShown()`.

**Error and Invariant Testing:**
```typescript
expect(validateLeaderSurveyAnswers({ ...answers(4), prep_burden: 6 })).toEqual({ ok: false, error: "range" });
expect(checks.find((c) => c.id === "env:NEXT_PUBLIC_SUPABASE_ANON_KEY")).toMatchObject({ ok: false });
expect(copyScan).not.toMatch(bannedPattern);
expect(html).not.toContain('data-testid="crisis-resources"');
```
- Failure paths test structured error codes and fallback behavior, not thrown strings; crisis resource ordering is asserted relative to thank-you/error elements; privacy tests assert both hidden rows and redacted payload fields; baseline tests assert secret values never appear in output.

**Skipping:**
- Hosted lane uses `test.skip(!hosted, "Set STAGING_SUPABASE_*, E2E_HOSTED and E2E_CARE_TOKEN to run hosted lanes")`; individual hosted tests skip on missing email/password/group vars. Screenshot capture uses `test.skip(!enabled, "set BENCH_SCREENSHOTS=1 to capture benchmark screenshots")`.

---

*Testing analysis: 2026-12-20*
