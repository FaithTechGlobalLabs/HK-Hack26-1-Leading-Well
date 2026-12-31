# Design

## Context

`prayer-board-journey` tasks originally read 0/24, but code already landed in HEAD:
- `app/src/lib/care/actor-ref.ts` defines `MEMBER_REF_COOKIE = "lw_care_ref"` with `MEMBER_REF_MAX_AGE = 60 * 60 * 24 * 400` (400 days) and `ensureMemberActorRef`.
- `CareRepo` (`repo.ts`) already has `togglePrayerReaction`, `recordPrayerViews`, `getPrayerEngagement`, `listReactionEvents`; `demo.ts` and `supabase.ts` implement them; `engagement.test.ts` and `supabase-repo-parity.test.ts` cover them; `PrayButton` and `PrayerViewTracker` exist and are referenced in member and leader pages/actions.
- Prayer `severity` (`watch`/`concern`/`crisis`), `prayer_concern` and `prayer_watch` in `SIGNAL_ORDER` and `20261228000000_prayer_board_journey.sql` (committed, marked approval-gated/not for hosted apply) exist in code and are listed in `REQUIRED_MIGRATIONS`.
- Existing layers unchanged: `service.ts` orchestrates intake (`scrubPII` before storage, `keywordCrisis` on original text), `privacy.ts` `projectForViewer` and `visiblePrayerBoard` decide all visibility, `engine.ts` `analyzeCare` keeps fixed thresholds.

## Decisions

1. **Expire cookie at boundary, retire `actor-ref.ts` usage from member routes.**
   - Remove `ensureMemberActorRef` and `readMemberActorRef` calls from member pages and server actions. In member page server component (or its server action path), expire `lw_care_ref` via `cookies().set({ name: "lw_care_ref", value: "", maxAge: 0, path: "/care" })` on page render (route handler/server action cookie write only; if Next.js disallows cookie mutation during pure server component render, do cookie expiry in a lightweight route handler or server action called once and ensure page render never sets a new cookie — test via Playwright Set-Cookie header assertion; fallback: clear in existing server actions and via client deletion of non-httpOnly? Cookie is httpOnly, so clear inside member page's existing server-action invoked on mount or a tiny POST endpoint that sets `maxAge: 0` — choose small route handler `POST /api/care/retire-ref` or server action `clearLegacyRefCookieAction` invoked once from client with no payload data, sets `maxAge: 0`, touches no DB).
   - Keep `actorRefForLeader` only if needed elsewhere or delete unused module after callers cleaned (clean orphans per project CLAUDE.md).

2. **Aggregate `prayed_count` without actor references.**
   - Use existing `care_evidence.prayed_count` integer column. `PrayButton` calls a single server action `incrementPrayerSupportAction` that verifies the member's group via the care link token (or leader session via `ownedGroup`), checks target prayer is visible for that viewer through `visiblePrayerBoard` (never increments hidden/crisis/unowned rows), and increments `prayed_count` by 1.
   - `CareRepo` gains narrow `incrementPrayerSupport(prayerId: string): Promise<number>` (or reuse existing non-reference counter method if one already exists in `repo.ts` — inspect `updatePrayerStatus`/counter methods before adding; prefer reusing any existing `prayed_count` mutator). Remove `togglePrayerReaction`, `recordPrayerViews`, `getPrayerEngagement` and `listReactionEvents` from `CareRepo`, implementations and active callers, and update parity/engagement tests to cover `incrementPrayerSupport` and non-tracking projections instead of deleting test coverage.

3. **Store `severity` inside `payload` JSONB; drop dependency on `20261228000000` migration.**
   - Keep `severity` on `PrayerEvidence` in TypeScript, persisted in `payload.severity` by both `DemoRepo` and `SupabaseRepo` (top-level legacy `severity` column if present is ignored/read-fallback only during transition).
   - Remove `20261228000000` entry from `REQUIRED_MIGRATIONS` in `app/src/lib/pilot/preflight.ts` so preflight does not force applying unneeded reaction/view tables and SQL constraint changes. Leave `app/supabase/migrations/20261228000000_prayer_board_journey.sql` file byte-for-byte unchanged (append-only rule).
   - Unapproved migration is never applied. If an environment already applied it, unused reaction/view tables and top-level `severity` column sit dormant; dropping them would need a separate approved migration (out of scope).

4. **Engine signal scope narrowed without threshold or severity changes.**
   - Keep `prayer_concern` (`concern` level, 14-day window on projected non-crisis `concern` prayers). Remove `prayer_watch` from emitted signals in `analyzeCare` (keep TypeScript union cleanup so `SIGNAL_ORDER` and `Signal` types match: remove `prayer_watch` entry or keep type consistent with zero emissions — cleanest remove `prayer_watch` from `Signal` union, `SIGNAL_ORDER`, stats and message keys if unused elsewhere, updating signal label tests).
   - Move `contact_request` before `prayer_concern` in `SIGNAL_ORDER` (`crisis` 0, `support_request` 1, `contact_request` 2, `prayer_concern` 3, remaining baseline codes shift down deterministically — note `SIGNAL_ORDER` ordering vs hardcoded values in engine: verify and adjust constants consistently). Thresholds (`CRISIS_DAYS`, 14-day windows, `MIN_COHORT`, low composite etc.) and severity computation rules remain untouched.
   - `contact_request` erasure on redacted anonymous `wantsContact` rows stays as-is here because changing `wantsContact` in redacted placeholders is blocked by `openspec/config.yaml` privacy invariant (explicit human gate outside this proposal).

5. **Privacy projection and pastor views stay on baseline rules.**
   - `projectForViewer` strips `severity` from member projections (verify current `privacy.ts` behavior and extend if missing) and never includes `actorRef`. Remove the aggregate-only unshared non-crisis placeholder rows for pastors that earlier partial code added (or exclude them from pastor queues/lists so only baseline shared/crisis projection paths render), keeping privacy tests explicit: redacted or anonymous rows never reveal names, notes, prayer bodies, themes, subjects or contact state, and visibility comes from projection.

6. **Pastor queue and KPI strips exclude non-crisis prayer tiers and counters.**
   - Pastor triage/queue input uses baseline signal set (exclude `prayer_concern` from pastor queue rank/reason calculation — e.g. service computes pastor queue over evidence/signals filtered to non-`prayer_concern` codes inside `service.ts` helper, not component filtering).
   - Remove reaction/seen/severity-count tiles from primary KPI strips per G4.

7. **Group journey without reactions/seen.**
   - `getGroupSpiritualJourney` (or existing group journey view function in `service.ts`) computes Hong Kong Monday 00:00 to next Monday 00:00 buckets using existing week helper, pulse averages suppressed when count < `MIN_COHORT` (3), prayers posted count and answered prayers count from pastor/leader-authorized projection (counts never reveal individual member identity; pastor non-shared prayers excluded from content lists per `projectForViewer` — count only projected/group-visible aggregates consistent with privacy spec; for unshared non-crisis pastor privacy, pastor journey uses group aggregate counts from service without returning row-level content). Zero reaction/view series and zero AI calls.

## Alternatives considered

- Archive `prayer-board-journey` with `--skip-specs` and open a brand-new change. Rejected for this pass because user asked to update proposals in place and its directory contains useful partial triage/journey deltas; re-scoping in place keeps traceability and preserves all 9 spec file paths.
- Keep `20261228000000` in `REQUIRED_MIGRATIONS`. Rejected because preflight would then block hosted use on a migration full of tracking tables we no longer want.

## Human approval gates, rollback and migration steps

- **No SQL edits or new migrations.** Applying or dropping tables in hosted Supabase requires separate explicit human approval and is not requested here.
- **Engine ordering test review:** `engine.test.ts` expectations for signal order must be updated explicitly to assert `contact_request` before `prayer_concern`; tests are never deleted to force green (G4 guardrail).
- **Rollback:** revert code commits restores cookie-based behavior on next deploy; previously expired cookies simply re-issue only if old code runs again (document and monitor). No data deletion happens during rollback.

## Open questions

None blocking specs or tasks. Long-term removal of unused `care_prayer_reactions` / `care_prayer_views` tables in hosted DB is a separate owner-approved migration decision.
