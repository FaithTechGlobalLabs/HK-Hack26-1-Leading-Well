# Pilot Consent and Scorecard Specification

## Purpose

Defines pilot governance and measurement: versioned consent gating, timed leader surveys, Hong Kong week scorecards, 48-hour contact tracking, pastor and operator reporting, CSV exports and provisioning or preflight gates.

## Requirements

### Requirement: Versioned consent copy and staff gate

The pilot SHALL use consent version 2026-12-pilot-1 with English and Traditional Chinese notice copy; a staff page MUST render the consent gate when the signed-in leader or pastor has not accepted that exact version, and accepting MUST record the version for that user, role and church. Member submissions that require pilot consent MUST present the matching notice and store the same version.

#### Scenario: Staff without consent sees the gate

- **WHEN** a signed-in leader opens `/leader` without accepting the current consent version
- **THEN** the consent gate is rendered instead of the leader dashboard

#### Scenario: Another consent version is not accepted

- **WHEN** the stored consent version differs from 2026-12-pilot-1
- **THEN** the user is still treated as lacking consent

#### Scenario: Accepting records consent

- **WHEN** a staff user accepts the notice
- **THEN** the current version is stored for that user and role and the staff pages reload

### Requirement: Leader survey phases and availability window

Leader survey timing SHALL derive from church `pilot_started_at` and `after_survey_at`: no phase before start, before from start until `after_survey_at` when set, and after once `after_survey_at` is reached; the leader dashboard MUST show the survey card only for an active phase and the survey page MUST refuse locked or unavailable phases.

#### Scenario: Pilot not started shows unavailable survey

- **WHEN** a leader opens `/leader/pilot-survey` before `pilot_started_at`
- **THEN** the page shows the survey-not-active state and no form

#### Scenario: Before phase locks after the cutoff

- **WHEN** a leader requests the before phase at or after `after_survey_at`
- **THEN** the page shows the locked state

#### Scenario: Dashboard card follows the active phase

- **WHEN** the phase is active
- **THEN** the leader dashboard shows the survey card with the matching before or after hint

### Requirement: Leader survey validation and PII scrubbing

Survey answers MUST include all six survey items as whole numbers from 1 to 5; missing values MUST return required and out-of-range or non-integer values MUST return range. Comments MUST be trimmed, truncated to 1000 characters and PII-scrubbed before storage, and resubmission MUST update one row per leader, phase and cycle.

#### Scenario: Missing or invalid answers are rejected

- **WHEN** a leader submits a survey missing an item or using a value of 9
- **THEN** validation returns required or range and no row is stored

#### Scenario: Comment identifiers are removed

- **WHEN** a comment contains an email address or phone number
- **THEN** the stored comment contains neither identifier

#### Scenario: Resubmission upserts the same row

- **WHEN** a leader submits the same phase and cycle twice
- **THEN** the existing response is updated and no duplicate row is created

### Requirement: Hong Kong scorecard period and thresholds

The scorecard MUST use Asia/Hong_Kong Monday boundaries and accept a query period of Hong Kong dates, defaulting to the four weeks ending on the next Monday; invalid or reversed ranges MUST fall back to that default. It MUST expose thresholds contact48h 1, leaderCheckinRate 0.8, prayerActivityRate 0.8 and matchedSurveyRate 0.8.

#### Scenario: Default period is four Hong Kong weeks

- **WHEN** no valid start and end dates are supplied
- **THEN** the period ends at the next Hong Kong Monday and starts 28 days earlier

#### Scenario: Reversed range uses the default

- **WHEN** the query start date is on or after the end date
- **THEN** the scorecard falls back to the default period

### Requirement: 48-hour contact and weekly activity metrics

The scorecard MUST flag crisis check-ins and support requests created in the period and measure first contact as the earliest valid same-group timestamp at or after the flag among care-note creation, follow-up creation, contact, completion and status-history contact entries; met48h MUST require contact within 48 hours. Weekly rows MUST report aggregate leader and member care activity without member names or free text.

#### Scenario: Care note within 48 hours meets contact

- **WHEN** a flagged crisis check-in is followed by a same-group care note 20 hours later
- **THEN** the flag is marked met48h with first contact time and contact rate counted

#### Scenario: Contacted time within 48 hours meets contact

- **WHEN** a same-group follow-up is marked contacted 3 hours after the flag and not completed
- **THEN** first contact is the contacted time, hoursToFirstContact is 3, met48h is true and the flag is not open

#### Scenario: Contacted then done is credited at contact time

- **WHEN** a follow-up is marked contacted 3 hours after the flag and done 72 hours after it
- **THEN** first contact is the earlier contacted time and met48h is true

#### Scenario: Late contacted time misses the threshold

- **WHEN** a follow-up is marked contacted 50 hours after the flag
- **THEN** first contact is the contacted time, met48h is false and the flag is not open

#### Scenario: Contact before the flag uses a later completion

- **WHEN** a follow-up created and contacted before the flag is completed after the flag
- **THEN** first contact is the completion time at or after the flag

#### Scenario: Legacy status history supplies contact time

- **WHEN** a legacy follow-up has no contactedAt value but its status history has a contacted entry after the flag
- **THEN** first contact uses that history timestamp

#### Scenario: Late or missing contact stays open

- **WHEN** no same-group care note or follow-up is recorded within 48 hours and no contact timestamp exists
- **THEN** the flag remains open and is excluded from met48h

#### Scenario: Weekly rows contain aggregate care activity

- **WHEN** members pray and leaders check in during a week
- **THEN** that week row reports the aggregate counts and participation rates

### Requirement: Matched survey results

The scorecard MUST report invited leaders, before and after counts, and item averages with deltas only for leaders who submitted both phases in the same cycle within the period; matchedRate MUST divide matched pairs by invited leaders, and rates with no denominator MUST be null rather than zero.

#### Scenario: Only matched leaders feed item averages

- **WHEN** one leader submitted both phases and another submitted only before
- **THEN** item averages and deltas use only the matched leader and matchedPairs counts one

#### Scenario: Empty rates are null

- **WHEN** a church has no flags or no matched surveys
- **THEN** the corresponding rate is null

### Requirement: Pastor scorecard and CSV export

The pastor scorecard page and `/api/pastor/scorecard/export` MUST require a signed-in pastor with current consent; the page shows the consent gate otherwise and the export MUST return 403 when the caller is not a pastor or lacks consent, and 404 when scorecard data is unavailable. The export MUST return a UTF-8 CSV attachment with flag, week and survey sections.

#### Scenario: Non-pastor export is forbidden

- **WHEN** a leader or signed-out visitor requests the pastor scorecard export
- **THEN** the response status is 403

#### Scenario: Pastor without consent is forbidden

- **WHEN** a pastor who has not accepted the current consent requests the export
- **THEN** the response status is 403

#### Scenario: Pastor exports scorecard CSV

- **WHEN** a consented pastor requests the export
- **THEN** a CSV attachment includes the flag, weekly and survey sections

### Requirement: Operator allowlist and cross-church reporting

An operator SHALL be an authenticated user whose email matches the comma-separated `PILOT_OPERATOR_EMAILS` allowlist, or a valid demo operator cookie while Supabase is unconfigured; `/ops/pilot` and `/api/ops/pilot/export` MUST return not found without an operator session and, when authorized, MUST show church tabs, aggregate totals, open flags and CSV data across churches.

#### Scenario: Non-operator is not found

- **WHEN** a signed-out visitor or non-allowlisted user opens `/ops/pilot`
- **THEN** the page returns not found

#### Scenario: Operator sees multiple churches and aggregate

- **WHEN** an allowlisted operator opens `/ops/pilot`
- **THEN** church tabs, per-church scorecards, aggregate row, open flags and weekly aggregate render

#### Scenario: Operator export is gated

- **WHEN** a non-operator requests `/api/ops/pilot/export`
- **THEN** the response status is 404

### Requirement: Pilot provisioning and preflight gates

Provisioning plans SHALL validate unique 12-48 character lowercase pilot keys, church names, pastor emails and unique leader emails, reuse existing state and report totals. Preflight MUST require three Supabase variables, nine migrations including care hub contacted status, catalog resources, three active pilot churches, active care links, leaders and a before survey for each leader; demo mode reports checks skipped.

#### Scenario: Duplicate or invalid specs block planning

- **WHEN** two churches share a leader email or a pilot key is too short
- **THEN** the plan has no churches and reports the validation errors

#### Scenario: Missing migration fails preflight

- **WHEN** the applied migrations omit the contacted status migration
- **THEN** preflight reports that migration as failed

#### Scenario: Demo mode skips hosted checks

- **WHEN** no Supabase variables are configured
- **THEN** preflight returns a passing demo-mode warning that hosted checks were skipped
