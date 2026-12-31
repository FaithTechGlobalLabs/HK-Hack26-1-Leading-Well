# Spec Delta

## MODIFIED Requirements

### Requirement: Leader prayers can be submitted, prayed for and marked answered

A leader SHALL be able to submit a prayer of 1-1000 characters with group or leaders visibility for an owned group, receiving scrub and severity analysis; the leader's prayer reaction MUST toggle one reaction per leader, and marking a prayer answered or open MUST succeed only for an owned group and a non-crisis prayer, failing without mutation otherwise.

#### Scenario: Leader submits and prays for a prayer
- **WHEN** a leader submits a prayer for an owned group and toggles a reaction twice
- **THEN** the prayer is stored, the count increases by one on the first toggle and decreases by one on the second, and the prayer can then be marked answered

#### Scenario: Unowned prayer actions fail
- **WHEN** a leader tries to react to or change a prayer in a group they do not lead
- **THEN** the action fails and the prayer is unchanged

## ADDED Requirements

### Requirement: Leader prayer board sorts and badges by severity

The leader group care prayer board SHALL order visible prayers by severity band crisis, concern, watch, then none, newest first within a band, and MUST show a severity badge on each visible prayer. Watch-tier prayers MUST show only the badge and ordering, with no alert.

#### Scenario: Prayers are ordered by severity then recency
- **WHEN** a group has prayers of crisis, concern, watch and none tiers with different timestamps
- **THEN** the board lists crisis, concern, watch and none prayers in that order, newest first within each band

#### Scenario: Watch tier shows badge without alert
- **WHEN** a group has a recent watch-tier prayer and no crisis or concern prayer
- **THEN** the prayer shows its watch badge in sorted position and no in-app alert renders

### Requirement: Leader receives in-app prayer alerts for crisis and concern tiers

For an owned group, the leader group care page SHALL show an in-app alert for each visible crisis or concern prayer from the last 14 days, with display name or anonymous label and a reach-out prompt; alerts MUST derive from stored deterministic severity and MUST NOT render after 14 days.

#### Scenario: Crisis prayer raises an alert
- **WHEN** an owned group has a crisis prayer within the last 14 days
- **THEN** the page shows an in-app alert for it with the existing safety treatment and the prayer label

#### Scenario: Concern prayer raises an alert with reach-out prompt
- **WHEN** an owned group has a concern-tier prayer within the last 14 days
- **THEN** the page shows an in-app alert for it and a reach-out follow-up prompt

#### Scenario: Anonymous concern prayer uses anonymous label
- **WHEN** an anonymous member posts a concern-tier prayer
- **THEN** the alert shows the anonymous label and no member name

#### Scenario: Old alerts are cleared
- **WHEN** the only crisis or concern prayer occurred more than 14 days ago
- **THEN** no in-app prayer alert is shown for it

### Requirement: Reach-out prompt creates a follow-up in the owned group

The reach-out prompt SHALL create a follow-up in the owned group through the existing follow-up flow, with a valid due date and a generic title; when the prayer is not anonymous its display name MAY be used as the follow-up subject. Creation MUST fail for an unowned group or invalid input and MUST NOT copy the prayer body into the follow-up or share it with the pastor unless the leader shares the follow-up.

#### Scenario: Reach-out creates an open follow-up
- **WHEN** a leader submits a reach-out follow-up with a valid due date for a prayer in an owned group
- **THEN** an open follow-up is created in that group and the prayer body is not copied into it

#### Scenario: Anonymous prayer reach-out omits the member name
- **WHEN** a leader creates a reach-out follow-up for an anonymous prayer
- **THEN** the follow-up carries no member name or prayer body

#### Scenario: Unowned group reach-out fails
- **WHEN** a leader tries to create a reach-out follow-up for a prayer in a group they do not lead
- **THEN** the action fails and no follow-up is stored
