## REMOVED Requirements

### Requirement: 48-hour contact and weekly activity metrics

**Reason**: Same-group care-note and follow-up-creation timestamps credited every flag in the group, so the metric reported false positives and omitted member contact requests.

**Migration**: Replaced by the flag-bound leader-confirmed 48-hour outreach metric below; aggregate weekly activity rows are retained unchanged.

## ADDED Requirements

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
