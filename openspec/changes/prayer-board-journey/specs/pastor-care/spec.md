## ADDED Requirements

### Requirement: Pastor prayer views omit engagement and severity aggregate counters

Pastor overview and group care views SHALL continue to show shared prayers and crisis visibility per baseline `projectForViewer` rules, MUST NOT render reaction totals, seen counts or new watch/concern aggregate-only placeholder prayer streams, and MUST NOT expose member names, notes, prayer bodies, themes, subjects or contact state on redacted or anonymous rows (visibility comes from projection).

#### Scenario: Pastor group view shows crisis flag without counters

- **WHEN** a pastor opens a group containing a shared prayer, an unshared crisis prayer and non-crisis unshared prayers with legacy engagement rows
- **THEN** view follows baseline shared/crisis projection and renders no reaction, seen or unshared non-crisis placeholder rows
