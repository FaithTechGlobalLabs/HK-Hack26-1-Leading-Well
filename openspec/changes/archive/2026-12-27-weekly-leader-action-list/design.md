# Design: Weekly Leader Action List

## Context

`/leader` currently renders each owned group in a card with the existing care snapshot (`getLeaderGroupSnapshots` runs 28-day `analyzeCare`) and season links. It has no weekly view of what to act on. The care hub already provides:

- `projectForViewer`, `visibleTimeline`, `visibleFollowUps` and `visiblePrayerBoard` in `app/src/lib/care/privacy.ts` as the only visibility gate.
- Deterministic `analyzeCare` signals and severity in `app/src/lib/care/engine.ts`, with 48-hour-relevant thresholds unchanged.
- Hong Kong Monday helpers `mondayStart` and `weekRange` in `app/src/lib/pilot/scorecard.ts`.
- `signalLabelKey` / `localized` in `app/src/lib/care/text.ts` and existing `care.signals.*` message keys.
- Existing `revalidateGroup` (`app/src/app/leader/care/actions.ts`) and `revalidateAll` (`app/src/app/pastor/care/actions.ts`) calls to `revalidatePath("/leader")`.

The roadmap requires DIGEST-01, DIGEST-02, DIGEST-03 and DIGEST-06 for Phase 2.

## Goals / Non-Goals

### Goals

- Show each leader a per-group weekly action list for the current Hong Kong Monday-to-Monday week.
- Select only visible follow-ups due or overdue by the week end, open support requests and active analysis signals.
- Order items deterministically and suppress redundant overdue follow-up signal rows.
- Keep every rendered field privacy-safe and link each item to the group care page.
- Refresh on next render after existing leader and pastor mutations without new storage or dependencies.

### Non-Goals

- Copyable plain-text digest summary (Phase 3).
- Pastor ranked attention queue or cross-group prioritisation (Phase 4).
- Actions directly on `/leader`; the digest is read-only and links to existing care pages.
- Email, WhatsApp or SMS delivery.
- New tables, migrations, runtime dependencies, client fetch, polling or optimistic updates.
- Changing `analyzeCare` thresholds, signal logic, privacy projection or the existing care snapshot.

## Decisions

### D-01 Digest placement

Place a `<section>` named "This week" inside each existing `/leader` group `Card`, within `CardContent`, directly after the `care-snapshot` block and above the seasons list or empty-seasons line. Do not add a top-level card or alter the snapshot block.

### D-02 Always show the section with an empty state

Render the section for every group when care data is available. When no items qualify, keep the heading and show a muted one-line empty state instead of hiding the section. Omit the week range and list when empty.

### D-03 Follow-up inclusion rule

Include projected `follow_up` evidence when `status === "open" || status === "contacted"`, `dueAt` parses to a valid time and `Date.parse(dueAt) <= Date.parse(weekEnd)`. This includes overdue follow-ups from earlier weeks and items due this week. Exclude done follow-ups and follow-ups with missing or invalid `dueAt`.

### D-04 Support request inclusion rule

Include projected `support_request` evidence only when `status === "open"`. Resolved requests drop off the list. Include the projected body when non-blank, otherwise use the localized `care.kinds.support_request` fallback.

### D-05 Deterministic item ordering

Order all items by type and urgency:

1. Follow-ups only: sort by `Date.parse(dueAt)` ascending, tie-break by `title` with `localeCompare`, then by `id`.
2. Open support requests: sort by `Date.parse(occurredAt)` ascending, tie-break by `id`.
3. Active warning signals: sort by level `crisis` before `concern` before `watch`, then engine order (`SIGNAL_ORDER` already produces this order); dedupe by signal code keeping the first occurrence.

### D-06 Suppress redundant overdue follow-up signal

When at least one listed follow-up item is overdue (`Date.parse(dueAt) < Date.parse(now)`, matching the engine predicate), omit the `overdue_follow_ups` signal item for that group. The signal still contributes to `analyzeCare` severity, stats and summary. Suppress only `overdue_follow_ups`; other signals, including `support_request`, remain listed.

### D-07 Reuse Hong Kong week helpers and 28-day analysis

Use `weekRange(now)` from `app/src/lib/pilot/scorecard.ts` for the displayed week start/end and follow-up due cutoff. Keep the 28-day `analyzeCare` scope and thresholds untouched. Format dates with next-intl `getFormatter()` using the request timezone `Asia/Hong_Kong` and `dateStyle: "medium"`; show the range end as `weekEnd - 1ms` (the closing Sunday) following the scorecard pattern.

### D-08 Copy keys and signal label reuse

Add exactly five keys under `leader` in both `app/messages/en.json` and `app/messages/zh-Hant.json`, mirroring English in zh-Hant for this milestone:

- `weeklyTitle`: `This week`
- `weeklyRange`: `{start} to {end}`
- `weeklyEmpty`: `No actions this week.`
- `weeklyDue`: `Due {date}`
- `weeklyOpen`: `Open group care`

Reuse existing `leaderHub.open`, `leaderHub.contacted`, `care.kinds.support_request` and `care.signals.<code>` keys. Do not add signal keys or change existing translations. Follow copy hygiene (no em dashes, spaced en dashes or filler words).

### Data contract

Add a pure module `app/src/lib/care/digest.ts` with safe view types only:

```ts
type WeeklyDigestItem =
  | { kind: "follow_up"; id: string; title: string; status: "open" | "contacted"; dueAt: string }
  | { kind: "support_request"; id: string; body: string; occurredAt: string }
  | { kind: "signal"; code: Signal["code"]; level: Signal["level"] };

interface WeeklyDigest {
  weekStart: string;
  weekEnd: string;
  items: WeeklyDigestItem[];
}
```

`buildWeeklyDigest` consumes projected evidence from `visibleTimeline` for the leader viewer, the existing `CareAnalysis`, `groupId` and `now`, returning only these safe fields. Never pass raw `Evidence` or follow-up subjects to the UI. Service-layer projection remains the privacy boundary; page/component code never filters evidence.

Extend `getLeaderGroupSnapshots` in `app/src/lib/care/service.ts` so each snapshot carries the group's `analysis` and `digest` (or add an equivalent service read model); `/leader` uses it for each card. Compute the digest only when `repo.care` exists.

### Component and markup contract

Create server component `app/src/components/care/weekly-action-list.tsx` (no `"use client"`). It receives `digest`, localized copy/translator helpers and the group id. Markup:

- Section `data-testid="weekly-digest-{groupId}"` with `aria-labelledby="weekly-heading-{groupId}"`, no border, background, badge or icon.
- Heading `h3#weekly-heading-{groupId}` with `weeklyTitle`.
- When non-empty, `p[data-testid="weekly-range-{groupId}"]` with formatted `weeklyRange`, then `ul[data-testid="weekly-list-{groupId}"]`.
- Each `li` uses `data-testid` `weekly-item-follow-up-{id}`, `weekly-item-support-{id}` or `weekly-item-signal-{code}`; never index-based ids.
- Primary text wraps with `break-words`; meta line is compact muted text; crisis-level signal primary text uses `text-destructive`.
- Each item has exactly one link `Link` to `/leader/care/${groupId}` with label `weeklyOpen`, minimum 24px target height and the global focus outline. No buttons or client handlers.
- Empty group renders `p[data-testid="weekly-empty-{groupId}"]` with `weeklyEmpty`; no list or range.

Preserve all existing test ids (`group-card`, `care-snapshot`, `open-care-hub`, `severity-badge`, `pilot-survey-card`, `open-pilot-survey`).

### Freshness and revalidation

`/leader` remains a server component reading fresh data per request. Existing leader `revalidateGroup` and pastor `revalidateAll` already call `revalidatePath("/leader")`; no new revalidation hook is needed. Confirm through e2e that follow-up status changes and pastor-created care data appear on the next `/leader` render.

## Risks / Trade-offs

- **Long lists**: Including all due and overdue open/contacted follow-ups can grow large over weeks. The list renders all items with wrapping and no cap to avoid hiding urgent work; future phases could add summarisation.
- **Privacy regression**: The digest must never use raw `Evidence` or render `subject`, `displayName`, `note`, `themes` or `evidenceIds`. Unit tests assert the safe shape and e2e asserts redacted data is absent.
- **Signal suppression edge case**: Suppression must key off a listed overdue follow-up, not merely `analysis.signals`, and must not change engine severity/summary. Tests cover due exactly at `weekEnd`, overdue, and no-overdue cases.
- **Ordering coupling**: Signal ordering follows engine level/order. If engine order changes later, digest order follows automatically; unit tests pin the contractual ordering.
- **Shared demo test data**: E2E tests must create uniquely suffixed groups/titles and scope assertions per group id to avoid cross-test interference.
