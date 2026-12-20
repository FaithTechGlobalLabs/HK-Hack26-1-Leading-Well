---
phase: 01-follow-up-status-lifecycle
verified: 2026-12-20T12:22:43Z
status: human_needed
score: 39/40 must-haves verified
covered_files: [
  ".planning/phases/01-follow-up-status-lifecycle/01-01-PLAN.md",
  ".planning/phases/01-follow-up-status-lifecycle/01-01-SUMMARY.md",
  ".planning/phases/01-follow-up-status-lifecycle/01-02-PLAN.md",
  ".planning/phases/01-follow-up-status-lifecycle/01-02-SUMMARY.md",
  ".planning/phases/01-follow-up-status-lifecycle/01-03-PLAN.md",
  ".planning/phases/01-follow-up-status-lifecycle/01-03-SUMMARY.md",
  ".planning/phases/01-follow-up-status-lifecycle/01-04-PLAN.md",
  ".planning/phases/01-follow-up-status-lifecycle/01-04-SUMMARY.md",
  ".planning/phases/01-follow-up-status-lifecycle/01-05-PLAN.md",
  ".planning/phases/01-follow-up-status-lifecycle/01-05-SUMMARY.md",
  ".planning/phases/01-follow-up-status-lifecycle/01-06-PLAN.md",
  ".planning/phases/01-follow-up-status-lifecycle/01-06-SUMMARY.md",
  ".planning/phases/01-follow-up-status-lifecycle/01-07-PLAN.md",
  ".planning/phases/01-follow-up-status-lifecycle/01-07-SUMMARY.md",
  ".planning/phases/01-follow-up-status-lifecycle/01-08-PLAN.md",
  ".planning/phases/01-follow-up-status-lifecycle/01-08-SUMMARY.md",
  "app/docs/pilot/onboarding.md",
  "app/docs/pilot/staging-verification.md",
  "app/e2e/care-hub-hosted.spec.ts",
  "app/e2e/follow-up-lifecycle.spec.ts",
  "app/e2e/frontend-quality.spec.ts",
  "app/messages/en.json",
  "app/messages/zh-Hant.json",
  "app/src/app/leader/care/[groupId]/page.tsx",
  "app/src/app/leader/care/actions.ts",
  "app/src/app/pastor/care/[groupId]/page.tsx",
  "app/src/app/pastor/care/actions.ts",
  "app/src/app/pastor/hub/page.tsx",
  "app/src/lib/care/__tests__/connectors.test.ts",
  "app/src/lib/care/__tests__/engine.test.ts",
  "app/src/lib/care/__tests__/fixtures.ts",
  "app/src/lib/care/__tests__/follow-up-status.test.ts",
  "app/src/lib/care/__tests__/supabase-repo-parity.test.ts",
  "app/src/lib/care/connectors.ts",
  "app/src/lib/care/engine.ts",
  "app/src/lib/care/repo.ts",
  "app/src/lib/care/service.ts",
  "app/src/lib/care/types.ts",
  "app/src/lib/data/demo.ts",
  "app/src/lib/data/supabase.ts",
  "app/src/lib/pilot/preflight.ts",
  "app/supabase/migrations/20261220000000_care_hub_contacted_status.sql",
  "app/supabase/tests/care_hub.sql"
]
covered_digest: "v4:sha256:6b21a5174bf4229fc8ae3a74ee94697a73b84d74c2b95aaa210706aee6806c5f"
behavior_unverified: 1
overrides_applied: 0
behavior_unverified_items:
  - truth: "FOLLOW-04 concurrency (backstop): concurrent status updates on the same follow-up can serialize as last-writer-wins without a row-locking guarantee; this phase adds no row locks and no automated test proves multi-writer interleaving."
    test: "Issue two concurrent status updates on the same follow-up (e.g. leader and pastor, or two tabs) against the real Supabase runtime."
    expected: "Decide whether last-writer-wins lost-trail behavior is acceptable; currently the second write can discard the first actor's trail entry (no row lock or optimistic concurrency guard)."
    why_human: "Explicit verification: backstop truth; no row locking was added and no automated test proves multi-writer interleaving. Requires live multi-writer testing and a product decision, not code presence checks."
human_verification:
  - test: "Confirm the recorded product-owner approval (approve-apply in 01-06-SUMMARY.md), run the pg_constraint check on staging, apply app/supabase/migrations/20261220000000_care_hub_contacted_status.sql out-of-band, run psql \"$STAGING_SUPABASE_URL\" -f app/supabase/tests/care_hub.sql, verify a hosted follow-up with status 'contacted' can be saved, and re-run npm run pilot:preflight."
    expected: "Constraint allows 'contacted' alongside open/answered/done/resolved; care_hub.sql assertions pass including contacted-followup acceptance and unknown-status check_violation; hosted contacted write succeeds; pilot:preflight reports migration 20261220000000 PASS."
    why_human: "Database migration requires explicit human approval (recorded as approve-apply) and Supabase CLI/staging credentials that are not present in this environment; hosted schema and write behavior cannot be verified here."
  - test: "In a browser on /leader/care/group-demo, /pastor/care/group-demo and /pastor/hub, use keyboard-only navigation to change a follow-up status and force/simulate a failed transition; also check zh-Hant rendering and the trail well at narrow widths."
    expected: "Status change feedback is perceivable (focus is not lost without an announcement), a failed transition shows its inline alert only under the failed button and does not carry over after a successful sibling transition, trail/status labels are consistent in zh-Hant, and the bordered trail well wraps without overflow."
    why_human: "UI-REVIEW was code-only (no screenshots/dev server); open review warnings WR-04 (stale alert), WR-05 (focus/announcement), WR-06 (error copy) and WR-07 (zh-Hant mirrors English per D-01) are visual/accessibility/localization judgments; e2e covers only the happy path."
---

# Phase 1: Follow-up Status Lifecycle Verification Report

**Phase Goal:** Leaders and pastors can move a follow-up through `open → contacted → done` (and reopen it) with every change recording who and when, persisted across demo and Supabase runtimes and reflected in engine counts and CSV import. (Human gate: the `care_evidence.status` constraint migration for `contacted` — FOLLOW-07 — requires explicit product-owner approval before applying.)
**Verified:** 2026-12-20T12:22:43Z
**Status:** human_needed
**Re-verification:** No — initial verification

> **MVP mode discrepancy:** ROADMAP.md marks Phase 1 `**Mode:** mvp`, but the ROADMAP phase goal is not in user-story format (`gsd_run query user-story.validate` returned `valid: false` with all four format errors). Per the MVP guard the discrepancy is surfaced: run `/gsd-mvp-phase 1` to reformat the ROADMAP goal. Verification below uses the valid user-story goal carried by all eight PLAN files (`valid: true`, role "small-group leader or pastor", capability "move a care follow-up through `open -> contacted -> done` and reopen it while seeing who changed it and when", outcome "our team knows a member was reached and by whom") for the User Flow Coverage table.

## User Flow Coverage

User story (from 01-01..01-08 PLAN Phase Goal): «As a small-group leader or pastor, I want to move a care follow-up through `open -> contacted -> done` and reopen it while seeing who changed it and when, so that our team knows a member was reached and by whom.»

| Step | Expected | Evidence | Status |
|------|----------|----------|--------|
| Leader opens `/leader/care/group-demo` | Follow-up row shows status label and contextual `Mark contacted` / `Mark done` buttons; no trail before first change | `app/src/app/leader/care/[groupId]/page.tsx:271-360`; `app/e2e/follow-up-lifecycle.spec.ts:14-36` | ✓ |
| Leader clicks "Mark contacted" | Status becomes Contacted; buttons become `Mark done` / `Reopen`; trail entry shows Contacted, "Leader Demo (Leader)", HK time | `setFollowUpStatus` (`app/src/lib/care/service.ts:510-546`); `follow-up-lifecycle.spec.ts:38-44` (passing) | ✓ |
| Leader clicks "Mark done" and reloads | Status Done; 2 trail entries oldest-first; both persist across reload | `follow-up-lifecycle.spec.ts:46-55` (passing) | ✓ |
| Leader clicks "Reopen" | Status Open; `contactedAt`/`completedAt` cleared; 3 trail entries with prior entries unchanged | `app/src/lib/care/service.ts:533-543`; `follow-up-lifecycle.spec.ts:57-61` (passing) | ✓ |
| Pastor opens `/pastor/care/group-demo` and repeats lifecycle | Shared follow-up moves Open → Contacted → Done → Open; trail shows "Pastor Demo (Pastor)" + time; read-only `pastor-timeline` label updates with no action testids | `app/src/app/pastor/care/[groupId]/page.tsx:34-260`; `follow-up-lifecycle.spec.ts:64-131` (passing) | ✓ |
| Pastor opens `/pastor/hub` | Same follow-up appears in `hub-timeline`, transitions Open → Contacted → Done, trail persists across reload | `app/src/app/pastor/hub/page.tsx:25-300`; `follow-up-lifecycle.spec.ts:133-185` (passing) | ✓ |
| Outcome: team knows a member was reached and by whom | Actor id/name/role + timestamp recorded per change; trail rendered in leader and pastor views; legacy rows render without a trail block | Service trail capture `service.ts:541-545`; UI trail blocks; Supabase legacy normalization `supabase.ts:113`; messages present | ✓ |

## Goal Achievement

### Observable Truths

Merged must-haves: 5 ROADMAP Success Criteria + plan frontmatter truths from all 8 plans (grouped per concern; every plan truth is represented).

| # | Truth | Status | Evidence |
|---|-------|--------|----------|
| 1 | ROADMAP SC1: Leader on `/leader/care/[groupId]` and pastor on `/pastor/care/[groupId]` can move follow-ups `open → contacted → done` and reopen `contacted`/`done → open` | ✓ VERIFIED | `service.ts` ALLOWED_NEXT (`open→contacted|done`, `contacted→done|open`, `done→open`); leader/pastor pages contextual buttons; e2e lifecycle specs 3/3 passed |
| 2 | ROADMAP SC2: Every change shows who (actor id recorded + display name/role) and when in leader and pastor views; legacy rows without a trail render gracefully | ✓ VERIFIED | `statusHistory` entries `{status,byId,byName,byRole,at}`; pages render `byName (role)` + HK time; trail block gated on `statusHistory.length > 0`; Supabase `toEvidence` defaults `[]`/null; e2e asserts entries and reload |
| 3 | ROADMAP SC3: `DemoRepo` and `SupabaseRepo` persist status, trail, `contactedAt`/`completedAt` identically under CareRepo contract with parity tests; invalid roles/groups/transitions rejected server-side | ✓ VERIFIED | `FollowUpStatusUpdate` contract; DemoRepo copies fields (`demo.ts:748-755`); Supabase patches row `status`/`completed_at` + payload fields, no `contacted_at` (`supabase.ts:263-274`); parity tests 4/4; follow-up-status 12/12 |
| 4 | ROADMAP SC4: Engine counts `contacted` as not done (`openFollowUps` includes open+contacted; any not-done past due counts toward `overdue_follow_ups`) with other thresholds/signals unchanged; CSV import accepts/validates open, contacted, done with all-or-nothing + idempotent dedupe | ✓ VERIFIED | `engine.ts:183-188,222-224` predicates only changed (thresholds untouched); engine tests 13/13; `connectors.ts:294-325` uses `FOLLOW_UP_STATUSES`; connectors tests 8/8 |
| 5 | ROADMAP SC5: Supabase migration widens `care_evidence.status` check constraint to allow `contacted`; applied only after explicit product-owner approval; no fabricated timestamps for legacy rows | ✓ VERIFIED | Draft migration `20261220000000_care_hub_contacted_status.sql`; approval recorded `approve-apply` in `01-06-SUMMARY.md`; not applied (no SQL command run); no UPDATE/INSERT/backfill in migration |
| 6 | 01-01 FOLLOW-01 adjacency: same-status transitions (`open→open`, `contacted→contacted`, `done→done`) rejected and leave stored follow-up unchanged; contacted and done distinct states | ✓ VERIFIED | `ALLOWED_NEXT` has no self-edges; `service.ts:531` throws "Invalid follow-up transition"; tests reject same-status/unknown leaving state equal (`follow-up-status.test.ts:103-121,267-279`) |
| 7 | 01-01 FOLLOW-01/03 empty: new or legacy follow-up with empty history transitions valid next steps and gains no fabricated entries/timestamps; `createFollowUp` starts `contactedAt: null`, `statusHistory: []` | ✓ VERIFIED | `service.ts:498-504`; legacy test (`follow-up-status.test.ts:193-219`) transitions missing-fields row; creation test `:174-191`; connectors set `contactedAt: null`, `statusHistory: []` |
| 8 | 01-01 FOLLOW-03 adjacency: every transition appends its own trail entry with no dedupe/merge, including repeat transitions after reopen | ✓ VERIFIED | `service.ts:541-545` appends unconditionally after transition check; full sequence test `:55-85`; code appends on any valid transition (repeat after reopen passes ALLOWED_NEXT) |
| 9 | 01-01 FOLLOW-03 encoding: entries store `byId=user.id`, `byName=user.display_name?.trim() \|\| null` (never email), `byRole=acting role`, `at=server ISO` | ✓ VERIFIED | `service.ts:543`; actor test (`follow-up-status.test.ts:151-172`) covers null display name (no `@` in stored item) and trimmed name; role test `:123-134` |
| 10 | 01-01 FOLLOW-03 ordering: `statusHistory` append-only, stored oldest-first; trail rendering oldest-first | ✓ VERIFIED | Append-only spread `service.ts:541-544`; test asserts statuses `["contacted","done","open"]` and prior two entries unchanged (`:78-84`); UI `<ol>` maps array in order |
| 11 | 01-01 FOLLOW-08 adjacency: access checks run before transition checks; non-owner leader / unshared or other-church pastor gets same `AccessError("Follow-up not found")`; other roles rejected | ✓ VERIFIED | Code order `service.ts:521-530` (access branches before `ALLOWED_NEXT`); role/owner/share/church test `:123-149`; missing id also `AccessError("Follow-up not found")` `:520` |
| 12 | 01-01 FOLLOW-08 ordering: Zod status validation → look up in church evidence → role/ownership branch → transition check → persist; failure leaves stored follow-up/trail unchanged | ✓ VERIFIED | `service.ts:517-545`; rejection tests `:103-149,233-279` assert unchanged state |
| 13 | 01-01: `setFollowUpStatus` returns `{ groupId }`; CSV follow-ups created with `contactedAt: null`, `statusHistory: []` | ✓ VERIFIED | Return `service.ts:546`; test `:56`; connectors `:318-326`; connector test `connectors.test.ts:100-114` |
| 14 | 01-02 FOLLOW-05 adjacency: CSV status trimmed; blank/omitted → `open`; exact `contacted` accepted; other values rejected `{column:'status',code:'invalid_enum'}` with no fuzzy matching | ✓ VERIFIED | `connectors.ts:294-297`; connector tests accept `contacted`, reject `waiting`, default blank to `open` (`connectors.test.ts:92-114`) |
| 15 | 01-02 FOLLOW-05 empty/ordering: header-only CSV yields zero items/errors; blank CSV returns error `empty`; valid rows emitted in source order; all-or-nothing validation; dedupe keys unchanged | ✓ VERIFIED | `parseFollowUps` loops rows (`connectors.ts:273-327`); `importConnectorCsv` checks `!csv.trim()` → `error: "empty"` and rejects before append on any `parsed.errors` (`service.ts:640,654-666`); dedupe via unchanged `sourceFor`/`normalized` keys; connector tests cover dedupe |
| 16 | 01-02 FOLLOW-06 adjacency: `open` and `contacted` both not-done and count identically in `stats.openFollowUps` and `overdue_follow_ups`; `done` excluded; contacted never treated as done | ✓ VERIFIED | `engine.ts` predicates `(e.status === "open" \|\| e.status === "contacted")` in both places; engine test `:143-171` covers all cases |
| 17 | 01-02 FOLLOW-06 empty/ordering: empty evidence gives zero open/overdue and no overdue signal; contacted future due gives no overdue signal; overdue ordering and thresholds (7/14 days) and level logic unchanged | ✓ VERIFIED | `git diff` shows only the two predicates changed in `engine.ts`; engine tests: empty steady/ok, contacted future ok `:144-146`, 8-day watch, 15-day concern, two-overdue concern count 2 |
| 18 | 01-02: CSV import accepts open/contacted/done; unknown statuses keep invalid_enum row error rendered as `Row {row}: invalid value`; 1000-row/512KB limits unchanged | ✓ VERIFIED | `connectors.ts:294-297`; `service.ts:641-642` limits unchanged; hub error rendering pre-existing untouched; connectors test `:92-114`; full suite green |
| 19 | 01-02: Hub tile `stats.openFollowUps` in `getHubPageData` counts open + contacted (not done), matching engine not-done semantics | ✓ VERIFIED | `service.ts:871-873` matches engine predicate. Caveat: counts raw `evidence` (WR-01 pre-existing demo/hosted scope issue) — see Anti-Patterns/Review Warnings and note below |
| 20 | 01-03 FOLLOW-04 idempotency: `updateFollowUp` persists the passed update idempotently; repeating the same update yields identical stored fields; repo never appends or re-timestamps history | ✓ VERIFIED | `demo.ts:748-755` assigns fields + copies array, no append; test calls `demo.updateFollowUp` twice and compares identical snapshots (`follow-up-status.test.ts:281-311`); Supabase patch overwrites payload fields with passed values |
| 21 | 01-03 FOLLOW-04 concurrency (backstop): concurrent status updates can serialize last-writer-wins without row-locking guarantee; no row locks added and no automated test proves multi-writer interleaving | ⚠️ PRESENT_BEHAVIOR_UNVERIFIED | Backstop truth (`verification: backstop` / insufficient_spec). Code reads evidence then overwrites whole `statusHistory` (`service.ts:519-545`; `supabase.ts:263-274`); no locking. Routed to Human Verification and `behavior_unverified_items`; not counted as verified |
| 22 | 01-03 FOLLOW-08 empty: missing follow-up id, non-follow-up evidence id, empty/unknown status string, and non-leader/pastor role all rejected before `updateFollowUp`, stored evidence unchanged | ✓ VERIFIED | `service.ts:517-531`; tests `follow-up-status.test.ts:233-265` (missing id, `ev-note-1`, `""`, `"waiting"`) and `:123-149` (member role); snapshots unchanged |
| 23 | 01-03 FOLLOW-08 concurrency: validation and access failures occur before `care.updateFollowUp` is called, so rejected request writes nothing | ✓ VERIFIED | All throws precede `care.updateFollowUp` (`service.ts:517-545`); rejection tests assert unchanged stored state |
| 24 | 01-03: SupabaseCareRepo legacy read mapping normalizes missing payload `contactedAt`/`statusHistory` to null/[] identical to DemoRepo defaults; existing read parity tests stay green | ✓ VERIFIED | `supabase.ts:111-113`; parity test `:228-259` (deletes payload keys, asserts null/[] and projection equality); existing leader/pastor parity tests green (4/4) |
| 25 | 01-03: Supabase write parity patches only row columns `status`/`completed_at` plus payload `status`/`contactedAt`/`completedAt`/`statusHistory` (never `contacted_at`, preserves unrelated payload keys); DemoRepo stores same fields after same sequence | ✓ VERIFIED | `supabase.ts:260-274` + `mutatePayload` merge; parity test `:261-341` asserts patch keys exactly `["completed_at","payload","status"]`, payload keeps unrelated `title`, DemoRepo fields equal |
| 26 | 01-05/01-06: Draft migration exists, drops/creates `care_evidence_status_check` allowing open/contacted/answered/done/resolved, with no UPDATE/INSERT/backfill | ✓ VERIFIED | `app/supabase/migrations/20261220000000_care_hub_contacted_status.sql` (8 lines, DDL only); no backfill statements; legacy timestamps not fabricated |
| 27 | 01-05: `REQUIRED_MIGRATIONS` lists `{version:'20261220000000', file:'20261220000000_care_hub_contacted_status.sql'}`; hosted spec includes `20261220000000` and test title says all nine; pilot docs reference the ninth migration | ✓ VERIFIED | `preflight.ts:16`; `care-hub-hosted.spec.ts:25,86`; `staging-verification.md` sections 3/8; `onboarding.md` step 2; preflight tests 7/7 green in full suite |
| 28 | 01-05/01-06: No automated task applies migration or runs `supabase db push`; migration remains draft/unapplied; blocking decision checkpoint recorded with pre-apply `pg_constraint` query and manual apply sequence | ✓ VERIFIED | Git history has no SQL apply; docs/SUMMARY record `approve-apply` and unapplied state; `01-06-SUMMARY.md` documents constraint-name query + `supabase db push` → `psql care_hub.sql` → `pilot:preflight`; actual apply is a human item (below) |
| 29 | 01-05: SQL assertions insert `contacted` follow-up `dedupe_key 'contacted-followup'` and assert unknown status `'waiting'` raises `check_violation` inside existing rollback transaction | ✓ VERIFIED | `app/supabase/tests/care_hub.sql:147-180` (reset role, insert contacted, assert count = 1, nested `check_violation` block, rollback retained). Static verification only; staging execution is a human item |
| 30 | 01-05: existing preflight test suite stays green with ninth migration entry | ✓ VERIFIED | `npm test` full suite 22 files / 143 tests passed (includes preflight 7/7) |
| 31 | 01-04/01-08: Contextual status buttons on leader page, pastor follow-ups card and hub timeline render only valid next steps in fixed order with exact labels/testids and `ActionButton` outline/sm inside `flex flex-wrap items-start gap-2` wrapper; no filled/accent/dropdown/confirm/optimistic update | ✓ VERIFIED | Leader page `:299-327`; pastor group `:190-219`; pastor hub `:236-265`; e2e asserts button text arrays `["Mark contacted","Mark done"]`, `["Mark done","Reopen"]`, `["Reopen"]` on leader + pastor group |
| 32 | 01-04/01-08: Status labels are plain text `text-compact font-medium` (no badge/colour-only); read-only `pastor-timeline` only maps status label with no buttons/trail/per-id testids; per-follow-up testids only in actionable cards; existing testids preserved | ✓ VERIFIED | Leader `:283-286`; pastor timeline `:100-102`; pastor card `:184-188`; hub `:221-224`; e2e asserts `pastor-timeline` has no `follow-up-mark-contacted-{id}` (`follow-up-lifecycle.spec.ts:109-113`); existing ids (`leader-care-timeline`, `leader-follow-up-form`, `pastor-group-care`, `pastor-follow-up-form`, `hub-page`, `hub-timeline`) untouched in diff |
| 33 | 01-04/01-08: Trail block renders only when `statusHistory` non-empty with approved markup/classes, heading "Status history", oldest-first `<ol>`, `break-words` `<li>` showing status word, actor `{byName} ({role})` via `care.staffRole`, role-only fallback for blank/missing name, name-only for missing role, omitted actor when both absent, HK time via `getFormatter().dateTime(dateStyle medium, timeStyle short)`, never email or raw id | ✓ VERIFIED | Leader page `:328-357`; pastor group `:220-249`; hub `:266-295` (identical markup); `format.dateTime(new Date(entry.at), {dateStyle:"medium",timeStyle:"short"})` with request `Asia/Hong_Kong`; e2e asserts trail entries/actor/time and zero trail before first transition |
| 34 | 01-04/01-08: Leader and pastor status actions typed `FollowUpStatus`; `setHubFollowUpStatusAction` captures `{ groupId }` from service and calls `revalidateAll(result.groupId)`; leader action calls `setFollowUpStatus` then `revalidateGroup(groupId)` | ✓ VERIFIED | `leader/care/actions.ts:89-94,149-156,228-235`; `pastor/care/actions.ts:75-83,152-159`; `revalidateAll(groupId)` covers `/pastor/care/[groupId]` and `/leader/care/[groupId]`. Note IN-02: leader revalidates caller-supplied groupId (normal UI passes correct id) |
| 35 | 01-04: Pastor surfaces show existing empty copy: `No shared follow-ups yet.` (`pastorCare.followUpsEmpty`) and `No records yet.` (`hub.timelineEmpty`) | ✓ VERIFIED | `messages/en.json` values confirmed; pages render them in empty branches untouched |
| 36 | 01-04/01-08: Loading/error/long-text: `ActionButton` disables with `aria-busy` while pending; rejected transition keeps previous status and renders inline `role="alert"` `common.formError`/`common.formErrorUnavailable`; server-rendered lists; labels fixed/clamped in flex-wrap; trail wraps with `break-words`; zero/one/many entries rendered without collapse/pagination | ✓ VERIFIED | `app/src/components/care/action-form.tsx:85-110` (disabled/aria-busy/role alert); pages server components, no optimistic updates; `break-words` on entries; `statusHistory.length > 0` gating. Open review warnings WR-04 (stale sibling alert) and WR-06 (all errors map to `invalid`) noted below |
| 37 | 01-08: New message keys (`contacted`, `markContacted`, `statusHistory` in leaderHub/pastorCare/hub; `care.staffRole.leader`/`pastor`) exist in both `en.json` and `zh-Hant.json` with English values mirrored; existing open/done/markDone/reopen keys and zh-Hant values unchanged; no em dash/spaced en dash | ✓ VERIFIED | `messages` diff shows identical key additions in both catalogs with mirrored English; `messages.test.ts` 2/2 and `copy.test.ts` 3/3 passed |
| 38 | 01-08: Leader Playwright spec proves Open → Contacted → Done → Open with actor/time trail and reload persistence; `frontend-quality.spec.ts` excludes only `[data-testid^='follow-up-trail-']` from `timelineBorders` and passes after lifecycle spec in same store | ✓ VERIFIED | `e2e/follow-up-lifecycle.spec.ts:3-62`; `frontend-quality.spec.ts:125-126`; ran `npm --prefix app run e2e -- e2e/follow-up-lifecycle.spec.ts e2e/frontend-quality.spec.ts`: 10 passed |
| 39 | 01-07: Pastor group care e2e creates unique follow-up via form, drives Open → Contacted → Done → Open in `pastor-follow-ups`, asserts trail status/`Pastor Demo (Pastor)`/formatted time, read-only `pastor-timeline` label update and no action testids, reload persistence, zero trail before first transition | ✓ VERIFIED | `e2e/follow-up-lifecycle.spec.ts:64-131`; passed in run above |
| 40 | 01-07: Pastor hub e2e drives shared follow-up through transitions in `hub-timeline` with per-follow-up testids, asserts status/trail persist across reload; unique titles per test; existing `care-hub.spec.ts` and testids remain green | ✓ VERIFIED | `e2e/follow-up-lifecycle.spec.ts:133-185`; passed in run above; `npm --prefix app run e2e -- e2e/care-hub.spec.ts`: 1 passed; `care-hub.spec.ts` unchanged in git diff |

**Score:** 39/40 truths verified (1 present, behavior-unverified)

### Deferred Items

None identified (Step 9b).

### Required Artifacts

`gsd_run query verify.artifacts` passed 32/32 across the 8 plans (01-01 8/8, 01-02 5/5, 01-03 2/2, 01-04 3/3, 01-05 6/6, 01-06 1/1, 01-07 1/1, 01-08 6/6). Unique artifacts:

| Artifact | Expected | Status | Details |
|----------|----------|--------|---------|
| `app/src/lib/care/types.ts` | `FOLLOW_UP_STATUSES`, `FollowUpStatus`, `FollowUpStatusChange`, `contactedAt`, `statusHistory` | ✓ VERIFIED | Present, exported, used across service/repos/UI |
| `app/src/lib/care/repo.ts` | `FollowUpStatusUpdate` and object `updateFollowUp` contract | ✓ VERIFIED | Present; implementations match |
| `app/src/lib/care/service.ts` | `ALLOWED_NEXT`, `setFollowUpStatus`, `createFollowUp` defaults, hub count | ✓ VERIFIED | Transition/access/trail logic complete; returns `{groupId}` |
| `app/src/lib/data/demo.ts` | `updateFollowUp` stores all four fields; seed fields; `DB_VERSION 6` | ✓ VERIFIED | `DB_VERSION = 6`; fields persisted + copied |
| `app/src/lib/data/supabase.ts` | `toEvidence` legacy defaults; `updateFollowUp` row/payload patch | ✓ VERIFIED | `contactedAt`/`statusHistory` in payload; no `contacted_at` column |
| `app/src/lib/care/connectors.ts` | `parseFollowUps` validates `FOLLOW_UP_STATUSES`; items include `contactedAt: null`, `statusHistory: []` | ✓ VERIFIED | Also trims status / blank → open |
| `app/src/lib/care/__tests__/fixtures.ts` | `followUp` builder widened with overrides | ✓ VERIFIED | Exports `followUp`; defaults null/[] |
| `app/src/lib/care/__tests__/follow-up-status.test.ts` | Service transition/access/legacy/idempotency tests on DemoRepo | ✓ VERIFIED | 12 active tests, all pass |
| `app/src/lib/care/engine.ts` | `contacted` counted as not done; thresholds untouched | ✓ VERIFIED | Diff limited to two predicates |
| `app/src/lib/care/__tests__/engine.test.ts` | Contacted overdue/stats tests | ✓ VERIFIED | 13 active tests, all pass |
| `app/src/lib/care/__tests__/connectors.test.ts` | Contacted acceptance / invalid / default open | ✓ VERIFIED | 8 active tests, all pass |
| `app/src/lib/care/__tests__/supabase-repo-parity.test.ts` | Legacy read + write parity with mocked admin | ✓ VERIFIED | 4 active tests, all pass |
| `app/src/app/leader/care/actions.ts` | FollowUpStatus actions | ✓ VERIFIED | All three actions typed; `revalidateGroup` called |
| `app/src/app/leader/care/[groupId]/page.tsx` | Leader status labels, buttons, trail, testids | ✓ VERIFIED | Markup matches UI-SPEC |
| `app/src/app/pastor/care/actions.ts` | FollowUpStatus actions + `revalidateAll(result.groupId)` | ✓ VERIFIED | Matches plan |
| `app/src/app/pastor/care/[groupId]/page.tsx` | `pastor-follow-ups` card, trail, read-only timeline label | ✓ VERIFIED | `pastor-timeline` label-only |
| `app/src/app/pastor/hub/page.tsx` | `hub-timeline` follow-up controls/trail/testids | ✓ VERIFIED | Existing blocks preserved |
| `app/messages/en.json` | New leaderHub/pastorCare/hub + `care.staffRole` keys | ✓ VERIFIED | Keys and English copy present |
| `app/messages/zh-Hant.json` | Identical key tree, mirrored values | ✓ VERIFIED | Parity test passes; D-01 mirror |
| `app/e2e/follow-up-lifecycle.spec.ts` | Leader + pastor group + hub lifecycle/trail e2e | ✓ VERIFIED | 3 active tests, all pass |
| `app/e2e/frontend-quality.spec.ts` | `timelineBorders` excludes only trail well | ✓ VERIFIED | Scoped `el.closest('[data-testid^="follow-up-trail-"]')` |
| `app/e2e/care-hub-hosted.spec.ts` | Ledger list includes `20261220000000`, title all nine | ✓ VERIFIED | Present; hosted spec skipped without staging env |
| `app/supabase/migrations/20261220000000_care_hub_contacted_status.sql` | Approval-gated constraint widening, no backfill | ✓ VERIFIED | DDL only, 8 lines |
| `app/src/lib/pilot/preflight.ts` | Ninth `REQUIRED_MIGRATIONS` entry | ✓ VERIFIED | Exact version/file match |
| `app/supabase/tests/care_hub.sql` | Contacted acceptance + unknown-status `check_violation` assertions | ✓ VERIFIED | Static block present before `rollback;` (not runnable here) |
| `app/docs/pilot/staging-verification.md` | Ninth migration steps/ledger count | ✓ VERIFIED | Sections 3/8 updated |
| `app/docs/pilot/onboarding.md` | Migration list updated to `20261220000000...` | ✓ VERIFIED | Approval note included |

### Key Link Verification

| From | To | Via | Status | Details |
|------|----|-----|--------|---------|
| `app/src/lib/care/service.ts` | `app/src/lib/care/repo.ts` | `care.updateFollowUp(followUpId, {status, contactedAt, completedAt, statusHistory})` | ✓ WIRED | Tool verified pattern |
| `app/src/lib/care/service.ts` | `app/src/lib/data/demo.ts` | `DemoRepo.updateFollowUp` stores fields + copied trail | ✓ WIRED | Tool verified |
| `app/src/lib/care/service.ts` | `app/src/lib/data/supabase.ts` | `SupabaseCareRepo.updateFollowUp` → `mutatePayload` row/payload patch | ✓ WIRED | Tool verified |
| `app/src/lib/care/connectors.ts` | `app/src/lib/care/types.ts` | `parseFollowUps` `contactedAt: null` / `statusHistory: []` | ✓ WIRED | Tool verified |
| `app/src/lib/care/engine.ts` | `app/src/lib/care/__tests__/engine.test.ts` | Contacted overdue/stats assertions | ✓ WIRED | Tool verified |
| `app/src/lib/care/connectors.ts` | `app/src/lib/care/types.ts` | Status validated via `FOLLOW_UP_STATUSES` | ✓ WIRED | Tool verified |
| `app/src/lib/care/service.ts` | `app/src/lib/care/engine.ts` | Hub `openFollowUps` mirrors engine predicate | ✓ WIRED | Tool verified |
| `app/src/lib/care/__tests__/supabase-repo-parity.test.ts` | `app/src/lib/data/supabase.ts` | `createSupabaseServiceClient` mock captures `updateFollowUp` | ✓ WIRED | Tool verified |
| `app/src/lib/care/__tests__/supabase-repo-parity.test.ts` | `app/src/lib/data/demo.ts` | Demo update parity assertion | ✓ WIRED | Tool verified |
| `app/src/lib/care/__tests__/follow-up-status.test.ts` | `app/src/lib/care/service.ts` | `setFollowUpStatus` rejection tests | ✓ WIRED | Tool verified |
| `app/src/app/pastor/care/[groupId]/page.tsx` | `app/src/app/pastor/care/actions.ts` | `setHubFollowUpStatusStateAction.bind(null, e.id, nextStatus)` | ✓ WIRED | Tool verified |
| `app/src/app/pastor/hub/page.tsx` | `app/src/app/pastor/care/actions.ts` | Same action bound on hub rows | ✓ WIRED | Tool verified |
| `app/src/app/pastor/care/actions.ts` | `app/src/lib/care/service.ts` | `setFollowUpStatus` + `revalidateAll(result.groupId)` | ✓ WIRED | Tool verified |
| `app/src/app/pastor/care/[groupId]/page.tsx` | `app/messages/en.json` | `pastorCare` keys + `care.staffRole` | ✓ WIRED | Tool verified |
| `app/src/lib/pilot/preflight.ts` | migration file | `REQUIRED_MIGRATIONS` version/file match | ✓ WIRED | Tool verified |
| `app/e2e/care-hub-hosted.spec.ts` | `app/src/lib/pilot/preflight.ts` | Hosted ledger mirrors preflight versions | ✓ WIRED (manual) | Tool reported "pattern is not a usable string" (plan declared no `pattern`); manually confirmed `"20261220000000"` at `care-hub-hosted.spec.ts:25` and `preflight.ts:16` |
| `app/supabase/migrations/20261220000000_care_hub_contacted_status.sql` | `app/src/lib/pilot/preflight.ts` | `REQUIRED_MIGRATIONS` expects ninth migration | ✓ WIRED (manual) | Tool reported no usable pattern (plan omitted `pattern`); manually confirmed file name/version match at `preflight.ts:16` |
| `app/e2e/follow-up-lifecycle.spec.ts` | `app/src/app/pastor/care/[groupId]/page.tsx` | `pastor-follow-ups`, per-id testids, read-only timeline | ✓ WIRED | Tool verified |
| `app/e2e/follow-up-lifecycle.spec.ts` | `app/src/app/pastor/hub/page.tsx` | `hub-timeline` testids/actions | ✓ WIRED | Tool verified |
| `app/e2e/follow-up-lifecycle.spec.ts` | `app/src/app/pastor/care/actions.ts` | Server action exercised via clicks | ✓ WIRED | Tool verified |
| `app/src/app/leader/care/[groupId]/page.tsx` | `app/src/app/leader/care/actions.ts` | `setFollowUpStatusStateAction` bind | ✓ WIRED | Tool verified |
| `app/src/app/leader/care/actions.ts` | `app/src/lib/care/service.ts` | `setFollowUpStatus(followUpId, status, user, repo)` | ✓ WIRED | Tool verified |
| `app/src/app/leader/care/[groupId]/page.tsx` | `app/messages/en.json` | `leaderHub` keys + `care.staffRole` | ✓ WIRED | Tool verified |
| `app/e2e/follow-up-lifecycle.spec.ts` | `app/src/app/leader/care/[groupId]/page.tsx` | Leader testids (`follow-up-mark-contacted-…`) | ✓ WIRED | Tool verified |
| `app/e2e/frontend-quality.spec.ts` | `app/src/app/leader/care/[groupId]/page.tsx` | `timelineBorders` excludes `follow-up-trail-*` | ✓ WIRED | Tool verified |

### Data-Flow Trace (Level 4)

| Artifact | Data Variable | Source | Produces Real Data | Status |
|----------|---------------|--------|--------------------|--------|
| Leader/pastor follow-up trail (`leader/care/[groupId]`, `pastor/care/[groupId]`, `pastor/hub`) | `e.statusHistory` / `e.contactedAt` | `setFollowUpStatus` → `care.updateFollowUp` → DemoRepo JSON store / Supabase `care_evidence.payload`; read via `listGroupEvidence(listChurchEvidence)`/`toEvidence` | Yes — e2e transitions persist across reload; parity tests pin Supabase payload mapping | ✓ FLOWING |
| Hub `stats.openFollowUps` tile | `stats.openFollowUps` | `getHubPageData` → `care.listChurchEvidence` → filter open/contacted | Yes (real stored evidence) — caveat WR-01: raw evidence includes demo-private follow-ups while hosted RPC returns shared-only | ✓ FLOWING (scope caveat) |
| Engine `openFollowUps`/`overdue_follow_ups` | `analysis.stats`/signals | `analyzeCare(evidence)` over repo evidence | Yes — engine tests + real repo calls | ✓ FLOWING |
| Follow-up CSV import items | `parseFollowUps` → `importConnectorCsv` → `appendEvidence` | Uploaded CSV rows → dedupe/merge → repo | Yes — connectors tests parse accepted rows; appends real items | ✓ FLOWING |

### Behavioral Spot-Checks

| Behavior | Command | Result | Status |
|----------|---------|--------|--------|
| Full Vitest suite (22 files / 143 tests; includes follow-up-status 12, parity 4, engine 13, connectors 8, preflight 7, messages/copy 5) | `npm --prefix app run test` | 22 files passed, 143 tests passed | ✓ PASS |
| TypeScript typecheck | `npm --prefix app run typecheck` | exit 0, no diagnostics | ✓ PASS |
| ESLint | `npm --prefix app run lint` | exit 0, no errors | ✓ PASS |
| Playwright lifecycle e2e + frontend-quality (trail-present state) | `npm --prefix app run e2e -- e2e/follow-up-lifecycle.spec.ts e2e/frontend-quality.spec.ts` | 10 passed (3 lifecycle + 7 quality), build succeeded | ✓ PASS |
| Playwright existing care-hub spec (data-testids preserved) | `npm --prefix app run e2e -- e2e/care-hub.spec.ts` | 1 passed | ✓ PASS |
| Production build | `next build` (via Playwright webServer) | Build succeeded, server served tests | ✓ PASS |

**Spot-check notes:** Full suite was run once; targeted Vitest files were also enumerated via verbose reporter for test-quality counts (49 tests across 7 linked files). Step 7b runs did not modify repository state beyond ephemeral test files in `os.tmpdir()`.

### Probe Execution

No probes declared in PLAN/SUMMARY files and no `scripts/*/tests/probe-*.sh` files exist in the repository → probes not applicable.

| Probe | Command | Result | Status |
|-------|---------|--------|--------|
| (none) | — | No probe declarations or conventional probe scripts found | N/A |

### Decision Coverage

`gsd_run query check.decision-coverage-verify` → `skipped: false`, `blocking: false`, `total: 3`, `honored: 3`, `not_honored: []` — "All trackable CONTEXT.md decisions are honored by shipped artifacts." (D-01 contextual buttons/keys, D-02 full trail on all three surfaces, D-03 reopen clears timestamps and CSV keeps no fabricated timestamps.)

### Test Quality Audit

| Test File | Linked Req | Active | Skipped | Circular | Assertion Level | Verdict |
|-----------|-----------|--------|---------|----------|-----------------|---------|
| `app/src/lib/care/__tests__/follow-up-status.test.ts` | FOLLOW-01, FOLLOW-02, FOLLOW-03, FOLLOW-08 | 12 | 0 | No | Behavioral / Value | PASS |
| `app/src/lib/care/__tests__/supabase-repo-parity.test.ts` | FOLLOW-03, FOLLOW-04 | 4 | 0 | No (independent fixtures + stateful mock; expected values hand-written) | Value / Behavioral | PASS |
| `app/src/lib/care/__tests__/engine.test.ts` | FOLLOW-06 | 13 | 0 | No | Value / Behavioral | PASS |
| `app/src/lib/care/__tests__/connectors.test.ts` | FOLLOW-05 | 8 | 0 | No | Value | PASS |
| `app/src/lib/pilot/__tests__/preflight.test.ts` | FOLLOW-07 | 7 | 0 | No | Value | PASS |
| `app/src/__tests__/messages.test.ts` + `copy.test.ts` | FOLLOW-03 / i18n | 5 | 0 | No | Value / policy sweep | PASS |
| `app/e2e/follow-up-lifecycle.spec.ts` | FOLLOW-01, FOLLOW-02, FOLLOW-03, FOLLOW-04 | 3 | 0 | No | Behavioral (multi-step browser) | PASS |
| `app/e2e/care-hub.spec.ts` | regression (existing testids) | 1 | 0 | No | Behavioral | PASS |

**Disabled tests on requirements:** 0 → no blocker.
**Circular patterns detected:** 0 (no test writes generated expected fixtures; SQL/parity expectations are hand-written).
**Insufficient assertions:** 0 → no warning.

### Requirements Coverage

| Requirement | Source Plan | Description | Status | Evidence |
|-------------|-------------|-------------|--------|----------|
| FOLLOW-01 | 01-01, 01-04, 01-07, 01-08 | Leader moves group follow-up `open → contacted → done`; pastor does same for shared follow-ups | ✓ SATISFIED | Service transitions, leader/pastor group care + hub UI controls, e2e leader/pastor/hub lifecycle tests passing |
| FOLLOW-02 | 01-01, 01-04, 01-07, 01-08 | Reopen `contacted`/`done` → `open` (preserving current reopen behavior) | ✓ SATISFIED | `ALLOWED_NEXT` contacted/done → open; timestamps cleared; e2e reopen assertions on leader and pastor group; service tests |
| FOLLOW-03 | 01-01, 01-03, 01-04, 01-07, 01-08 | Every change records actor id + display name/role + timestamp; trail shown in leader and pastor views | ✓ SATISFIED | `statusHistory` entries with byId/byName/byRole/at; trail markup on leader, pastor group card, hub timeline; messages tests; e2e trail/actor/time assertions |
| FOLLOW-04 | 01-03, 01-07 | DemoRepo and SupabaseRepo persist status/trail/contactedAt/completedAt under same CareRepo contract with parity tests; legacy rows render gracefully | ✓ SATISFIED | Shared `FollowUpStatusUpdate`, both repo mappings, parity 4/4 incl legacy read + write; hosted real-DB apply remains human verification (backstop concurrency item tracked separately) |
| FOLLOW-05 | 01-02 | CSV import accepts/validates `open`, `contacted`, `done`; all-or-nothing; idempotent dedupe | ✓ SATISFIED | `FOLLOW_UP_STATUSES` validation in `parseFollowUps`; connectors tests for contacted, invalid, default open, dedupe; import flow rejects on any error before append |
| FOLLOW-06 | 01-02 | Engine counts `contacted` as not-done: `openFollowUps` includes open+contacted; past-due not-done counts `overdue_follow_ups`; other thresholds/signals unchanged | ✓ SATISFIED | Engine predicate diff only; engine tests 13/13; hub tile mirrors predicate. Note open code-review warnings WR-01/WR-02 (pre-existing demo/hosted pastor-scope privacy parity) below |
| FOLLOW-07 | 01-05, 01-06 | Migration widens `care_evidence.status` check constraint to include `contacted`; explicit approval before applying; no fabricated timestamps | ? NEEDS HUMAN | Draft migration + ledger sync + SQL assertions + approval record (`approve-apply`) in place; actual staging/hosted apply and hosted write verification require a credentialed operator (see Human Verification #1) |
| FOLLOW-08 | 01-01, 01-03 | `setFollowUpStatus` enforces access rules and valid transitions server-side, rejecting invalid requests | ✓ SATISFIED | Role/ownership/share/church checks before transition check; Zod enum + `ALLOWED_NEXT`; rejection tests leave stored state unchanged |

**Cross-reference:** all 8 phase requirement IDs (FOLLOW-01..FOLLOW-08) appear in plan `requirements:` fields (01-01: 01/02/03/08; 01-02: 05/06; 01-03: 03/04/08; 01-04: 01/02/03; 01-05: 07; 01-06: 07; 01-07: 01/02/03/04; 01-08: 01/02/03). REQUIREMENTS.md maps FOLLOW-01..08 to Phase 1; no orphaned IDs for Phase 1.

### Anti-Patterns Found

Debt-marker scan (TBD/FIXME/XXX/TODO/HACK/PLACEHOLDER) across all 27 changed `app/` files: **0 matches**. No empty-implementation stubs, no hardcoded empty props flowing to render, no console.log-only implementations found in changed files.

Open code-review warnings from `01-REVIEW.md` (disposition still `open` in `01-REVIEW-DISPOSITION.md`):

| File | Line | Pattern | Severity | Impact |
|------|------|---------|----------|--------|
| `app/src/lib/care/service.ts` | 871-873 | WR-01: pastor hub `stats.openFollowUps` counts raw `evidence` (includes demo-private unshared follow-ups) while hosted `evidence_for_pastor` returns shared-only; privacy projection bypass / demo-hosted divergence | ⚠️ Warning | Pre-existing raw-evidence scope (the phase only widened the predicate from `open` to `open \|\| contacted`); does not fail the FOLLOW-06 must-have truth (still counts open+contacted, not done) but should be derived from projected `timeline` to satisfy the project privacy invariant. Open review finding |
| `app/src/lib/care/engine.ts` | 183-188, 222-224 | WR-02: pastor-scope `analyzeCare` counts unshared demo follow-ups; hosted RPC excludes unshared follow-ups | ⚠️ Warning | Pre-existing scope divergence; the contacted semantic itself is correct. Open review finding |
| `app/src/lib/care/service.ts` | 519-545 | WR-03: non-atomic read-modify-write can lose a trail entry under concurrent writers (no row lock / optimistic guard) | ⚠️ Warning (backstop) | Explicitly declared `verification: backstop` truth in 01-03; routed to Human Verification #2; not a silent pass |
| `app/src/app/leader/care/[groupId]/page.tsx` (+ pastor pages) | 299-327 (191-219, 237-265) | WR-04: stale action error can survive a sibling status transition (unkeyed `ActionButton` slots) | ⚠️ Warning | UI defect on error-then-success path; not covered by must-have truth/UI-SPEC? No overflow; open review finding |
| same pages | toggle button unmount | WR-05: status transition drops keyboard focus and is not announced | ⚠️ Warning | Accessibility gap; open review finding, surfaced in Human Verification #3 |
| `app/src/app/leader/care/actions.ts`, `pastor/care/actions.ts` | 228-235, 152-159 | WR-06: all status action failures collapse to `error: "invalid"` → misleading "check the fields" copy; `formErrorUnavailable` never renders | ⚠️ Warning | Copy/error-path quality; truth #36 allows `common.formError` or `common.formErrorUnavailable`, so not a must-have failure; open review finding |
| `app/messages/zh-Hant.json` | 644-646, 710-712, 827-829, 471-474 | WR-07: new keys mirror English in zh-Hant (half-translated rows) | ⚠️ Warning | Matches decision D-01 ("English text mirrored") and QUAL-01 contract; localization quality flagged for later translation (v2 QUAL-07); open review finding |

Info-only findings IN-01 (duplicated trail markup), IN-02 (leader action revalidates caller groupId; normal UI passes correct value), IN-03 (trail key collision if same status same millisecond), IN-04 (migration `drop constraint if exists` fail-open masked by documented pre-apply `pg_constraint` check + flagged assumption) — all recorded in `01-REVIEW.md`, none break a phase must-have.

**WR-01/WR-02 must-have assessment:** both sit on lines this phase touched but describe pre-existing demo/hosted read-scope divergence unrelated to the lifecycle persistence contract (FOLLOW-04) and to the `contacted` not-done predicate (FOLLOW-06). They remain WARNINGs for the privacy-projection invariant, not blocking FAILED truths; follow-up work should derive stats from projected `timeline` and filter `shareWithPastor` for pastor-scope analysis.

### Gaps Summary

No blocking gaps: all 32 plan artifacts pass, 23/25 key links verified by tool + 2 manually confirmed wired (plans omitted `pattern` strings; literal version/file values exist in both linked files), 39/40 truths verified, full Vitest/typecheck/lint/build/Playwright checks green, and the human-gate migration remains unapplied with the `approve-apply` decision recorded.

One truth is present-and-wired but behavior-unverified (FOLLOW-04 concurrency backstop, explicitly declared in 01-03). The remaining FOLLOW-07 apply/hosted verification and the UI review limitations are human verification items, so the phase verdict is `human_needed` rather than `passed`. Open code-review warnings (notably WR-01/WR-02 privacy projection parity, WR-03 non-atomic updates, WR-04..07 UI/a11y/copy/i18n) are reported and non-blocking for the phase contract.

### Human Verification Required

1. **FOLLOW-07 migration apply + hosted contacted write**
   - **Test:** Confirm the recorded product-owner approval (`approve-apply` in `01-06-SUMMARY.md`), run the `pg_constraint` check on staging, apply `app/supabase/migrations/20261220000000_care_hub_contacted_status.sql` out-of-band, run `psql "$STAGING_SUPABASE_URL" -f app/supabase/tests/care_hub.sql`, verify a hosted follow-up with status `contacted` saves, and re-run `npm run pilot:preflight`.
   - **Expected:** Constraint allows `contacted` alongside open/answered/done/resolved; SQL assertions pass (incl. `contacted-followup` acceptance and `unknown-status-followup` `check_violation`); hosted write succeeds; preflight reports migration `20261220000000` PASS.
   - **Why human:** Database migration requires explicit human approval and Supabase CLI/staging credentials not present in this environment.

2. **FOLLOW-04 concurrency backstop (multi-writer)**
   - **Test:** Issue two concurrent status updates to the same follow-up against the real Supabase runtime / decide acceptance of last-writer-wins.
   - **Expected:** Decide whether lost-trail on concurrent writes is acceptable; currently the second write can discard the first actor's trail entry (no row lock or optimistic concurrency guard).
   - **Why human:** Explicit `verification: backstop` truth; no row locks added and no automated test proves multi-writer interleaving.

3. **UI keyboard/error/localization/visual states**
   - **Test:** In a browser, use keyboard-only navigation to transition follow-ups on leader/pastor pages and hub, simulate a failed transition, check zh-Hant rendering, and inspect the bordered trail well at narrow widths.
   - **Expected:** Status feedback is perceivable (focus/announcement), failed alert appears only under the failed button and does not persist after a successful sibling transition, zh-Hant labels are acceptable (currently English-mirrored per D-01), and trail wraps without overflow.
   - **Why human:** UI-REVIEW was code-only without screenshots/dev server; WR-04..WR-07 are visual/accessibility/localization judgments; e2e covers happy paths only.

---

_Verified: 2026-12-20T12:22:43Z_
_Verifier: the agent (gsd-verifier)_
