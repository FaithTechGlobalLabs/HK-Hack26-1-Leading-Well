# Tasks

## 1. Retire persistent browser reference and reaction/view surface

- [x] 1.1 Audit current landed callers of `togglePrayerReaction`, `recordPrayerViews`, `getPrayerEngagement`, `listReactionEvents`, `ensureMemberActorRef` and `readMemberActorRef` (grep across `app/src`) and remove or replace all UI/server-action calls with aggregate `prayed_count` support or none, expiring `lw_care_ref` via a dedicated server action (`maxAge: 0`, path `/care`) that writes no DB rows; verify `grep -rn "ensureMemberActorRef\|PrayerViewTracker\|togglePrayerReaction" app/src` returns no live page/component calls and `npm run typecheck` passes from `app/`.
- [x] 1.2 Replace `CareRepo` reaction/view methods with narrow `incrementPrayerSupport` (or existing counter mutator reuse) enforced through `visiblePrayerBoard` visibility for member token or `ownedGroup` for leaders, implement in `app/src/lib/data/demo.ts` and `app/src/lib/data/supabase.ts`, and rewrite `app/src/lib/care/__tests__/engagement.test.ts` and `supabase-repo-parity.test.ts` to test aggregate counter, invalid/hidden target rejection, and zero actor references rather than deleting coverage; run `npx vitest run src/lib/care/__tests__/engagement.test.ts src/lib/care/__tests__/supabase-repo-parity.test.ts src/lib/care/__tests__/privacy.test.ts`.
- [x] 1.3 Update `app/src/components/care/pray-button.tsx`, member/leader care pages and `app/src/app/care/[token]/actions.ts` to remove emoji palette and seen counters, remove `prayer-view-tracker.tsx` usage (delete orphan component only after confirming zero imports), and remove reaction/seen tiles from leader/pastor KPI strips while preserving existing `data-testid` attributes where elements remain (e.g. support button testid kept); run `npm test` and `npm run typecheck` from `app/`.

## 2. Severity in JSONB, preflight cleanup and deterministic signal scope

- [x] 2.1 Persist `PrayerEvidence.severity` inside `payload.severity` in `supabase.ts` and `demo.ts` (read fallback to legacy top-level column only if already present), remove `20261228000000` from `REQUIRED_MIGRATIONS` in `app/src/lib/pilot/preflight.ts` while leaving the SQL file byte-for-byte untouched (`git diff --exit-code app/supabase/migrations/20261228000000_prayer_board_journey.sql`), and verify `npx vitest run src/lib/pilot src/lib/care/__tests__/supabase-repo-parity.test.ts` from `app/`.
- [x] 2.2 Ensure `projectForViewer` strips `severity` from member projections and never exposes `actorRef` or unshared non-crisis placeholder rows to pastor lists, adding privacy tests asserting redacted or anonymous rows never reveal names, notes, prayer bodies, themes, subjects or contact state and that member markup shows no severity badges; run `npx vitest run src/lib/care/__tests__/privacy.test.ts`.
- [x] 2.3 Narrow `engine.ts` signals to emit `prayer_concern` (14-day window on projected concern prayers) and never `prayer_watch`, place `contact_request` before `prayer_concern` in `SIGNAL_ORDER` with `Signal` type and labels updated consistently, keep all thresholds and severity values unchanged, and update `engine.test.ts` and `text.ts`/message label tests explicitly (no deleted tests) to assert new order and zero `prayer_watch` emissions; run `npx vitest run src/lib/care/__tests__/engine.test.ts`.
- [x] 2.4 Update pastor triage/queue computation in `app/src/lib/care/service.ts`/`triage.ts` and `app/src/lib/care/text.ts` so `prayer_concern` and non-crisis tiers never change pastor queue rank or reasons, and verify `npx vitest run src/lib/care` (pastor attention queue tests updated with full coverage retained).

## 3. Group rhythm view and i18n cleanup

- [x] 3.1 Update group journey service/view and components to use Hong Kong Monday 00:00 to next Monday 00:00 weeks (existing week helper) showing suppressed pulse average for <3 check-ins, prayers posted and answered counts only, with unit tests for suppression, week boundaries and zero reaction/seen/member identity fields; verify `npx vitest run` on journey tests from `app/`.
- [x] 3.2 Remove orphaned reaction/watch/seen-only message keys only where no remaining translator call references them, add any new aggregate support or group journey keys to `app/messages/en.json` and `app/messages/zh-Hant.json` with identical key trees (English mirrored per milestone rule), and verify `npx vitest run src/__tests__/messages.test.ts src/__tests__/copy.test.ts` from `app/`.

## 4. End-to-end and full verification

- [x] 4.1 Update or add Playwright tests in `app/e2e/` (preserving existing testids) asserting member prayer support sets no `lw_care_ref` cookie (and legacy cookie is expired), no reaction/seen labels appear on member/leader boards, concern prompt renders for leaders and pastor queue ignores concern-only groups; run `npm run build` and `npm run e2e` from `app/`.
- [x] 4.2 Run full verification from `app/`: `npm test` (all tests pass with updated assertions, count not reduced by test deletion), `npm run typecheck`, `npm run lint`, `npm run build`, `npm run e2e`, and `openspec validate prayer-board-journey --strict` from repo root.
- [x] 4.3 Drive running app with web-agent-testers on desktop and 390px phone profiles across member support tap, leader concern board and pastor care views, review `web-agent-testers/REPORT.md` and screenshots, and replay its generated Playwright tests without a model.

## Workflow follow-up

- Confirm `20261228000000_prayer_board_journey.sql` remains unapplied in every hosted environment with the product owner; any future cleanup or drop of dormant engagement tables requires a separate owner-approved migration proposal.
