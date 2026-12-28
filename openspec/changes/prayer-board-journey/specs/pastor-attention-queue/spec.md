# Spec Delta

## MODIFIED Requirements

### Requirement: Queue entries show deterministic one-line reasons

Every queue entry SHALL display a one-line reason derived only from deterministic care analysis signals, stats and follow-up state. AI-generated text MUST NOT determine reasons or ranking. A group entry uses its highest-priority analysis signal or a steady label when none is active; a shared follow-up entry uses its overdue, open or contacted state.

#### Scenario: Group reason comes from its top signal
- **WHEN** a group has one or more active deterministic warning signals
- **THEN** its queue entry shows the localized label of the highest-priority signal

#### Scenario: Group without signals shows a steady reason
- **WHEN** a group has no active warning signals
- **THEN** its queue entry shows the steady reason label

#### Scenario: Prayer concern signal is the group reason
- **WHEN** a group's highest-priority deterministic signal is prayer_concern
- **THEN** its queue entry shows the localized prayer concern signal label and no prayer body, member name or identifier

#### Scenario: Follow-up reason reflects overdue and status state
- **WHEN** an open or contacted shared follow-up is past its due date
- **THEN** its queue entry shows the overdue follow-up reason
- **AND** when it is not past due, its entry shows the open or contacted follow-up reason matching its status
- **AND** a missing or invalid due date is treated as not past due

#### Scenario: AI polish cannot change reasons or order
- **WHEN** AI summary polishing is enabled or unavailable
- **THEN** queue reasons and ordering remain identical to deterministic analysis

### Requirement: Queue respects privacy projection and cohort suppression

Queue entries MUST be built only from privacy-projected evidence, contentless aggregate-only prayer rows and deterministic analyses of them. Unshared follow-ups MUST NOT affect group severity, reason, rank, hub stats or follow-up entries. Unshared or redacted member names, notes, prayer bodies, themes, subjects and contact state MUST never appear. Groups under cohort suppression (fewer than three recent check-ins) MUST show no averages, themes or check-in counts in the queue.

#### Scenario: Unshared rows and redacted details stay hidden
- **WHEN** a group has an unshared follow-up and an unshared anonymous crisis check-in or prayer
- **THEN** the queue omits the unshared follow-up and shows no member name, note, prayer body, themes, subject or contact state

#### Scenario: Unshared non-crisis prayer affects aggregate rank only
- **WHEN** a group has an unshared concern-tier prayer and no shared prayer
- **THEN** the queue's severity and prayer concern reason reflect the aggregate count and expose no member name, prayer body, theme, evidence identifier or contact state

#### Scenario: Unshared past-due follow-up cannot change queue rank or reason
- **WHEN** a steady group has only an unshared past-due follow-up
- **THEN** its queue entry is steady with no overdue follow-up reason, no follow-up entry and no hub count contribution

#### Scenario: Demo and hosted queue output match
- **WHEN** the same evidence is read through demo mode and through a repository that applies the pastor visibility predicate
- **THEN** the overview analysis, queue entries, reasons and order are identical

#### Scenario: Suppressed cohort detail stays hidden
- **WHEN** a group has fewer than three recent check-ins
- **THEN** its queue entry exposes no average score, theme breakdown or check-in count

### Requirement: Queue copy exists in both message catalogs

The queue's heading, hint, empty state and reason labels, including labels for the new prayer_concern and prayer_watch signals, SHALL exist in both the English and Traditional Chinese message catalogs with identical key trees, authored in English and mirrored into Traditional Chinese for this milestone. Existing care.signal labels SHALL still be reused for existing signal reasons.

#### Scenario: Queue copy resolves in both locales
- **WHEN** the queue renders in either supported locale
- **THEN** its heading, hint, empty state and reason labels resolve from both catalogs with matching keys

#### Scenario: New prayer signal labels exist in both catalogs
- **WHEN** the queue uses the prayer_concern or prayer_watch reason
- **THEN** both catalog trees contain the new signal keys and resolve in either locale
