# Proposal: Prayer triage and group prayer rhythm without engagement tracking

## Why

The original proposal coupled prayer triage and a group journey with emoji reactions, member seen counts and a 400-day browser cookie. Code for parts of it already landed ahead of task tracking while tasks still read 0/24. Under renewed P1, P2 and G4, persistent browser tracking and reaction vanity metrics conflict with member candor and PRD unlinked-intake promises, and non-crisis prayer alerts must equip leaders rather than crowd pastor queues. Re-scoping finishes what is worth keeping (deterministic crisis/concern triage for leaders and aggregate prayer rhythm) and removes cookie and counter tracking before any hosted migration is applied.

## What Changes

- **BREAKING (scope reduction) - remove emoji reaction palette, seen counts and 400-day browser reference**: retire prayer emoji reaction toggles from UI and service calls, remove member seen-count counters and `PrayerViewTracker` writes, and stop setting or reading the `lw_care_ref` cookie. Server responses on member care pages expire any existing `lw_care_ref` cookie (`maxAge: 0`). A simple non-persistent aggregate `prayed_count` support button (session-only UI guard, no cookie, no cross-session identity) remains available.
- **Keep deterministic non-crisis prayer triage for leaders**: classify prayers at intake into `watch`, `concern` or `crisis` with the existing free-text path plus deterministic keyword floor, storing tier inside `payload` JSONB. Leader board sorts and badges by tier. Emit only `prayer_concern` as a leader analysis signal for non-crisis `concern` prayers in 14 days (`prayer_watch` is not an engine signal). Deterministic signal order places explicit `contact_request` ahead of `prayer_concern` (explicit ask outranks general concern); `analyzeCare` thresholds and severity values stay unchanged and AI never changes signals or order.
- **Crisis to pastors, non-crisis to equipped leaders (P2)**: crisis prayers remain visible to leaders and pastors per baseline `projectForViewer` rules. Non-crisis `watch` and `concern` tiers do not add pastor attention-queue rank entries, do not change pastor queue reasons, and do not create aggregate-only placeholder prayer rows for pastors. Explicit member contact requests (`wantsContact` on visible rows) continue to lead leader actions.
- **Privacy-first group rhythm**: group weekly journey for leaders and pastors shows Hong Kong Monday-to-Monday pulse averages (cohort-suppressed under 3 responses), prayers posted and prayers answered counts from `projectForViewer`/`visiblePrayerBoard` allowed data only, with no member identity, no reaction or seen counts, no composite spiritual score, no ranking and no AI judgment.
- **Migration cleanup without touching SQL files**: leave committed `app/supabase/migrations/20261228000000_prayer_board_journey.sql` untouched on disk (append-only rule), remove its version from `REQUIRED_MIGRATIONS` so preflight no longer demands applying reaction/view tables and top-level severity columns, and persist `severity` in existing `payload` JSONB instead. Any environment where `20261228000000` was already applied simply keeps unused tables/columns dormant.
- **Reconcile tasks and tests with landed code**: tasks are rewritten against what is already in HEAD (partial reaction/engagement/severity code and tests exist) so every remaining task reflects real remaining cleanup and verification work; unit tests are updated to the new non-tracking contract, never deleted to pass.
- **i18n and copy**: all new or retained labels exist in `en.json` and `zh-Hant.json` with identical key trees (English mirrored per milestone convention) and pass copy hygiene tests.

## Capabilities

### New Capabilities

- `prayer-board-engagement`: non-persistent aggregate prayer support count without emoji reaction palettes, member seen counts or browser reference cookies (legacy directory name retained to update in place).
- `group-spiritual-journey`: deterministic group-level weekly prayer and pulse rhythm without reaction or seen counters, member identity or AI judgment.

### Modified Capabilities

- `member-care-link`: member prayer board shows aggregate support count without reaction palettes, seen counters or persistent cookies, and prayer submission keeps severity internal to staff views.
- `leader-care`: leader prayer board sorts and badges by deterministic severity and gives a reach-out prompt on concern tier, without reaction or seen counts or pastor-queue noise.
- `care-evidence-privacy`: prayer severity and actor references stay out of member projections and privacy filtering stays in projection helpers.
- `care-early-warning`: deterministic `prayer_concern` signal with fixed placement after `contact_request` and no `prayer_watch` signal emission.
- `pastor-attention-queue`: non-crisis prayer severity tiers and engagement counters never alter pastor queue rank or reasons.
- `pastor-care`: pastor views show crisis and shared prayer content per baseline projection with no reaction, seen or severity-tier aggregate counters.
- `dual-runtime-repositories`: prayer tier in payload JSONB and aggregate support counts work identically in `DemoRepo` and `SupabaseRepo` without engagement RPC calls.

## Impact

- **Principles and goals**: serves P1 (candor over tracking), P2 (leader equipping for non-crisis care; crisis to pastors/staff), P6 (focus on care quality), G4 (prayer emoji/seen counters off primary KPIs and `prayer-board-journey` re-scoped without 400-day cookie by 2027-01-15) and supports G2 (concern next-step prompt on leader board). Traces to `.planning/REQUIREMENTS.md` TRIAGE-02, TRIAGE-03, QUAL-01..QUAL-06 (re-scoped to exclude browser tracking) and `.planning/ROADMAP.md` Phase 4 and Phase 5. `.planning/` is not edited.
- **Layers touched**: `app/src/lib/care/types.ts`, `service.ts`, `privacy.ts` (member severity stripping / no new pastor placeholders; baseline projection boundaries preserved), `engine.ts` (`prayer_concern` placement and `prayer_watch` non-emission only; thresholds unchanged), `repo.ts` and `demo.ts` / `supabase.ts` (remove or retire reaction/view methods from active flows), `actor-ref.ts` (retire cookie issuance and expire cookie), `prayer-view-tracker.tsx` (remove usage), `pray-button.tsx` (aggregate support without actor reference), `app/src/app/care/[token]/page.tsx` and `actions.ts`, `app/src/app/leader/care/[groupId]/page.tsx`, `text.ts`, message catalogs and tests (`engagement.test.ts`, `supabase-repo-parity.test.ts`, privacy, engine, member/leader E2E).
- **Human approval gates before implementation**:
  - No new migration is proposed and no existing SQL file is modified or deleted (append-only rule). Applying or dropping `care_prayer_reactions` / `care_prayer_views` tables in any hosted database requires separate explicit owner approval and is not part of this change.
  - Engine `SIGNAL_ORDER` adjustment (`contact_request` before `prayer_concern`) and removal of `prayer_watch` signal emission change signal ordering code/tests, NOT thresholds or severity thresholds; existing engine tests must be reviewed and updated intentionally with coverage retained (G4 guardrail), never loosened.
  - Retiring `CareRepo` reaction/view methods is an internal interface change; pages must not call them and unit/parity tests are updated to match.
- **Demo and Supabase impact**: `DemoRepo` persists prayer tier in evidence `payload` (or mirrors top-level field in JSON store consistently with type) and increments `prayed_count` without browser references. `SupabaseRepo` uses service-role payload update for aggregate `prayed_count` and stores tier in `payload` so hosted runtime does not depend on applying `20261228000000`. RLS and RPC boundaries are not weakened and cookie-based user auth is unchanged.
- **i18n copy impact**: all retained/new UI strings in both message catalogs with identical trees, English mirrored into `zh-Hant.json`, copy hygiene enforced.
- **Dependencies**: zero new runtime dependencies.
