# Pastor Care Specification

## Purpose

Defines the pastor care overview, church-scoped group care view and care hub: consent-gated early-warning ranking, shared evidence projection, support resolution and manual care records.

## Requirements

### Requirement: Pastor routes require role and staff consent

Pastor care routes SHALL require a signed-in pastor; users with another role are redirected to their own home, unauthenticated visitors are sent to landing or onboarding, and a pastor without the current pilot consent acceptance MUST see the consent gate; when the runtime lacks care storage the routes MUST show the care unavailable notice.

#### Scenario: Leader cannot open pastor care
- **WHEN** a signed-in leader requests a pastor care route
- **THEN** the response redirects to the leader workspace

#### Scenario: Pastor without consent sees gate
- **WHEN** a pastor has not accepted the current pilot consent version
- **THEN** the overview, group care and hub render the consent gate

#### Scenario: Missing care storage shows notice
- **WHEN** the active runtime has no care capability
- **THEN** the pastor care routes render the care unavailable notice

### Requirement: Overview ranks church groups by severity

The pastor care overview SHALL list the groups of the pastor's own church only, analyse each in pastor scope, and sort them with crisis first, then concern, watch and ok, breaking ties by group name; groups from another church MUST never appear.

#### Scenario: Severity order is deterministic
- **WHEN** a church has groups with ok, crisis, watch and concern severities
- **THEN** the overview lists crisis, concern, watch and ok in that order
- **AND** groups with equal severity are sorted by name

#### Scenario: Other churches are excluded
- **WHEN** groups exist in another church
- **THEN** none of them appear in the pastor's overview

### Requirement: Overview summarises church attention metrics

The overview SHALL show church-wide attention tiles for groups needing attention, current crisis flags, open support requests, overdue follow-ups and shared open prayers, computed from deterministic pastor-scope analyses of privacy-projected evidence only, and MUST show the church invite code. Unshared follow-ups and hidden evidence MUST NOT change group analyses, tile totals or hub counts.

#### Scenario: Tiles aggregate group analyses

- **WHEN** groups contain a crisis flag, an open support request and an overdue follow-up
- **THEN** the overview tiles reflect those totals and display the invite code

#### Scenario: Unshared past-due follow-up does not affect overview metrics

- **WHEN** a group has only an unshared past-due follow-up
- **THEN** the overview analysis, severity, overdue count and hub counts ignore that row

### Requirement: Overview lists shared prayers and open support requests

The overview SHALL list only projected non-redacted prayers and open support requests, each with group name and permitted details, and MUST NOT render hidden or redacted prayer content, member notes or unshared rows.

#### Scenario: Unshared crisis prayer is not listed
- **WHEN** a group has an unshared prayer flagged as crisis
- **THEN** the prayer list omits its name and body

#### Scenario: Open support request appears once
- **WHEN** a group sends an open support request
- **THEN** the support list shows it with its group and message

### Requirement: Pastor resolves support requests in the same church

A pastor SHALL resolve an open support request belonging to their own church with a resolution timestamp; resolving a request from another church MUST fail, and resolved requests MUST disappear from open lists and counts.

#### Scenario: Pastor resolves own-church request
- **WHEN** a pastor resolves a support request in their church
- **THEN** it becomes resolved and leaves the open list

#### Scenario: Cross-church resolution fails
- **WHEN** a pastor tries to resolve a support request in another church
- **THEN** the request stays open

### Requirement: Pastor group care is limited to the same church

The pastor group care route SHALL render for groups in the pastor's own church and MUST return not found for groups in another church or unknown groups; the page SHALL show the group brief, leader name, pulse trend, shared timeline, themes, follow-ups, allowed resource stats and group link-sharing if present.

#### Scenario: Pastor opens own-church group care
- **WHEN** a pastor opens the care route for a group in their church
- **THEN** the page renders the group brief, timeline and follow-up controls

#### Scenario: Other church group is not found
- **WHEN** a pastor opens the care route for another church's group
- **THEN** the response is not found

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

### Requirement: Pastor manually records care notes, follow-ups and events

A pastor SHALL create manual care-note, follow-up and event records: care notes and follow-ups MUST require a group in their church and store share-with-pastor true, while an event MAY be church-wide or scoped to an own-church group; free-text fields MUST be scrubbed and invalid or cross-church submissions rejected.

#### Scenario: Church-wide event is stored
- **WHEN** a pastor creates a manual event without a group
- **THEN** the event is stored for the church with a scrubbed title

#### Scenario: Group record crosses churches is rejected
- **WHEN** a pastor supplies a group from another church
- **THEN** the record is rejected and nothing is stored

#### Scenario: Manual follow-up starts open
- **WHEN** a pastor creates a valid manual follow-up for an own-church group
- **THEN** it is stored open and shared with the pastor

### Requirement: Pastor prayer views omit engagement and severity aggregate counters

Pastor overview and group care views SHALL continue to show shared prayers and crisis visibility per baseline `projectForViewer` rules, MUST NOT render reaction totals, seen counts or new watch/concern aggregate-only placeholder prayer streams, and MUST NOT expose member names, notes, prayer bodies, themes, subjects or contact state on redacted or anonymous rows (visibility comes from projection).

#### Scenario: Pastor group view shows crisis flag without counters

- **WHEN** a pastor opens a group containing a shared prayer, an unshared crisis prayer and non-crisis unshared prayers with legacy engagement rows
- **THEN** view follows baseline shared/crisis projection and renders no reaction, seen or unshared non-crisis placeholder rows
