# Phase 2: Weekly Leader Action List - Discussion Log

> **Audit trail only.** Do not use as input to planning, research, or execution agents.
> Decisions are captured in CONTEXT.md — this log preserves the alternatives considered.

**Date:** 2026-12-20
**Phase:** 2-weekly-leader-action-list
**Areas discussed:** Digest placement, Item selection rules, Ordering & overlap, Week window & signals

---

## Digest placement

| Option | Description | Selected |
|--------|-------------|----------|
| Inside each group card | Add a 'This week' section inside each existing group Card, directly under the care-snapshot and above seasons/settings. Reuses the existing layout and group context; no new top-level card. | ✓ |
| Dedicated digest card at top | One new card above the group cards with a per-group sublist and links. Puts actions first on the page but separates them from their group card and repeats group names. | |
| Inside the care-snapshot | Expand the existing muted care-snapshot block to include the action items list. Keeps summary and actions together, but makes the snapshot block heavier and mixes summary with action list. | |

**User's choice:** Inside each group card (Recommended)
**Notes:** Section sits directly under the care snapshot and above seasons/settings.

| Option | Description | Selected |
|--------|-------------|----------|
| Short line per group | Keep the 'This week' section inside the group card and show a muted one-line empty message (e.g. 'No actions this week'). | ✓ |
| Only when all groups are empty | Hide the section inside an actionless group card; show a single empty state only when no group has any actions. | |
| Always show the week header plus empty line | Render the week range heading and the empty message inside every actionless group card. | |

**User's choice:** Short line per group (Recommended)
**Notes:** Every group card keeps the section with a muted one-line empty state.

---

## Item selection rules

| Option | Description | Selected |
|--------|-------------|----------|
| Due by week end | Any visible open/contacted follow-up with a due date at or before next Monday 00:00 HK (covers overdue from earlier weeks plus due this week). Undated follow-ups excluded. | ✓ |
| Due inside this week only | Only follow-ups whose due date falls between this Monday 00:00 and next Monday 00:00 HK. | |
| Due by week end + undated | Same as 'Due by week end' but also list visible open/contacted follow-ups with no due date. | |

**User's choice:** Due by week end (Recommended)
**Notes:** Matches ROADMAP wording 'due or overdue' and the engine's overdue predicate.

| Option | Description | Selected |
|--------|-------------|----------|
| Open support requests only | Match the engine's existing support_request signal (status === 'open'). Resolved requests drop off the list. | ✓ |
| All visible support requests | List every visible support request regardless of resolved state. | |
| Open requests from this week only | Only open support requests that occurred inside the current Monday-to-Monday window. | |

**User's choice:** Open support requests only (Recommended)
**Notes:** Keeps counts consistent with the engine signal.

---

## Ordering & overlap

| Option | Description | Selected |
|--------|-------------|----------|
| Types then urgency | Follow-ups first (oldest overdue first, then due date ascending), then open support requests (oldest first), then active warning signals by severity (crisis > concern > watch). | ✓ |
| Severity band first | Mix all item types and order by warning band: crisis first, then concern items, then watch items; tie-break by date. | |
| Chronological | Order everything by its relevant date oldest first, regardless of type. | |

**User's choice:** Types then urgency (Recommended)
**Notes:** Most actionable items lead.

| Option | Description | Selected |
|--------|-------------|----------|
| Hide overdue signal when rows shown | Show individual overdue follow-up items and suppress the overdue_follow_ups signal line while those rows are listed; the signal still drives severity/summary. | ✓ |
| Show every signal plus rows | Keep overdue_follow_ups in the signals section even when the same follow-ups already appear as items. | |
| Rows only, no warning signals | Show only follow-ups and support requests; skip the warning-signals section entirely. | |

**User's choice:** Hide overdue signal when rows shown (Recommended)
**Notes:** Signal appears only when active with no overdue follow-up item listed.

---

## Week window & signals

| Option | Description | Selected |
|--------|-------------|----------|
| Frame + due cutoff only | Active warning signals and stats come from the existing 28-day analyzeCare unchanged; the HK week window sets the displayed week range and the follow-up due cutoff (dueAt <= next Monday 00:00 HK). | ✓ |
| Filter signals to this week too | Keep the 28-day analysis for severity/summary, but only show signal items whose evidence or overdue follow-ups fall inside the current week. | |
| Week-scoped analysis | Compute a separate analyzeCare run scoped to the 7-day week for digest signals, diverging from the care-snapshot's 28-day analysis. | |

**User's choice:** Frame + due cutoff only (Recommended)
**Notes:** Preserves determinism and consistency with the care-snapshot above the list.

| Option | Description | Selected |
|--------|-------------|----------|
| Reuse care.signals labels | Signal items use existing localized labels from care.signals.<code> (already translated in zh-Hant). Add new keys only for digest heading, week range, empty state, and item labels. | ✓ |
| Digest-specific wording | Author new leader digest signal strings phrased as actions. | |
| Existing label + severity badge | Reuse care.signals labels and render each signal item with the existing SeverityBadge for its level. | |

**User's choice:** Reuse care.signals labels (Recommended)
**Notes:** Only new digest heading/week range/empty state/item labels are authored.

---

## the agent's Discretion

- Exact heading copy, week-range date formatting via next-intl in `Asia/Hong_Kong`, item icons/spacing, and module/component extraction.
- Whether digest data extends `getLeaderGroupSnapshots` or uses a separate pure digest builder called from `/leader`.
- Exact due-date labels and link text composition within copy hygiene rules.

## Deferred Ideas

None — discussion stayed within phase scope.
