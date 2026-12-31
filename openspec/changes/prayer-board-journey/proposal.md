# Proposal

## Why

The prayer board now carries real group life: members post requests, leaders and pastors already see crisis flags, and the board appears on every care route. But engagement is a blind counter, severity is binary, and pastors have no group-level view of prayer health. This change adds one-per-reactor prayer-emoji reactions and unique member seen counts, classifies prayer concern into watch/concern/crisis tiers with deterministic in-app alert routing, and adds a deterministic group-level journey so leaders and pastors can see prayer life and answered requests over time without member-level identity. It extends TRIAGE-02/03 and QUAL-01..06 from `.planning/REQUIREMENTS.md` and follows Phase 4 of `.planning/ROADMAP.md`; no roadmap phase covers this prayer work yet.

## What Changes

- **Prayer board engagement**: replace the blind "I prayed" counter with a prayer-emoji reaction toggle (one reaction per member browser or leader per prayer), add unique member seen counts recorded from an anonymous httpOnly browser reference, and show both counts on the member and leader boards. No reply, comment or text-encouragement feature is added.
- **Prayer severity triage**: classify each prayer at intake into `watch`, `concern` or `crisis` using the existing free-text analysis plus a deterministic keyword floor; store the tier on the prayer; emit deterministic `prayer_concern` and `prayer_watch` engine signals within 14 days. Crisis stays leader plus pastor (pastor sees shared content or the existing redacted flag); concern alerts the leader with a reach-out follow-up prompt and reaches the pastor as aggregate counts only; watch is a leader-board badge and sort order only.
- **Group-level journey**: add a deterministic, group-scoped weekly journey view for leaders and pastors covering pulse trend, prayers posted, answered prayers, prayer reactions and prayer severity counts. It uses no member identity, no composite spiritual score, no ranking and no AI judgment.
- **Hosted schema and RPC migration**: add prayer severity storage, prayer reaction and view tables with member-facing RPCs, and an aggregate-only pastor read path. DemoRepo seeds and SupabaseRepo parity tests cover the same behavior.
- **Copy and tests**: add all new strings to both message catalogs, extend privacy/engine/parity tests, and add e2e coverage for reactions, seen counts, leader alerts and the group journey.

**Out of scope**: replies, comments or text encouragements; member login or per-member identity; per-member spiritual journey; email, push or WhatsApp notifications (in-app only for this MVP); new runtime dependencies; changing existing content visibility tiers; AI-generated severity in the engine.

**Human approval gates (stop and ask before implementing)**:

- Database schema migration, RLS policies and RPC changes (severity column, reaction/view tables, updated `submit_care_prayer`, `list_group_prayers`, `increment_prayed` and `evidence_for_pastor`, new reaction/view RPCs).
- Extending free-text AI analysis from binary crisis detection to a three-tier severity classification, which requires clarifying the "AI never changes engine severity" invariant: AI classifies at intake, the engine remains deterministic over stored fields and the keyword floor can only raise severity.
- Projection change that lets unshared non-crisis prayers reach the pastor path as contentless aggregate-only placeholders, plus stripping severity and internal browser references from member projections.
- Member privacy notice copy update covering the anonymous browser reference used for reactions and seen counts.

**Runtime and copy impact**: both demo mode (`DemoRepo` + mock AI, deterministic keyword-only severity) and Supabase mode are updated together; `supabase-repo-parity` and RLS/RPC boundaries must stay green. New UI strings exist in `app/messages/en.json` and `app/messages/zh-Hant.json` with identical key trees (English authored, mirrored into zh-Hant for this milestone).

## Capabilities

### New Capabilities

- `prayer-board-engagement`: one-per-reactor prayer-emoji reactions with toggle, unique member seen counts backed by an anonymous browser reference, and no text replies on prayer boards.
- `group-spiritual-journey`: deterministic group-level weekly prayer and pulse journey for leaders and pastors, with no member identity, composite score or AI judgment.

### Modified Capabilities

- `member-care-link`: member prayer board shows emoji reactions and member seen counts, prayer submission stores the classified severity, and members never see severity or internal actor references.
- `leader-care`: leader prayer board sorts and badges prayers by severity, shows crisis and concern in-app alerts with a reach-out follow-up prompt, keeps watch as badge/sort only, and shows reaction and seen counts.
- `care-evidence-privacy`: prayer severity classification with keyword safety net, member projection strips severity and internal references, and aggregate-only pastor placeholders for unshared non-crisis prayers carry no name, body, themes, subject, evidence identifier or contact state.
- `care-early-warning`: deterministic prayer concern and watch signals plus severity aggregates derived from projected evidence and aggregate-only counts; thresholds stay fixed and AI never changes engine severity, signals or ranking.
- `pastor-attention-queue`: group reasons, severity and ordering reflect the deterministic prayer-concern signal and aggregate-only counts without exposing unshared prayer content or identifiers.
- `pastor-care`: overview and group briefs show aggregate prayer severity counts and severity on shared prayers, never unshared prayer content.
- `dual-runtime-repositories`: demo seed version and JSON persistence cover severity, reactions and views; hosted care RPC boundaries and parity tests cover the new data, aggregate-only pastor placeholders and deterministic mock severity.

## Impact

- **Care domain**: `app/src/lib/care/types.ts` (prayer severity and engagement types), `privacy.ts` (member stripping, aggregate-only pastor placeholders), `engine.ts` (new signals, stats, fixed signal order), `service.ts` (toggle reaction, record views, submission classification, journey and alert views), `repo.ts` (`CareRepo` contract), `text.ts`/`digest.ts` where new labels and signals surface.
- **AI and PII**: `app/src/lib/ai/index.ts` and `app/src/lib/ai/mock.ts` (severity in the structured free-text analysis result, deterministic mock), plus deterministic keyword severity floor beside `keywordCrisis` in `app/src/lib/engine/pii.ts` or a new care severity module.
- **Repositories**: `app/src/lib/data/demo.ts` (reaction/view storage, seeded severity, journey data) and `app/src/lib/data/supabase.ts` (new RPC calls and row mapping).
- **UI**: member care page and `pray-button.tsx`/prayer board components; leader group care page (alerts, sorted board, reach-out prompt, journey); pastor care overview and group page (aggregate counts, journey); new journey component and client islands for view recording and reaction toggling.
- **Database**: one new append-only migration under `app/supabase/migrations/` with schema, RLS and RPC updates, tracked in `REQUIRED_MIGRATIONS` in `app/src/lib/pilot/preflight.ts`; existing migration `20261220000000_care_hub_contacted_status.sql` is untouched.
- **Copy and tests**: `app/messages/en.json`, `app/messages/zh-Hant.json`, `app/src/lib/care/__tests__/` (privacy, engine, parity, new engagement/journey tests), `app/e2e/` specs; existing `data-testid` attributes preserved with new test ids for every new control.
- **Docs**: `app/README.md` care hub, privacy and connector sections updated for reactions, severity tiers and the group journey.
- **Dependencies and secrets**: none added; the anonymous browser reference is a random opaque value stored in an httpOnly cookie, not a secret or PII.
