## ADDED Requirements

### Requirement: Member prayer submission keeps tier internal and board counters clean

Prayer submission SHALL continue to require current consent and valid text, scrub free text with `scrubPII` and apply `keywordCrisis` on original text, store any severity tier in staff-only fields excluded from member projections, and member prayer lists SHALL show only visible non-crisis group prayers with their aggregate support count and no severity badge or seen count.

#### Scenario: Member board hides severity and crisis content

- **WHEN** a group has crisis, concern, watch and shared non-crisis prayers and a member opens the care link
- **THEN** member markup omits crisis prayers, severity tiers, seen counts and actor references while showing eligible non-crisis prayers and aggregate support count
