Status: superseded / landed — see Plan/MASTER-REMAINING-ROADMAP.md

# Post-remediation PR addressing plan (Context7-informed)

## Context

The five stacked frontend remediation PRs are open and merge-ready at the code level:
- PR #17 `design/f1-system` (F1, CGAI-62)
- PR #18 `design/f2-entry` (F2, CGAI-63)
- PR #19 `design/f3-member` (F3, CGAI-64)
- PR #20 `design/f4-staff` (F4, CGAI-65)
- PR #21 `design/f5-copy-benchmark` (F5, CGAI-66; also carries rounds 1-3 critic fixes)

Three benchmark rounds are complete: 0 High findings remain and all seven Planning Center dimensions score >= 4/5. Final code head is `b000d45` (stack docs head `7694ab0`); unit tests 124 pass, typecheck/lint/build pass, e2e 18 pass / 9 skip (8 hosted skipped because `STAGING_*` is unset). Jira issues are In Progress with `in-review` labels per `docs/pilot/jira-sync.md`.

Operator decisions for this pass:
1. Keep the existing stack (#17 -> #21) and polish in place.
2. Merge sequentially #17 -> #21 after checks pass and close CGAI-62..66 to Done.
3. Prioritize Context7-informed framework/form hardening before hosted staging verification.

## Context7 best practices retrieved

Libraries consulted via Context7 MCP (resolve-library-id + query-docs):
- **Next.js `/vercel/next.js`**: Server Actions form handling with `useActionState`; structured error returns; `revalidatePath` after mutations; keep `redirect()` outside try/catch so redirect control flow is not swallowed; production checks.
- **React `/reactjs/react.dev`**: `useActionState` returns `[state, formAction, pending]`; server-action forms reset uncontrolled fields after completion, so failed submissions need controlled fields or returned values restored from state; pending and error states must be announced accessibly.
- **Tailwind CSS `/tailwindlabs/tailwindcss.com`**: customize font-size utilities through `@theme` CSS variables; use media/`motion-reduce` handling for `prefers-reduced-motion`.
- **next-intl `/amannn/next-intl`**: request-scoped `getRequestConfig` reading the `locale` cookie/headers for setups without a `[locale]` segment; `NextIntlClientProvider` inherits locale/messages/timeZone from the server component; validate locale values and message keys.
- **Playwright `/microsoft/playwright`**: `webServer` config with build/start and explicit URL; `reducedMotion: "reduce"` or `page.emulateMedia` for reduced-motion checks; CI guidance: `retries` on CI, `forbidOnly` in CI, trace capture on first retry, deliberate `reuseExistingServer` policy.

## Plan

### 1. Context7-informed code audit and hardening

Work through the stack from the lowest owning branch upward; keep each change on the branch that owns the file, then rebase downstream branches and force-push with lease so #17 -> #21 stays linear.

- **F1 (#17) `globals.css`, `ui/choice-group.tsx`, `ui/bar.tsx`, `ui/input.tsx`, `card.tsx`:**
  - Confirm all custom type steps are defined once via `@theme` (no raw `text-[..]` / `text-xs`), reduced-motion media disables transitions/animations, and focus-visible rings are consistent.
  - Keep `ChoiceGroup` native radio/checkbox semantics; no ARIA `aria-pressed` duplication.
- **F2 (#18) `src/app/page.tsx`, `site-header.tsx`, `mobile-nav.tsx`, `nav-link.tsx`, `src/i18n/*`, auth callback/actions:**
  - Review Next.js redirect/error flow: callback redirects to `/?error=auth` for missing code, provider error, or null user; landing renders `role=alert`; no redirect swallowed inside try/catch.
  - Validate locale cookie against supported `en` / `zh-Hant` using next-intl `hasLocale` (or equivalent) in `src/i18n/request.ts` / `locale.ts`; verify `NextIntlClientProvider` receives validated locale and messages.
  - Keep role nav, `aria-current`, footer `/privacy`, and mobile disclosure behavior.
- **F3 (#19) `prayer-form.tsx`, `pulse-form.tsx`, `survey-form.tsx`, `leader-survey-form.tsx`, `action-form.tsx`, `care/[token]/page.tsx`:**
  - Align React 19 `useActionState` usage: keep pending states and `role=status`/`role=alert` announcements; ensure failed submissions preserve entered values (controlled inputs already used for login/onboarding/CSV; verify member forms retain state and no double-submit).
  - Add `aria-describedby`/focus behavior for validation hints and preserve crisis-first and focus-management ordering.
- **F4 (#20) `leader/**`, `pastor/**`, `ops/pilot/**`, `components/pilot/scorecard.tsx`, `lib/pilot/operator.ts`, `lib/pilot/consent.ts`, `components/relevance-input.tsx`:**
  - Audit every Server Action for structured failure returns, no swallowed redirects, and `revalidatePath` after successful mutations; keep `ActionForm`/`ActionButton` alerts and value restoration.
  - Check Playwright `playwright.config.ts` against Context7 CI guidance: add `forbidOnly: !!process.env.CI` and `retries: process.env.CI ? 2 : 0` if compatible with existing suite, keep fresh demo store/server isolation explicit, keep `trace` on failure/retry, and document why the server is freshly built.
  - Keep operator access, sign-out, table keyboard scroll, reduced motion test, and hosted skip guards unchanged.
- **F5 (#21) copy, tests, benchmark docs:**
  - Ensure added tests cover any Context7-derived changes (e.g., locale validation, form error retention/disabled duplicate submit, reduced-motion, redirect/error copy); keep `copy.test.ts`, `messages.test.ts`, and message key parity passing.
  - Update PR descriptions for #17-#21 with Context7 note, current verification numbers, final head SHA, file scope, and preserved test ids.
  - Keep `docs/pilot/quality-benchmark.md`, round records, README, and screenshots consistent with final code head.

### 2. Verification before merge

Run from `app/` on final stack head:
- `npm test`
- `npm run typecheck`
- `npm run lint`
- `npm run build`
- `npm run e2e` (expect 18 passed, 9 skipped with `STAGING_*` unset; benchmark screenshot spec skips unless `BENCH_SCREENSHOTS=1`)
- `git status --short` clean; no screenshots written outside `app/docs/pilot/media/` or configured test output.

If any change touches UI copy or layout, refresh `after-*.png` with `BENCH_SCREENSHOTS=1 BENCH_SCREENSHOT_PREFIX=after` and commit under PR #21.

### 3. Merge and Jira close-out

1. Verify each PR's head/base matches the stack and checks are green (or local verification receipts recorded in PR).
2. Merge sequentially with GitHub merge commits: PR #17 -> #18 -> #19 -> #20 -> #21 (no squash unless operator asks).
3. Move CGAI-62..66 to **Done** (the CGAI workflow exposes To Do / In Progress / Done per `docs/pilot/jira-sync.md`), remove/keep `in-review` label per convention, and add a final comment to each with merged PR URL, merge commit SHA, final verification receipts, and benchmark result.
4. Leave hosted staging verification and residual low-polish items documented in `app/docs/pilot/quality-benchmark.md` as operator decisions; report those gaps honestly.
