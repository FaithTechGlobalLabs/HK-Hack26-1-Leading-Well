# Design: Pastor Ranked Attention Queue

## Context

`/pastor/care` (`app/src/app/pastor/care/page.tsx`) renders attention tiles, early-warning group briefs, open support requests, shared prayers and the hub CTA from `getPastorCareOverview` in `app/src/lib/care/service.ts`. That read model calls `care.listChurchEvidence(user.church_id)` once for hub counts, then calls `care.listGroupEvidence(group.id)` for every group. In Supabase mode, a pastor's `listGroupEvidence` executes the church-wide `evidence_for_pastor` RPC and filters the result by group, so the overview repeats the same church-wide read per group.

Existing building blocks to reuse:

- `projectForViewer` / `visibleTimeline` in `app/src/lib/care/privacy.ts` are the only evidence visibility gate. For a pastor viewer, `follow_up` rows appear only when `shareWithPastor` is true, and hidden crisis rows are returned redacted without names, notes, bodies, themes or subjects.
- `analyzeCare` in `app/src/lib/care/engine.ts` returns signals already sorted by severity level and `SIGNAL_ORDER`, plus `severity`, `stats.crisisFlags`, `stats.overdueFollowUps`, `suppressed` (`MIN_COHORT = 3`) and `summary`. Thresholds are fixed.
- `FollowUpStatus` is `open | contacted | done`; follow-up evidence carries `title`, `status`, `dueAt` and `shareWithPastor`.
- `Card`, `SeverityBadge`, `buttonVariants`, existing `pastorCare.openGroup` copy and `care.signals.*` labels.
- Both `DemoRepo` and `SupabaseRepo` already implement `CareRepo.listChurchEvidence(churchId)`, returning a church's evidence in one read (Supabase pastor path uses `evidence_for_pastor`; demo filters by church id).

See `proposal.md` for motivation and `specs/pastor-attention-queue/spec.md` for required behavior (TRIAGE-01 through TRIAGE-05).

## Goals / Non-Goals

**Goals:**

- Render one deterministic ranked attention queue of church groups and open/contacted shared follow-ups on `/pastor/care`, each with a one-line reason and group care link.
- Keep selection, reasons and ordering in a pure testable builder fed only by projected evidence and deterministic analysis.
- Load church evidence once per request and group it by `groupId`, preserving all existing overview content and test identifiers.
- Keep privacy filtering in the service/privacy layer and keep AI out of severity, reasons and ranking.
- Work identically in offline demo mode and Supabase mode, with identical message key trees in both catalogs.

**Non-Goals:**

- Direct actions, resolution controls or follow-up status changes on `/pastor/care`.
- Pagination, filtering, search or caps on queue length.
- AI-generated ranking, reasons or summaries for the queue.
- New tables, migrations, RLS policies, RPCs, authentication changes, environment changes or runtime dependencies.
- Changing `analyzeCare` thresholds, signal logic, `followUps` status transitions, privacy projection rules or overview tiles.
- Full Traditional Chinese translations for new strings (English mirrored into `zh-Hant.json` for this milestone).

## Decisions

### D-01 Pure triage builder with safe types

Add `app/src/lib/care/triage.ts` exporting safe view types and a pure `buildAttentionQueue(groups, now)`:

```ts
export type QueueReason =
  | { kind: "signal"; code: Signal["code"] }
  | { kind: "steady" }
  | { kind: "overdue_follow_up" }
  | { kind: "open_follow_up" }
  | { kind: "contacted_follow_up" };

export interface TriageFollowUp {
  id: string;
  title: string;
  status: FollowUpStatus;
  dueAt: string;
}

export interface TriageGroupInput {
  groupId: string;
  groupName: string;
  analysis: CareAnalysis;
  openSupportRequests: number;
  followUps: readonly TriageFollowUp[];
}

export type AttentionQueueItem =
  | {
      kind: "group";
      id: string;
      groupId: string;
      groupName: string;
      severity: Severity;
      reason: QueueReason;
    }
  | {
      kind: "follow_up";
      id: string;
      groupId: string;
      groupName: string;
      severity: Severity;
      title: string;
      status: "open" | "contacted";
      dueAt: string;
      overdue: boolean;
      reason: QueueReason;
    };

export function buildAttentionQueue(
  groups: readonly TriageGroupInput[],
  now: string,
): AttentionQueueItem[];
```

The builder receives only safe fields, never raw `Evidence` or `ProjectedEvidence`; group item ids are `group:${groupId}`. `openSupportRequests` is passed explicitly because `CareStats` has no open-support-request field, while the overview already derives projected open support requests. Follow-up subjects and other member fields are deliberately omitted from the queue contract.

Alternatives considered: computing the queue inside the page (rejected because it mixes data shaping with rendering, harms testability and encourages privacy filtering in components); querying a SQL/RPC ranked view (rejected because it would add RPC/RLS/schema work and duplicate the deterministic engine outside TypeScript). This mirrors the Phase 2 digest approach of a pure builder plus service read model.

### D-02 Single church evidence fetch and projection boundary

In `getPastorCareOverview`:

1. Keep the existing `Promise.all` for church, groups, `care.listChurchEvidence(user.church_id)` and connector runs.
2. Build `Map<string, Evidence[]>` from the church evidence for rows with a non-null `groupId`. Use `evidenceByGroup.get(group.id) ?? []` for each group and never call `listGroupEvidence`.
3. Event/attendance rows with `groupId === null` remain excluded from per-group analyses, matching the current exact `groupId` filter used by both `listGroupEvidence` implementations. `hub.linkedRecords` still uses `churchEvidence.length`.
4. Capture `const now = nowIso()` once per request and use it for every group's `analyzeCare`, overdue predicate and ordering. Keep `polishAnalysis(analyzeCare(evidence, { now, scope: "pastor" }))` as today.
5. For each group, create the pastor `CareViewer` and call `visibleTimeline(viewer, evidence)` once. Derive the existing `prayers` and `supportRequests` lists from that timeline, and derive projected follow-ups from the same timeline (`kind === "follow_up" && !redacted`), mapping to safe `{ id, title, status, dueAt }` fields.
6. Keep `PastorGroupSummary` and its existing sort order (severity desc, group name A to Z) unchanged so existing group briefs and baseline `pastor-care` spec behavior stay intact.
7. Build `queue = buildAttentionQueue(inputs, now)` and add `queue: AttentionQueueItem[]` to `PastorOverview`.

Projection happens only in the service via `visibleTimeline`; the page and `AttentionQueue` component never inspect or filter evidence. Using one timeline projection per group avoids projecting evidence twice (rather than calling `visiblePrayerBoard`/`visibleFollowUps` separately). `polishAnalysis` may change only `analysis.summary`; queue inputs (`severity`, `signals`, `stats`) are untouched.

### D-03 Deterministic reason selection

- Group reason: take `analysis.signals[0]` (the engine already sorts signals by level and `SIGNAL_ORDER`) and emit `{ kind: "signal", code }`; when `signals` is empty emit `{ kind: "steady" }`.
- Follow-up reason: parse `dueAt`; treat as overdue when `Date.parse(dueAt) < Date.parse(now)` (same predicate as the engine). Overdue emits `{ kind: "overdue_follow_up" }`; otherwise `contacted` emits `{ kind: "contacted_follow_up" }` and `open` emits `{ kind: "open_follow_up" }`. Invalid or missing `dueAt` is treated as not overdue and sorts after valid due dates.
- Signal reasons reuse existing `care.signals.<code>` labels through `signalLabelKey`; steady and follow-up reasons use new `pastorCare.queue.reasons.*` keys. The builder accepts any `Signal["code"]`, including `leader_capacity` (already labelled), even though pastor-scope analysis does not currently emit it.
- Rejected alternative: reusing `analysis.summary` sentences as reasons, because they are multi-sentence, may be AI-polished and are not stable one-line labels.

### D-04 Deterministic queue ordering

Compute a group sort key from:

1. Severity rank descending: crisis 3, concern 2, watch 1, ok 0.
2. `analysis.stats.crisisFlags` descending.
3. Projected open support request count descending.
4. `analysis.stats.overdueFollowUps` descending.
5. Oldest overdue days descending, computed from projected shared follow-ups only: maximum `Math.floor((nowMs - Date.parse(dueAt)) / DAY)` over open/contacted follow-ups with a valid `dueAt < nowMs`, else 0.
6. `groupName.localeCompare(...)` ascending (A to Z).
7. `groupId.localeCompare(...)` ascending as a final deterministic tie-break.

Walk groups in that sorted order. For each group emit its group item first, then its open/contacted follow-ups sorted by: overdue before not overdue, earliest valid `dueAt` first (invalid last), `title.localeCompare(...)` ascending, then `id.localeCompare(...)` ascending. Done follow-ups are excluded.

This places each follow-up entry after its group entry while inheriting the group's severity and group-level keys, and ranks overdue urgency within the group. Rejected alternatives: separate group and follow-up sections (does not deliver one ranked queue); sorting all follow-ups globally by due date (would place low-severity follow-ups above crisis groups); using `analysis.signals` `oldestDays` for the tie-break (derived from raw rows including unshared evidence, so visible shared follow-ups are used instead while `stats.overdueFollowUps` remains the aggregate count already surfaced by overview tiles).

### D-05 Page and component contract

Add server component `app/src/components/care/attention-queue.tsx` (no `"use client"`), rendered from `/pastor/care` after the attention tiles grid and before the early warning section:

- Wrapper `<section aria-labelledby="attention-queue-heading" data-testid="attention-queue">` containing a `Card` with `CardTitle as="h2" id="attention-queue-heading"` using `t("queue.title")`, `CardDescription` using `t("queue.hint")`, and `CardContent`.
- Empty queue shows `p data-testid="attention-empty"` with `t("queue.empty")`; heading and hint are always rendered.
- Non-empty queue renders `<ol data-testid="attention-queue-list">`; each item `<li>` has `data-testid="attention-item-group-${groupId}"` or `data-testid="attention-item-follow-up-${id}"`.
- Each item shows `SeverityBadge` with the item severity, title (group name for group items; follow-up title for follow-up items), group name and due date (date slice pattern used on existing care pages) for follow-up items, and the localized one-line reason (`care.signals.*` for signal reasons, `pastorCare.queue.reasons.*` for steady/follow-up reasons).
- Each item has exactly one `Link` to `/pastor/care/${item.groupId}` using `buttonVariants({ size: "sm", variant: "outline" })`, existing `pastorCare.openGroup` text, and `data-testid="attention-link-group-${groupId}"` or `data-testid="attention-link-follow-up-${id}"`.
- Rows wrap long titles/messages and stack cleanly on narrow viewports; focus treatment comes from `buttonVariants`.
- Existing test ids (`pastor-care-page`, `scorecard-link`, `group-brief`, `severity-${groupId}`, `support-requests`, `pastor-prayers`, `hub-cta`, `open-group-care`) and existing overview cards remain unchanged.

### D-06 Copy keys

Add only the `pastorCare.queue` object to both `app/messages/en.json` and `app/messages/zh-Hant.json`, with identical key trees and English mirrored into `zh-Hant.json`:

- `queue.title`: `Attention queue`
- `queue.hint`: `Groups and shared follow-ups across your church, ranked by urgency with a deterministic reason for each item.`
- `queue.empty`: `No groups or shared follow-ups to review.`
- `queue.reasons.steady`: `No active warning signals`
- `queue.reasons.overdue_follow_up`: `Overdue follow-up`
- `queue.reasons.open_follow_up`: `Open follow-up`
- `queue.reasons.contacted_follow_up`: `Contacted follow-up`

Reuse `pastorCare.openGroup` for links and existing `care.signals.*` keys for signal reasons. Do not add new `care.signals.*` keys or alter existing catalog values. Keep copy free of em dashes, spaced en dashes, filler words and legacy headings.

### D-07 Runtimes, gates and rollback

Both `DemoRepo` and `SupabaseRepo` already expose `listChurchEvidence`; this change adds no repository contract, RLS policy, RPC, migration, auth, secret, environment or dependency change. Supabase's pastor overview therefore performs one existing `evidence_for_pastor` read instead of one per group plus the hub read. No human approval gate applies. Rollback is a code and catalog revert; there is no data migration to undo.

## Risks / Trade-offs

- **Grouping null-group rows**: Church-wide events/attendance with `groupId === null` are excluded from per-group analysis to preserve today's exact-match behavior. Tests pin this so a future change to include church-wide rows is deliberate.
- **Aggregate vs projected tie-breaker**: `stats.overdueFollowUps` and `stats.crisisFlags` are engine aggregates that may include hidden rows (consistent with existing overview tiles), while oldest overdue days uses only projected shared follow-ups. The queue displays no raw counts, so no hidden row details are rendered; tests assert the safe queue shape.
- **Cohort suppression**: Suppressed analyses still render only labels, group name/follow-up title, due date and links, with no averages, themes or check-in counts. Privacy tests use a suppressed group and assert absent details.
- **Long queues**: Churches with many groups/follow-ups render every entry with wrapping and no cap, matching the existing uncapped briefs list; pagination can be added later.
- **AI polish**: Polishing remains summary-only and may fall back offline; queue reasons/order come from deterministic analysis fields, so AI state cannot change them.
- **Shared demo data in e2e**: Tests use unique follow-up title suffixes and scope selectors per item/group to avoid cross-test interference from the persistent throwaway demo store.

## Environment note

Task 4.4 `web-agent-testers` (`wat`) was installed and run for this change after fixing the local environment: the CLI is at `~/.local/share/web-agent-testers` with a wrapper at `~/.local/bin/wat` (symlinked into `/opt/homebrew/bin/wat`), its own Playwright 1.63.0 and Chromium/WebKit/Firefox are installed in `~/.web-agent-testers`, and the wrapper sets `WAT_PLAYWRIGHT` plus writable `MOZ_APP_DATA`/`MOZ_LOCAL_APP_DATA` folders so Firefox 155 starts on macOS 27 and wat ignores project-local Playwright installs. `wat setup --check` reports all three engines start.

Three personas (`nadia` Desktop Chrome, `tom` iPhone SE WebKit, `arjun` Galaxy S24 Chromium) exercised the running `/pastor/care` attention queue at 1280, 320 and 360 px widths. The merged report is `web-agent-testers/REPORT.md`, with screenshots under `web-agent-testers/runs/`, traces and compiled tests under `web-agent-testers/traces/` and `web-agent-testers/tests/`, and the HTML report at `web-agent-testers/report/index.html`. No queue blockers were found: heading, hint, item order, reasons, links, wrapping and privacy redaction held, and contrast checks passed. Minor findings were the existing site-wide small header link target ("Leading Well Demo", 134.5 x 18.8 px, recorded as a known bug in two saved tests), duplicate accessible names ("Open group care") on the queue links, and follow-up rows inheriting their group's Crisis badge (required by the queue spec). axe-core was not installed and wat cannot emulate increased contrast.

All six generated Playwright tests replay without a model with `BASE_URL=http://localhost:3218 npx playwright test -c web-agent-testers/playwright.config.ts` (6 passed; Chromium for nadia/arjun and WebKit for tom). Group-name checkpoints in four traces were pinned to `nth: 0` and recompiled with `wat compile` so they do not collide with Next.js's route announcer during replay. No `wat` artifacts or dependencies were added to `app/e2e/` or `app/package.json`.
