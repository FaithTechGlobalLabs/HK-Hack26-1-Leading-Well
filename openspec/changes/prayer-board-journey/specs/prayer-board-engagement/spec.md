# Spec Delta

## Purpose

Lets members and leaders respond to group prayer requests with a one-per-reactor prayer-emoji reaction and shows how many members have seen each request, using an anonymous browser reference instead of member accounts and without reply or encouragement text.

## ADDED Requirements

### Requirement: Prayer reaction is a one-per-reactor toggle

Each group prayer SHALL support a single prayer-emoji reaction per reactor, where a reactor is a member browser reference or a leader for an owned group. A first reaction MUST mark the viewer as reacted and increase the persisted count by one; reacting again MUST clear the state and decrease the count by one; counts MUST never fall below zero.

#### Scenario: First reaction adds one
- **WHEN** an eligible member reacts to a visible group prayer
- **THEN** the prayer shows the viewer as reacted and its persisted reaction count increases by one

#### Scenario: Repeated reaction removes one
- **WHEN** the same reactor reacts to the same prayer again
- **THEN** the viewer is no longer marked as reacted and the count decreases by one

### Requirement: Reaction eligibility follows prayer visibility

Reactions SHALL succeed only for prayers the actor may act on: member links only for group-visible non-crisis prayers in the linked group, and leaders only for non-crisis prayers in a group they lead. Ineligible, hidden or cross-group targets MUST fail without changing the count or the reactor's state.

#### Scenario: Eligible prayer reacts
- **WHEN** a member reacts to a group-visible non-crisis prayer in their linked group
- **THEN** the reaction succeeds and the count increases by one

#### Scenario: Ineligible member target is rejected
- **WHEN** a member link reacts to a leaders-only, crisis or other-group prayer
- **THEN** the action fails and that prayer's count and state are unchanged

#### Scenario: Cross-group leader action is rejected
- **WHEN** a leader reacts to a prayer in a group they do not lead
- **THEN** the action fails and the prayer is unchanged

### Requirement: Anonymous browser reference dedupes member reactions and views

The system SHALL identify a member browser by a random opaque reference stored in an httpOnly cookie scoped to the member care route and MUST use it only to deduplicate reactions and seen records per prayer. The reference MUST NOT be linked to a display name, member identity or free-text content, and clearing cookies or using another browser counts as another anonymous member.

#### Scenario: First member action assigns an opaque reference
- **WHEN** a member opens an active care link and records a view or reaction without an existing reference
- **THEN** the server assigns a random opaque httpOnly cookie reference and uses it for that action

#### Scenario: Same browser is deduplicated
- **WHEN** the same browser reacts twice or views the same prayer again
- **THEN** the reaction toggles as one reactor and the prayer's seen count stays at one for that reference

#### Scenario: New or cleared browser counts separately
- **WHEN** a member clears the reference cookie and views the prayer again
- **THEN** the member seen count can increase by one as a new anonymous member

#### Scenario: Reference never leaves server storage
- **WHEN** prayer projections, pages, aggregates or response payloads are built
- **THEN** no browser reference value appears in them

### Requirement: Member seen counts record distinct visible viewers

When a member opens an active care link, the system SHALL record one seen entry per visible non-crisis group prayer for that member's browser reference. Repeat visits by the same reference MUST NOT increase the count, staff views MUST NOT count, and hidden prayers MUST NOT receive or show seen counts to members.

#### Scenario: First visit records seen for visible prayers
- **WHEN** a member opens an active care link for a group with two visible group prayers
- **THEN** each visible prayer's member seen count increases by one

#### Scenario: Repeat visit does not double count
- **WHEN** the same member browser opens the care link again
- **THEN** the seen counts are unchanged

#### Scenario: Staff views do not count as member views
- **WHEN** a leader or pastor opens the leader or pastor care pages
- **THEN** member seen counts are unchanged

#### Scenario: Hidden prayers show no seen count to members
- **WHEN** a group has leaders-only or crisis prayers
- **THEN** those prayers get no member seen record and no seen count is shown to members

### Requirement: Board shows reaction and seen state

Member and leader prayer boards SHALL show each visible prayer's reaction count, the viewer's own reacted state and its member seen count, and MUST keep the answered label when a prayer is answered. New labels MUST exist in both English and Traditional Chinese catalogs with identical key trees.

#### Scenario: Board row shows counts and toggle state
- **WHEN** a member or leader views the prayer board
- **THEN** each visible prayer row shows its reaction count, whether the viewer reacted and its member seen count

#### Scenario: Answered state is preserved
- **WHEN** a visible prayer is marked answered
- **THEN** the row still shows the answered label together with its reaction and seen counts

#### Scenario: Board copy resolves in both locales
- **WHEN** the prayer board renders in English or Traditional Chinese
- **THEN** its reaction, seen and reaction-state labels resolve from both catalogs with matching keys

### Requirement: No reply or text encouragement on prayer boards

Prayer boards MUST NOT offer replies, comments or text encouragement inputs and MUST NOT store such text. Emoji reactions and seen counts are the only engagement added, and the previous pray action MUST follow the single-reaction toggle semantics instead of repeat-increment behavior.

#### Scenario: No reply controls render
- **WHEN** a member or leader views a prayer board
- **THEN** no reply, comment or encouragement input or stored text is present

#### Scenario: Previous pray action toggles
- **WHEN** a member activates the prayer control twice
- **THEN** the first activation reacts and the second removes the reaction rather than incrementing twice

### Requirement: Hosted engagement records use token- or owner-scoped boundaries

In hosted mode, prayer reaction and seen records SHALL be writable only through token-scoped member RPCs or owned-group leader RPCs. Anonymous clients MUST NOT read reaction or seen tables directly, and every response SHALL expose only aggregate counts and the caller's own reacted state.

#### Scenario: Anonymous client cannot read engagement tables
- **WHEN** an anonymous Supabase client queries reaction or seen tables
- **THEN** the query is denied or returns no rows

#### Scenario: Token RPC is scoped to the linked group
- **WHEN** a member token RPC targets a prayer outside the linked group or a hidden prayer
- **THEN** the call fails without writing any reaction or seen record

#### Scenario: Response exposes counts only
- **WHEN** a reaction or seen RPC succeeds
- **THEN** it returns only updated counts and the caller's reacted state, with no reactor references
