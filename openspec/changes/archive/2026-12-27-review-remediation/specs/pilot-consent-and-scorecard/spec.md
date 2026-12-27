## MODIFIED Requirements

### Requirement: 48-hour contact and weekly activity metrics

The scorecard MUST flag crisis check-ins and support requests created in the period and measure first contact as the earliest valid same-group timestamp at or after the flag among care-note creation, follow-up creation, contact, completion and status-history contact entries; met48h MUST require contact within 48 hours. Weekly rows MUST report aggregate leader and member care activity without member names or free text.

#### Scenario: Care note within 48 hours meets contact

- **WHEN** a flagged crisis check-in is followed by a same-group care note 20 hours later
- **THEN** the flag is marked met48h with first contact time and contact rate counted

#### Scenario: Contacted time within 48 hours meets contact

- **WHEN** a same-group follow-up is marked contacted 3 hours after the flag and not completed
- **THEN** first contact is the contacted time, hoursToFirstContact is 3, met48h is true and the flag is not open

#### Scenario: Contacted then done is credited at contact time

- **WHEN** a follow-up is marked contacted 3 hours after the flag and done 72 hours after it
- **THEN** first contact is the earlier contacted time and met48h is true

#### Scenario: Late contacted time misses the threshold

- **WHEN** a follow-up is marked contacted 50 hours after the flag
- **THEN** first contact is the contacted time, met48h is false and the flag is not open

#### Scenario: Contact before the flag uses a later completion

- **WHEN** a follow-up created and contacted before the flag is completed after the flag
- **THEN** first contact is the completion time at or after the flag

#### Scenario: Legacy status history supplies contact time

- **WHEN** a legacy follow-up has no contactedAt value but its status history has a contacted entry after the flag
- **THEN** first contact uses that history timestamp

#### Scenario: Late or missing contact stays open

- **WHEN** no same-group care note or follow-up is recorded within 48 hours and no contact timestamp exists
- **THEN** the flag remains open and is excluded from met48h

#### Scenario: Weekly rows contain aggregate care activity

- **WHEN** members pray and leaders check in during a week
- **THEN** that week row reports the aggregate counts and participation rates
