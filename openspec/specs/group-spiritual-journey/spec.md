# group-spiritual-journey Specification

## Purpose

Leaders and pastors can see a simple deterministic weekly prayer and pulse rhythm for a group over time using Hong Kong week boundaries and cohort suppression, without member identity, reaction or seen counts, composite scores or AI judgment.

## Requirements

### Requirement: Group journey shows weekly pulse and prayer series in Hong Kong weeks

The group journey view for leaders and pastors SHALL aggregate weeks running Monday 00:00 Asia/Hong_Kong to next Monday 00:00 Asia/Hong_Kong showing only weekly pulse average, prayers posted count and prayers answered count computed from projected group data, with deterministic ordering and no AI input.

#### Scenario: Weeks run Monday to Monday in Hong Kong time

- **WHEN** journey series are built for any date range
- **THEN** each week bucket starts Monday 00:00 Asia/Hong_Kong and ends the following Monday 00:00 Asia/Hong_Kong

#### Scenario: Journey contains no engagement counters

- **WHEN** a group has prayer reactions or legacy view records in storage
- **THEN** journey data and markup contain no reaction or seen counts and no member identifiers

### Requirement: Pulse averages respect cohort suppression

Weekly pulse averages SHALL be omitted (rendered as suppressed state rather than a numeric score) for any week with fewer than 3 member check-ins and MUST never be inferred from individual rows.

#### Scenario: Small week suppresses its average

- **WHEN** a Hong Kong week has only 2 member check-ins
- **THEN** that week renders a suppressed indicator and no numeric pulse average

#### Scenario: Cohort week shows average

- **WHEN** a Hong Kong week has 3 or more member check-ins
- **THEN** its pulse average is shown alongside aggregate prayer counts only
