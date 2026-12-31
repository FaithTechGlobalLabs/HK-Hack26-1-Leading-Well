# prayer-board-engagement Specification

## Purpose

Prayer support on the member board records only an aggregate non-identifying support count while avoiding emoji reaction palettes, member seen counters and persistent browser reference cookies that conflict with unlinked intake.

## Requirements

### Requirement: Aggregate prayer support works without persistent browser identifiers

Members on an active care link SHALL be able to increment a prayer's aggregate `prayed_count` support count without receiving or sending any `lw_care_ref` cookie, reaction actor reference or seen-count identifier, and within-page repeat taps MAY be limited by non-persistent client state only.

#### Scenario: Pressing support sets no cookie

- **WHEN** a member presses the prayer support button on a valid care link
- **THEN** aggregate `prayed_count` increases by 1 and no `lw_care_ref` Set-Cookie header or browser-reference field is produced

### Requirement: Member pages expire legacy browser reference cookies

Any member care page response SHALL set an expired `lw_care_ref` cookie (`maxAge: 0`, path `/care`) when cleaning up legacy tracking and MUST NOT read that cookie to filter, dedupe or attribute prayer actions.

#### Scenario: Existing legacy cookie is cleared

- **WHEN** a browser holding a legacy `lw_care_ref` cookie requests the member care page
- **THEN** response clears the cookie and subsequent prayer actions do not depend on it

### Requirement: No reaction palette or seen counter renders on prayer cards

Member, leader and pastor prayer cards and KPI strips SHALL NOT render prayer emoji reaction buttons, reaction totals or unique viewer/seen counts.

#### Scenario: Prayer cards render clean across roles

- **WHEN** member, leader and pastor prayer lists render with prayer data
- **THEN** markup contains no emoji reaction selector and no seen-count label
