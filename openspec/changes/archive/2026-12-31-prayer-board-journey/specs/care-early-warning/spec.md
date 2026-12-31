## ADDED Requirements

### Requirement: Prayer concern signal is deterministic and placed after explicit contact requests

`analyzeCare` SHALL emit at most one `prayer_concern` signal (`concern` level) when projected analysis evidence contains non-crisis `concern` prayers from the last 14 days, MUST NOT emit a `prayer_watch` engine signal, and SHALL order `contact_request` ahead of `prayer_concern` in fixed `SIGNAL_ORDER` while keeping all existing thresholds, window lengths and severity levels unchanged. AI MUST NOT change signals, their order or severity.

#### Scenario: Explicit contact request outranks prayer concern

- **WHEN** group analysis inputs contain both a visible recent contact request and non-crisis `concern` prayers
- **THEN** `contact_request` appears before `prayer_concern` and no `prayer_watch` signal is emitted

#### Scenario: Old or watch-only prayers emit no concern signal

- **WHEN** a group has only `watch` prayers or `concern` prayers older than 14 days
- **THEN** no `prayer_concern` signal is produced
