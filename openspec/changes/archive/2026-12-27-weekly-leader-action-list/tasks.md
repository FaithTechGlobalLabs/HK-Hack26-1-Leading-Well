# Tasks: Weekly Leader Action List

## 1. Digest builder and service read model

- [x] 1.1 Add safe digest types and pure `buildWeeklyDigest` in `app/src/lib/care/digest.ts`, applying the Hong Kong week window via `weekRange`, follow-up and support-request selection, deterministic ordering, signal dedupe and `overdue_follow_ups` suppression. Verify with the new unit test file in task 4.1 and `npm run typecheck`.
- [x] 1.2 Extend `getLeaderGroupSnapshots` in `app/src/lib/care/service.ts` to project each group's evidence through `visibleTimeline` for the leader viewer and return both analysis and the built digest; keep all privacy filtering in service/privacy code. Verify with `npm run typecheck` and existing `npm test`.

## 2. Message catalogs

- [x] 2.1 Add exactly `weeklyTitle`, `weeklyRange`, `weeklyEmpty`, `weeklyDue` and `weeklyOpen` to the `leader` namespace in both `app/messages/en.json` and `app/messages/zh-Hant.json`, mirroring English in zh-Hant and leaving existing keys unchanged. Verify with `npm test -- src/__tests__/messages.test.ts src/__tests__/copy.test.ts`.
- [x] 2.2 Confirm no new `care.signals.*` keys are added and copy contains no em dashes, spaced en dashes or filler words. Verify with `npm test -- src/__tests__/copy.test.ts`.

## 3. Leader page UI

- [x] 3.1 Add server component `app/src/components/care/weekly-action-list.tsx` rendering the "This week" section, formatted week range or muted empty state, ordered safe item rows and one "Open group care" link per item, with the required `weekly-*` test ids and next-intl date formatting. Verify with `npm run typecheck` and `npm run lint`.
- [x] 3.2 Wire `WeeklyActionList` into `app/src/app/leader/page.tsx` inside each group `CardContent` after `care-snapshot` and before the seasons list, only when care data and digest are available; preserve existing test ids and leave snapshot/season markup unchanged. Verify with `npm run build` and the e2e spec in task 5.1.
- [x] 3.3 Check wrapping for long titles and support messages, crisis signal destructive styling and single focus stop per item on narrow and wide viewports. Verify with `npm run lint` and the e2e checks in task 5.1.

## 4. Unit tests

- [x] 4.1 Add `app/src/lib/care/__tests__/digest.test.ts` covering the Hong Kong week window, inclusive `weekEnd` cutoff, open/contacted vs done/invalid follow-ups, open vs resolved support requests, deterministic sort and tie-breaks, signal severity/engine order, duplicate signal codes, `overdue_follow_ups` suppression only when an overdue follow-up is listed, empty digests and privacy-safe output with no names/subjects/notes. Verify with `npm test -- src/lib/care/__tests__/digest.test.ts`.
- [x] 4.2 Add service-level assertions that `/leader` snapshots project evidence before building the digest and still return no digest when care is unavailable. Verify with `npm test -- src/lib/care/__tests__/digest.test.ts`.

## 5. End-to-end tests and verification

- [x] 5.1 Add `app/e2e/weekly-digest.spec.ts` in demo mode covering per-group digest presence, heading and empty state, follow-up/support/signal rows and group care links, ordering and suppression, redacted data absence, long text, and refresh after leader follow-up status changes and pastor mutations. Use unique per-run group and title suffixes and existing guards. Verify with `npm run e2e -- e2e/weekly-digest.spec.ts`.
- [x] 5.2 Run the full verification suite from `app/`: `npm test`, `npm run typecheck`, `npm run lint`, `npm run build` and `npm run e2e`; fix all failures without weakening privacy or copy checks.

## Workflow follow-up

- Archive the implemented change with OpenSpec after all tasks and verification pass, and keep the delta spec in sync with any implementation adjustments.
- Add no migration, dependency, environment or authentication changes; if a later phase needs them, obtain human approval first.
- Leave Phase 3 copyable digest summary and Phase 4 pastor ranked attention queue for their own changes.
- Update roadmap or phase tracking outside `.planning/` only according to project workflow; do not rewrite historical `.planning/` artifacts.
