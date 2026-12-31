# Care Evidence and Privacy Specification

## Purpose

Defines the care evidence model and the single viewer-scoped visibility projection that protects member details, unshared crisis records and free text across every care view.

## Requirements

### Requirement: Typed care evidence with provenance

The system SHALL store care records as typed evidence (check-in, prayer, care note, support request, event, attendance, follow-up) with church and optional group scope, timestamps, scrub-safe content and provenance identifying the native channel or the import connector, batch and external id.

#### Scenario: Native check-in stores channel and consent

- **WHEN** a member submits a check-in through the care link
- **THEN** it is stored with the native checkin channel, the linked group scope and the submitted consent version

#### Scenario: Imported rows keep provenance

- **WHEN** a CSV import appends care notes, events, attendance or follow-ups
- **THEN** each record carries import provenance with connector id, batch id, importing actor and external id when supplied

### Requirement: Single viewer-scoped visibility projection

All evidence visibility SHALL be decided by the central projection for a member, leader or pastor viewer; rows the viewer may not see MUST be omitted, and church-wide events and attendance MUST be visible only to staff of the owning church.

#### Scenario: Leader cannot see another group

- **WHEN** a leader views evidence from a group they do not lead
- **THEN** no row from that group is returned

#### Scenario: Member sees only eligible prayers

- **WHEN** a member views evidence for their linked group
- **THEN** only group-visible, non-crisis prayers are returned

#### Scenario: Church-wide records stay in the church

- **WHEN** a pastor views church evidence
- **THEN** events and attendance for their church are included and rows from another church are not

### Requirement: Unshared member records are redacted

For leaders and pastors, an unshared member check-in or prayer that carries a crisis flag (or, for leaders, a contact request) SHALL be returned only as a redacted placeholder with member name, note, prayer body, themes and contact flag removed; fully shared rows SHALL keep their content.

#### Scenario: Leader sees a redacted crisis check-in

- **WHEN** a leader views an unshared member check-in flagged as crisis
- **THEN** the projection returns a redacted placeholder with null display name and note and empty themes

#### Scenario: Pastor sees a redacted crisis prayer

- **WHEN** a pastor views an unshared prayer flagged as crisis
- **THEN** the projection returns a redacted placeholder with a null name and empty body

#### Scenario: Shared check-in keeps content

- **WHEN** a member shares a check-in with the leader and provides a display name
- **THEN** the leader projection includes the display name and scrubbed note

### Requirement: Members never see crisis or leader-only prayer content

The member projection SHALL exclude every non-prayer record, every leader-only prayer and every prayer flagged as crisis, even when those records are visible to leaders or pastors.

#### Scenario: Mixed prayer list on the member page

- **WHEN** a group contains group-visible, leaders-only, answered and crisis prayers
- **THEN** the member page shows only the non-crisis group-visible prayers with their prayed count and answered state

### Requirement: Privacy filtering never happens in the UI

Pages, components and route handlers SHALL consume projected evidence or explicit redaction flags and MUST NOT re-implement visibility checks or pass raw hidden fields into client props or copied text.

#### Scenario: Unshared crisis record renders as a flag only

- **WHEN** a leader or pastor page renders an unshared crisis record
- **THEN** the page shows only the localized safety flag and no member name, note, prayer body or theme appears in the output or serialized props

### Requirement: Free text is scrubbed before storage and AI

Every free-text care or survey field SHALL be scrubbed of emails, phones, HKIDs and messenger handles before storage and before any LLM call; display names MUST be stored only when the member opts in and supplies a non-empty name.

#### Scenario: Contact details are removed

- **WHEN** free text containing an email address, Hong Kong phone number or HKID is submitted
- **THEN** the stored text and any LLM input contain none of those identifiers

#### Scenario: No name opt-in stores no name

- **WHEN** a member leaves the share-with-leader option off or the display name blank
- **THEN** no display name is stored for that member

### Requirement: Crisis detection keeps a keyword safety net

Crisis classification SHALL combine LLM analysis of scrubbed text with a keyword check on the original text, and if processing fails the action MUST still run the keyword check on the submitted text and return that crisis flag.

#### Scenario: Keyword catches what the LLM misses

- **WHEN** submitted text contains crisis keywords but the LLM reports no crisis
- **THEN** the submission returns crisis true

#### Scenario: Fallback on failure

- **WHEN** submission throws before analysis completes
- **THEN** the action response still carries the keyword crisis result and the form shows crisis resources

### Requirement: Hosted database boundary enforces projection

In hosted mode, care tables SHALL deny anonymous and direct broad reads, with leaders and pastors reading evidence only through security-definer RPCs that scope by owned group or church and sharing flag, while service-role writes stay server-side.

#### Scenario: Anonymous client cannot read care evidence

- **WHEN** an anonymous Supabase client queries the care evidence table
- **THEN** the query returns no rows or is denied

#### Scenario: Leader evidence RPC is scoped

- **WHEN** a leader calls the leader evidence RPC
- **THEN** it returns evidence for a group they lead only

#### Scenario: Hosted SQL assertions pass

- **WHEN** hosted SQL checks run against the care hub schema
- **THEN** RLS and RPC assertions pass

### Requirement: Prayer projections never expose tier to members or actor references to staff

`projectForViewer` and the `visible*` helpers SHALL remain the only source of evidence visibility; member projections strip severity tiers and all actor/browser reference identifiers, and staff projections never expose cookie values or reaction actor references. Redacted or anonymous rows never reveal names, notes, prayer bodies, themes, subjects or contact state, and visibility comes from projection.

#### Scenario: Projected evidence contains no browser reference

- **WHEN** member, leader and pastor projections are computed over prayer rows
- **THEN** none of the projected objects contain `actorRef` or browser cookie identifiers and member projections contain no severity tier

#### Scenario: Pages perform no filtering of their own

- **WHEN** member, leader and pastor prayer pages render
- **THEN** lists come from `visiblePrayerBoard` or service views built on `projectForViewer` rather than page-level filtering
