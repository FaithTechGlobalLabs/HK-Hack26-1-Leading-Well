## ADDED Requirements

### Requirement: Weekly items complete inline within two clicks and zero required typing

Each weekly action item on `/leader` for the Hong Kong Monday 00:00 to next Monday 00:00 window SHALL show a concrete deterministic next-step script. Person-bound follow-up items SHALL provide inline outreach confirmation within at most 2 clicks with 0 required typed inputs, reported separately from guided-action coverage. Existing group care links and data-testid attributes MUST be preserved.

#### Scenario: Leader confirms a follow-up item inline in two taps

- **WHEN** a leader clicks the inline confirm control on a weekly follow-up item at a 390px viewport without typing or navigating
- **THEN** outreachConfirmedAt is persisted, the confirmed status renders, and the row shows its next-step script

#### Scenario: Group row keeps one link and stays clickable

- **WHEN** a weekly row renders with inline actions
- **THEN** the row has exactly one link to the group care page, existing list item testids and on-screen primary text remain, and inline controls are not covered by an overlay link

#### Scenario: Crisis items never auto-close

- **WHEN** a weekly item is linked to a crisis signal
- **THEN** inline actions never resolve the crisis or remove it from pastoral attention, and no confirm control renders on the crisis signal row

#### Scenario: Deterministic outreach wording present

- **WHEN** a leader views a follow-up, support request or signal weekly item
- **THEN** the item shows a non-empty pre-drafted script resolved from an exhaustive signal-code selector without AI severity ranking, and never includes signal evidence identifiers

### Requirement: Guided-action weekly items create follow-ups without outreach credit

Signal and leader support request weekly items SHALL offer deterministic script disclosure and a one-tap pre-filled follow-up creation action that never records an outreach confirmation. Guided-action coverage and completion MUST be reported separately from person-item inline outreach completion. Signal items MUST NOT pass evidence identifiers to client components.

#### Scenario: Signal and support items render create action not confirm

- **WHEN** a leader views a weekly signal or support request item
- **THEN** the row renders a guided create-follow-up control labeled create follow-up, renders no per-item outreach confirm control, and opens a copyable deterministic script

#### Scenario: Guided follow-up uses defaults and deduplicates

- **WHEN** a leader double-clicks the guided create action for the same group, item and week
- **THEN** one open follow-up is created with a deterministic non-member title and a due time 48 hours after creation, repeat calls succeed without a second row, and the created follow-up gives zero leader-confirmed credit on flags
