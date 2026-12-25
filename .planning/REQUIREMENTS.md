# Requirements: Leading Well — Care Hub Depth Milestone

**Defined:** 2026-12-20
**Core Value:** Leaders and pastors act on flagged care needs within 48 hours — turning scattered signals into a clear next action for the right person.

## v1 Requirements

Requirements for this milestone. Each maps to a roadmap phase (populated during roadmap creation).

### Follow-up Lifecycle

- [x] **FOLLOW-01**: A leader can move a group follow-up `open → contacted → done` from the leader group care page, and a pastor can do the same for shared follow-ups from the pastor group care page
- [x] **FOLLOW-02**: A leader or pastor can reopen a `contacted` or `done` follow-up back to `open` (preserving current reopen behavior)
- [x] **FOLLOW-03**: Every follow-up status change records who changed it (actor id + display name/role) and when (timestamp), and the trail is shown on the follow-up in leader and pastor views
- [x] **FOLLOW-04**: Demo mode (`DemoRepo`) and hosted mode (`SupabaseRepo`) persist the status, actor/timestamp trail, and `contactedAt`/`completedAt` under the same `CareRepo` contract, with parity tests; legacy rows without a trail render gracefully
- [x] **FOLLOW-05**: Follow-up CSV import accepts and validates `open`, `contacted`, and `done` statuses, keeping all-or-nothing validation and idempotent dedupe
- [x] **FOLLOW-06**: The deterministic engine counts `contacted` as not-done: `openFollowUps` includes `open` + `contacted`, and any not-done follow-up past due counts toward `overdue_follow_ups`; all other thresholds and signals stay unchanged
- [x] **FOLLOW-07**: A Supabase migration widens the `care_evidence.status` check constraint to include `contacted` (database change requires explicit human approval before applying; no fabricated timestamps for legacy rows)
- [x] **FOLLOW-08**: `setFollowUpStatus` enforces existing access rules (leader owns the group; pastor is in the same church and follow-up is `shareWithPastor`) and valid status transitions server-side, rejecting invalid requests

### Weekly Leader Digest

- [x] **DIGEST-01**: `/leader` shows a weekly action list for each of the leader's groups using the current Hong Kong Monday 00:00 → next Monday 00:00 window (aligned with `app/src/lib/pilot/scorecard.ts` helpers)
- [x] **DIGEST-02**: Each group's digest lists the action items visible to that leader from projected evidence and analysis: open/contacted follow-ups that are due or overdue, open support requests, and active group warning signals (e.g. crisis flag, contact request, low trend); an empty state appears when nothing needs action
- [x] **DIGEST-03**: Each digest item states what needs action (follow-up title/status/due date, support request, or localized signal) and links to `/leader/care/[groupId]`; redacted/anonymous member details never appear
- [x] **DIGEST-04**: The leader can copy the weekly digest as a plain-text summary with one button; copying uses the Clipboard API with a fallback, confirms success accessibly (`aria-live`), and exposes selectable text if copy fails
- [x] **DIGEST-05**: The copied plain-text summary is English, includes group name(s), week range, and action items consistent with the on-screen digest, and contains no hidden member note bodies, prayer text, or redacted details
- [x] **DIGEST-06**: Status changes or new action items from leader or pastor flows refresh the `/leader` digest on next render (route revalidation covers `/leader`)

### Pastor Triage

- [x] **TRIAGE-01**: `/pastor/care` shows a ranked attention queue containing groups and open/contacted follow-ups across the pastor's church
- [x] **TRIAGE-02**: Each queue item displays a one-line deterministic reason derived from existing `CareAnalysis` signals/stats and follow-up state (e.g. crisis flag, open support request, overdue follow-up, low trend, attendance drop, contact request, leader capacity); no AI-generated ranking or reasons
- [x] **TRIAGE-03**: Queue ordering is deterministic: severity band first (crisis > concern > watch > ok), then tie-breakers (crisis flag count, open support requests, overdue follow-up count, oldest overdue days, group name A–Z); follow-up items inherit their group's severity and rank overdue urgency within it
- [x] **TRIAGE-04**: Each queue item links to `/pastor/care/[groupId]`, includes only shared follow-ups, and respects cohort suppression (`MIN_COHORT = 3`) and all privacy projection rules
- [x] **TRIAGE-05**: `getPastorCareOverview` loads church evidence once per request and groups it by `groupId` (no per-group church-wide RPC calls), while preserving existing overview tiles, group briefs, support requests, and prayers

### Quality and Constraints

- [ ] **QUAL-01**: All new UI strings exist in both `messages/en.json` and `messages/zh-Hant.json` with identical key trees; this milestone authors new strings in English and mirrors the English text into `zh-Hant.json`, keeping `src/__tests__/messages.test.ts` green
- [ ] **QUAL-02**: Digest and triage consume only `projectForViewer`/`visible*` outputs plus `CareAnalysis` stats; privacy tests prove unshared anonymous crisis check-ins/prayers (redacted rows) never leak name, note, body, or themes into digest, triage, or copied text
- [ ] **QUAL-03**: Vitest unit tests cover engine predicate/status trail, digest builder/formatter, triage ranking/reasons, privacy, connectors, and repo parity; `npm test`, `npm run typecheck`, `npm run lint`, and `npm run build` pass from `app/`
- [ ] **QUAL-04**: Playwright e2e covers follow-up status transitions and actor/timestamp trail on leader and pastor views, the weekly digest with its copyable summary, and the ranked triage queue; existing `data-testid` attributes are preserved and `npm run e2e` passes
- [ ] **QUAL-05**: No new runtime dependencies; offline demo mode (no Supabase/OpenAI env, `MOCK_AI=1`) works end-to-end for all three features
- [ ] **QUAL-06**: All changed behavior is exercised in both the demo runtime and the Supabase repo contract (`supabase-repo-parity` tests pass); RLS/RPC invariants are unchanged

### Demo Readiness and Onboarding Connectors (added 2026-12-25)

- [x] **DEMO-01**: Runtime mode is resolved in one place. A production build without Supabase env and without `DEMO_MODE=1` fails loudly (`/api/health` 503, configuration error page) instead of silently using the demo store, and demo sign-in/operator cookies only work in demo mode.
- [x] **DEMO-02**: `npm run demo` builds and serves the offline demo on a local port with a fresh throwaway data file; walkthrough at `app/docs/pilot/demo-walkthrough.md`.
- [x] **CONN-01**: Demo-only connector adapters parse Google Forms/Sheets/Drive, Typeform and Rock RMS sample files into people, groups, memberships and sign-ups with preview counts, source-scoped dedupe keys and idempotent re-import.
- [x] **CONN-02**: Demo `/onboarding` and `/pastor/hub` surface the three connector cards; actions require a pastor and return `demo_only` in Supabase mode. No Supabase migrations this round.
- [x] **CONN-03**: `npm run mcp:serve` runs a dependency-free local stdio MCP server exposing the same connector module (`list_connectors`, `preview_import`, `run_sample_import`, `list_imported`) over sample data.

### Leader Wellbeing and Growth Insights (added 2026-12-25)

- [x] **WELL-01**: Small-group leaders can opt in through a separate consent to a monthly capacity and sustainability check-in using the six CBI Personal Burnout items verbatim (Always 100 to Never/almost never 0, average score, fewer than 3 answered is a non-responder, no cut-offs).
- [x] **WELL-02**: Sharing a result with the pastor is off by default per submission; a personal trend appears only after three waves; leaders can withdraw consent; an "I'd like support" button creates an open support request that the pastor attention queue shows with name and time only.
- [x] **WELL-03**: Pastors see only explicitly shared individual results and an anonymous church aggregate suppressed below 5 distinct leaders; never answers, private results or individual scores.
- [x] **WELL-04**: Spiritual growth insights reuse projected member pulse dimensions and themes, suppressed below 3 shared member check-ins; no new growth measures yet.
- [x] **WELL-05**: The founder view names churches to the founder only, shows floored aggregates with no leader identities, and exports a de-identified partner CSV with no church or leader identifiers.
- [ ] **WELL-06**: Supabase persistence for wellbeing (demo-only this round).

## v2 Requirements

Deferred to a future release. Tracked but not in the current roadmap.

### Follow-up Loop

- **FOLLOW-09**: Leader/pastor can assign an owner to a follow-up and edit its due date
- **FOLLOW-10**: Leader/pastor receives overdue follow-up reminders (in-app or via chosen channel)
- **FOLLOW-11**: One-step "log contact" records a care note and moves the follow-up to `contacted` together
- **FOLLOW-12**: Snooze or dismiss a follow-up for a period

### Digest

- **DIGEST-07**: Weekly digest delivered by email or WhatsApp
- **DIGEST-08**: Browse past weeks' digests (archive/snapshot)
- **DIGEST-09**: Week picker on the in-app digest

### Triage

- **TRIAGE-06**: Act directly from `/pastor/care` (mark contacted/done, resolve support request, log contact)
- **TRIAGE-07**: Snooze/dismiss triage items with reason

### Localization

- **QUAL-07**: Full Traditional Chinese (`zh-Hant`) translations for the new milestone strings

## Out of Scope

Explicitly excluded from this milestone. Documented to prevent scope creep.

| Feature | Reason |
|---------|--------|
| Email / WhatsApp / SMS push delivery of digests or reminders | Delivery infrastructure, credentials and opt-ins are out of scope; digest is in-app + copyable plain text |
| Live connectors (Google Sheets, WhatsApp Business API, church management systems) | Remain planned UI cards; CSV import is the supported ingestion path |
| Member accounts, login, consent-withdrawal management | Separate auth/privacy workstream; member care link stays token-based |
| PII scrubber expansion for Chinese names and single English names, or scrubbing `subject` fields | Known privacy debt documented in `.planning/codebase/CONCERNS.md`; not part of this milestone's chosen pain points |
| AI-generated triage ranking, one-line reasons, or digest copy | Violates the invariant that AI cannot change early-warning severity/signals and breaks deterministic/offline behavior |
| Direct actions or resolution controls on `/pastor/care` overview | User chose ranked queue with reasons only; actions stay on the group page |
| Full Traditional Chinese translations for new UI strings | User chose English-only authored strings with mirrored keys for this milestone (tracked as v2 QUAL-07) |
| Hosted staging verification / RLS test lane | Requires staging credentials not available in this environment; hosted verification is manual until credentials exist |
| New database tables, RLS policies or RPCs for digest/triage | Derived read models computed per request; only the follow-up status check constraint migration is planned |

## User Stories

- **US-01 (Leader):** As a small-group leader, I can mark a follow-up as contacted and later done, and see who changed it and when, so our team knows a member was reached and by whom.
- **US-02 (Leader):** As a small-group leader opening `/leader` on Monday, I can see this week's action list for my groups and copy a plain-text summary, so I can act and share it in our group chat within 48 hours.
- **US-03 (Pastor):** As a pastor opening `/pastor/care`, I can see one ranked queue of groups and open follow-ups with a one-line reason for each, so I know where to look first without reading every group brief.
- **US-04 (Pastor):** As a pastor, I can trust that privacy redaction and existing deterministic warning rules remain intact in the digest and triage views.
- **US-05 (Product owner):** As the product owner, I can verify the milestone with automated tests and e2e in demo mode without adding infrastructure or dependencies.

## Acceptance Criteria

- **AC-01 (FOLLOW):** On `/leader/care/[groupId]` and `/pastor/care/[groupId]`, a follow-up transitions `open → contacted → done` and back to `open`; each transition records actor and timestamp and survives reload in demo mode; parity tests confirm the same payload in `SupabaseRepo`; invalid role/group/transition is rejected.
- **AC-02 (FOLLOW):** Engine tests show `contacted` past-due follow-ups are counted in `overdue_follow_ups` and `openFollowUps`, `done` is ignored, and existing threshold tests still pass; CSV import accepts `contacted` and rejects unknown statuses.
- **AC-03 (DIGEST):** For a seeded leader with follow-ups/signals, `/leader` renders the current HK Monday-week action list; the copy control produces plain text matching on-screen items and never contains a redacted member's name/note; empty state renders when no actions exist.
- **AC-04 (TRIAGE):** `/pastor/care` renders a deterministic ranked queue of groups + open/contacted follow-ups, each with a one-line reason and link; unit tests pin ordering and reasons; privacy tests show no unshared/redacted detail appears; overview tiles and `data-testid`s remain intact.
- **AC-05 (QUALITY):** From `app/`, `npm test`, `npm run typecheck`, `npm run lint`, `npm run build`, and `npm run e2e` pass; `messages/en.json` and `messages/zh-Hant.json` have identical key trees; no new dependencies in `package.json`.

## Definition of Done

- Every v1 requirement is implemented and verified by automated tests (unit/e2e) or a documented manual check where automation is not possible.
- Privacy projection tests prove no redacted/anonymous content leaks into digest, triage, or copied text.
- Deterministic early-warning engine tests cover the extended follow-up status semantics without changing unrelated thresholds.
- Demo mode and Supabase repo parity are both covered; the status-constraint migration is applied only after explicit approval.
- All new message keys exist in `en.json` and `zh-Hant.json`; English text is mirrored for zh-Hant this milestone.
- `npm test`, `npm run typecheck`, `npm run lint`, `npm run build`, and `npm run e2e` pass from `app/`.

## Traceability

Every v1 requirement maps to exactly one phase.

| Requirement | Phase | Status |
|-------------|-------|--------|
| FOLLOW-01 | Phase 1 | Complete |
| FOLLOW-02 | Phase 1 | Complete |
| FOLLOW-03 | Phase 1 | Complete |
| FOLLOW-04 | Phase 1 | Complete |
| FOLLOW-05 | Phase 1 | Complete |
| FOLLOW-06 | Phase 1 | Complete |
| FOLLOW-07 | Phase 1 | Complete |
| FOLLOW-08 | Phase 1 | Complete |
| DIGEST-01 | Phase 2 | Pending |
| DIGEST-02 | Phase 2 | Pending |
| DIGEST-03 | Phase 2 | Pending |
| DIGEST-04 | Phase 3 | Pending |
| DIGEST-05 | Phase 3 | Pending |
| DIGEST-06 | Phase 2 | Pending |
| TRIAGE-01 | Phase 4 | Pending |
| TRIAGE-02 | Phase 4 | Pending |
| TRIAGE-03 | Phase 4 | Pending |
| TRIAGE-04 | Phase 4 | Pending |
| TRIAGE-05 | Phase 4 | Pending |
| QUAL-01 | Phase 5 | Pending |
| QUAL-02 | Phase 5 | Pending |
| QUAL-03 | Phase 5 | Pending |
| QUAL-04 | Phase 5 | Pending |
| QUAL-05 | Phase 5 | Pending |
| QUAL-06 | Phase 5 | Pending |

**Coverage:**
- v1 requirements: 25 total
- Mapped to phases: 25
- Unmapped: 0

---
*Requirements defined: 2026-12-20*
*Last updated: 2026-12-20 after roadmap creation*
