## MODIFIED Requirements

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

## ADDED Requirements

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
