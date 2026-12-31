# Design

## Context

See `proposal.md` for motivation and `specs/` for behavior. The change builds on the existing care layers:

- `app/src/lib/care/service.ts` is the single entry point for pages and server actions; it validates with Zod, scrubs free text with `scrubPII`, runs `analyseFreeText` plus `keywordCrisis`, and delegates visibility to `privacy.ts`.
- `app/src/lib/care/privacy.ts` owns `projectForViewer`, `visibleTimeline`, `visiblePrayerBoard` and `visibleFollowUps`. Pages and components never filter evidence.
- `app/src/lib/care/engine.ts` is deterministic: fixed thresholds at the top, `SIGNAL_ORDER`, `analyzeCare`, `weeklyPulse`; `polishAnalysis` in `service.ts` only changes summary wording through AI.
- `app/src/lib/ai/index.ts` (`analyseFreeText`) already uses structured output for themes and crisis; `mock.ts`/keyword paths keep demo mode deterministic.
- `app/src/lib/care/repo.ts` defines `CareRepo`; `DemoRepo` (`data/demo.ts`, JSON store, `DB_VERSION = 6`) and `SupabaseRepo` (`data/supabase.ts`) implement it. Supabase reads go through `evidence_for_leader` and `evidence_for_pastor` RPCs; member writes go through token-scoped security-definer RPCs.
- `app/src/lib/pilot/scorecard.ts#weekRange` provides the Hong Kong Monday 00:00 week boundary; `app/src/lib/pilot/preflight.ts#REQUIRED_MIGRATIONS` tracks applied migrations.
- UI primitives live in `app/src/components/ui/`; pages are server components with client islands for interactive forms. Copy lives only in `app/messages/en.json` and `app/messages/zh-Hant.json`.

Current prayer behavior: `PrayerEvidence` stores body, themes, author, visibility, shareWithPastor, status, answeredAt, prayedCount and crisis. Members see non-crisis group prayers; leaders see all group prayers; pastors see shared prayers plus redacted crisis flags. `increment_prayed` blindly increments, and there is no severity tier, seen count, or group journey.

## Goals / Non-Goals

**Goals:**

- One-per-reactor prayer-emoji reactions and unique member seen counts without member accounts, with all visibility decisions still in `privacy.ts`.
- Deterministic intake severity (`watch`, `concern`, `crisis`) that the engine consumes without running AI, with a keyword floor that can only raise the tier.
- Contentless aggregate-only prayer placeholders for pastors so unshared non-crisis prayers contribute counts, signals and journey buckets without exposing content or identifiers.
- A deterministic, group-scoped journey read model built on existing evidence and reaction timestamps, reusing the Hong Kong week helper.
- Full demo/Supabase parity, migration and RPC updates, i18n copy in both catalogs, and no new runtime dependencies.

**Non-Goals:**

- Replies, comments, text encouragement, member accounts, per-member journey, email/push/WhatsApp alerts, a composite spiritual score, group or member rankings, and AI-generated judgment copy.
- Changing existing content visibility tiers (members non-crisis group prayers; leaders all group prayers; pastors shared content plus redacted crisis flags).
- Changing `PILOT_CONSENT_VERSION`; the member privacy notice copy is updated to describe the anonymous browser reference while keeping `2026-12-pilot-1`.

## Decisions

### 1. Severity classification at intake, deterministic engine downstream

Extend `analyseFreeText` (`src/lib/ai/index.ts`) to return `severity: "none" | "watch" | "concern" | "crisis"` alongside `needs` and `crisis`, updating the structured-output schema and prompt. Add a deterministic `keywordSeverity(text)` floor beside `keywordCrisis` (in `src/lib/engine/pii.ts` or a new `src/lib/care/severity.ts` depending on imports, exposed through `service.ts`). The floor runs on the original text before scrubbing and returns the highest tier matched by crisis, concern and watch lexicons in English and Traditional Chinese. In `service.ts#analyseText` the stored tier is `max(analysis.severity, keywordSeverity(original))`; `crisis` stays consistent (`severity === "crisis"`, also set by `keywordCrisis`). On analysis failure or in mock mode the keyword tier is used, so offline demo mode is deterministic.

`PrayerEvidence` gains `severity: PrayerSeverity` (`watch | concern | crisis`, absent treated as `none` via a small normalizer). `submitMemberPrayer` and `submitLeaderPrayer` store it; the returned `SubmitResult` still exposes only `crisis` to member UI.

**Why:** this follows the existing crisis exception (AI plus keyword net at intake) while keeping `analyzeCare` deterministic over stored fields, so the engine never calls AI and AI cannot lower a keyword tier. This extends the wording of the "AI never changes severity" invariant and is an explicit human approval gate; the design clarifies that engine severity, signals and ranking remain deterministic and AI only assigns the intake tier.

**Alternatives considered:** deterministic keyword-only tiering (weaker bilingual nuance; rejected because the product owner chose auto-classification with a keyword net); letting the engine call AI during analysis (rejected: breaks determinism and the engine invariant).

### 2. Single projection with aggregate-only pastor placeholders

Keep `privacy.ts` as the only visibility authority. Add a small internal marker to `ProjectedEvidence` (for example `aggregateOnly: true`). For a pastor viewer:

- shared prayers return full content with severity;
- unshared crisis prayers keep the existing redacted placeholder (safety flag);
- unshared non-crisis prayers with `watch` or `concern` severity return a contentless placeholder carrying only group scope, severity, status, occurrence and answer timestamps;
- unshared prayers with no severity still return `null`.

`visibleTimeline`, `visiblePrayerBoard` and journey milestone helpers filter out aggregate-only placeholders before display. Add `visibleAnalysisEvidence(viewer, all)` (in `privacy.ts`) that returns displayed projections plus aggregate-only placeholders; `service.ts` passes it to `analyzeCare` and the journey builder. For members, `projectForViewer` returns a sanitized prayer copy with `severity` stripped; engagement references live in separate tables and are never fields on `Evidence`.

The engine emits `prayer_concern` / `prayer_watch` signals with an aggregate `count` when the contributing rows are aggregate-only and exposes no evidence identifiers for them; displayed lists, page props and copied text never include aggregate-only rows.

**Why:** all visibility remains in one module, and the pastor keeps "aggregate-only" awareness without loosening content tiers. The hosted `evidence_for_pastor` RPC is updated to return sanitized placeholder rows for unshared non-crisis watch/concern prayers; `privacy.ts` remains the second gate.

**Alternatives considered:** adding a separate SQL aggregate RPC and merging counts in pages (rejected: splits projection across SQL and UI); returning full rows to the server and filtering in `service.ts` (rejected: violates the single projection rule and risks leaking into props).

### 3. Engine signals, stats and suggestions

In `engine.ts` add `PRAYER_SEVERITY_DAYS = 14` at the top with the other constants. Reuse the existing crisis-signal filter for `crisis`-tier prayers. Add `prayer_concern` (concern) for `severity === "concern"` and `prayer_watch` (watch) for `severity === "watch"`, both within 14 days; crisis-tier prayers feed only `crisis`. Extend `SIGNAL_ORDER` with `prayer_concern` after `support_request` and `prayer_watch` after `contact_request`, keeping level-rank-first sorting. Extend `CareStats` with `watchPrayers`, `concernPrayers` and `crisisPrayers` counts over the existing window, and map `prayer_concern` to the existing `member_contact` suggestion while `prayer_watch` adds none. New signal labels go into both catalogs; `text.ts` summary continues to use only deterministic signals/stats.

**Why:** reuses the fixed-threshold, deterministic engine and keeps AI in `polishAnalysis` only.

### 4. Engagement storage, anonymous browser reference and RPCs

Use new hosted tables `care_prayer_reactions (evidence_id, actor_ref, created_at)` and `care_prayer_views (evidence_id, actor_ref, seen_at)` with primary keys on `(evidence_id, actor_ref)`, `actor_ref` length-bounded text, RLS enabled with no anonymous/authenticated policies, and service-role-only security-definer RPCs. Store `actor_ref` as an opaque prefixed value: `m:<random>` for a member browser and `u:<userId>` for a leader. Never store a display name in these tables.

Member browser reference: a random opaque value in an httpOnly, SameSite=Lax, Secure-in-production cookie scoped to `/care`. Server actions read or create it (`cookies()`), generate it with crypto randomness, and pass it to the repo. Because Next.js server components cannot set cookies, a small client island on `/care/[token]` calls a `recordPrayerViewsAction(token, prayerIds)` server action on mount; a member reaction action does the same on toggle. Staff views never call the view action.

`prayed_count` (and `payload.prayedCount`) stays the persisted total for existing displays and stats. Toggle is atomic in the repo/RPC: insert a reaction row → increment count by one; conflict (existing row) → delete the row and decrement with a zero floor. Seeded/legacy baseline counts stay and the first toggle adds one, matching previous semantics. `PrayButton` becomes the prayer-emoji toggle showing count and reacted state; the old `increment_prayed` RPC is left unused in a migration-safe place or removed from the repo path without dropping existing data.

`CareRepo` adds methods for `togglePrayerReaction`, `recordPrayerViews`, `getPrayerEngagement` (counts plus caller reacted state) and `listReactionEvents` (group/church-scoped timestamps only, no actor refs). `DemoRepo` stores reactions/views in the JSON store (`DB_VERSION = 7`) and seeds sample severity, reactions and views; `SupabaseRepo` maps new rows and calls the new RPCs (`toggle_prayer_reaction`, `record_prayer_views`, group/token engagement reads, and reaction-time reads). All member RPCs validate the active token and linked group; leader RPCs validate owned-group scope.

**Why:** counts remain stable for existing consumers, per-actor dedupe lives in the database, and the anonymous cookie stays a non-PII device reference disclosed in the member notice.

**Alternatives considered:** localStorage IDs (rejected: not httpOnly and lost across server rendering); identifying members by display name (rejected: collisions and privacy risk); per-member accounts (out of scope).

### 5. Leader alerts and reach-out prompt

`getLeaderGroupCare` continues to project all group prayers for the leader. It adds deterministic `prayerAlerts` from projected prayers with `severity` crisis or concern and `occurredAt` within 14 days, plus engagement maps and a severity-sorted `prayerBoard` (crisis → concern → watch → none, newest first within a band). The leader page keeps the existing `safety-alert` and adds a `prayer-alert` section with severity badge, display name or anonymous label, and a reach-out control. Watch prayers show only the badge/sort position.

The reach-out control is a client island with a due-date input that calls a new leader server action wrapping the existing `createFollowUp` service with a generic localized title, optional subject from a non-anonymous display name, and `shareWithPastor: false`. It never copies the prayer body. Existing follow-up validation, ownership checks and revalidation are reused.

### 6. Pastor views and journey

`getPastorCareOverview` and `getPastorGroupCare` keep the single church-wide evidence fetch. They build display lists from `visibleTimeline` (aggregate-only rows excluded) and analysis input from `visibleAnalysisEvidence` (aggregate-only rows included). Overview group briefs and the group page show aggregate `watchPrayers` / `concernPrayers` / `crisisPrayers` counts from deterministic analysis; shared prayer rows show severity labels. The triage queue consumes `CareAnalysis` as today, so a `prayer_concern` top signal becomes the localized group reason without any prayer row or identifier.

New pure module `src/lib/care/journey.ts` builds a 12-week group journey from already-projected evidence (including aggregate-only placeholders for pastors) and reaction event timestamps from `CareRepo.listReactionEvents`. It reuses `weekRange` from `pilot/scorecard.ts` for Hong Kong Monday boundaries, `composite`/`MIN_COHORT` from `engine.ts` for pulse averages, and produces deterministic weekly buckets (`checkins`, `avgComposite`, `prayersPosted`, `prayersAnswered`, `prayerReactions`, severity counts) plus visible answered-prayer milestones (excluding redacted/aggregate-only rows). No storage, member identity, score, ranking or AI is added. `getLeaderGroupCare` and `getPastorGroupCare` return `journey`, and a server component renders it on both group pages with localized labels, an empty state and stable test ids using existing UI primitives and CSS only (no chart dependency). `service.ts` remains the only place pages call; projection stays in `privacy.ts`.

### 7. Hosted migration and dual-runtime sequence

Add one append-only migration `app/supabase/migrations/20261228000000_prayer_board_journey.sql` (new timestamp; do not touch `20261220000000_care_hub_contacted_status.sql`): add nullable `care_evidence.severity` with check constraint and backfill `crisis` for existing crisis prayers; create reaction/view tables with RLS deny-default and indexes; recreate `submit_care_prayer` to accept and store severity; recreate `evidence_for_pastor` and `evidence_for_leader` to include severity and the aggregate-only pastor branch; add the engagement RPCs with service-role grants. Register the migration in `REQUIRED_MIGRATIONS` (`src/lib/pilot/preflight.ts`). Bump `DB_VERSION` to 7 in `demo.ts` and extend seed data; update `toEvidence`/row mapping in `supabase.ts`; extend `supabase-repo-parity` tests for severity, engagement, aggregate-only placeholders and journey parity.

## Risks / Trade-offs

- [AI intake severity could drift or be inconsistent across models] → deterministic bilingual keyword floor can only raise the tier; analysis failure and mock mode fall back to keywords; engine never calls AI; keyword-floor and failure tests.
- [Anonymous browser reference is per browser, not per person; clearing cookies inflates counts] → accepted MVP limitation, random opaque httpOnly cookie, no PII or linkage to names/bodies, disclosed in the privacy notice; counts remain small-scale church signals.
- [Seen counts undercount when client island does not run or JavaScript is disabled] → progressive enhancement; reaction/seen are engagement hints, not audit data; existing forms remain server-action based.
- [Aggregate-only placeholders could leak into pastor props or copied text] → `aggregateOnly` rows are excluded by `visibleTimeline`/`visiblePrayerBoard`/journey milestones; engine signals omit aggregate-only identifiers; privacy tests assert serialized output and page props contain no name, body, theme, id or contact state.
- [Changing `evidence_for_pastor` widens its SQL result set] → only sanitized placeholder payloads are returned, content is stripped in SQL and again in `privacy.ts`, hosted SQL/RLS assertions and parity tests cover it, and it is an explicit approval gate.
- [Migration not yet applied in hosted environments] → new RPC calls fail loudly; `REQUIRED_MIGRATIONS` preflight marks the missing migration; release only after approval and application.
- [Count baseline vs reaction rows for legacy/seeded prayers] → persisted `prayed_count` stays the total; toggling inserts/removes the actor row and increments/decrements with a zero floor; seeded counts remain valid without backfilled rows.
- [Week-boundary bugs in journey] → reuse `weekRange`/Hong Kong Monday helper and add boundary tests around Sunday/Monday Hong Kong time.
- [Invariant wording on AI and severity] → explicit approval gate and design note; specs state engine determinism and keyword floor; if approval is withheld, scope falls back to keyword-only classification without changing engine tasks.

## Migration Plan

1. Land code, specs, tests and the new migration file together in the repo; do not apply the migration without explicit human approval.
2. After approval, apply the new migration to the hosted project and confirm preflight recognizes it; existing rows stay intact, only crisis prayers get a backfilled `severity = 'crisis'`.
3. Deploy the app; demo mode reseeds automatically to `DB_VERSION = 7` when the local JSON store is older.
4. Rollback: restore the prior `submit_care_prayer`, `evidence_for_pastor`, `evidence_for_leader` and `increment_prayed` definitions from `20261218010100_care_hub_rls.sql`, drop the new engagement tables and the `severity` column if a clean database state is required (new reaction/view data would be lost), and redeploy the previous app version. Migration ordering stays append-only; no existing migration is edited.

## Open Questions

- Keyword lexicon coverage for English and Traditional Chinese can be tuned after pilot feedback without changing specs or the approach.
- The 12-week journey window is a fixed design value for this MVP; changing it later does not change the specs' behavior.
- Email or push delivery of prayer alerts is deferred beyond this MVP; in-app alerting is sufficient now.
