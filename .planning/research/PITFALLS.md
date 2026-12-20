# Pitfalls Research

**Domain:** Leading Well care hub additions (follow-up lifecycle, weekly leader digest, pastor triage)
**Researched:** 2026-12-20
**Confidence:** HIGH (specific to this codebase)

## Critical Pitfalls

### Pitfall 1: Follow-up status split-brain across types, DB constraint, repos, and CSV import

**What goes wrong:**
`FollowUpStatus` is `"open" | "done"` (`types.ts`), but `care_evidence.status` has a table-wide check `in ('open','answered','done','resolved')` that does **not** include `contacted`. Adding `contacted` only in TypeScript produces a Supabase write failure; adding it only in the DB leaves Zod/actions/UI rejecting it. Meanwhile:
- `setFollowUpStatus` only accepts `"open" | "done"` and calls `care.updateFollowUp(id, status, completedAt)` with no actor/timestamp.
- `parseFollowUps` CSV connector hard-codes `status !== "open" && status !== "done"` as `invalid_enum`, and imported `done` rows set `completedAt: null`.
- `DemoRepo.updateFollowUp` mutates `status`/`completedAt` and `save()`s; `SupabaseRepo.updateFollowUp` calls `mutatePayload` patching `status`, `completed_at`, payload.
- Existing done/open rows have no history.

**Warning signs:** Typecheck passes but Supabase rejects writes on `contacted`; e2e passes in demo mode but hosted fails; CSV import of a contacted status errors; `supabase-repo-parity` needs special cases; `completedAt` null on done imported rows.

**Prevention strategy:**
- Treat the DB check change as one migration (needs human approval): `alter table care_evidence drop constraint ...` / recreate check including `'contacted'` (verify actual constraint name first; table-level check created inline is auto-named like `care_evidence_status_check`).
- Update `FollowUpStatus`, Zod schemas/action parameter unions, `CareRepo.updateFollowUp` signature, `DemoRepo`, `SupabaseRepo` (`toCareRow`/`toEvidence`/`mutatePayload` for `statusHistory`, `contactedAt`), and CSV connector allowed statuses + sample docs in the same phase.
- Decide legacy behavior: missing `statusHistory` defaults to `[]`; done rows keep `completedAt` (may be null for imports — display "done" without time or backfill only where derivable; do not fabricate timestamps).
- Extend `supabase-repo-parity.test.ts` for each transition and history persistence. If any DB change stalls on approval, fall back plan is to ship digest/triage on existing statuses first — raise that explicitly rather than sneaking storage into payload.

**Phase to address:** Phase 1 (follow-up lifecycle) — blocks everything else.

### Pitfall 2: Privacy leak through digest copy text or triage reasons

**What goes wrong:**
It is tempting to build the digest/triage directly from raw `Evidence` (e.g., to include member names or notes) or to include more detail in the copyable plain text. The care hub has strict tiers: unshared anonymous crisis check-ins/prayers must appear only as redacted flags (no name, body, themes, scores) via `projectForViewer`; members never see crisis prayers; cohort suppression (`MIN_COHORT = 3`) hides small-group aggregates. Extra risks:
- `follow_up.subject` and `care_note.subject` are stored unscrubbed (existing PII debt); copying names into WhatsApp text can spread them more widely.
- A digest card on `/leader` or a triage row on `/pastor/care` that uses `data.groups[].analysis.summary`/themes must not leak info that `projectForViewer` hides (e.g., naming members from a redacted crisis check-in).
- Triage reasons mentioning "1 crisis flag from an unshared member" is acceptable only at the aggregate level already exposed by `analysis.stats.crisisFlags`; never include note text/themes of redacted rows.

**Warning signs:** Digest/triage code reading `evidence` directly instead of `visibleTimeline`/`visibleFollowUps`; tests only using shared check-ins; copy text containing free-text member notes; redacted rows contributing names/themes; new reason string composed from raw note.

**Prevention strategy:**
- Make `digest.ts` and `triage.ts` accept projected types (`ProjectedEvidence`, `PastorGroupSummary`) and analysis stats only; never raw `CheckinEvidence`/`PrayerEvidence`.
- Copy text = action items (follow-up title/subject only as currently shown to leaders, statuses, due dates, counts, links) — no member note bodies or prayer text unless already visible and explicitly needed. Keep it minimal.
- Add privacy tests: build a group with unshared anonymous crisis check-in + shared items; assert digest/triage output and formatted text contain no member name/note/themes of the redacted row; assert `projectForViewer` still redacts.
- Keep `projectForViewer` as the only visibility code path; don't add a "digest viewer" role.
- Mention in UI that copied summary is for staff sharing; no member-identifying notes are included beyond what leaders already see.

**Phase to address:** Phase 2 (digest) and Phase 3 (triage), with regression tests in both.

### Pitfall 3: Silent change to deterministic early-warning semantics

**What goes wrong:**
`analyzeCare` currently defines overdue follow-ups as `kind === "follow_up" && status === "open" && dueAt < now`, and counts `openFollowUps` as `status === "open"`. Adding `contacted` without deciding semantics means:
- A follow-up marked `contacted` vanishes from open/overdue counts while still not done → leaders/pastors lose sight of it, or
- Overdue signal ignores contacted-past-due items → false "ok" groups.
Also easy to accidentally break thresholds/levels (`FOLLOWUP_CONCERN_DAYS`, `FOLLOWUP_WARN_DAYS`, 14/28-day windows, `MIN_COHORT = 3`) or let triage ranking drift from `analysis.severity`.

**Warning signs:** Engine tests only cover `done`, not `contacted`; triage order inconsistent with badges; `openFollowUps` stat contradicts visible list; `polishAnalysis`/AI appearing in triage path; test fixtures using old union.

**Prevention strategy:**
- Define once: *not done* = `status === "open" || status === "contacted"` for `openFollowUps` and `overdue_follow_ups` (recommended; a contacted follow-up past due still needs closure). Update `engine.ts` predicates and add explicit tests: contacted not-due is not overdue, contacted past-due is overdue (level follows existing thresholds), done ignored.
- Keep severity/thresholds untouched; triage consumes `analysis.severity`/signals and orders only.
- Keep any wording polish out of triage reason codes and digest; reason strings are localized templates from deterministic signal/status codes.
- Add tests for ranking tie-breakers and stale/overdue reasons so the queue is reproducible.

**Phase to address:** Phase 1 (predicate + tests), Phase 3 (triage ordering tests).

## Technical Debt Patterns

| Shortcut | Immediate Benefit | Long-term Cost | When to Pay It |
|----------|-------------------|----------------|----------------|
| Store `statusHistory` in `care_evidence.payload` JSON instead of a separate table/column | No new tables/RLS; `mutatePayload` already handles JSON patch | History not queryable across rows; must cap size/sanitize | Fine for v1; revisit if analytics/audit reporting needs it |
| Snapshot actor **name** at transition time (`byName`) | History readable after staff rename/removal | If user changes display name, old entries show old name (actually desirable for audit) | Keep; store `byId` too |
| Reuse `pilot/scorecard.ts` HK week helpers by importing | No duplicate week math | Pilot module coupling to care | Acceptable for v1; lift to shared `time.ts` only if a second consumer appears |
| Only current-week digest (no week picker) | Small UI + query | Users can't view last week | Wait for user ask |
| Digest text assembled from localized labels passed into pure formatter | Testable in both locales | More parameters than hardcoded strings | Keep; avoids i18n runtime in lib |
| No owner/assignment on follow-ups | Avoids migration + permissions | Triage can't say "assigned to X" / no workload balancing | v2 if pilots ask |

## Integration Gotchas

- **Supabase column mapping:** `toCareRow` writes `status`/`completed_at`; `toEvidence` overlays `row.status`/`row.completed_at` onto payload. New history/contacted fields must be included in `payload` (and read back), or `toCareRow`/`toEvidence` will lose them; `evidence_for_leader` / `evidence_for_pastor` return payload as-is (except redaction branches for checkin/prayer), so follow-up payload fields flow through.
- **Two action files:** leader status actions live in `app/src/app/leader/care/actions.ts`; pastor status/hub actions in `app/src/app/pastor/care/actions.ts` (both call `setFollowUpStatus`). Both need the new statuses and must revalidate **both** leader and pastor routes (`/leader`, `/leader/care/[groupId]`, `/pastor/care`, `/pastor/care/[groupId]`, `/pastor/hub`) or one view goes stale.
- **CSV connector contract:** `FOLLOW_UPS_COLUMNS` documents `status` example `open`; parser rejects anything not `open|done` (`invalid_enum`). Extend allowed values and tests, else imported contacted follow-ups fail and the import is all-or-nothing.
- **`getPastorCareOverview` double-load:** it fetches `care.listChurchEvidence` once, then calls `listGroupEvidence` per group. In Supabase mode for pastor, `listGroupEvidence` calls `evidence_for_pastor(p_church_id)` (whole church) and filters client-side → O(groups × rows) RPC data. Triage must not add a third pass; refactor to group the single church fetch by `groupId`.
- **Demo store races:** `DemoRepo` loads the whole JSON file and `save()`s on each mutation; concurrent mutations can lose updates. E2E/tests should not fire parallel status updates against demo store.
- **`requirePastor` / `accessibleGroup` / `ownedGroup`:** keep authorization in service, not UI. A pastor may only change follow-ups with `shareWithPastor` in their church; a leader only own-group follow-ups — existing `setFollowUpStatus` logic, preserve it.
- **`MIN_COHORT = 3`:** analysis/themes hide small cohorts; digest/triage reasons must not back-calculate suppressed aggregates.

## Performance Traps

| Trap | Symptoms | Prevention | When It Breaks |
|------|----------|------------|----------------|
| Per-group church evidence RPC calls in `getPastorCareOverview` | Slow `/pastor/care` as groups/evidence grow | Group one `listChurchEvidence` result by `groupId`; skip per-group `listGroupEvidence` for pastor overview | Already visible with several groups in hosted mode |
| Sequential `polishAnalysis` AI calls per group | Triage/overview latency grows linearly with groups | Don't add AI to triage; leave existing polish (optional future `Promise.all`) | Many groups + AI enabled |
| Recomputing digest per group via full `getLeaderGroupCare` in a loop | Multiple evidence fetches and analyses for `/leader` | Compute from `getLeaderGroupSnapshots` + one projected timeline per group; or a dedicated single-pass service function | Leaders with several groups |
| Copy text built from huge timeline | Clipboard payload large/unreadable | Digest includes action items only, capped list (e.g., top N per group) | Many open items |
| History array unbounded growth | Payload bloat per follow-up | Cap or accept (status changes are rare: open→contacted→done) | Pathological toggling |

## Security Mistakes

- **Trusting client-sent status/actor:** server action must take status from bound/form args but derive actor from `requireUser` (`user.id`, `displayNameOf(user)`), never from form fields.
- **Missing access check on new transitions:** don't implement UI-only checks; keep `setFollowUpStatus` service checks (pastor same church + `shareWithPastor`; leader group ownership).
- **Leaking raw evidence via copy/digest:** see Pitfall 2.
- **New RPCs/policies:** avoid adding any unless unavoidable; widening a CHECK constraint does not open read access, but migration requires approval and RLS review.
- **CSV/status input validation:** validate with Zod/union, cap history/name lengths (`displayNameOf` may be email — consider using display name or generic role label if email would leak staff email into UI/copy. `displayNameOf` falls back to `user.email` in `service.ts`; showing staff email to leaders/pastors is likely acceptable internally but flag it—prefer display name or "Leader"/"Pastor" fallback in history to avoid exposing emails in copied text).

## UX Pitfalls

- **Week confusion:** "this week" must be Hong Kong Monday–Sunday (`Asia/Hong_Kong`, fixed UTC+8); using server UTC or rolling 7 days contradicts the scorecard week and confuses leaders on Monday morning.
- **Copy button silent failure:** `navigator.clipboard` unavailable on non-HTTPS or denied permission. Provide fallback selection/`execCommand("copy")` + visible confirmation (`aria-live`), and don't hide the text if copy fails (e.g., `<details>` fallback or selectable textarea).
- **Status wording:** choose natural zh-Hant labels (e.g., `open` = 待跟進, `contacted` = 已聯絡, `done` = 已完成) and use consistently across leader/pastor/digest/triage; parity test requires identical key trees.
- **Ambiguous reason lines:** one-line triage reason must say *what* and *why rank* briefly ("Crisis flag · 2 days since check-in" vs vague "Needs attention"); keep deterministic and testable.
- **Empty states:** no groups, no open follow-ups, all caught up ("No follow-ups need attention this week") — both locales.
- **Overdue vs contacted clarity:** show a contacted-but-overdue follow-up as still needing closure, not done.
- **Touch targets/accessible labels:** keep `min-h-11` patterns used in `ActionForm`; status buttons need discernible labels per follow-up (`aria-label` including follow-up title).

## "Looks Done But Isn't" Checklist

- [ ] `contacted` persists in DemoRepo **and** SupabaseRepo with actor + timestamp (parity test passes).
- [ ] Migration approved and applied (or hosted path explicitly gated); TypeScript/DB check agree.
- [ ] Leader **and** pastor status actions work and revalidate all relevant routes (including `/leader` digest).
- [ ] Reopening/edge transitions (done→open, contacted→open) behave and append history.
- [ ] CSV follow-up import accepts/validates new status values and import remains all-or-nothing.
- [ ] Engine counts overdue/open correctly for contacted; existing engine tests updated + new ones added.
- [ ] Digest and triage tests prove no unshared/redacted details leak; cohort suppression intact.
- [ ] Digest week boundary uses HK Monday 00:00; no rolling-server-UTC off-by-one.
- [ ] Copy button works with clipboard API and fallback; confirmation announced to screen readers.
- [ ] All new strings in `en.json` **and** `zh-Hant.json` (messages parity test green).
- [ ] Existing `data-testid`s preserved; new e2e steps for lifecycle, digest, triage.
- [ ] `npm test`, `npm run typecheck`, `npm run lint`, `npm run build`, `npm run e2e` pass from `app/`.

## Recovery Strategies

- **Migration rejected/unavailable:** keep `open`/`done` lifecycle and ship digest/triage in a reduced form? Only if product approves; otherwise block Phase 1 and escalate rather than encoding `contacted` in payload while column says `open` (split-brain). The safe fallback is statuses stay `open|done` with actor/timestamp history, and revisit `contacted` once migration approved.
- **Triage performance regression:** revert to grouped single fetch from church evidence; cache per-request `analyzeCare` results in local map (never cross-request cache of sensitive evidence).
- **Copy API broken on a browser:** fallback textarea + select; show the digest text in a `<details>` block so users can copy manually.
- **Privacy test failure:** stop and fix projection/builder boundary before shipping UI; never weaken redaction to make digest "more useful".

## Pitfall-to-Phase Mapping

| Pitfall | Prevention phase | Verification |
|---------|------------------|--------------|
| Status split-brain / migration / parity / CSV | Phase 1 | Migration approved + parity tests + connectors tests + e2e |
| Deterministic engine semantics for `contacted` | Phase 1 | `engine.test.ts` updated cases |
| Privacy leaks in digest/triage | Phase 2 & 3 | `digest.test.ts`, `triage.test.ts`, privacy tests |
| HK week boundary + copy fallback + i18n | Phase 2 | Unit tests for week window/text; messages parity; manual/e2e copy |
| Triage ranking determinism + N+1 overview load | Phase 3 | `triage.test.ts`; single church-evidence fetch in `getPastorCareOverview`; e2e |
| Revalidation/stale views across roles | Phase 1–3 | e2e status change reflected on both leader & pastor views |

## Sources

- `app/src/lib/care/types.ts`, `service.ts`, `engine.ts`, `privacy.ts`, `connectors.ts`, `repo.ts`.
- `app/src/lib/data/demo.ts`, `supabase.ts`.
- `app/supabase/migrations/20261218010000_care_hub.sql`, `20261218010100_care_hub_rls.sql`.
- `app/src/app/leader/care/actions.ts`, `app/src/app/pastor/care/actions.ts`.
- `app/src/lib/care/__tests__/engine.test.ts`, `privacy.test.ts`, `connectors.test.ts`, `supabase-repo-parity.test.ts`.
- `app/src/lib/pilot/scorecard.ts` — HK week helpers.
- `.planning/codebase/CONCERNS.md` — PII scrub gaps, demo store races, hosted test lane gaps.
