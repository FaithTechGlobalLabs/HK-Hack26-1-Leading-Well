# Tasks: Review Remediation

## 1. OpenSpec change and repository hygiene

- [x] 1.1 Author proposal, delta specs, design and tasks for `review-remediation`; verify with `openspec validate review-remediation --strict`.
- [x] 1.2 Remove the stray root Playwright scaffold (`package.json`, `package-lock.json`, `playwright.config.ts`, `tests/`, `.github/`, root `.gitignore`) while keeping `app/` manifests, `app/playwright.config.ts`, `app/.gitignore` and `web-agent-testers/`; verify `git status --short` no longer lists those root paths.
- [x] 1.3 Make the web-agent-testers replay command resolve Playwright from `app/node_modules`, remove root `node_modules` only if nothing else needs it, and verify replay works; update the replay note in `web-agent-testers/REPORT.md`.
- [x] 1.4 Run `npm run build` from `app/` and verify it no longer prints the multiple-lockfiles or inferred-workspace-root warning.

## 2. Projected-evidence parity in service read paths

- [x] 2.1 In `app/src/lib/care/service.ts`, project evidence before `analyzeCare`, `weeklyPulse` and `deriveLeaderName` in `getPastorCareOverview` and `getPastorGroupCare`; derive overview `hub.linkedRecords` and `getHubPageData` `stats.openFollowUps` from projected timelines.
- [x] 2.2 Apply the same projected-evidence input to `getLeaderGroupCare` and `getLeaderGroupSnapshots` while leaving digest building on `visibleTimeline`; verify no leader test pins old raw severity and update only where projected privacy behavior is correct.
- [x] 2.3 Add `app/src/lib/care/__tests__/pastor-projection.test.ts` covering unshared past-due follow-ups ignored by overview queue, group analysis/trend and hub counts, plus a hosted-style proxy applying the `evidence_for_pastor` predicate that must match demo output exactly; mirror the leader scope for `evidence_for_leader`.
- [x] 2.4 Verify with `npx vitest run src/lib/care/__tests__/pastor-projection.test.ts`, then `npm test`, `npm run typecheck` and `npm run lint` from `app/`.

## 3. CopyButton failure safety, cleanup and focus

- [x] 3.1 Update `app/src/components/copy-button.tsx` to read `navigator.clipboard` inside `try`, clean up the temporary textarea in `finally`, restore copy-button focus after a successful fallback, and focus/select the single declarative fallback textarea when failure state renders.
- [x] 3.2 Extend `app/e2e/weekly-digest.spec.ts` with getter-throw fallback success/failure, execCommand-throw single-textarea and selection focus, and keyboard Enter focus-target tests; keep existing copy tests green.
- [x] 3.3 Verify with `E2E_BROWSER_CHANNEL="" npx playwright test e2e/weekly-digest.spec.ts`, plus `npm test`, `npm run typecheck` and `npm run lint`.

## 4. 48-hour scorecard contacted contact time

- [x] 4.1 Update `contactTime` in `app/src/lib/pilot/scorecard.ts` to collect valid at-or-after-flag timestamps from creation, `contactedAt`, `completedAt` and `statusHistory` contacted/done entries, returning the minimum.
- [x] 4.2 Extend `app/src/lib/pilot/__tests__/scorecard.test.ts` with contacted-only, contacted-then-done, late contacted, pre-flag contact plus post-flag completion, and legacy status-history cases.
- [x] 4.3 Verify with `npx vitest run src/lib/pilot/__tests__/scorecard.test.ts`, then `npm test`.

## 5. Follow-up status focus and live announcement

- [x] 5.1 Add `app/src/components/care/follow-up-status-controls.tsx` and use it in leader group care, pastor group care and pastor hub; preserve all existing `data-testid` values, keep visible status text, add a polite live region (`follow-up-announce-{id}`), move focus to a stable row/status target after successful transition, and keep errors on the existing alert path. Add any needed copy to both catalogs with identical trees.
- [x] 5.2 Extend `app/e2e/follow-up-lifecycle.spec.ts` for all three surfaces: keyboard Enter through contacted, done and reopen, focus not on `BODY` and remains on a stable row/status target, live region contains the new status and actor/trail update, and existing trail assertions stay green.
- [x] 5.3 Verify with `E2E_BROWSER_CHANNEL="" npx playwright test e2e/follow-up-lifecycle.spec.ts`, then `npm test`, `npm run typecheck`, `npm run lint` and `npx vitest run src/__tests__/copy.test.ts src/__tests__/messages.test.ts`.

## 6. Object-form translator key guard

- [x] 6.1 Extend `app/src/__tests__/messages.test.ts` scanning to detect object-form `getTranslations`/`useTranslations` bindings (any property order, optional await), with synthetic tests proving detection and missing-key failure; manually verify removing `leader.weeklySummaryTitle` from both catalogs fails the test and restore catalogs exactly.
- [x] 6.2 Verify with `npx vitest run src/__tests__/messages.test.ts`, then `npm test`.

## 7. OpenSpec config rule quoting

- [x] 7.1 Quote the i18n requirement rule and design-grounding rule scalars containing `": "` in `openspec/config.yaml` without changing wording.
- [x] 7.2 Verify `openspec doctor` reports no "Rules for ... must be an array of strings" warnings and `openspec validate --all --strict` passes.

## 8. web-agent-testers Phase 1 and Phase 2 coverage

- [x] 8.1 Start a production demo server on port 3218 with a fresh `DEMO_DATA_FILE`, `MOCK_AI=1` and empty Supabase/OpenAI env; ensure demo leader and pastor staff consent is accepted for state-dependent traces.
- [x] 8.2 Run nadia desktop and tom iPhone SE through Phase 1 follow-up lifecycle (create, contacted, done, reopen) and Phase 2 weekly action list (sections, rows, links, empty state, 320 px wrapping); save traces/tests such as `nadia-follow-up-lifecycle`, `tom-follow-up-lifecycle-phone`, `nadia-weekly-action-list` and `tom-weekly-action-list-phone` with target size, accessible name, contrast and focus checks.
- [x] 8.3 Run `wat report`, update `web-agent-testers/REPORT.md` with a dated section and replay command reflecting scaffold removal, replay all generated tests without a model, and verify all pass.

## 9. Final verification and archive

- [x] 9.1 Run from `app/`: `npm test`, `npm run typecheck`, `npm run lint`, `npm run build`, `E2E_BROWSER_CHANNEL="" npm run e2e` and `node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON verify/pii-scrub.ts --baseline verify/pii-scrub-baseline.json`; verify all pass or only expected hosted skips remain.
- [x] 9.2 Re-run the converted regression checks for each review finding and confirm: demo/hosted queue parity, scorecard contacted contact time, copy getter-throw fallback, single fallback textarea with focus, follow-up focus/live announcement, messages object-form key detection and clean `openspec doctor`.
- [x] 9.3 Confirm `git diff -- app/package.json app/package-lock.json` is empty, no migration/RLS/RPC/auth change exists and the contacted-status migration remains unapplied; verify with `git status --short` and `git diff --stat`.
- [x] 9.4 Validate `openspec validate review-remediation --strict`, archive the change into main specs, then verify `openspec validate --specs --strict`, `openspec list --json` has zero active changes and `openspec doctor` is clean.

## Workflow follow-up

- Leave changes uncommitted unless the user asks to commit.
- Full Traditional Chinese translations, hosted Supabase staging runs and applying the contacted-status migration remain out of scope.
- The existing `follow-up-trail-*` calm-surface exemption in `frontend-quality.spec.ts` stays as-is.
