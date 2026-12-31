# Spec Delta

## MODIFIED Requirements

### Requirement: Overview summarises church attention metrics

The overview SHALL show church-wide attention tiles for groups needing attention, current crisis flags, open support requests, overdue follow-ups and shared open prayers, computed from deterministic pastor-scope analyses of privacy-projected evidence and contentless aggregate-only prayer rows only, and MUST show the church invite code. Unshared follow-ups and hidden evidence MUST NOT change group analyses, tile totals or hub counts.

#### Scenario: Tiles aggregate group analyses
- **WHEN** groups contain a crisis flag, an open support request and an overdue follow-up
- **THEN** the overview tiles reflect those totals and display the invite code

#### Scenario: Unshared past-due follow-up does not affect overview metrics
- **WHEN** a group has only an unshared past-due follow-up
- **THEN** the overview analysis, severity, overdue count and hub counts ignore that row

### Requirement: Overview lists shared prayers and open support requests

The overview SHALL list only projected non-redacted prayers and open support requests, each with group name, permitted details and the prayer severity tier, and MUST NOT render hidden or redacted prayer content, member notes or unshared rows.

#### Scenario: Unshared crisis prayer is not listed
- **WHEN** a group has an unshared prayer flagged as crisis
- **THEN** the prayer list omits its name and body

#### Scenario: Shared concern prayer shows its severity
- **WHEN** a prayer shared with the pastor carries a concern severity tier
- **THEN** the prayer list shows the prayer with its severity label and permitted details

#### Scenario: Unshared non-crisis prayer is not listed
- **WHEN** a group has an unshared concern-tier prayer
- **THEN** the prayer list omits it while aggregate counts include it

#### Scenario: Open support request appears once
- **WHEN** a group sends an open support request
- **THEN** the support list shows it with its group and message

### Requirement: Pastor group view projects shared evidence and hides unshared rows

The pastor group timeline SHALL include only pastor-visible evidence: check-ins, prayers, care notes and follow-ups shared with the pastor, all support requests and own-church events and attendance; group analysis, pulse trend and leader name MUST derive from that projected evidence plus aggregate-only prayer rows. An unshared crisis check-in or prayer MUST appear only as a redacted safety flag with no name, body, note or themes, and unshared non-crisis rows MUST be omitted from the timeline.

#### Scenario: Shared prayer shows its body
- **WHEN** a member shares a prayer with the pastor
- **THEN** the timeline shows the display name and scrubbed body

#### Scenario: Unshared crisis check-in is a flag only
- **WHEN** a member has an unshared check-in flagged as crisis
- **THEN** the timeline shows a safety flag without the member name or note

#### Scenario: Unshared non-crisis prayer contributes counts only
- **WHEN** a member has an unshared concern-tier prayer
- **THEN** the timeline omits it while group analysis and journey counts include its severity

#### Scenario: Unshared follow-up is hidden
- **WHEN** a leader creates a follow-up without sharing it with the pastor
- **THEN** the follow-up does not appear in the pastor's timeline, analysis or trend

## ADDED Requirements

### Requirement: Pastor sees aggregate prayer severity without unshared content

The pastor care overview and group care page SHALL show aggregate counts of watch, concern and crisis prayers per group, derived from deterministic analysis over projected and aggregate-only prayer data. Unshared non-crisis prayers MUST contribute counts and signals only and MUST NOT appear in lists, timelines, page props or copied text.

#### Scenario: Overview shows aggregate prayer severity counts
- **WHEN** a group has unshared concern and watch prayers and no shared prayer
- **THEN** the group's overview shows nonzero concern and watch prayer counts and lists no prayer content

#### Scenario: Unshared prayer details stay out of the group page
- **WHEN** a pastor opens the group care page with unshared non-crisis prayers
- **THEN** no member name, prayer body, theme, identifier or contact state from those prayers appears in output or serialized props

#### Scenario: Aggregate counts match deterministic analysis
- **WHEN** pastor-scope analysis runs on the same church evidence
- **THEN** the displayed watch, concern and crisis prayer counts equal the analysis totals
