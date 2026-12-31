# Spec Delta

## MODIFIED Requirements

### Requirement: Members never see crisis or leader-only prayer content

The member projection SHALL exclude every non-prayer record, every leader-only prayer and every prayer flagged as crisis, even when those records are visible to leaders or pastors, and MUST omit prayer severity tiers and internal engagement references from member-visible output.

#### Scenario: Mixed prayer list on the member page
- **WHEN** a group contains group-visible, leaders-only, answered and crisis prayers
- **THEN** the member page shows only the non-crisis group-visible prayers with their reaction and seen counts and answered state

#### Scenario: Member projection strips severity and internal references
- **WHEN** a visible group prayer carries a severity tier and reaction or seen references
- **THEN** the member projection contains neither the tier nor any actor reference

### Requirement: Privacy filtering never happens in the UI

Pages, components and route handlers SHALL consume projected evidence or explicit redaction flags and MUST NOT re-implement visibility checks or pass raw hidden fields into client props or copied text; aggregate-only prayer counts and journey inputs MUST also come from projection helpers rather than page-level filtering.

#### Scenario: Unshared crisis record renders as a flag only
- **WHEN** a leader or pastor page renders an unshared crisis record
- **THEN** the page shows only the localized safety flag and no member name, note, prayer body or theme appears in the output or serialized props

#### Scenario: Aggregate-only prayer rows never render
- **WHEN** a pastor page renders a group with an unshared non-crisis prayer aggregate placeholder
- **THEN** no prayer body, name, theme or identifier appears in the output or serialized props and the row is absent from individual lists

### Requirement: Hosted database boundary enforces projection

In hosted mode, care tables SHALL deny anonymous and direct broad reads, with leaders and pastors reading evidence only through security-definer RPCs that scope by owned group or church and sharing flag, prayer engagement records only through token-scoped or owned-group RPCs, and service-role writes staying server-side. Pastor RPC reads MUST return unshared non-crisis prayers only as contentless aggregate-only placeholders.

#### Scenario: Anonymous client cannot read care evidence
- **WHEN** an anonymous Supabase client queries the care evidence table or prayer engagement tables
- **THEN** the query returns no rows or is denied

#### Scenario: Leader evidence RPC is scoped
- **WHEN** a leader calls the leader evidence RPC
- **THEN** it returns evidence for a group they lead only

#### Scenario: Pastor evidence RPC returns contentless aggregate placeholders
- **WHEN** a pastor calls the pastor evidence RPC for a church with unshared concern and watch prayers
- **THEN** the response carries contentless aggregate-only rows with empty body and themes and null names

#### Scenario: Hosted SQL assertions pass
- **WHEN** hosted SQL checks run against the care hub schema
- **THEN** RLS and RPC assertions pass

## ADDED Requirements

### Requirement: Unshared non-crisis prayers reach the pastor path as aggregate-only placeholders

For pastors, an unshared non-crisis prayer with watch or concern severity SHALL be represented only as a contentless aggregate-only placeholder carrying group scope, severity and prayer state for deterministic analysis and journey counts. The placeholder MUST carry no display name, body, themes, internal identifier, member contact state or answer text, and MUST NOT appear in any list, timeline, page props or copied text.

#### Scenario: Aggregate-only placeholder carries no content
- **WHEN** the pastor projection processes an unshared non-crisis prayer
- **THEN** the placeholder carries only group scope, severity and state, with null name and body and empty themes

#### Scenario: Aggregate-only rows stay out of lists and props
- **WHEN** a pastor page renders overview, group timeline or journey content
- **THEN** no aggregate-only prayer row, identifier or content appears in any list, page prop or copied text

#### Scenario: Aggregate-only rows still contribute counts
- **WHEN** a group has an unshared concern-tier prayer
- **THEN** pastor group analysis and journey counts include it in concern totals

### Requirement: Prayer severity classification keeps a keyword floor

Prayer severity classification SHALL combine free-text analysis of scrubbed text with a deterministic keyword check on the original text. Crisis keywords MUST force the crisis tier, concern keywords MUST force at least concern, watch keywords MUST force at least watch, and analysis failure MUST fall back to the deterministic keyword tier without lowering it.

#### Scenario: Keyword floor overrides a lower analysis tier
- **WHEN** the text contains concern keywords but analysis returns watch or none
- **THEN** the stored severity is at least concern

#### Scenario: Crisis keywords force crisis
- **WHEN** the text contains crisis keywords
- **THEN** the stored severity is crisis and the crisis flag is true

#### Scenario: Analysis failure uses the keyword tier
- **WHEN** free-text analysis fails or is unavailable
- **THEN** classification returns the deterministic keyword tier with crisis keywords still forcing crisis

#### Scenario: Keyword floor never lowers a higher analysis tier
- **WHEN** analysis returns concern and no concern keywords are present
- **THEN** the stored severity remains concern
