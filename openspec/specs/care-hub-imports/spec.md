# Care Hub Imports Specification

## Purpose

Defines CSV connector imports into the care hub: connector registry and templates, guarded input envelopes, all-or-nothing row validation, idempotent dedupe, provenance and run history.

## Requirements

### Requirement: CSV connectors and planned connectors

The hub SHALL offer four CSV import connectors named care_notes, events, attendance and follow_ups, each declaring required and optional columns with a sample CSV, and only these four accept CSV import. The `whatsapp` connector MUST appear as an inbound WhatsApp capture connector with explicit configuration status and no CSV upload input, while `google_sheets` and `church_management` MUST remain planned connectors accepting no upload.

#### Scenario: Four CSV connectors are listed

- **WHEN** a pastor opens the hub connectors section
- **THEN** care notes, events, attendance and follow-ups show CSV upload controls with their columns and sample

#### Scenario: Planned connectors accept no import

- **WHEN** a pastor opens the hub connectors panel
- **THEN** `google_sheets` and `church_management` are labelled planned with no working import action

#### Scenario: WhatsApp shows inbound capture status without CSV upload

- **WHEN** a pastor views the connectors panel
- **THEN** `whatsapp` shows inbound leader WhatsApp capture with its configured or not-configured state and has no CSV upload input

### Requirement: Connector template download

The template route `/api/care/template/<connector>` SHALL return a UTF-8 CSV attachment containing the connector's sample header and rows for each of the four CSV connectors, and MUST return not found for any unknown connector identifier.

#### Scenario: Known connector returns template
- **WHEN** a client requests the template for `follow_ups`
- **THEN** the response is a CSV attachment with the follow-up sample columns and row

#### Scenario: Unknown connector returns not found
- **WHEN** a client requests a template for an unknown connector
- **THEN** the response status is 404

### Requirement: Import requires a pastor and guarded envelope

Only a signed-in pastor SHALL start a connector import. The import MUST reject an empty CSV, content over 512 KiB, more than 1000 data rows, an unknown connector and teaching_resources with their specific error codes, returning zero imported and zero skipped rows without recording a successful run.

#### Scenario: Oversized or empty upload is rejected
- **WHEN** a pastor submits an empty file, more than 512 KiB, or more than 1000 data rows
- **THEN** the import returns the matching error and nothing is stored

#### Scenario: Non-pastor cannot import
- **WHEN** a leader or signed-out visitor attempts an import action
- **THEN** the request is rejected and no evidence or run is stored

#### Scenario: Teaching resources connector is rejected here
- **WHEN** a pastor submits connector teaching_resources through care hub import
- **THEN** the import returns the teaching_resources error and stores nothing

### Requirement: Row validation is all-or-nothing

The import SHALL validate every row before appending anything: missing required columns MUST report a row 1 error, and each row with a missing value, invalid date, invalid enum, invalid integer or boolean, or unknown group name MUST report its row, column and code; if any error exists, zero rows are inserted and a failed run is recorded with the error count.

#### Scenario: One bad row blocks the whole file
- **WHEN** a care notes CSV has valid rows plus one row with an invalid occurred_at date
- **THEN** no rows are imported and the error list identifies that row and column

#### Scenario: Missing column is reported
- **WHEN** a required column is absent from the header
- **THEN** the import reports a missing column error for row 1 and inserts nothing

#### Scenario: Unknown group name is rejected
- **WHEN** a row names a group that does not exactly match a group in the pastor's church
- **THEN** the row reports unknown_group and no group is created

#### Scenario: Failed run is recorded
- **WHEN** validation fails with three row errors
- **THEN** a connector run is recorded for that connector with zero inserted, zero skipped and three errors

### Requirement: Care note and event row rules

Care note rows SHALL require occurred_at, group, title and body, with optional subject and share_with_pastor defaulting to true, and MUST store a scrubbed title and body in an existing group. Event rows SHALL require occurred_at, title and a kind among service, workshop, class, group_meeting and care_event, with optional group and location, where a blank group stores a church-wide event.

#### Scenario: Valid care note is stored
- **WHEN** a care notes row has a valid date, existing group, title and body
- **THEN** a care note is stored in that group with the default shared-with-pastor flag true

#### Scenario: Church-wide event has no group
- **WHEN** an events row has a valid kind and blank group
- **THEN** an event is stored for the church with no group and the trimmed location

#### Scenario: Invalid event kind is rejected
- **WHEN** an events row uses a kind outside the allowed list
- **THEN** the row reports an invalid enum error and the import inserts nothing

### Requirement: Attendance row rules

Attendance rows SHALL require occurred_at, event, a valid kind and a non-negative integer attended count, with optional positive integer invited and optional group; the scrubbed event name, kind, attended count, invited count or null, and matched group MUST be stored as attendance evidence for an existing group when supplied.

#### Scenario: Valid attendance row is stored
- **WHEN** an attendance row has a valid date, event name, kind, attended count and invited count
- **THEN** attendance evidence is stored with those values and optional group null when blank

#### Scenario: Invalid attendance count is rejected
- **WHEN** the attended value is negative, non-numeric or the invited value is zero
- **THEN** the row reports an invalid integer error and nothing is imported

### Requirement: Follow-up row rules

Follow-up rows SHALL require title, group and due_at, with optional occurred_at defaulting to the import time, subject, share_with_pastor defaulting to true and status defaulting to open; accepted statuses are open, contacted and done, stored with an empty history and null contacted and completed timestamps.

#### Scenario: Contacted row imports with empty trail
- **WHEN** a follow-up row specifies status contacted
- **THEN** it is stored with status contacted, null contactedAt and completedAt, and an empty status history

#### Scenario: Blank status defaults to open
- **WHEN** a follow-up row omits status
- **THEN** it is stored with status open

#### Scenario: Unknown status fails import
- **WHEN** a follow-up row specifies status waiting
- **THEN** the row reports an invalid enum error and nothing is inserted

### Requirement: Idempotent dedupe by external id or row hash

Imported rows SHALL receive a dedupe key made from the connector id and the trimmed external_id when present, otherwise the connector id and a hash of the normalized row; rows whose key already exists MUST be skipped, duplicate keys inside one file MUST be skipped, and the result MUST report imported and skipped counts.

#### Scenario: Re-import skips existing rows
- **WHEN** the same CSV with the same external ids is imported twice
- **THEN** the second import reports zero inserted and the matching skipped count

#### Scenario: Row hash dedupes without external id
- **WHEN** two files contain identical rows without external ids
- **THEN** the second import skips them using the normalized row hash

### Requirement: Import records provenance and run history

Each imported record SHALL carry import provenance with connector id, external id when present, batch id equal to the run id, importing pastor id and import time; every completed import MUST record a connector run with id, church, connector, importer, time, inserted, skipped and error counts, listed newest first for that church only.

#### Scenario: Successful import records one run
- **WHEN** an import inserts three rows and skips one
- **THEN** one connector run records three inserted, one skipped and zero errors, and each new record carries that run as its batch

#### Scenario: Runs are church-scoped
- **WHEN** another church has connector runs
- **THEN** they do not appear in this pastor's hub run history

### Requirement: Import applies PII scrubbing before storage

Connector rows SHALL scrub free-text fields such as titles, care note bodies, event names and follow-up titles with the PII scrubber before storage; a required text field that becomes empty after scrubbing MUST fail that row with a missing value error so the whole import is rejected.

#### Scenario: Contact details are removed on import
- **WHEN** an imported care note body contains a phone number or email address
- **THEN** the stored body contains neither identifier

#### Scenario: PII-only required text fails the row
- **WHEN** a follow-up title consists only of an email address so scrubbing leaves it empty
- **THEN** the row reports missing_value and the import inserts nothing
