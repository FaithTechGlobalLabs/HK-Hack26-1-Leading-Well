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

### Requirement: Flag-bound leader-confirmed 48-hour outreach metric

The 48-hour outreach rate MUST credit a reachable flag only when a valid outreach confirmation timestamp on that same flag is at or after flag creation and within 48 hours; invalid pre-flag or unparseable timestamps count as absent. Reachable flags exclude leader support requests and non-opt-in anonymous flags, and empty rates are null. Redacted or anonymous rows never reveal names, notes, prayer bodies, themes, subjects or contact state, and visibility comes from projection.

#### Scenario: Group care note creates zero new credit

- **WHEN** two reachable member flags exist and an unrelated same-group care note is created 2 hours later
- **THEN** the leader-confirmed met48hCount is 0 and both flags have met48h false, while the parallel legacy summary still reports 2 legacy met flags and legacyOnlyMetCount 2

#### Scenario: Follow-up task creation or name match creates zero new credit

- **WHEN** a leader creates an uncontacted follow-up 3 hours after a reachable flag without outreachConfirmedAt, even with the member name in its subject
- **THEN** neither follow-up creation nor name matching credits the earlier flag, and the flag hoursToConfirmation is null

#### Scenario: Flag-bound confirmation within 48 hours meets contact

- **WHEN** a leader records outreachConfirmedAt on reachable flag A 10 hours after creation and flag B in the same group stays unconfirmed
- **THEN** only flag A is marked met48h true with hoursToConfirmation 10, flag B stays met48h false, and unconfirmedCount increments for flag B only

#### Scenario: Late flag-bound confirmation misses threshold

- **WHEN** outreachConfirmedAt on a reachable flag is 50 hours after creation
- **THEN** outreachConfirmedAt is non-null, hoursToConfirmation is 50, met48h is false, and the flag is not counted in unconfirmedCount

#### Scenario: Pre-flag confirmation timestamp is ignored

- **WHEN** outreachConfirmedAt on a reachable flag is earlier than the flag creation time or unparseable
- **THEN** outreachConfirmedAt is treated as null, hoursToConfirmation is null, met48h is false, and the flag is counted in unconfirmedCount

#### Scenario: Confirmation followed by later completion uses confirmation time

- **WHEN** a leader confirms outreach 3 hours after the flag and later completes the follow-up at 72 hours
- **THEN** hoursToConfirmation is 3 and met48h is true

#### Scenario: Weekly rows contain aggregate care activity

- **WHEN** members pray and leaders check in during a Hong Kong Monday 00:00 to next Monday 00:00 week
- **THEN** that week row reports aggregate counts and participation rates with no member names or free text

### Requirement: Reachable member flag denominator and aggregate-only open invitations

Reachable member flags in the period (selected by flag creation time) MUST be member-authored check-ins shared with the leader that carry a crisis or contact-request flag, plus follow-ups with a non-blank subject in any status. Unshared member crisis or contact-request check-ins MUST increment only an aggregate open-invitation count with no per-item rows and no confirmation credit. Leader-authored check-ins are excluded from both counts.

#### Scenario: Shared member contact request enters denominator as contact_request

- **WHEN** a member submits a non-crisis wantsContact check-in shared with the leader
- **THEN** the flag appears in the reachable flags list with kind contact_request

#### Scenario: Blank subject follow-up excluded and completed named follow-up kept

- **WHEN** the period contains a follow-up with whitespace-only subject and a named follow-up with status done
- **THEN** only the named follow-up is reachable, both unconfirmed entries count in unconfirmedCount, and no subject text appears in CSV output

#### Scenario: Unshared member flags count only as open invitations

- **WHEN** member crisis and wantsContact check-ins are not shared with the leader even if payloads carry outreachConfirmedAt
- **THEN** openInvitationCount increments for each, outreach flags contain no entries for them, and met48hCount stays 0

#### Scenario: Leader-authored crisis check-in excluded

- **WHEN** a leader submits a crisis check-in in the period
- **THEN** reachableCount and openInvitationCount are unchanged

#### Scenario: Empty denominator yields null rate

- **WHEN** the period has no reachable member flags
- **THEN** reachableCount is 0 and leader-confirmed contactRate48h is null rather than NaN or 0

### Requirement: Leader support request response summary uses resolution time

Leader support requests in the period MUST be reported separately from member outreach as a response summary using resolution timestamps only: count, count resolved within 48 hours of creation, rate within 48 hours (null when count is zero), and median hours to resolve over resolved rows with a valid resolution time at or after creation. Support requests never enter the reachable member denominator or the leader-confirmed rate.

#### Scenario: Resolution timestamps feed the 48-hour support summary

- **WHEN** the period has support requests resolved at 10 hours and 60 hours plus one still open
- **THEN** count is 3, resolvedWithin48h is 1, rate48h is 0.3333, and medianHoursToResolve is 35

#### Scenario: Empty support request set yields null summary rates

- **WHEN** the period has no support requests
- **THEN** count is 0, rate48h is null, and medianHoursToResolve is null

### Requirement: Scorecard exports label self-reported confirmations and parallel legacy metric

During parallel reporting of at least one full Hong Kong Monday 00:00 to next Monday 00:00 week, scorecard pages and exports MUST show the legacy 48-hour rate and the leader-confirmed rate side by side, with metric basis label leader-confirmed. Exports MUST use explicit legacy and leader-confirmed column names, keep legacy per-flag and weekly rows, report legacyOnlyMetCount as observable divergence only, and omit member free text.

#### Scenario: Export shows explicit columns and self-report label

- **WHEN** a pastor or operator exports scorecard data
- **THEN** the CSV contains legacyContactRate48h, leaderConfirmedContactRate48h, reachableFlagCount, openInvitationCount, and metricBasis value leader-confirmed without member names or subjects

#### Scenario: Legacy summary retained during parallel cycle

- **WHEN** legacy care-note rules credit flags that have no outreach confirmation
- **THEN** the legacy summary keeps flagCount, flagsMet48h, openFlags and contactRate48h, top-level legacy fields match the legacy formula, and legacyOnlyMetCount counts legacy met flags absent from the new met set

#### Scenario: Operator aggregate weights by summed counts

- **WHEN** churches have different reachable counts
- **THEN** aggregate leaderConfirmedContactRate48h equals summed met48hCount divided by summed reachableCount, null when the sum is 0, and never averages church rates
