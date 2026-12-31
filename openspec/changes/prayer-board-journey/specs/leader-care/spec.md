## ADDED Requirements

### Requirement: Leader prayer board sorts and badges by tier with concern next step

Leader prayer board SHALL order prayers by deterministic tier (`crisis`, then `concern`, then `watch`, then untiered/non-crisis with recency tie-break) and show severity badges to the leader only, with a reach-out or follow-up prompt on `concern` items and no reaction or seen counts. Crisis prayers still follow pastor and leader visibility rules, while non-crisis `watch` and `concern` badges stay on the leader surface.

#### Scenario: Concern badge offers leader prompt without pastor alert

- **WHEN** a non-crisis `concern` prayer is visible on the leader group care page
- **THEN** leader sees its concern badge and deterministic reach-out prompt and no seen or reaction counter renders

#### Scenario: Crisis badge and redaction follow baseline projection

- **WHEN** a group has a crisis prayer
- **THEN** leader and pastor crisis visibility follows `projectForViewer` and member names, notes, bodies, themes, subjects or contact state on redacted rows are never revealed
