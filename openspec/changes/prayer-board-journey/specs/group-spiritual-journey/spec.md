# Spec Delta

## Purpose

Provides a deterministic, group-scoped view of prayer life, answered prayers, reactions and pulse over time for leaders and pastors, giving a non-clinical glance at group healthiness without member identity or AI judgment.

## ADDED Requirements

### Requirement: Group journey shows weekly prayer and pulse series

The journey SHALL present a fixed number of weekly buckets aligned to Hong Kong Monday 00:00 through the next Monday 00:00. Each bucket MUST show check-in count with pulse average, prayers posted, answered prayers, total prayer reactions and prayer severity counts, counting prayers by occurrence week, answers by answer week and reactions by reaction week.

#### Scenario: Weeks run Monday to Monday in Hong Kong time
- **WHEN** the journey builds its weekly buckets
- **THEN** each bucket starts at Hong Kong Monday 00:00 and ends at the following Monday 00:00

#### Scenario: Activity lands in the correct week
- **WHEN** a prayer is posted, an answer is recorded and a reaction is added in known weeks
- **THEN** each event is counted in the matching weekly bucket

#### Scenario: Journey is deterministic
- **WHEN** the same group evidence and timestamp are read twice
- **THEN** both journeys have identical buckets, counts and milestones

### Requirement: Pulse averages respect cohort suppression

A weekly bucket's pulse average MUST be null when the bucket has fewer than three check-ins, matching the existing pulse suppression rule, and the journey MUST NOT expose individual check-in answers, per-member breakdowns or member identifiers.

#### Scenario: Small week suppresses its average
- **WHEN** a weekly bucket has fewer than three check-ins
- **THEN** it shows the check-in count and a null pulse average

#### Scenario: Cohort week shows its average
- **WHEN** a weekly bucket has three or more check-ins
- **THEN** it shows the mean pulse composite for that bucket

#### Scenario: No member-level detail is exposed
- **WHEN** the journey renders
- **THEN** it contains no individual check-in answer values, per-member breakdowns or member identifiers

### Requirement: Journey respects viewer projection and aggregate-only pastor counts

Leader journeys SHALL use only leader-projected group evidence. Pastor journeys MUST show unshared non-crisis prayers only as aggregate severity counts, never as milestones, names, bodies, themes, identifiers or contact state; hidden and unshared rows MUST NOT appear as milestones for any viewer.

#### Scenario: Pastor sees aggregate counts without unshared content
- **WHEN** a pastor views the journey for a group with unshared concern and watch prayers
- **THEN** the bucket counts include those prayers by severity and no name, body, theme, identifier or contact state appears

#### Scenario: Leader sees group prayers per projection
- **WHEN** a leader views the journey for their group
- **THEN** it reflects the same leader-projected evidence shown on the leader care page

#### Scenario: Unshared prayers are absent from milestones
- **WHEN** a group has an unshared non-crisis prayer within the journey window
- **THEN** it does not appear as a milestone for the pastor

### Requirement: Journey lists visible answered-prayer milestones

Within the journey window, the page SHALL list answered prayers visible to the viewer, newest answer first, with display name or anonymous label and answer date. Hidden prayers and aggregate-only rows MUST NOT appear in the milestone list.

#### Scenario: Answered prayer appears as a milestone
- **WHEN** a visible prayer was marked answered within the journey window
- **THEN** the milestone list shows its display name, scrubbed body and answer date

#### Scenario: Anonymous answered prayer keeps its anonymous label
- **WHEN** an answered prayer has no display name
- **THEN** its milestone shows the anonymous label and no member name

#### Scenario: Unshared answered prayer is hidden from pastor milestones
- **WHEN** an answered prayer is not shared with the pastor
- **THEN** it does not appear in the pastor's milestone list

### Requirement: Journey appears on leader and pastor group care pages

Leader group care and pastor group care pages SHALL render the group journey with localized labels, an explicit empty state and stable test identifiers. The journey MUST remain available without AI and when evidence is empty.

#### Scenario: Leader group care shows the journey
- **WHEN** a leader opens their group care page
- **THEN** the group journey renders with weekly buckets and milestones

#### Scenario: Pastor group care shows the journey
- **WHEN** a pastor opens the care page for a group in their church
- **THEN** the group journey renders with aggregate counts and permitted milestones

#### Scenario: Empty group shows the empty state
- **WHEN** a group has no evidence in the journey window
- **THEN** the journey renders its empty state without error

#### Scenario: Journey copy resolves in both locales
- **WHEN** the journey renders in English or Traditional Chinese
- **THEN** its labels and empty state resolve from both catalogs with matching keys

### Requirement: No composite spiritual score, ranking or AI judgment

The journey MUST NOT compute a single spiritual-health score, rank members or groups by journey values, or use AI to generate judgment text. Any summary copy MUST be deterministic, localized and derived only from displayed counts and fixed copy.

#### Scenario: No composite score or ranking exists
- **WHEN** the journey output is inspected
- **THEN** it contains no composite spiritual-health score and no member or group ranking

#### Scenario: AI availability does not change the journey
- **WHEN** AI is enabled or disabled
- **THEN** journey counts, milestones and summary text are identical

### Requirement: Journey adds no member identity

The journey SHALL be group-scoped and MUST NOT introduce member accounts, persistent member identifiers or per-member journey records. It derives values from existing group evidence and aggregate-only counts, and is available only on staff care pages.

#### Scenario: Member care link does not render the journey
- **WHEN** a member opens the care link
- **THEN** the journey section is not rendered and no member identifier is created

#### Scenario: Journey output has no per-member records
- **WHEN** the journey is built for an empty or populated group
- **THEN** it stores no per-member journey record or persistent member identifier
