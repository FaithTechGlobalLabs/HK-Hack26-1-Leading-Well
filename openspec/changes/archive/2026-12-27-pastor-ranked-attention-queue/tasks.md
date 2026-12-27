# Tasks: Pastor Ranked Attention Queue

## 1. Pure triage builder and unit coverage

- [x] 1.1 Add `app/src/lib/care/triage.ts` with safe `TriageFollowUp`, `TriageGroupInput`, `QueueReason` and `AttentionQueueItem` types plus pure `buildAttentionQueue(groups, now)` implementing open/contacted selection, group and follow-up reason selection, severity-band and tie-breaker ordering, and overdue-first follow-up ordering. Verify with `npm run typecheck`.
- [x] 1.2 Add `app/src/lib/care/__tests__/triage.test.ts` covering open/contacted inclusion, done exclusion, empty queue, top-signal vs steady group reasons, overdue/open/contacted follow-up reasons including invalid `dueAt`, severity-band order, every tie-breaker direction and final id tie-break, follow-up inheritance with overdue/due-date/title/id ordering, and the safe output shape with no raw member fields. Verify with `npm test -- src/lib/care/__tests__/triage.test.ts`.
- [x] 1.3 Extend `app/src/lib/care/__tests__/triage.test.ts` with privacy projection and cohort-suppression assertions using `projectForViewer`/`visibleTimeline` and fixtures: unshared follow-ups and unshared anonymous crisis check-ins or prayers never enter queue inputs, serialized queue items contain no name, note, prayer body, theme, subject or contact state, and a suppressed group (fewer than three recent check-ins) exposes no average, theme or count detail. Verify with `npm test -- src/lib/care/__tests__/triage.test.ts`.

## 2. Single-fetch overview service

- [x] 2.1 Refactor `getPastorCareOverview` in `app/src/lib/care/service.ts` to fetch `care.listChurchEvidence` once, group non-null `groupId` evidence into a map, derive every group's analysis and lists from that snapshot without `listGroupEvidence` calls, capture one `now` per request, keep existing summary data and severity/name sorting, project via `visibleTimeline` once per group, map safe shared follow-ups, and return `queue` on `PastorOverview`. Verify with `npm run typecheck` and `npm test -- src/lib/care/__tests__/triage.test.ts`.
- [x] 2.2 Add `getPastorCareOverview` service tests in `app/src/lib/care/__tests__/triage.test.ts` using `DemoRepo` with spies to assert one `listChurchEvidence` call, zero `listGroupEvidence` calls, preserved groups/prayers/open support requests/hub counts and ordering, seeded queue containing the shared active follow-up while excluding done/unshared follow-ups and other-church groups. Verify with `npm test -- src/lib/care/__tests__/triage.test.ts src/lib/care/__tests__/supabase-repo-parity.test.ts`.

## 3. Bilingual message catalogs

- [x] 3.1 Add only the `pastorCare.queue` keys (`title`, `hint`, `empty`, `reasons.steady`, `reasons.overdue_follow_up`, `reasons.open_follow_up`, `reasons.contacted_follow_up`) to both `app/messages/en.json` and `app/messages/zh-Hant.json`, mirroring English into `zh-Hant.json` and leaving existing values and `care.signals.*` keys unchanged. Verify with `npm test -- src/__tests__/messages.test.ts src/__tests__/copy.test.ts`.
- [x] 3.2 Confirm new copy contains no em dashes, spaced en dashes, filler words or legacy headings and that signal reasons reuse existing `care.signals.*` labels without new signal keys. Verify with `npm test -- src/__tests__/copy.test.ts`.

## 4. Pastor overview queue UI and e2e coverage

- [x] 4.1 Add server component `app/src/components/care/attention-queue.tsx` rendering the `attention-queue` section and Card with heading/hint, `attention-queue-list` ordered list or `attention-empty` state, per-item `attention-item-group-${groupId}` / `attention-item-follow-up-${id}` rows, severity badge, title, follow-up group name and due date, deterministic reason label, and one `attention-link-group-${groupId}` / `attention-link-follow-up-${id}` link to `/pastor/care/${groupId}` with wrapping and existing focus treatment. Verify with `npm run typecheck` and `npm run lint`.
- [x] 4.2 Wire `AttentionQueue` into `app/src/app/pastor/care/page.tsx` after the attention tiles grid and before the early warning section using `data.queue`, preserving existing tiles, group briefs, support requests, shared prayers and all existing `data-testid` attributes. Verify with `npm run build`.
- [x] 4.3 Add `app/e2e/attention-queue.spec.ts` in demo mode covering queue visibility, seeded item order and one-line reasons, links to `/pastor/care/[groupId]`, absence of unshared/anonymous details, empty or suppressed states, and a newly created shared follow-up appearing while an unshared follow-up stays hidden, using unique per-run title suffixes and scoped selectors. Verify with `npm run e2e -- e2e/attention-queue.spec.ts`.
- [x] 4.4 Exercise the running `/pastor/care` queue at desktop and phone widths with web-agent-testers (`wat`), review `web-agent-testers/REPORT.md`, inspect screenshots and replay its generated Playwright tests without a model, fixing blockers; if `wat` is unavailable, record the environment blocker in the change notes rather than claiming a pass, and keep its artifacts and dependencies out of `app/e2e/` and `app/package.json`. Verify the report/note and `npm run e2e`.

## 5. Integration verification

- [x] 5.1 Run the full verification suite from `app/`: `npm test`, `npm run typecheck`, `npm run lint`, `npm run build` and `npm run e2e`; fix failures without weakening privacy, copy or message checks. Verify every command passes.
- [x] 5.2 Run `openspec validate pastor-ranked-attention-queue --strict` from the repository root and review the diff to confirm no migration, RLS/RPC, authentication, secret, environment or dependency change and no removed existing `data-testid`. Verify the validation passes and the diff review is clean.

## Workflow follow-up

- Archive the implemented change with OpenSpec after all tasks and verification pass, keeping the delta spec in sync with any implementation adjustments.
- Leave the copyable weekly digest summary (Phase 3) and quality gate (Phase 5) to their own changes, and do not edit historical `.planning/` artifacts.
- web-agent-testers was available and ran in task 4.4 (see the environment note in design.md); carry its minor findings into the archive summary.
