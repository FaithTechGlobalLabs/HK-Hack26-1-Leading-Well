# Feature Research

**Domain:** Church care hub for small-group leaders and pastors (Hong Kong context)
**Researched:** 2026-12-20
**Confidence:** HIGH for v1 scope (locked by `PROJECT.md` + user answers) / MEDIUM for competitor comparisons (vendor docs and marketing pages)

## Feature Landscape

### Table Stakes (Users Expect These)

| Feature | What "done" looks like in Leading Well | Complexity | Notes |
|---------|----------------------------------------|-----------|-------|
| Follow-up status lifecycle | A follow-up moves `open → contacted → done` (and can be reopened), with each change recording **who** changed it and **when**. Visible on `/leader/care/[groupId]` and `/pastor/care/[groupId]` follow-up lists. | MEDIUM | Today `FollowUpStatus` is only `open \| done` (`types.ts`) and `setFollowUpStatus` only stamps `completedAt`. DB `care_evidence.status` check allows `open, answered, done, resolved` — `contacted` needs a migration. Actor/timestamp not stored today. |
| Weekly leader digest | An in-app weekly action list at `/leader` for the leader's group(s): what needs attention this week (open/contacted & overdue follow-ups, support requests, low pulse/trend signals, shared prayer items per privacy rules), plus a **copyable plain-text summary** ready to paste into WhatsApp/group chat. | MEDIUM | User chose in-app + copyable summary only. No delivery/reminders. Week = Hong Kong Monday 00:00 → next Monday (align with `scorecard.ts`). |
| Pastor ranked attention queue | On `/pastor/care`, a single ranked queue of **groups and open/contacted follow-ups** ordered by urgency, each row with **one-line reason** (e.g., crisis flag, open support request, overdue follow-up) and link to the group page. | MEDIUM | Today the overview sorts groups by severity then name (`getPastorCareOverview`), and follow-ups only appear inside group pages / hub stats. Ranking must be deterministic, not AI. |
| Status visibility everywhere | Follow-up state shown consistently in leader group timeline, pastor group page, hub stats, and count tiles; `contacted` has distinct label/colour in `en` and `zh-Hant`. | LOW | Reuse `SeverityBadge` style / existing `care` message namespace; key parity test enforces both locales. |

### Differentiators (Competitive Advantage)

| Feature | Why it matters for HK small-group leaders & pastors | Complexity |
|---------|-----------------------------------------------------|-----------|
| WhatsApp-ready copyable digest | HK church leaders coordinate in WhatsApp; a short bilingual plain-text block (group, items to act on, links/paths) they can paste beats an email they don't read. No notification integration required. | LOW–MEDIUM |
| Actor + timestamp trail on follow-ups | Lets a pastor and leader team see who reached out and when, especially useful across volunteer turnover and for the 48h contact pilot metric. | LOW (given migration) |
| Deterministic, explainable triage | Each attention item shows a one-line reason derived from existing signals (`crisis`, `support_request`, `overdue_follow_ups`, `low_trend`, `attendance_drop`, `contact_request`, `leader_capacity`), so pastors trust the order and it works offline. | LOW–MEDIUM |
| Privacy-first digest/triage | All content passes `projectForViewer`; unshared anonymous crisis check-ins stay redacted (flag only), cohort suppression (`MIN_COHORT = 3`) respected. | LOW (by construction) |
| 48-hour contact scorecard hook | Status activity (`contacted`/`done` + care note/follow-up creation) can feed the existing `src/lib/pilot/scorecard.ts` metric without new tracking infra. | LOW |

### Anti-Features (Commonly Requested, Often Problematic)

| Anti-feature | Why avoid in this milestone | Alternative |
|--------------|----------------------------|------------|
| Email / WhatsApp push digests, reminders, cron jobs | Requires delivery infra, secrets, opt-ins, retries; user explicitly chose in-app + copy link. | Copyable summary button. |
| Assigning an owner / due-date editing / snooze / appointment scheduling | User explicitly limited follow-up v1 to status lifecycle. | Status + actor/time trail; owner in v2. |
| One-step "log contact" that also completes follow-up | Adds form/action design and audit ambiguity; not selected. | Separate status transitions (`contacted`, then `done`) and existing care-note form. |
| AI ranking or AI-written reasons | Breaks determinism invariant, adds cost/latency, risks misleading severity. | Pure `triage.ts` ranking from `CareAnalysis`. |
| Pastor acting directly from overview (resolve, mark reviewed) | Not selected; keeps overview a read model and actions on group page. | Link each item to group page. |
| Member accounts / consent withdrawal | Separate auth/privacy workstream; out of scope. | Member link token stays as-is. |
| Live connectors (Google Sheets, WhatsApp, ChMS) | Already `PLANNED_CONNECTORS` UI-only; integrations are a later milestone. | CSV import continues. |
| Digest archive/snapshots in DB | Derived data can drift and adds schema. | Compute on request from current evidence. |
| Kanban / drag-drop queue / custom sorting | Heavy UI and state; not needed for v1 triage. | Fixed ranked list with severity badges. |

## Feature Dependencies

```text
Follow-up status lifecycle (types + migration + CareRepo parity + UI)
   ├── Weekly leader digest (reports follow-up state + overdue/contacted items)
   └── Pastor ranked attention queue (includes open/contacted follow-ups + reasons)

Privacy projection (existing projectForViewer/visible* helpers)
   └── feeds both digest and triage (no direct raw-evidence filtering)

HK week helper (existing scorecard.ts mondayStart/weekRange)
   └── weekly digest window

i18n messages (en + zh-Hant) + copy text formatter
   └── digest copy button & triage reason labels
```

### Dependency Notes

- **Digest depends on lifecycle** because its action list must distinguish open vs contacted follow-ups and show/hide overdue ones meaningfully.
- **Triage depends on lifecycle** because a contacted follow-up is still in progress and should appear (and overdue contacted follow-ups still need closure).
- **Triage does not depend on digest**; they can be built in parallel after lifecycle, but vertical shipping order is lifecycle → digest → triage (aligns with `/leader` before `/pastor/care`).
- **Engine semantics:** extending `open` counts to include `contacted` touches `analyzeCare` / `weeklyPulse` stats and tests; decide once in the lifecycle phase so digest and triage inherit the same definition.

## MVP Definition

### Launch With (v1)

- [ ] Follow-up `open → contacted → done` (+ reopen) with actor and timestamp history; shown in leader & pastor group views and counts.
- [ ] Weekly action list on `/leader` covering the leader's groups with a copyable plain-text summary (localized).
- [ ] Ranked attention queue on `/pastor/care` of groups + open/contacted follow-ups, each with deterministic one-line reason.
- [ ] Tests: engine/privacy/triage/digest unit tests, repo parity, messages parity, e2e coverage for status changes + digest visible + triage visible.
- [ ] Demo mode works end-to-end; hosted mode compiles and matches `CareRepo` contract.

### Add After Validation (v1.x)

- Reminders / digest delivery (email or WhatsApp) once leaders ask for push rather than pull.
- Follow-up owner assignment and due-date edits (needs owner column + UI + permissions).
- One-step "log contact" action that records a care note and sets `contacted`.
- Snooze / dismiss in triage with reason.

### Future Consideration (v2+)

- Live connectors (Google Sheets, WhatsApp, church management) replacing CSV.
- Consent withdrawal / member accounts.
- PII scrubber coverage for Chinese names & single English names (known privacy debt in `CONCERNS.md`).
- Digest analytics (opened/acted-on) and richer scorecard trends.

## Feature Prioritization Matrix

| Feature | User Value | Implementation Cost | Priority |
|---------|-----------|---------------------|----------|
| Follow-up status lifecycle + actor/time trail | HIGH | MEDIUM (migration + parity + UI) | P1 |
| Weekly leader digest + copy summary | HIGH | MEDIUM | P1 |
| Pastor ranked attention queue + reasons | HIGH | MEDIUM | P1 |
| Bilingual labels / copy text | HIGH (HK zh-Hant users) | LOW | P1 |
| Digest persistence / archive | LOW | MEDIUM | P3 |
| Owner assignment, reminders, push delivery | MEDIUM | HIGH | P3 |
| AI polish on triage reasons | LOW | MEDIUM (risk) | Won't do |

## Competitor Feature Analysis

| Capability | Planning Center (People/Groups) | Notebird / CareNote | Leading Well (this milestone) |
|------------|--------------------------------|---------------------|-------------------------------|
| Follow-up tracking | Workflows (steps with assignee, due dates, reminders) and Interactions (Outstanding / Completed, due dates, assignment); prayer-request note category can send a daily digest email | Tasks with owner + due date; "coverage view" of who hasn't been contacted; request → assign → follow-up → report back | Status lifecycle with actor/timestamp, no owner/reminders in v1 |
| Digest | Interaction digest email for outstanding items; prayer-request daily digest | Activity feed / reports | In-app weekly action list + copyable plain-text summary (no email) |
| Triage / attention view | Reports and filters; critique: no single queue of overdue/at-risk households across care | Queue of overdue/at-risk contacts, per-team access | Ranked queue of groups + open follow-ups with one-line deterministic reason |
| Privacy model | Note categories with per-category permissions; confidential groups | Care groups / restricted notes | Existing `projectForViewer` tiers + redacted anonymous crisis flags + cohort suppression |
| Context fit | Broad ChMS; workflows suit finite processes (onboarding), heavier setup for ongoing care | Western church-care SaaS | HK small groups, no-login member link, zh-Hant/en, WhatsApp-copy workflow, offline demo |

**Takeaway:** The chosen v1 scope matches table stakes from church-care software (status tracking, weekly action list, triage queue) while deliberately deferring automation (owners, due reminders, email/WhatsApp delivery). The differentiator is the lightweight HK small-group workflow: no-login member care link, deterministic privacy tiers, bilingual copy-ready digest, explainable triage.

## Sources

- `.planning/PROJECT.md` — milestone scope, out-of-scope, success criterion (read in repo).
- Planning Center Groups — https://www.planningcenter.com/groups
- Planning Center People — https://www.planningcenter.com/people
- Notebird, "Pastoral Care in Planning Center: What to Use, and What to Add" — https://www.notebird.app/blog/how-to-track-pastoral-care-in-planning-center
- OurChurchCare, "Planning Center for Pastoral Care" — https://ourchurchcare.com/resources/planning-center-for-pastoral-care-what-it-covers-where-it-falls-short-and-how-to-close-the-gap
- ChMS Help Center, "Interactions: Pastoral Care" — https://www.chmshelpdesk.com/hc/en-us/articles/28238745828763-Interactions-Pastoral-Care
- CareNote — https://www.carenote.app/
- Existing code touchpoints: `app/src/lib/care/types.ts`, `service.ts`, `privacy.ts`, `engine.ts`, `app/src/lib/pilot/scorecard.ts`.
