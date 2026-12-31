## ADDED Requirements

### Requirement: Prayer projections never expose tier to members or actor references to staff

`projectForViewer` and the `visible*` helpers SHALL remain the only source of evidence visibility; member projections strip severity tiers and all actor/browser reference identifiers, and staff projections never expose cookie values or reaction actor references. Redacted or anonymous rows never reveal names, notes, prayer bodies, themes, subjects or contact state, and visibility comes from projection.

#### Scenario: Projected evidence contains no browser reference

- **WHEN** member, leader and pastor projections are computed over prayer rows
- **THEN** none of the projected objects contain `actorRef` or browser cookie identifiers and member projections contain no severity tier

#### Scenario: Pages perform no filtering of their own

- **WHEN** member, leader and pastor prayer pages render
- **THEN** lists come from `visiblePrayerBoard` or service views built on `projectForViewer` rather than page-level filtering
