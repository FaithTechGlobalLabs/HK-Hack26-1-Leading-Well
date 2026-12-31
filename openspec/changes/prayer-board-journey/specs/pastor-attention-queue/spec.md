## ADDED Requirements

### Requirement: Non-crisis prayer tiers and counters never drive pastor queue rank

Pastor attention queue entries, ordering and one-line reasons SHALL NOT be derived from `prayer_watch`, non-crisis `prayer_concern` signals, severity counts, reaction counts or seen counts; queue reasons and rank MUST continue to come only from baseline pastor-visible signals with deterministic order and cohort suppression.

#### Scenario: Group with only concern prayer tier is not promoted on pastor queue

- **WHEN** two groups are compared and one differs only by non-crisis `concern` prayers or prayer reaction counts
- **THEN** that difference alone does not change the pastor queue rank or reason

#### Scenario: AI polish cannot alter prayer-related reasons

- **WHEN** AI summary polishing is enabled or disabled
- **THEN** pastor queue reasons and order are identical
