# leader-resource-library Specification

## Purpose

Leaders can choose curated biblical, spiritual-formation and group-leading resources for their group from one read-only library inside Leading Well, using deterministic tag matching and real catalog metadata without entering pastor administration screens.

## Requirements

### Requirement: Leader resource route requires staff session and current consent

The route `/leader/resources` SHALL require a signed-in staff user (leader or pastor) with current pilot staff consent and SHALL NOT expose any pastor catalog management actions, internal pastor notes or edit controls. Unauthenticated users and users without current consent MUST receive the same redirect or consent gate behavior as other leader pages.

#### Scenario: Unconsented staff user is gated

- **WHEN** a signed-in leader without current `PILOT_CONSENT_VERSION` consent opens `/leader/resources`
- **THEN** the consent gate or redirect renders and no catalog rows are listed

#### Scenario: Pastor admin routes remain pastor-only

- **WHEN** a signed-in leader requests `/pastor` or submits a catalog management action
- **THEN** existing pastor-only authorization rejects access and catalog rows are unchanged

### Requirement: Chooser lists only catalog items enabled for recommendation

The leader chooser SHALL list only catalog items whose current catalog status is allowed for recommendation and MUST exclude blocked items and pastor-internal admin notes from the markup.

#### Scenario: Blocked catalog item is hidden

- **WHEN** a catalog item is marked blocked for the church or globally excluded from recommendation
- **THEN** it never appears in leader shelves or browse results

### Requirement: Shelf matching is deterministic by tags and transparent

Each curated formation shelf SHALL select items by deterministic tag matching from catalog tags for its stated theme and SHALL display the matching theme tags as the reason. Results MUST NOT depend on AI mode and AI MUST NOT alter shelf ordering or reasons.

#### Scenario: Shelf order is identical in mock and AI-enabled runtimes

- **WHEN** the same catalog and shelf filter are evaluated with `MOCK_AI=1` and with mock-free deterministic settings
- **THEN** returned item identifiers and order are identical and each card shows its matching tags

### Requirement: Curated shelves meet minimum real-resource coverage

Every shelf exposed in the curated shelf view SHALL contain at least 3 distinct matching catalog items backed by the seed or church catalog audit, while a separate browse view MAY cover remaining enabled items. Themes with fewer than 3 matching items MUST NOT be presented as curated shelves.

#### Scenario: Thin theme does not become a padded shelf

- **WHEN** the catalog audit finds a formation theme with only 2 matching enabled items
- **THEN** that theme is omitted from curated shelves and its items remain reachable only through browse or search

### Requirement: Resource cards use only real catalog metadata and links

Every resource card SHALL render title and descriptive metadata only from stored catalog fields, and any external link MUST use only the URL stored on that catalog row. Generated titles, guessed URLs or placeholder external links are forbidden.

#### Scenario: Cards render stored URLs only

- **WHEN** resource cards render for a shelf
- **THEN** every card link equals a stored catalog URL from the query result and no fabricated URL appears

### Requirement: Crisis help always precedes resource suggestions

On crisis-related member or leader care surfaces, Hong Kong support lines and pastor or staff routing MUST render first and resource suggestions MUST NOT replace or be embedded inside crisis signal alerts.

#### Scenario: Crisis signal item shows helpline and no curriculum card

- **WHEN** a care surface renders an active crisis signal
- **THEN** Hong Kong support lines and pastoral routing render first and no resource card is attached to the crisis alert

### Requirement: Resource library copy exists in both message catalogs

All new leader resource library UI strings SHALL exist in both `en.json` and `zh-Hant.json` with identical key trees, English mirrored into `zh-Hant` for this milestone, and copy hygiene rules MUST pass.

#### Scenario: Messages and copy tests pass

- **WHEN** `messages.test.ts` and `copy.test.ts` run
- **THEN** all resource library keys exist in both catalogs with identical trees and no banned copy tokens appear
