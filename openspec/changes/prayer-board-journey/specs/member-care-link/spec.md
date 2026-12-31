# Spec Delta

## MODIFIED Requirements

### Requirement: Member prayer requires current consent and valid text

A member prayer SHALL require non-empty text up to 1000 characters, an active link and the current consent version, and MUST be stored in the linked group with scrubbed body, themes, classified severity tier, crisis state, member or anonymous authorship, group or leaders visibility and share-with-pastor state; submissions without current consent MUST be rejected without storage.

#### Scenario: Group-visible prayer is saved
- **WHEN** a member submits a non-crisis prayer with group visibility and current consent
- **THEN** the prayer is stored in the linked group and appears on the member prayer board

#### Scenario: Anonymous prayer hides the name
- **WHEN** a member submits an anonymous prayer
- **THEN** no display name is stored and the board shows the anonymous label

#### Scenario: Severity tier is stored at intake
- **WHEN** a member submits a valid prayer whose text carries concern keywords
- **THEN** the stored prayer carries at least the concern severity tier while the submission reports no crisis flag

#### Scenario: Prayer without current consent is rejected
- **WHEN** a prayer submission omits or mismatches the current consent version
- **THEN** the submission returns invalid and nothing is stored

### Requirement: Member prayer board shows only visible non-crisis group prayers

The member prayer board SHALL render only prayers in the linked group that are group-visible and not flagged as crisis, ordered newest first, each with display name or anonymous label, a prayer-emoji reaction toggle count, member seen count and answered state; it MUST NOT render replies, check-ins, care notes, support requests, leaders-only prayers, crisis prayers or severity tiers.

#### Scenario: Mixed prayers are filtered
- **WHEN** the group has group-visible, leaders-only, crisis and answered prayers
- **THEN** the board lists only the non-crisis group-visible prayers

#### Scenario: Board order and state are shown
- **WHEN** two visible prayers have different timestamps and one is answered
- **THEN** the newer prayer appears first and the answered prayer shows the answered label with its reaction count and seen count

#### Scenario: Severity tiers are hidden from members
- **WHEN** a visible group prayer carries a watch or concern severity tier
- **THEN** the member board shows no severity label or tier value for it

### Requirement: Praying works only for eligible group prayers

A member prayer reaction SHALL succeed only when the prayer belongs to the linked group, is not flagged as crisis and is group-visible; the first reaction from a member browser MUST increase the persisted count by one, a repeated reaction from the same browser MUST decrease it by one, and an ineligible or cross-group prayer MUST fail without changing it.

#### Scenario: Eligible prayer count increases
- **WHEN** a member reacts to a group-visible non-crisis prayer in the linked group
- **THEN** the action succeeds and the persisted count increases by one

#### Scenario: Repeated reaction decreases the count
- **WHEN** the same member browser reacts to the same prayer again
- **THEN** the reaction is removed and the persisted count decreases by one

#### Scenario: Ineligible prayer is rejected
- **WHEN** a member targets a leaders-only, crisis or other-group prayer
- **THEN** the action reports failure and the count is unchanged

### Requirement: Member page shows the current pilot privacy notice

The member care page SHALL display the current pilot consent copy for the active locale, covering collected data, who can see it, scorecard aggregation, the 48-hour contact goal and the anonymous browser reference used for reaction deduplication and seen counts, without requiring the member to accept staff consent or sign in.

#### Scenario: Notice renders in the active locale
- **WHEN** a member opens an active care link in English or Traditional Chinese
- **THEN** the pilot privacy notice appears in that locale and the forms remain usable without login

#### Scenario: Notice mentions the anonymous browser reference
- **WHEN** a member opens the member privacy notice in either locale
- **THEN** the notice explains that an anonymous browser reference supports reactions and seen counts without identifying the member
