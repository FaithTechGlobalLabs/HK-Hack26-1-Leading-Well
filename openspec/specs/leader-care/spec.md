# Leader Care Specification

## Purpose

Defines the leader workspace and group care dashboard: role and consent gates, owned-group access, care snapshots, check-ins, prayers, care notes, follow-ups and support requests.

## Requirements

### Requirement: Leader routes require role and staff consent

Leader routes SHALL require a signed-in leader; unauthenticated visitors are sent to the landing page, users with another role are redirected to their own home, and a leader without acceptance of the current pilot consent version MUST see the consent gate instead of workspace content.

#### Scenario: Leader without consent sees gate
- **WHEN** a signed-in leader has not accepted the current pilot consent version
- **THEN** the workspace and group care routes render the consent gate

#### Scenario: Pastor cannot open leader workspace
- **WHEN** a signed-in pastor requests `/leader`
- **THEN** the response redirects to the pastor care overview

#### Scenario: Consented leader sees workspace
- **WHEN** a signed-in leader has accepted the current consent version
- **THEN** the workspace content renders

### Requirement: Workspace lists only owned groups with seasons

The leader workspace SHALL list only groups where the signed-in user is the leader, showing each group name, language, RightNow access state and its seasons with response counts and status links; it MUST offer forms to create a group and to create seasons for owned groups, rejecting access to any other group.

#### Scenario: Groups owned by other leaders are hidden
- **WHEN** the church has groups led by another leader
- **THEN** they do not appear on this leader's workspace

#### Scenario: Seasons show response counts
- **WHEN** an owned group has a season with three responses
- **THEN** the group card shows the season with its status and response count

#### Scenario: Leader creates an owned group or season
- **WHEN** a leader submits a valid new group or season
- **THEN** the record is created for that leader and the workspace lists it after refresh

### Requirement: Group cards show deterministic care snapshot

When the active runtime provides care storage and a leader's group has evidence, the workspace group card SHALL show a care snapshot with severity badge, localized deterministic summary and counts of check-ins, open follow-ups and overdue follow-ups; AI may only change summary wording, and severity, signals and stats MUST come from the fixed engine.

#### Scenario: Snapshot shows engine severity and stats
- **WHEN** a group has evidence analysed in leader scope
- **THEN** its card shows the same severity and counts as deterministic analysis and a localized summary

#### Scenario: Workspace notes missing care storage
- **WHEN** the runtime has no care capability
- **THEN** the workspace shows the care unavailable notice and renders no snapshot

### Requirement: Group care dashboard requires ownership

The leader group care route SHALL render only for a group the signed-in user leads; other or unknown group identifiers MUST return not found, and when care storage is unavailable the route MUST render the care unavailable notice rather than failing.

#### Scenario: Owning leader opens group care
- **WHEN** a leader opens the care route for a group they lead
- **THEN** the page renders the care brief, pulse trend, sharing link, prayer board, timeline and support forms

#### Scenario: Leader cannot open another group's care
- **WHEN** a leader opens the care route for a group led by someone else or an unknown group
- **THEN** the response is not found

### Requirement: Leader views use projected evidence and redact unshared records

Every timeline, prayer board, member list and dashboard read for a leader SHALL include only viewer-visible evidence; an unshared member check-in flagged as crisis or requesting contact and an unshared crisis prayer MUST appear only as redacted flags with no member name, note, prayer body, themes, contact flag or subject exposed in output or serialized props.

#### Scenario: Unshared crisis check-in renders redacted
- **WHEN** a group has an unshared member check-in with a crisis flag
- **THEN** the leader sees a safety flag only and no name, note or themes

#### Scenario: Shared member check-in keeps its content
- **WHEN** a member shared a check-in with a display name
- **THEN** the shared section shows the name and scrubbed note

#### Scenario: Timeline order is newest first
- **WHEN** the group has visible records at different times
- **THEN** the timeline lists the newest visible record first

### Requirement: Leader check-in submission validates and stores scrubbed note

A leader check-in SHALL require four 1-5 ratings, optional capacity 1-5 and an optional note up to 1000 characters for a group the caller leads; it MUST be stored as a leader-authored check-in in that group with share-with-pastor state, a scrubbed note, themes and crisis state, and invalid or unowned submissions MUST be rejected while keeping any keyword crisis flag.

#### Scenario: Valid leader check-in is stored
- **WHEN** a leader submits valid pulse ratings and a note for an owned group
- **THEN** the check-in is stored with the leader as author and appears in leader check-ins

#### Scenario: Invalid ratings are rejected
- **WHEN** a leader submits a rating outside 1-5
- **THEN** the result is not ok and the note's keyword crisis flag is preserved

#### Scenario: Unowned group is rejected
- **WHEN** a leader submits a check-in for a group they do not lead
- **THEN** the result is not ok and nothing is stored

### Requirement: Leader prayers can be submitted, prayed for and marked answered

A leader SHALL be able to submit a prayer of 1-1000 characters with group or leaders visibility for an owned group, receiving scrub and crisis analysis; praying for a prayer and marking a prayer answered or open MUST succeed only for an owned group and a non-crisis prayer, and MUST fail without mutation otherwise.

#### Scenario: Leader submits and prays for a prayer
- **WHEN** a leader submits a prayer for an owned group and prays for it
- **THEN** the prayer is stored with one prayed count and then marked answered on request

#### Scenario: Unowned prayer actions fail
- **WHEN** a leader tries to pray for or change a prayer in a group they do not lead
- **THEN** the action fails and the prayer is unchanged

### Requirement: Leaders create care notes and follow-ups only in owned groups

A leader SHALL create care notes and follow-ups only in owned groups. Omitted or empty-string titles MUST receive a deterministic localized non-member title of 1 to 120 characters; whitespace-only non-empty titles MUST be rejected. Care note bodies MAY be omitted and default to empty. Omitted or empty follow-up due dates MUST default to 48 hours after creation; explicit unparseable dates MUST be rejected. Final title and non-empty body MUST be scrubbed; CSV import schemas stay unchanged.

#### Scenario: Care note is scrubbed and stored

- **WHEN** a leader creates a care note containing personal contact details
- **THEN** contact details are scrubbed from the stored title and body in the owned group

#### Scenario: Follow-up needs a valid due date

- **WHEN** a leader submits a follow-up with an explicit but unparseable due date string
- **THEN** the submission is rejected and no follow-up is stored

#### Scenario: Whitespace-only title is rejected

- **WHEN** a leader submits a care note or follow-up whose non-empty title contains only whitespace characters
- **THEN** the submission is rejected and no record is stored

#### Scenario: Quick care note needs no typed title

- **WHEN** a leader enters a short body note and omits the title field or sends an empty-string title
- **THEN** a non-empty deterministic non-member title is stored, the body is scrubbed and the record lands in the owned group

#### Scenario: Quick follow-up defaults due time to 48 hours

- **WHEN** a leader omits the due date or sends an empty-string due date when creating a follow-up
- **THEN** the follow-up starts open with a due time 48 hours after creation, null contactedAt and completedAt, and an empty status trail

#### Scenario: Other group cannot receive records

- **WHEN** a leader creates a care note or follow-up for another leader's group
- **THEN** the submission is rejected

### Requirement: Leaders request and resolve support for owned groups

A leader SHALL be able to send a support request with a message scrubbed and truncated to 1000 characters, stored open in an owned group, and resolve an open support request for an owned group with a resolution timestamp; resolving another group's request MUST fail, and resolved requests MUST stop counting as open.

#### Scenario: Support request opens and resolves
- **WHEN** a leader sends a support request and later resolves it for their group
- **THEN** it is stored open and then becomes resolved with a timestamp

#### Scenario: Resolving another group fails
- **WHEN** a leader attempts to resolve a support request from a group they do not lead
- **THEN** the request remains open

### Requirement: Leader mutations refresh care views and keep crisis fallback

After a successful leader mutation, the workspace, group care page, pastor overview, pastor group care and hub SHALL reflect the change on the next render; when a leader action fails after receiving free text, the action response MUST still carry the original text's keyword crisis flag.

#### Scenario: Marking contacted updates workspace counts
- **WHEN** a leader marks an open follow-up contacted and reloads the workspace
- **THEN** the group snapshot reflects the updated follow-up state

#### Scenario: Failed action returns keyword crisis
- **WHEN** a leader check-in or prayer action throws for text containing crisis keywords
- **THEN** the response reports failure with crisis true

### Requirement: Leaders confirm outreach on specific visible flags

A leader SHALL record explicit outreach confirmation only on a non-redacted row in an owned group where leader projection marks the row non-redacted and the row is a member-authored check-in or a follow-up. Confirmation MUST set only outreachConfirmedAt without changing status, crisis, completion or sharing, and MUST keep the first stored timestamp on repeat. Redacted or anonymous rows never reveal names, notes, prayer bodies, themes, subjects or contact state; visibility comes from projection.

#### Scenario: Confirmation lands on one flag only and is idempotent

- **WHEN** a leader confirms outreach on flag A in an owned group, then confirms flag A again at a later time while flag B in the same group stays unconfirmed
- **THEN** flag A keeps the first timestamp, flag B stays unconfirmed, and top-level status and crisis fields are unchanged

#### Scenario: Non-redacted projection gates the timeline control

- **WHEN** a leader views the group timeline
- **THEN** a confirmation control renders only for non-redacted, non-aggregate member check-in or follow-up rows and never for redacted placeholders or leader-authored check-ins

#### Scenario: Unauthorized or non-confirmable rows are rejected without write

- **WHEN** a leader confirms a row in another group or church, a missing row, a leader-authored check-in, or a redacted placeholder
- **THEN** the action returns a typed failure code, performs no write, and includes no member PII in the error

### Requirement: Leader confirmation never closes crisis escalation

Confirming leader outreach on a crisis flag SHALL record the outreach attempt only and MUST NOT resolve the crisis, remove pastor or church staff visibility, or suppress Hong Kong support lines shown to members.

#### Scenario: Crisis remains pastor-visible after leader confirms

- **WHEN** a leader confirms outreach on a non-redacted crisis check-in
- **THEN** outreachConfirmedAt is stored while crisis routing, pastor projection non-null state and member support lines remain unchanged

### Requirement: Leader prayer board sorts and badges by tier with concern next step

Leader prayer board SHALL order prayers by deterministic tier (`crisis`, then `concern`, then `watch`, then untiered/non-crisis with recency tie-break) and show severity badges to the leader only, with a reach-out or follow-up prompt on `concern` items and no reaction or seen counts. Crisis prayers still follow pastor and leader visibility rules, while non-crisis `watch` and `concern` badges stay on the leader surface.

#### Scenario: Concern badge offers leader prompt without pastor alert

- **WHEN** a non-crisis `concern` prayer is visible on the leader group care page
- **THEN** leader sees its concern badge and deterministic reach-out prompt and no seen or reaction counter renders

#### Scenario: Crisis badge and redaction follow baseline projection

- **WHEN** a group has a crisis prayer
- **THEN** leader and pastor crisis visibility follows `projectForViewer` and member names, notes, bodies, themes, subjects or contact state on redacted rows are never revealed

### Requirement: Leader workspace links to resource library in one tap

The `/leader` workspace and leader group care page SHALL render a clearly labeled link to `/leader/resources` within one tap from `/leader` using existing card or button primitives, preserving all existing `data-testid` attributes and keeping the weekly care action section in its existing position after the care snapshot.

#### Scenario: One tap from leader home opens resource library

- **WHEN** a signed-in consented leader on `/leader` activates the resource library link
- **THEN** `/leader/resources` loads and existing weekly care and care snapshot sections on `/leader` are unchanged
