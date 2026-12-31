# Member Care Link Specification

## Purpose

Defines the no-login member care link: token-scoped group access, consent-versioned check-ins and prayers, the filtered prayer board and praying for requests.

## Requirements

### Requirement: Active care link grants token-scoped access

The member care route SHALL render without login only when the token matches the allowed 1-64 character format, refers to an active care link and resolves to a group in that link's church; unknown or inactive tokens MUST show the not-found state, and the route MUST disable robots indexing and following.

#### Scenario: Active token opens the care page
- **WHEN** a member opens `/care/<token>` with an active link token
- **THEN** the page renders the member care forms and prayer board for the linked group

#### Scenario: Inactive or malformed token is not found
- **WHEN** the token is malformed, unknown or inactive
- **THEN** the page shows the not-found title and body and renders no care forms

#### Scenario: Care page is not indexed
- **WHEN** the member care page is served
- **THEN** its metadata disables search indexing and link following

### Requirement: Care link activity stays scoped to the linked group

Every member read or write through a care link SHALL resolve its group from the active link token only; the member MUST NOT select or act on another group, and records outside the linked group never appear in or accept actions from the link.

#### Scenario: Another group's prayers are absent
- **WHEN** another group has group-visible prayers
- **THEN** none of them appear on the linked group's member page

#### Scenario: Cross-group prayer action is rejected
- **WHEN** a member link tries to pray for a prayer belonging to a different group
- **THEN** the action reports failure and the prayer count is unchanged

### Requirement: Member check-in requires current consent and valid pulse answers

A member check-in SHALL require four 1-5 ratings, an optional note up to 1000 characters, an optional display name up to 60 characters and a consent version equal to the current pilot consent version; invalid input or a missing or stale consent version MUST be rejected without storage while any keyword crisis flag is still returned.

#### Scenario: Valid check-in is accepted
- **WHEN** a member submits four valid ratings and the current consent version through an active link
- **THEN** the check-in is accepted and a detected crisis flag is returned

#### Scenario: Consent version mismatch is rejected
- **WHEN** the consent version is missing or differs from the current pilot version
- **THEN** the submission returns invalid and no evidence is stored

#### Scenario: Invalid input keeps keyword crisis guidance
- **WHEN** a malformed submission contains crisis keywords
- **THEN** the result is not ok and still reports crisis true

### Requirement: Member check-in stores scrubbed note and explicit sharing

Accepted member check-ins SHALL be stored in the linked group with the native check-in channel, consent version, scrubbed note, detected themes and crisis state; a display name MUST be stored only when share-with-leader is enabled with a non-blank name, while share-with-pastor and wants-contact flags are stored independently.

#### Scenario: Name is stored when shared
- **WHEN** a member enables sharing with the leader and supplies a display name
- **THEN** the stored check-in carries that display name and sharing flag

#### Scenario: Name is omitted when not shared
- **WHEN** share-with-leader is off or the display name is blank
- **THEN** no display name is stored on the check-in

#### Scenario: Note is scrubbed before storage
- **WHEN** the note contains an email, phone number, HKID or messenger handle
- **THEN** the stored note contains none of those identifiers

### Requirement: Member prayer requires current consent and valid text

A member prayer SHALL require non-empty text up to 1000 characters, an active link and the current consent version, and MUST be stored in the linked group with scrubbed body, themes, crisis state, member or anonymous authorship, group or leaders visibility and share-with-pastor state; submissions without current consent MUST be rejected without storage.

#### Scenario: Group-visible prayer is saved
- **WHEN** a member submits a non-crisis prayer with group visibility and current consent
- **THEN** the prayer is stored in the linked group and appears on the member prayer board

#### Scenario: Anonymous prayer hides the name
- **WHEN** a member submits an anonymous prayer
- **THEN** no display name is stored and the board shows the anonymous label

#### Scenario: Prayer without current consent is rejected
- **WHEN** a prayer submission omits or mismatches the current consent version
- **THEN** the submission returns invalid and nothing is stored

### Requirement: Member prayer board shows only visible non-crisis group prayers

The member prayer board SHALL render only prayers in the linked group that are group-visible and not flagged as crisis, ordered newest first, each with display name or anonymous label, prayed count and answered state; it MUST NOT render check-ins, care notes, support requests, leaders-only prayers or crisis prayers.

#### Scenario: Mixed prayers are filtered
- **WHEN** the group has group-visible, leaders-only, crisis and answered prayers
- **THEN** the board lists only the non-crisis group-visible prayers

#### Scenario: Board order and state are shown
- **WHEN** two visible prayers have different timestamps and one is answered
- **THEN** the newer prayer appears first and the answered prayer shows the answered label with its prayed count

### Requirement: Praying works only for eligible group prayers

Praying for a request SHALL succeed only when the prayer belongs to the linked group, is not flagged as crisis and, for member links, is group-visible; a successful action MUST increment the persisted prayed count, and an ineligible or cross-group prayer MUST fail without changing it.

#### Scenario: Eligible prayer count increases
- **WHEN** a member prays for a group-visible non-crisis prayer in the linked group
- **THEN** the action succeeds and the prayed count increases by one

#### Scenario: Ineligible prayer is rejected
- **WHEN** a member targets a leaders-only, crisis or other-group prayer
- **THEN** the action reports failure and the prayed count is unchanged

### Requirement: Crisis support lines precede confirmation or error

When a member check-in or prayer is flagged as crisis, or a submission fails while its original free text contains crisis keywords, the member form SHALL render the Hong Kong support lines before any thank-you or error copy and MUST keep that guidance visible regardless of the outcome.

#### Scenario: Crisis submission shows support first
- **WHEN** a member submits a check-in or prayer detected as crisis
- **THEN** the support lines render ahead of the thank-you confirmation

#### Scenario: Failure after crisis text keeps support visible
- **WHEN** a submission containing crisis keywords fails validation or throws
- **THEN** the error state renders the support lines before the error message

### Requirement: Member page shows the current pilot privacy notice

The member care page SHALL display the current pilot consent copy for the active locale, covering collected data, who can see it, scorecard aggregation and the 48-hour contact goal, without requiring the member to accept staff consent or sign in.

#### Scenario: Notice renders in the active locale
- **WHEN** a member opens an active care link in English or Traditional Chinese
- **THEN** the pilot privacy notice appears in that locale and the forms remain usable without login

### Requirement: Member prayer submission keeps tier internal and board counters clean

Prayer submission SHALL continue to require current consent and valid text, scrub free text with `scrubPII` and apply `keywordCrisis` on original text, store any severity tier in staff-only fields excluded from member projections, and member prayer lists SHALL show only visible non-crisis group prayers with their aggregate support count and no severity badge or seen count.

#### Scenario: Member board hides severity and crisis content

- **WHEN** a group has crisis, concern, watch and shared non-crisis prayers and a member opens the care link
- **THEN** member markup omits crisis prayers, severity tiers, seen counts and actor references while showing eligible non-crisis prayers and aggregate support count
