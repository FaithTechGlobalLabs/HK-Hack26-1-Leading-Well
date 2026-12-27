## MODIFIED Requirements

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
