# Proposal: Pastor Ranked Attention Queue

## Why

Pastors opening `/pastor/care` currently see every group brief sorted by severity and must read each brief to find overdue follow-ups or active warning signals. Roadmap Phase 4 (TRIAGE-01 through TRIAGE-05) turns the overview into one deterministic ranked attention queue of groups and open or contacted shared follow-ups, each with a one-line reason and link, so a pastor knows where to look first within the 48-hour care window without AI-generated ranking.

## What Changes

- Add a pure deterministic triage builder that turns each group's pastor-scope analysis and privacy-projected evidence into a safe ranked queue with severity bands, tie-breakers, per-item reasons and overdue-first follow-up ordering.
- Extend the pastor care overview read model with the queue and refactor overview loading to fetch church evidence once per request and group it by group id instead of reading evidence per group.
- Render a ranked "Attention queue" card on `/pastor/care` after the attention tiles and before the early warning briefs, with severity badges, one-line reasons, follow-up due dates, links to `/pastor/care/[groupId]`, an empty state and new `data-testid` attributes while preserving all existing tiles, group briefs, support requests, shared prayers and test ids.
- Add English-authored `pastorCare.queue` strings to both message catalogs with identical key trees (English mirrored into `zh-Hant.json` for this milestone) and add unit, privacy and Playwright demo-mode coverage.
- Reuse `projectForViewer`/`visibleTimeline`, deterministic `analyzeCare` signals and stats, existing UI primitives and both runtimes; no schema, auth, RLS/RPC, dependency, secret or environment changes are needed.
- Out of scope: direct actions or resolution controls on `/pastor/care`, AI-generated ranking or reasons, push delivery, new tables/RLS/RPCs, and full Traditional Chinese translations.

## Capabilities

### New Capabilities

- `pastor-attention-queue`: Deterministic ranked attention queue of church groups and open or contacted shared follow-ups on the pastor care overview, with one-line reasons, links, privacy projection and single-fetch church evidence loading.

### Modified Capabilities

- None.

## Impact

- Application: `app/src/lib/care/triage.ts`, `app/src/lib/care/service.ts`, `app/src/components/care/attention-queue.tsx`, `app/src/app/pastor/care/page.tsx`.
- Messages: `app/messages/en.json` and `app/messages/zh-Hant.json` (`pastorCare.queue` keys; existing `care.signals.*` labels reused).
- Tests: `app/src/lib/care/__tests__/triage.test.ts` and `app/e2e/attention-queue.spec.ts`.
- Runtime: works in offline demo mode (`DemoRepo` + mock AI) and Supabase mode; the Supabase pastor overview uses the existing single church-scoped evidence read; no repo contract, RLS, RPC, migration, authentication, secret, environment or dependency change. No human approval gate applies.
- i18n: new strings are authored in English and mirrored into `zh-Hant.json` with identical key trees; no new `care.signals` keys.
