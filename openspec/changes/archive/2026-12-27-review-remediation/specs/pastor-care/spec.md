## MODIFIED Requirements

### Requirement: Overview summarises church attention metrics

The overview SHALL show church-wide attention tiles for groups needing attention, current crisis flags, open support requests, overdue follow-ups and shared open prayers, computed from deterministic pastor-scope analyses of privacy-projected evidence only, and MUST show the church invite code. Unshared follow-ups and hidden evidence MUST NOT change group analyses, tile totals or hub counts.

#### Scenario: Tiles aggregate group analyses

- **WHEN** groups contain a crisis flag, an open support request and an overdue follow-up
- **THEN** the overview tiles reflect those totals and display the invite code

#### Scenario: Unshared past-due follow-up does not affect overview metrics

- **WHEN** a group has only an unshared past-due follow-up
- **THEN** the overview analysis, severity, overdue count and hub counts ignore that row

### Requirement: Pastor group view projects shared evidence and hides unshared rows

The pastor group timeline SHALL include only pastor-visible evidence: check-ins, prayers, care notes and follow-ups shared with the pastor, all support requests and own-church events and attendance; group analysis, pulse trend and leader name MUST derive from that projected evidence. An unshared crisis check-in or prayer MUST appear only as a redacted safety flag with no name, body, note or themes, and unshared non-crisis rows MUST be omitted.

#### Scenario: Shared prayer shows its body

- **WHEN** a member shares a prayer with the pastor
- **THEN** the timeline shows the display name and scrubbed body

#### Scenario: Unshared crisis check-in is a flag only

- **WHEN** a member has an unshared check-in flagged as crisis
- **THEN** the timeline shows a safety flag without the member name or note

#### Scenario: Unshared follow-up is hidden

- **WHEN** a leader creates a follow-up without sharing it with the pastor
- **THEN** the follow-up does not appear in the pastor's timeline, analysis or trend

### Requirement: Pastor hub shows church care stats and records

The care hub SHALL show the pastor's church stats for linked records, connector runs, open follow-ups counting open and contacted statuses, and allowed teaching resources, plus connector cards, import controls, manual record controls, connector run history and the shared timeline; linked records and open follow-ups MUST be counted from privacy-projected evidence, and records from other churches MUST never appear.

#### Scenario: Hub counts contacted follow-ups as open

- **WHEN** a church has an open, a contacted and a done follow-up
- **THEN** the hub open follow-up tile reports two

#### Scenario: Unshared follow-ups are excluded from hub counts

- **WHEN** a church has an unshared open follow-up
- **THEN** the hub open-follow-up and linked-record counts exclude it

#### Scenario: Hub timeline is church-scoped

- **WHEN** another church has care evidence
- **THEN** none of it appears in this pastor's hub timeline or runs
