# Weekly Leader Digest Specification

## Purpose

Adds the weekly leader digest capability: a per-group weekly action list on `/leader` built from privacy-projected care evidence and deterministic care analysis.

## Requirements

### Requirement: DIGEST-01 Weekly action list per group on /leader

The `/leader` page SHALL render a server-rendered "This week" section inside each group card for the signed-in leader's owned groups, after the care snapshot and before the seasons list, framed by the current Hong Kong Monday 00:00 to next Monday 00:00 window; the section MUST be omitted when the care capability is unavailable.

#### Scenario: Leader sees a weekly section for each owned group

- **WHEN** a signed-in leader with care access opens `/leader`
- **THEN** each owned group card contains a `weekly-digest-{groupId}` section with the heading "This week" and either a week range and list or the empty state

#### Scenario: Weekly window uses Hong Kong Monday boundaries

- **WHEN** the digest is rendered at any instant
- **THEN** its week start is Monday 00:00 Asia/Hong_Kong and its week end is the following Monday 00:00 Asia/Hong_Kong, with the displayed range ending on the Sunday that closes the week

#### Scenario: Care capability unavailable omits the digest

- **WHEN** the active repository has no care capability
- **THEN** `/leader` renders the existing unavailable message and no weekly digest section

### Requirement: DIGEST-02 Action selection rules

The digest SHALL include visible follow-ups with status open or contacted and a valid due date at or before the week end, including overdue follow-ups; it MUST include visible support requests with status open and active warning signals from deterministic analysis. Done follow-ups, resolved support requests and follow-ups with an invalid or missing due date MUST be excluded.

#### Scenario: Due and overdue follow-ups are included

- **WHEN** a visible follow-up has status open or contacted and its due date is before or exactly equal to the week end
- **THEN** it appears in the digest, including overdue follow-ups from earlier weeks

#### Scenario: Follow-up due after the week end is excluded

- **WHEN** a visible follow-up has a valid due date after the week end
- **THEN** it does not appear in this week's digest

#### Scenario: Non-action statuses are excluded

- **WHEN** a follow-up is done, has no valid due date, or a support request is resolved
- **THEN** it is excluded from the digest

#### Scenario: Active warning signals are included

- **WHEN** deterministic analysis reports active signals for the group
- **THEN** active signal items are included unless suppressed by the overdue follow-up rule

#### Scenario: Empty group shows the explicit empty state

- **WHEN** a group has no qualifying action items
- **THEN** the section keeps the "This week" heading, shows the muted one-line "No actions this week." state with `weekly-empty-{groupId}`, and omits the week range and list

### Requirement: DIGEST-03 Safe item content and group care links

Each digest item SHALL show only privacy-safe fields: follow-up title, status and due date; support request body or the localized support-request fallback plus occurred date; or localized signal label. Every item MUST include one link to `/leader/care/<groupId>` and MUST never render redacted member names, check-in or prayer notes, bodies, themes, follow-up subjects or raw evidence identifiers.

#### Scenario: Follow-up row shows safe fields only

- **WHEN** a visible follow-up is listed
- **THEN** it shows its projected title, localized Open or Contacted status, localized due date and a link to the group care page, without its subject or any member name

#### Scenario: Support request falls back when body is empty

- **WHEN** an open support request has a null or blank projected body
- **THEN** the row uses the localized support-request label as primary text, shows its date and includes the group care link

#### Scenario: Redacted crisis data never appears

- **WHEN** the group has an unshared anonymous crisis check-in or prayer
- **THEN** it may surface only as a generic localized warning signal item and its member name, note, prayer body and themes are absent from the markup

#### Scenario: Signal label comes from existing care copy

- **WHEN** a warning signal item renders with a crisis, concern or watch level
- **THEN** its primary text is the localized label from `care.signals.<code>` and it has no counts or evidence identifiers

### Requirement: DIGEST-04 Deterministic ordering and overdue signal suppression

Items MUST render follow-ups first ordered by due time ascending with title then id tie-breaks, then open support requests ordered by occurred time ascending with id tie-break, then warning signals ordered by severity crisis before concern before watch and engine order, once per distinct signal code. When at least one listed follow-up is past due, the `overdue_follow_ups` signal MUST be suppressed for that group.

#### Scenario: Mixed items follow type and urgency order

- **WHEN** a group has due and overdue follow-ups, open support requests and multiple active signals
- **THEN** all follow-ups appear first oldest due first, support requests next oldest first, and signals last by severity and engine order

#### Scenario: Equal sort keys are deterministic

- **WHEN** two follow-ups share the same due time or two support requests share the same occurred time
- **THEN** follow-ups tie-break by title then id and support requests by id

#### Scenario: Overdue follow-up suppresses matching signal row

- **WHEN** a listed follow-up has a due date before the build time and the analysis contains `overdue_follow_ups`
- **THEN** the follow-up row remains listed and the `overdue_follow_ups` signal item is omitted while engine severity and summary remain unchanged

#### Scenario: Duplicate signal codes render once

- **WHEN** deterministic analysis emits the same signal code more than once
- **THEN** the digest renders one item for that code using its first occurrence

### Requirement: DIGEST-06 Freshness after leader and pastor mutations

The weekly list MUST be computed from fresh projected evidence and current deterministic analysis on each `/leader` render, and leader or pastor mutations to follow-ups, support requests, care notes or signals MUST make the updated list visible through the existing revalidation paths without new tables, migrations, polling or client-side fetching.

#### Scenario: Leader status change refreshes the list

- **WHEN** a leader marks a listed follow-up done through the care actions and next opens `/leader`
- **THEN** that follow-up no longer appears and the list or empty state reflects the new state

#### Scenario: Leader adds a due follow-up or support request

- **WHEN** a leader creates a follow-up due by the week end or a support request is opened
- **THEN** the item appears in the next `/leader` render after revalidation

#### Scenario: Pastor mutation refreshes the leader list

- **WHEN** a pastor records or updates care evidence affecting a leader's group and the existing pastor revalidation runs
- **THEN** the next `/leader` render for that group reflects the updated actions and signals
