## ADDED Requirements

### Requirement: Leader workspace links to resource library in one tap

The `/leader` workspace and leader group care page SHALL render a clearly labeled link to `/leader/resources` within one tap from `/leader` using existing card or button primitives, preserving all existing `data-testid` attributes and keeping the weekly care action section in its existing position after the care snapshot.

#### Scenario: One tap from leader home opens resource library

- **WHEN** a signed-in consented leader on `/leader` activates the resource library link
- **THEN** `/leader/resources` loads and existing weekly care and care snapshot sections on `/leader` are unchanged
