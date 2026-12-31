Status: superseded / landed — see Plan/MASTER-REMAINING-ROADMAP.md

# Production Implementation Plan: Prayer Board Engagement, Severity Triage and Group Journey

## Context

The OpenSpec change `openspec/changes/prayer-board-journey/` is planned and passes `openspec validate --strict`, but no application code has been written. It adds three things to the existing care hub on top of the shipped prayer model (`PrayerEvidence`, `privacy.ts`, `engine.ts`, `service.ts`, `DemoRepo`/`SupabaseRepo`):

- one-per-reactor prayer-emoji reactions and unique member seen counts via an anonymous browser reference;
- deterministic watch/concern/crisis severity at prayer intake, deterministic engine signals and in-app alert routing;
- a deterministic group-level journey for leaders and pastors, with no member identity, composite score or AI judgment.

This plan reviews those artifacts against the current codebase, fixes production risks found during review, and sequences implementation into safe vertical slices with verification at every step.

## Review Findings and Refinements

1. **Shared AI analysis contract**: `analyseFreeText` is also called by the survey path in `app/src/lib/services.ts:83`. Adding a required `severity` field to its return would break that caller and its fallback. Add a care-specific analysis entry point (e.g. `analyseCareFreeText` in `app/src/lib/ai/index.ts`, sharing the structured-output helper) that returns `severity`; leave `analyseFreeText`'s `{ needs, crisis }` contract unchanged for surveys and check-ins. Keep one LLM call per prayer.
2. **Display callers must not receive aggregate-only placeholders**: `projectForViewer` is called directly in `getHubPageData` (`service.ts:900`) and the overview church-wide count (`service.ts:850`). Do not change `projectForViewer` to emit aggregate placeholders for pastors. Instead keep `projectForViewer`/`visibleTimeline` display behavior unchanged and add a dedicated `visibleAnalysisEvidence(viewer, all)` in `privacy.ts` that composes display projections plus contentless aggregate-only prayer placeholders (synthetic non-row id, `aggregateOnly: true`, no name/body/themes/raw id/contact state) for analysis and journey inputs only. Use a typed `AnalyzedEvidence` alias in `types.ts`.
3. **Reaction toggle atomicity and counters**: concurrent toggles from the same actor can race if insert/delete is not serialized. In the hosted RPC, lock the prayer row (`select ... from care_evidence where id = p_prayer_id for update`) before insert/delete; keep `prayed_count` and `payload.prayedCount` in sync; never decrement when no reaction row exists. Backfill existing `prayed_count` values into synthetic `legacy:<n>` reaction rows (capped, timestamped at prayer occurrence) so `prayed_count` always equals reaction rows and journey reaction series stay consistent; seed DemoRepo rows to match seeded counts.
4. **Hosted RPC column and mapping updates**: `evidence_for_leader` and `evidence_for_pastor` select explicit columns from `care_evidence`; adding `severity` requires recreating both with the column in the table's column order. `evidence_for_pastor` must also return unshared non-crisis watch/concern prayers as sanitized payload rows (no name/body/themes; keep severity, status, answeredAt, prayedCount) so `privacy.ts` can build aggregate placeholders. Update `submit_care_prayer` to persist severity, `toCareRow`/`toEvidence` in `supabase.ts` to carry severity, and the parity mock in `supabase-repo-parity.test.ts`. Register the new migration in `REQUIRED_MIGRATIONS`.
5. **Next.js cookie mechanics**: cookies cannot be set during server component render in Next.js 16. Set the anonymous reference only in server actions (`await cookies()`), and add a small client view-tracking island on `/care/[token]` that calls a `recordPrayerViewsAction` once per mount (ref guard) so refreshes do not loop. Cookie attributes: random 128-bit opaque value, `httpOnly`, `sameSite: "lax"`, `secure` in production, `path: "/care"`, long max-age. Read the cookie in the member page only for reacted state; the first visit's cookie is created by the action.
6. **Journey weeks and reaction timestamps**: `weeklyPulse` in `engine.ts` uses rolling 7-day buckets and must not be reused for the Monday-aligned journey. Reuse `weekRange`/`mondayStart` from `app/src/lib/pilot/scorecard.ts` (already exported) for Hong Kong Monday 00:00 boundaries, and `composite`/`MIN_COHORT` from `engine.ts` for per-week averages. Journey needs reaction timestamps; add a narrow `listReactionEvents` repo method returning only `{ groupId, occurredAt }` (no actor refs or prayer ids) with group/church-scoped RPCs. Build buckets oldest to newest; milestones newest first.
7. **Existing e2e assertions conflict with new badges**: `app/e2e/frontend-quality.spec.ts` asserts `leader-prayer-list span.rounded-full` count is 0 and `care-brief span.rounded-full` is at most 1. Reusing the pill-style `SeverityBadge` inside the leader prayer list will intentionally break that. Decide explicitly: keep calm borders and font-size assertions, update only the prayer-badge expectation to allow the intended severity markers (or style severity labels without the `rounded-full` pill selector), and keep `care-brief` badge count unchanged by adding only stat text there, not badges. Preserve `pray-button` and existing test ids.
8. **Copy and consent updates**: add all new strings to `app/messages/en.json` and `app/messages/zh-Hant.json` with identical trees (English mirrored to zh-Hant), passing `messages.test.ts` (which scans dynamic `t(\`signals.${code}\`)`) and `copy.test.ts` (no em dashes/banned words). Update `CONSENT_COPY` in `app/src/lib/pilot/consent.ts` (both locales) to disclose the anonymous browser reference; keep `PILOT_CONSENT_VERSION` at `2026-12-pilot-1`. Update the exhaustive signal switch in `text.ts`.
9. **Type and fixture churn**: keep `severity?: PrayerSeverity` optional on stored `PrayerEvidence` with a `prayerSeverityOf` normalizer (treats legacy `crisis` as crisis, otherwise none) so fixtures, `operator.ts` and existing tests compile while every new write sets it. New `CareStats` fields (`watchPrayers`, `concernPrayers`, `crisisPrayers`) require updating stats literals in `digest.test.ts`, `triage.test.ts`, parity fixtures and any engine assertions; update them in the same slice.
10. **Rollout ordering**: hosted code calling new RPCs will fail until the migration is applied. Do not apply the migration automatically; get explicit approval, apply the migration first, then deploy app code (or keep hosted deployment gated on approval). `REQUIRED_MIGRATIONS` preflight flags the missing migration. Keep the migration additive and append-only; do not touch `20261220000000_care_hub_contacted_status.sql`.

## Recommended Approach

### Phase 1 - Domain model and severity classification

Files: `app/src/lib/care/types.ts`, new `app/src/lib/care/severity.ts` (or extend `app/src/lib/engine/pii.ts` imports), `app/src/lib/ai/index.ts`, `app/src/lib/care/service.ts`, `app/src/lib/care/__tests__/fixtures.ts`.

- Add `PrayerSeverity = "watch" | "concern" | "crisis"`, optional `severity` on `PrayerEvidence`, `prayerSeverityOf(e)` normalizer, and `AnalyzedEvidence` alias.
- Implement deterministic bilingual keyword floor (crisis, concern, watch lexicons; highest tier wins; English word-boundary + Traditional Chinese phrase matching) using `keywordCrisis` for the crisis floor. Run on the original text before scrubbing, matching existing `keywordCrisis` behavior.
- Add care-specific severity analysis in `ai/index.ts` (structured output schema with `severity`; deterministic keyword-only when AI disabled; fallback on errors). Compose in `service.ts#analyseText`/prayer submission: `max(analysis.severity, keywordSeverity(original))`; keep `crisis = severity === "crisis"`. Store severity on member and leader prayer writes. Leave `analyseFreeText` untouched for surveys/check-ins.
- Update fixtures and `operator.ts` constructors as needed; add `severity.test.ts` covering lexicons, precedence, empty text, English/zh-Hant, and failure fallback.

### Phase 2 - Privacy projection, engine signals and pastor aggregation

Files: `app/src/lib/care/privacy.ts`, `app/src/lib/care/engine.ts`, `app/src/lib/care/text.ts`, `app/src/lib/care/triage.ts`, `app/src/lib/care/service.ts`, `app/src/lib/care/__tests__/{privacy,engine,triage,pastor-projection,digest}.test.ts`.

- In `privacy.ts`: member prayer projections return a sanitized copy without severity; add `visibleAnalysisEvidence(viewer, all)` for analysis/journey that returns display projections plus contentless aggregate-only pastor placeholders for unshared non-crisis watch/concern prayers (synthetic placeholder id, `aggregateOnly: true`, keep groupId/severity/status/occurredAt/answeredAt only). Keep `projectForViewer`, `visibleTimeline`, `visiblePrayerBoard`, `visibleFollowUps` display behavior unchanged, so hub/overview timeline never receive aggregate rows.
- In `engine.ts`: add `PRAYER_SEVERITY_DAYS = 14`, `prayer_concern` (concern) and `prayer_watch` (watch) signals, `SIGNAL_ORDER` entries (concern after `support_request`; watch after `contact_request`), `member_contact` suggestion for concern only, crisis-tier prayers feed only `crisis`, and stats `watchPrayers`/`concernPrayers`/`crisisPrayers` in the existing window. For aggregate-only rows, signals carry a count and expose no evidence identifiers; severity aggregation remains deterministic and AI-free.
- Update `text.ts` switch and add `care.signals.prayer_concern`/`prayer_watch` and new stats labels in both catalogs; update summary wording without raw text.
- In `service.ts`: `getPastorCareOverview` and `getPastorGroupCare` analyze `visibleAnalysisEvidence` while keeping `timeline`/`prayers`/`linkedRecords` from `visibleTimeline`; triage reasons pick the new top signal label naturally. Update stats fixtures in `digest.test.ts`/`triage.test.ts` and add privacy/triage tests proving aggregate rows never appear in timeline, hub, queue or serialized props and carry no raw id/name/body/themes.
- Expose aggregate counts on pastor views via `analysis.stats` (no per-row props).

### Phase 3 - Engagement persistence, migration and Supabase parity

Files: `app/src/lib/care/repo.ts`, `app/src/lib/data/demo.ts`, `app/src/lib/data/supabase.ts`, `app/supabase/migrations/20261228000000_prayer_board_journey.sql`, `app/src/lib/pilot/preflight.ts`, `app/src/lib/care/__tests__/supabase-repo-parity.test.ts`, new engagement tests.

- Extend `CareRepo` with `togglePrayerReaction`, `recordPrayerViews`, `getPrayerEngagement` (seen count + caller reacted state keyed by prayer id), and `listReactionEvents` (group/church scope, timestamps only). Update `service.ts` toggle eligibility: member link only group-visible non-crisis in linked group; leader only non-crisis in owned group; remove blind `prayForRequest` increment path or turn it into toggle returning `{ ok, reacted, count }`.
- `DemoRepo`: `DB_VERSION = 7`; seed `prayerReactions`/`prayerViews` with rows matching seeded `prayedCount`; dedupe per `(prayerId, actorRef)`, zero-floor decrement, unique views; reset clears both.
- Migration (append-only, approval-gated): add nullable `severity` with check constraint + backfill crisis rows; create `care_prayer_reactions` and `care_prayer_views` with `(evidence_id, actor_ref)` primary keys, RLS enabled, no anon/authenticated policies, explicit revokes; backfill legacy `prayed_count` into capped `legacy:<n>` reaction rows timestamped at prayer occurrence; recreate `submit_care_prayer` (store severity), `evidence_for_leader`, `evidence_for_pastor` (add severity column + sanitized aggregate-only branch) and `list_group_prayers` as needed; add row-locked member/leader toggle RPC, token-scoped record-views RPC, engagement read RPCs and reaction-event RPCs (no actor refs exposed); grants follow existing patterns (member token RPCs service-role only, staff reads authenticated with `auth.uid()`/`my_church_id()` checks). Add migration entry to `REQUIRED_MIGRATIONS`.
- `SupabaseRepo`: map severity in `toCareRow`/`toEvidence`, implement engagement/view/reaction-event calls, keep member actions on the service-role token RPC path and staff reads on cookie-bound RPCs. Update `supabase-repo-parity.test.ts` mock and assertions for severity, engagement counts, aggregate-only placeholders and reaction events.

### Phase 4 - Member cookie actions and view recording

Files: `app/src/app/care/[token]/actions.ts`, new helper in `app/src/lib/care/` or actions, `app/src/components/care/pray-button.tsx`, new `app/src/components/care/prayer-view-tracker.tsx`, `app/src/app/care/[token]/page.tsx`.

- Server actions `togglePrayerReactionAction(token, prayerId)` and `recordPrayerViewsAction(token, prayerIds)` read/create the anonymous browser reference cookie (httpOnly, SameSite=Lax, Secure in production, path `/care`, 128-bit crypto-random) and call the service/repo. No PII, no name linkage, no logging of references or prayer text.
- `getMemberCarePage` reads the cookie (read-only) to include `reacted` and engagement counts; `PrayButton` becomes the emoji toggle with count/state and keeps `data-testid="pray-button"`; the view tracker calls the action once per mount with a ref guard; refresh counts after success.
- Update member privacy notice and `CONSENT_COPY` (both locales) for the anonymous browser reference; run messages/copy tests.

### Phase 5 - Group journey

Files: new `app/src/lib/care/journey.ts`, `app/src/lib/care/service.ts`, new `app/src/components/care/group-journey.tsx`, leader/pastor group care pages, `app/src/lib/care/__tests__/journey.test.ts`.

- Pure 12-week journey builder using `weekRange` from `pilot/scorecard.ts`, `composite`/`MIN_COHORT` from `engine.ts`; inputs are projected analysis evidence (including aggregate-only placeholders for pastors) and `listReactionEvents`. Buckets (oldest to newest): check-ins count, suppressed pulse average, prayers posted (occurrence week), answered prayers (answer week), reaction total (reaction week), severity counts. Milestones: visible answered prayers newest first, excluding redacted/aggregate-only rows and showing anonymous label/display name and answer date.
- Return journey from `getLeaderGroupCare` (leader scope) and `getPastorGroupCare` (pastor scope, single existing church/group fetch preserved). No new persistence, no member identity, no score/ranking/AI.
- Render on both group pages with existing `Card`/typography primitives and CSS only (no chart dependency), accessible table/list, empty state, localized labels, new `data-testid` values (`group-journey`, week rows, milestones).

### Phase 6 - Leader and pastor UI, alerts, reach-out

Files: `app/src/app/leader/care/[groupId]/page.tsx`, `app/src/components/care/` (prayer alert/reach-out components), `app/src/app/leader/care/actions.ts`, pastor pages, `app/messages/{en,zh-Hant}.json`, `app/e2e/`.

- Leader board: sort severity crisis -> concern -> watch -> none, newest first per band; severity indicator on each prayer; watch badge only; reaction toggle and seen counts. Keep `leader-prayer-list` test id and existing structure; resolve the `frontend-quality.spec.ts` badge selector intentionally.
- Leader in-app alerts: deterministic list of visible crisis/concern prayers within 14 days (from projected prayer board, no AI), display name or anonymous label, existing crisis safety treatment, `prayer-alert` test id. Reach-out control collects due date and calls a new `createPrayerReachOutAction(groupId, prayerId, dueAt)` wrapping existing `createFollowUp` with a generic localized title, display name only as subject when non-anonymous, `shareWithPastor: false`, never copying prayer body; reuse `revalidateGroup`. Watch tier has no alert.
- Pastor UI: aggregate watch/concern/crisis prayer counts from `analysis.stats` on overview group briefs and group page (stat text only, no badges inside `care-brief`), severity label on shared prayers only, never unshared content; preserve existing tiles/test ids.
- Add all copy to both catalogs; run `messages.test.ts` and `copy.test.ts`.

### Phase 7 - Tests, docs and verification

- Update/add Vitest suites (severity, privacy, engine, triage, journey, engagement/demo repo, supabase parity, digest fixtures, messages/copy) and Playwright e2e (`care-hub.spec.ts`, `attention-queue.spec.ts`, `frontend-quality.spec.ts`, new prayer board/journey flows; `care-hub-hosted.spec.ts` when hosted is approved/configured).
- Update `app/README.md` care hub/privacy/architecture sections.
- Run web-agent-testers against the running app (desktop and phone), review its report/screenshots and replay generated tests without a model; fix or report findings.

## Critical Files

- Domain/AI: `app/src/lib/care/types.ts`, `app/src/lib/care/severity.ts`, `app/src/lib/ai/index.ts`, `app/src/lib/care/service.ts`, `app/src/lib/care/text.ts`.
- Visibility/engine: `app/src/lib/care/privacy.ts`, `app/src/lib/care/engine.ts`, `app/src/lib/care/triage.ts`, `app/src/lib/care/journey.ts`.
- Storage: `app/src/lib/care/repo.ts`, `app/src/lib/data/demo.ts`, `app/src/lib/data/supabase.ts`, `app/supabase/migrations/20261228000000_prayer_board_journey.sql`, `app/src/lib/pilot/preflight.ts`, `app/src/lib/pilot/consent.ts`.
- UI/routes: `app/src/app/care/[token]/{page,actions}.tsx`, `app/src/components/care/{pray-button,prayer-view-tracker,prayer-alert,reach-out,group-journey}.tsx`, `app/src/app/leader/care/[groupId]/page.tsx`, `app/src/app/leader/care/actions.ts`, `app/src/app/pastor/care/page.tsx`, `app/src/app/pastor/care/[groupId]/page.tsx`, `app/messages/{en,zh-Hant}.json`.
- Tests/docs: `app/src/lib/care/__tests__/*`, `app/e2e/*`, `app/README.md`.

## Reuse Existing Utilities

- `scrubPII` and `keywordCrisis` (`app/src/lib/engine/pii.ts`); `structured()` pattern in `app/src/lib/ai/index.ts`.
- `projectForViewer`/`visibleTimeline`/`visiblePrayerBoard` in `privacy.ts` as the only display projection; new `visibleAnalysisEvidence` in the same module.
- `composite`, `MIN_COHORT`, `SIGNAL_ORDER`, `analyzeCare` patterns in `engine.ts`; `weekRange`/`mondayStart` in `pilot/scorecard.ts` (do not reuse rolling `weeklyPulse` buckets for journey weeks).
- `createFollowUp` service and `createFollowUpAction`/`revalidateGroup` in `app/src/app/leader/care/actions.ts`; `ownedGroup`/`accessibleGroup`/`activeLink` helpers in `service.ts`.
- UI primitives in `app/src/components/ui/` (`Card`, `Button`, `StatStrip`, inputs/labels), `CareBriefCard` stat pattern, `SeverityBadge` (mind the calm-surface e2e selector), `PrayButton`/`PrayerForm` patterns.
- `copyFor` in `pilot/consent.ts`, `messages.test.ts`/`copy.test.ts`, `verify/pii-scrub.ts`.

## Verification

From `app/` unless noted:

1. Targeted tests during each slice: `npx vitest run src/lib/care/__tests__/<relevant>.test.ts`; after UI/copy changes `npx vitest run src/__tests__/messages.test.ts src/__tests__/copy.test.ts`.
2. Full local suite: `npm test`, `npm run typecheck`, `npm run lint`, `npm run build`, `npm run e2e` (`MOCK_AI=1`, offline demo mode, production build on port 3100).
3. PII safety after touching free-text paths: `node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON verify/pii-scrub.ts`.
4. OpenSpec gate from repo root: `openspec validate prayer-board-journey --strict`.
5. Observable acceptance in demo mode (no Supabase/OpenAI env):
   - Member link `/care/demo-care`: visible non-crisis prayers show emoji toggle count, reacted state and seen count; repeat browser visit does not double seen; reaction toggles off; crisis/leaders-only prayers absent; privacy notice mentions anonymous browser reference in both locales.
   - Leader `/leader/care/group-demo`: board sorted with severity labels; crisis/concern prayer alerts render with anonymous label where applicable; watch shows badge only; reach-out creates an open follow-up without prayer body; reaction toggle and seen counts work.
   - Pastor `/pastor/care` and `/pastor/care/group-demo`: aggregate watch/concern/crisis prayer counts reflect unshared prayers; no unshared name/body/theme/id appears in page or serialized props; shared prayer shows severity; attention queue shows localized prayer concern reason; group journey renders weekly buckets, suppressed averages, answered milestones and empty state.
   - Demo reset restores DB version 7 seeds with matching reaction counts.
6. Mandatory UI QA: run web-agent-testers on desktop and phone, inspect report/screenshots, replay its generated Playwright tests without a model, and fix/report findings.
7. Hosted mode only after explicit human approval of the migration: apply `20261228000000_prayer_board_journey.sql`, confirm preflight/SQL assertions and `/api/health`, then run hosted checks/e2e with Supabase env.

## Rollout, Rollback and Approval Gates

- **Stop and ask before**: applying the new migration, changing RLS/RPCs, extending AI intake classification to severity tiers (invariant clarification), changing aggregate-only pastor projection, and updating member privacy notice copy.
- **Release order**: approve -> apply migration -> verify preflight -> deploy app. Migration is additive; rollback restores prior `submit_care_prayer`/`evidence_for_*`/`increment_prayed` definitions from `20261218010100_care_hub_rls.sql`, drops new engagement tables and the `severity` column if needed, and redeploys the previous app version. Demo mode reseeds locally to DB version 7.
- **Deferred**: per-member identity/journey, replies/text encouragement, email/push notifications, full zh-Hant translation (mirror English for this milestone), new dependencies.
