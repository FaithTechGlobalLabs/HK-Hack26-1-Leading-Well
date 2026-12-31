# Tasks

## 1. Severity foundations

- [ ] 1.1 Add the prayer severity type and legacy normalizer (missing severity plus crisis flag resolves to the crisis tier) in `app/src/lib/care/types.ts` and update `app/src/lib/care/__tests__/fixtures.ts` prayer builders; verify `npm run typecheck` from `app/`.
- [ ] 1.2 Add the deterministic bilingual keyword severity floor beside `keywordCrisis` with unit tests covering crisis, concern and watch lexicons, highest-tier precedence, empty text and English/Traditional Chinese input; verify `npx vitest run src/lib/care/__tests__/severity.test.ts`.
- [ ] 1.3 Extend `analyseFreeText` (`app/src/lib/ai/index.ts`) structured output, prompt and mock path to return `severity` alongside `needs` and `crisis`, including failure fallback; verify AI/care tests pass with `npm test`.
- [ ] 1.4 Wire severity through `analyseText`, `submitMemberPrayer` and `submitLeaderPrayer` in `app/src/lib/care/service.ts` so stored prayers carry the floor-raised tier and `crisis` stays consistent; update care fixtures and verify `npm test` and `npm run typecheck`.

## 2. Privacy projection and engine signals

- [ ] 2.1 Extend `app/src/lib/care/privacy.ts` so member projections strip severity, pastor projections return contentless aggregate-only placeholders for unshared non-crisis watch/concern prayers, `visibleAnalysisEvidence` includes those placeholders only for analysis, and `visibleTimeline`/`visiblePrayerBoard` exclude them; add privacy tests asserting redacted and aggregate-only rows never expose name, body, theme, identifier or contact state; verify `npx vitest run src/lib/care/__tests__/privacy.test.ts`.
- [ ] 2.2 Add deterministic `prayer_concern` and `prayer_watch` signals, `PRAYER_SEVERITY_DAYS = 14`, fixed `SIGNAL_ORDER` entries, `watchPrayers`/`concernPrayers`/`crisisPrayers` stats and the `member_contact` suggestion mapping in `app/src/lib/care/engine.ts`; add engine tests for aggregation, aggregate-only rows without identifiers, old rows, crisis non-duplication and determinism; verify `npx vitest run src/lib/care/__tests__/engine.test.ts`.
- [ ] 2.3 Add localized signal/stat labels and deterministic summary text for the new prayer tiers in `app/src/lib/care/text.ts`, `app/messages/en.json` and `app/messages/zh-Hant.json` with matching key trees; verify `npx vitest run src/__tests__/messages.test.ts src/__tests__/copy.test.ts`.
- [ ] 2.4 Update `getPastorCareOverview`, `getPastorGroupCare` and triage input in `app/src/lib/care/service.ts` and `app/src/lib/care/triage.ts` so analyses use `visibleAnalysisEvidence` while display lists and queue reasons never expose aggregate-only rows or identifiers; add tests in `triage.test.ts` and `pastor-projection.test.ts`; verify both test files pass.

## 3. Engagement persistence and browser reference

- [ ] 3.1 Extend `CareRepo` (`app/src/lib/care/repo.ts`) with toggle reaction, record views, read engagement counts/reacted state and list reaction timestamps; add service functions for member-link and leader toggle eligibility plus view recording with tests; verify `npm run typecheck` and unit tests.
- [ ] 3.2 Implement DemoRepo reaction/view storage, reaction event listing, `DB_VERSION = 7` seed data with severity tiers and engagement samples, and reset behavior in `app/src/lib/data/demo.ts`; add tests for toggle dedupe, zero floor, unique views and reset; verify the new demo/engagement tests.
- [ ] 3.3 Add the append-only migration `app/supabase/migrations/20261228000000_prayer_board_journey.sql` with the severity column/backfill, reaction and view tables with deny-default RLS, updated `submit_care_prayer`/`evidence_for_leader`/`evidence_for_pastor` (including sanitized aggregate-only pastor rows), engagement RPCs and grants, and register it in `REQUIRED_MIGRATIONS` (`app/src/lib/pilot/preflight.ts`); verify the SQL file and preflight test/typecheck without applying the migration.
- [ ] 3.4 Implement SupabaseRepo engagement calls, severity row mapping and reaction event reads in `app/src/lib/data/supabase.ts`, and extend `app/src/lib/care/__tests__/supabase-repo-parity.test.ts` for severity, engagement counts, aggregate-only placeholders and reaction events; verify `npx vitest run src/lib/care/__tests__/supabase-repo-parity.test.ts`.
- [ ] 3.5 Add the member anonymous reference cookie helper and server actions (`recordPrayerViewsAction`, `togglePrayerReactionAction`) in `app/src/app/care/[token]/actions.ts` with httpOnly, SameSite=Lax, Secure-in-production, `/care` path and crypto-random values; add tests for cookie options and missing-token/ineligible failures; verify `npm test` and `npm run typecheck`.

## 4. Group journey module

- [ ] 4.1 Create `app/src/lib/care/journey.ts` building deterministic 12-week buckets with `weekRange` Hong Kong Monday boundaries, pulse suppression via `composite`/`MIN_COHORT`, prayer/answer/reaction counts and visible answered milestones; add `journey.test.ts` covering boundaries, suppression, aggregate-only counts without content, redacted milestone exclusion, determinism, and absence of score/ranking/AI; verify `npx vitest run src/lib/care/__tests__/journey.test.ts`.
- [ ] 4.2 Return the group journey from `getLeaderGroupCare` and `getPastorGroupCare` in `app/src/lib/care/service.ts` using projected evidence and reaction events, updating view types and adding service tests; verify the new and existing care tests and `npm run typecheck`.

## 5. UI, copy and end-to-end coverage

- [ ] 5.1 Update the member care board and `app/src/components/care/pray-button.tsx` to the prayer-emoji toggle with count, reacted state and seen count, add a client view-recording island, update the member privacy notice copy and new member strings in both catalogs, and preserve existing `data-testid` values while adding new ones; verify `npm test` (messages/copy tests) and `npm run build`.
- [ ] 5.2 Update the leader group care page with severity-sorted prayer board, severity badges, `prayer-alert` crisis/concern alerts with the reach-out follow-up form and action wrapping `createFollowUp`, watch badge-only behavior, and reaction/seen counts in both catalogs; verify unit tests, messages/copy tests and `npm run build`.
- [ ] 5.3 Update the pastor overview and group care page with aggregate watch/concern/crisis prayer counts and severity badges on shared prayers only, add tests asserting unshared prayer content never enters page props, and add new strings to both catalogs; verify care tests, messages/copy tests and `npm run build`.
- [ ] 5.4 Add the group journey server component with weekly buckets, answered milestones, empty state, localized labels and stable test ids, and render it on the leader and pastor group care pages using existing UI primitives and CSS; verify messages/copy tests and `npm run build`.
- [ ] 5.5 Add or update Playwright e2e coverage for member reaction toggle and seen counts, leader severity alerts and reach-out follow-up, pastor aggregate-only counts without unshared content, and the group journey empty and populated states while preserving existing test ids; verify `npm run e2e`.

## 6. Documentation, integration and approval gates

- [ ] 6.1 Update `app/README.md` care hub, privacy and architecture sections for reactions, seen counts, severity tiers, aggregate-only pastor visibility and the group journey; verify the documented behavior matches the shipped routes and remove stale "I prayed" counter wording.
- [ ] 6.2 Run the full local verification suite from `app/`: `npm test`, `npm run typecheck`, `npm run lint`, `npm run build` and `node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON verify/pii-scrub.ts`; fix any failures before proceeding.
- [ ] 6.3 Run web-agent-testers against the running app (desktop and phone), review its report and screenshots, replay the generated Playwright tests without a model, and fix or report findings before claiming UI completion; verify the report and replay results.
- [ ] 6.4 Prepare the human approval packet covering the new migration/RLS/RPC changes, the AI intake severity invariant clarification, the privacy projection change for aggregate-only pastor rows and the member privacy notice copy; record explicit approval status and verify no hosted migration is applied before approval.

## Workflow follow-up

- After explicit human approval, apply `app/supabase/migrations/20261228000000_prayer_board_journey.sql` to the hosted project, confirm `REQUIRED_MIGRATIONS` preflight passes and hosted SQL/RLS assertions pass, then verify `/api/health`.
- Run `openspec validate prayer-board-journey --strict` and archive the change once implementation and review are complete.
- Tune the English/Traditional Chinese severity keyword lexicons after pilot feedback without changing specs or the engine contract.
