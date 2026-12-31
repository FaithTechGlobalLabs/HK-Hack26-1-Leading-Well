# Spec Delta

## MODIFIED Requirements

### Requirement: Demo store persists versioned seed data to JSON

The demo repository SHALL persist to `DEMO_DATA_FILE` when set, otherwise `.data/demo-db.json` under the project directory or the system temp directory on Vercel, and MUST seed demo churches, users, groups, resources, catalog entries, evidence, prayer severity, reactions, seen records, runs, consent and surveys when the file is missing or has an unexpected database version; mutations MUST save and reset MUST rebuild seed data.

#### Scenario: Seed file is created on first load
- **WHEN** the demo repository loads with no store file
- **THEN** seeded demo data is built and persisted with database version 7

#### Scenario: Custom data file is honoured
- **WHEN** `DEMO_DATA_FILE` points to a temporary JSON path
- **THEN** demo reads and writes use that path and do not touch the default store

#### Scenario: Reset discards mutations
- **WHEN** demo data is reset after changes
- **THEN** the store is reseeded and the changes are gone

### Requirement: Supabase reads and writes respect cookie sessions and RPC boundaries

Hosted repositories SHALL perform user-scoped reads and mutations through the cookie-bound Supabase server client so row-level security applies, and care evidence reads MUST use the `evidence_for_leader` and `evidence_for_pastor` RPC boundaries; prayer submission, reactions and seen recording MUST use token-scoped or owned-group RPCs; no cookie client access may bypass RLS policies.

#### Scenario: Leader evidence loads through the RPC
- **WHEN** a hosted leader opens a group care view
- **THEN** evidence is fetched from `evidence_for_leader` with the leader's group id

#### Scenario: Pastor evidence loads through the RPC
- **WHEN** a hosted pastor opens care for their church
- **THEN** evidence is fetched from `evidence_for_pastor` with their church id

#### Scenario: Member prayer engagement uses RPC boundaries
- **WHEN** a hosted member toggles a prayer reaction or records seen views
- **THEN** the call uses a token-scoped RPC and no direct table write

#### Scenario: Cookie-bound client carries the session
- **WHEN** a hosted repository creates its browser-session server client
- **THEN** it reads and refreshes Supabase auth cookies and tolerates cookie writes from Server Components

### Requirement: AI runtime selects OpenAI or deterministic mocks

The AI adapter SHALL be enabled only when `OPENAI_API_KEY` is set and `MOCK_AI` is not `1`; disabled or failed AI paths MUST return deterministic mock embeddings, keyword tags, keyword-based prayer severity, template rationales, mock session plans or fallback summaries so demo and tests remain offline-capable while engine severity and privacy rules stay deterministic.

#### Scenario: Mock mode disables OpenAI calls
- **WHEN** `MOCK_AI` is `1` or `OPENAI_API_KEY` is absent
- **THEN** embeddings and generated wording come from deterministic mocks without network calls

#### Scenario: AI failure falls back
- **WHEN** an enabled AI call throws or returns invalid schema output
- **THEN** the deterministic fallback result is returned and the failure is logged server-side

#### Scenario: Mock prayer severity is deterministic
- **WHEN** `MOCK_AI` is `1` or `OPENAI_API_KEY` is absent
- **THEN** prayer severity comes from deterministic keyword rules with no network calls

### Requirement: Repository parity covers care projections and legacy rows

Automated parity tests SHALL run identical care evidence, including prayer severity, reactions and seen counts, through the demo and Supabase repository mappings and assert equal leader and pastor projections, redacted crisis rows, contentless aggregate-only pastor placeholders, equal engagement counts and journey buckets, and normalization of legacy follow-up rows missing contacted time or status history.

#### Scenario: Leader and pastor projections match
- **WHEN** parity fixtures are projected through both repositories
- **THEN** normalized visible and redacted evidence sets are equal for leaders and pastors

#### Scenario: Engagement, severity and journey match across runtimes
- **WHEN** identical prayers with severity tiers, reactions and seen records pass through both repositories
- **THEN** reaction counts, seen counts, severity tiers, aggregate-only placeholders and group journey buckets are equal for leaders and pastors

#### Scenario: Legacy follow-up payloads normalize
- **WHEN** a stored follow-up payload lacks `contactedAt` or `statusHistory`
- **THEN** reading it yields null contacted time and an empty history rather than undefined or an error
