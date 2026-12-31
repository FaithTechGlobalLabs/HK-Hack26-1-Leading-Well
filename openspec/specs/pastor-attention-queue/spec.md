# Pastor Attention Queue Specification

## Purpose

Adds a deterministic ranked attention queue of church groups and active shared follow-ups to the pastor care overview, with privacy-safe one-line reasons, group care links and single-fetch church evidence loading.

## Requirements

### Requirement: Queue lists groups and shared follow-ups

The pastor care overview SHALL render a ranked attention queue containing one entry for each group in the pastor's church and one entry for each follow-up shared with the pastor whose status is open or contacted. Done follow-ups, unshared follow-ups, and groups or evidence from another church MUST NOT appear in the queue.

#### Scenario: Church groups and active shared follow-ups appear

- **WHEN** a pastor opens the care overview for a church with groups and a mix of open, contacted, done and unshared follow-ups
- **THEN** the queue contains one entry per church group and one entry per open or contacted shared follow-up
- **AND** done follow-ups, unshared follow-ups and groups from another church are absent

#### Scenario: Empty queue has an explicit state

- **WHEN** the pastor's church has no groups and no shared follow-ups
- **THEN** the queue renders its heading and empty-state message

### Requirement: Queue entries show deterministic one-line reasons

Every queue entry SHALL display a one-line reason derived only from deterministic care analysis signals, stats and follow-up state. AI-generated text MUST NOT determine reasons or ranking. A group entry uses its highest-priority analysis signal or a steady label when none is active; a shared follow-up entry uses its overdue, open or contacted state.

#### Scenario: Group reason comes from its top signal

- **WHEN** a group has one or more active deterministic warning signals
- **THEN** its queue entry shows the localized label of the highest-priority signal

#### Scenario: Group without signals shows a steady reason

- **WHEN** a group has no active warning signals
- **THEN** its queue entry shows the steady reason label

#### Scenario: Follow-up reason reflects overdue and status state

- **WHEN** an open or contacted shared follow-up is past its due date
- **THEN** its queue entry shows the overdue follow-up reason
- **AND** when it is not past due, its entry shows the open or contacted follow-up reason matching its status
- **AND** a missing or invalid due date is treated as not past due

#### Scenario: AI polish cannot change reasons or order

- **WHEN** AI summary polishing is enabled or unavailable
- **THEN** queue reasons and ordering remain identical to deterministic analysis

### Requirement: Queue order is deterministic with tie-breakers

Queue entries SHALL be ordered by severity band first (crisis before concern before watch before ok), then by crisis flag count, open support request count, overdue follow-up count, oldest overdue days and group name A to Z, all descending except group name, with group identifier A to Z as the final tie-break. Follow-up entries MUST inherit their group's severity and group-level ordering keys, appear after their group's own entry, and rank overdue urgency first within that group.

#### Scenario: Severity bands order the queue

- **WHEN** church groups have crisis, concern, watch and ok severities
- **THEN** queue entries appear in crisis, concern, watch and ok band order

#### Scenario: Tie-breakers order groups within a severity band

- **WHEN** groups share the same severity band
- **THEN** they are ordered by higher crisis flag count, then higher open support request count, then higher overdue follow-up count, then older oldest overdue days, then group name A to Z, then group identifier A to Z

#### Scenario: Follow-ups inherit group rank and order by overdue urgency

- **WHEN** groups have open or contacted shared follow-ups
- **THEN** each follow-up entry appears after its group entry with the group's severity and ordering keys
- **AND** follow-ups within the group place overdue items first, then earliest valid due date (invalid due dates last), then title and identifier

### Requirement: Queue respects privacy projection and cohort suppression

Queue entries MUST be built only from privacy-projected evidence and deterministic analyses of that projected evidence. Unshared follow-ups MUST NOT affect group severity, reason, rank, hub stats or follow-up entries. Unshared or redacted member names, notes, prayer bodies, themes, subjects and contact state MUST never appear. Groups under cohort suppression (fewer than three recent check-ins) MUST show no averages, themes or check-in counts in the queue.

#### Scenario: Unshared rows and redacted details stay hidden

- **WHEN** a group has an unshared follow-up and an unshared anonymous crisis check-in or prayer
- **THEN** the queue omits the unshared follow-up and shows no member name, note, prayer body, themes, subject or contact state

#### Scenario: Unshared past-due follow-up cannot change queue rank or reason

- **WHEN** a steady group has only an unshared past-due follow-up
- **THEN** its queue entry is steady with no overdue follow-up reason, no follow-up entry and no hub count contribution

#### Scenario: Demo and hosted queue output match

- **WHEN** the same evidence is read through demo mode and through a repository that applies the pastor visibility predicate
- **THEN** the overview analysis, queue entries, reasons and order are identical

#### Scenario: Suppressed cohort detail stays hidden

- **WHEN** a group has fewer than three recent check-ins
- **THEN** its queue entry exposes no average score, theme breakdown or check-in count

### Requirement: Queue entries link to group care

Each queue entry SHALL include a link to the care page of its group at `/pastor/care/[groupId]`. A follow-up entry MUST link to the care page of the group that owns the follow-up.

#### Scenario: Every queue entry links to its group care page

- **WHEN** the queue renders group and follow-up entries
- **THEN** each entry contains one link to `/pastor/care/[groupId]` for its group

### Requirement: Overview loads church evidence once per request

When the pastor care overview renders, it SHALL read the church's care evidence with one church-scoped fetch and derive all group analyses and lists from that snapshot. No per-group church-wide evidence reads are allowed, and existing tiles, group briefs, support requests and shared prayers MUST keep their existing data and test identifiers.

#### Scenario: Single church evidence fetch preserves overview content

- **WHEN** a pastor loads the care overview
- **THEN** the runtime performs one church-scoped evidence read and zero per-group evidence reads
- **AND** existing attention tiles, group briefs, open support requests, shared prayers and their test identifiers remain present with unchanged data

### Requirement: Queue copy exists in both message catalogs

New queue labels and reasons SHALL exist in both the English and Traditional Chinese message catalogs with identical key trees, authored in English and mirrored into Traditional Chinese for this milestone. Existing `care.signals` labels SHALL be reused for signal reasons without adding new signal keys.

#### Scenario: Queue copy resolves in both locales

- **WHEN** the queue renders in either supported locale
- **THEN** its heading, hint, empty state and reason labels resolve from both catalogs with matching keys

### Requirement: Non-crisis prayer tiers and counters never drive pastor queue rank

Pastor attention queue entries, ordering and one-line reasons SHALL NOT be derived from `prayer_watch`, non-crisis `prayer_concern` signals, severity counts, reaction counts or seen counts; queue reasons and rank MUST continue to come only from baseline pastor-visible signals with deterministic order and cohort suppression.

#### Scenario: Group with only concern prayer tier is not promoted on pastor queue

- **WHEN** two groups are compared and one differs only by non-crisis `concern` prayers or prayer reaction counts
- **THEN** that difference alone does not change the pastor queue rank or reason

#### Scenario: AI polish cannot alter prayer-related reasons

- **WHEN** AI summary polishing is enabled or disabled
- **THEN** pastor queue reasons and order are identical
