## MODIFIED Requirements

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
