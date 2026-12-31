# Spec Delta

## ADDED Requirements

### Requirement: Prayer severity signals are deterministic

Within 14 days, a concern-tier prayer SHALL emit a concern-level prayer_concern signal and a watch-tier non-crisis prayer a watch-level prayer_watch signal; crisis-tier prayers MUST feed only the existing crisis signal. Signals MUST derive deterministically from projected evidence and aggregate-only prayer rows, add the member_contact suggestion for prayer_concern, and AI MUST NOT alter tiers, signals or severity.

#### Scenario: Concern prayer raises prayer_concern
- **WHEN** a group has a concern-tier prayer within the last 14 days
- **THEN** the analysis includes a concern-level prayer_concern signal and the member_contact suggestion

#### Scenario: Watch prayer raises prayer_watch only
- **WHEN** a group has a watch-tier non-crisis prayer within the last 14 days
- **THEN** the analysis includes a watch-level prayer_watch signal and no concern suggestion

#### Scenario: Crisis prayer is not duplicated
- **WHEN** a group has a crisis-tier prayer within the last 14 days
- **THEN** the crisis signal lists it and no prayer_concern or prayer_watch signal is emitted for that prayer

#### Scenario: Old prayer tiers do not signal
- **WHEN** concern and watch prayers occurred more than 14 days ago
- **THEN** no prayer_concern or prayer_watch signal is emitted

#### Scenario: Aggregate-only rows contribute without leaking content
- **WHEN** pastor analysis receives an aggregate-only concern prayer placeholder
- **THEN** the prayer_concern signal and severity reflect it without any name, body, themes or evidence identifier

#### Scenario: New signal labels resolve in both locales
- **WHEN** the active locale is English or Traditional Chinese
- **THEN** the prayer_concern and prayer_watch labels resolve from both catalogs with matching keys
