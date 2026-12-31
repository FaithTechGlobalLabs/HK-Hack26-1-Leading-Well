# Care Early-Warning Engine Specification

## Purpose

Specifies the deterministic early-warning engine that turns projected group evidence into severity, signals, stats, suggestions and weekly pulse with fixed thresholds and localized summaries.

## Requirements

### Requirement: Deterministic group analysis

The engine SHALL derive severity, signals, themes, suggestions and stats from evidence using a 28-day window split into 14-day halves; the same evidence and timestamp MUST always produce the same output, and AI MUST NOT alter thresholds, signals or severity.

#### Scenario: Analysis is reproducible

- **WHEN** the same group evidence and timestamp are analysed twice
- **THEN** both results have identical severity, signals, stats, themes, suggestions and summary

#### Scenario: Seeded group surfaces warning

- **WHEN** the seeded Tuesday group evidence is analysed for a leader
- **THEN** it surfaces a crisis flag and a concern-or-higher severity

### Requirement: Crisis, support and contact signals

The engine SHALL raise a crisis signal (level crisis) for crisis-flagged check-ins or prayers within 14 days, a support_request signal (level concern) for open support requests within 14 days, and a contact_request signal (level watch) for check-ins wanting contact within 14 days.

#### Scenario: Crisis signal uses recent crisis rows

- **WHEN** a group has a crisis prayer or check-in from the last 14 days
- **THEN** the analysis includes a crisis-level crisis signal listing those evidence ids

#### Scenario: Open support request raises support signal

- **WHEN** an open support request was created within 14 days
- **THEN** the analysis includes a concern-level support_request signal and excludes resolved or older requests

#### Scenario: Contact request raises watch signal

- **WHEN** a check-in within 14 days wants contact
- **THEN** the analysis includes a watch-level contact_request signal

### Requirement: Low-trend signal requires cohort and comparison

The engine SHALL emit a concern-level low_trend signal only when at least 3 recent check-ins exist and either at least half have composite 2.0 or lower, or a prior 14-day cohort of at least 3 dropped by 0.75 or more while the recent average is 3.0 or lower.

#### Scenario: Small cohort is suppressed

- **WHEN** fewer than 3 recent check-ins exist
- **THEN** no low_trend signal is emitted and averages are suppressed

#### Scenario: Low majority fires low trend

- **WHEN** 3 or more recent check-ins include at least half at composite 2.0 or lower
- **THEN** a low_trend signal is emitted

#### Scenario: Declining cohort fires low trend

- **WHEN** a prior cohort of 3 or more averaged at least 0.75 higher and the recent average is 3.0 or lower
- **THEN** a low_trend signal is emitted

### Requirement: Leader capacity signal is leader-scope only

A leader_capacity signal (level watch) SHALL be emitted only in leader-scope analysis when the two most recent leader check-ins both include a capacity rating and their mean is 2.0 or lower.

#### Scenario: Leader scope differs from pastor scope

- **WHEN** a group has two recent leader check-ins whose capacity averages 2.0 or lower
- **THEN** leader-scope analysis emits leader_capacity and pastor-scope analysis does not

### Requirement: Attendance drop signals per event kind

The engine SHALL compare the latest two recent attendance rows for each event kind against the two preceding rows; when the prior average is valid, a drop of 40% or more MUST emit a concern-level attendance_drop and a drop of 25% to under 40% a watch-level one.

#### Scenario: Large drop is a concern

- **WHEN** the latest two service attendance rates are 40% or more below the prior two
- **THEN** a concern-level attendance_drop signal is emitted for that event kind

#### Scenario: Moderate drop is a watch

- **WHEN** the drop is between 25% and below 40%
- **THEN** a watch-level attendance_drop signal is emitted

#### Scenario: Insufficient attendance history

- **WHEN** fewer than four applicable attendance rows exist
- **THEN** no attendance_drop signal is emitted

### Requirement: Overdue follow-ups treat contacted as not done

Follow-ups with status open or contacted SHALL count as not done; the engine MUST emit overdue_follow_ups at watch when one not-done follow-up is at least 7 days overdue or at concern when at least two are overdue or the oldest is at least 14 days overdue, and done follow-ups MUST never count.

#### Scenario: Contacted overdue row counts

- **WHEN** a contacted follow-up is past due
- **THEN** it counts in overdue follow-ups and stats while done follow-ups do not

#### Scenario: Overdue severity thresholds

- **WHEN** a single not-done follow-up is 8 days overdue
- **THEN** the signal is watch; when at least two are overdue or the oldest is 15 days overdue the signal is concern

#### Scenario: Recent single overdue row below warning

- **WHEN** a single not-done follow-up is fewer than 7 days overdue
- **THEN** overdueFollowUps counts it but no overdue_follow_ups signal is emitted

### Requirement: Cohort suppression, ordering and outputs

Analysis SHALL suppress averages and mark the result suppressed when recent check-ins exist below the 3-member cohort, SHALL order signals by severity then fixed signal order, and MUST emit at most 5 themes that occur at least twice.

#### Scenario: Suppressed stats below cohort

- **WHEN** exactly two check-ins exist in the window
- **THEN** avgComposite is null, suppressed is true and no low_trend signal appears

#### Scenario: Signals are ordered deterministically

- **WHEN** several signals of different levels are active
- **THEN** crisis signals precede concern, watch and ok levels, and equal levels follow the fixed engine order

#### Scenario: Theme output is bounded

- **WHEN** a theme occurs once
- **THEN** it is omitted, while recurring themes are sorted by count then tag and capped at five

### Requirement: AI may only polish summary wording

Optional AI polishing SHALL change only the localized summary text; severity, signals, stats, themes and suggestions MUST remain identical to the deterministic analysis, and when AI is unavailable or fails the deterministic summary MUST be used.

#### Scenario: Polish boundary and fallback

- **WHEN** AI polishing succeeds
- **THEN** only the summary text may differ, and when it fails the deterministic localized summary is returned with all other fields unchanged

### Requirement: Weekly pulse respects cohort minimum

Weekly pulse SHALL return the configured number of 7-day buckets (default 4) counted backwards from now, each with a start, check-in count and an average that MUST be null when the bucket has fewer than 3 check-ins.

#### Scenario: Pulse bucket average suppression

- **WHEN** a group has 1 check-in in a week
- **THEN** that bucket reports count 1 and a null average, while a bucket with 3 or more reports the mean composite

### Requirement: Localized care summaries and labels

The engine SHALL expose localized summary text and stable label keys for signals, suggestions and stats in English and Traditional Chinese, resolved through the active locale.

#### Scenario: Labels resolve in both locales

- **WHEN** the active locale is en or zh-Hant
- **THEN** summaries and label keys resolve to localized text in that locale

### Requirement: Prayer concern signal is deterministic and placed after explicit contact requests

`analyzeCare` SHALL emit at most one `prayer_concern` signal (`concern` level) when projected analysis evidence contains non-crisis `concern` prayers from the last 14 days, MUST NOT emit a `prayer_watch` engine signal, and SHALL order `contact_request` ahead of `prayer_concern` in fixed `SIGNAL_ORDER` while keeping all existing thresholds, window lengths and severity levels unchanged. AI MUST NOT change signals, their order or severity.

#### Scenario: Explicit contact request outranks prayer concern

- **WHEN** group analysis inputs contain both a visible recent contact request and non-crisis `concern` prayers
- **THEN** `contact_request` appears before `prayer_concern` and no `prayer_watch` signal is emitted

#### Scenario: Old or watch-only prayers emit no concern signal

- **WHEN** a group has only `watch` prayers or `concern` prayers older than 14 days
- **THEN** no `prayer_concern` signal is produced
