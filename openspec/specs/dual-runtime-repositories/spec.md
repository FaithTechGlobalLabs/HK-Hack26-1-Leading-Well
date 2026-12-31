# Dual Runtime Repositories Specification

## Purpose

Defines the storage and AI runtime switch between hosted Supabase and the offline JSON demo store, including capability discovery, persistence, RLS and service-role boundaries, deterministic AI mocks, health reporting and repository parity checks.

## Requirements

### Requirement: Repository selection and optional care capability

`getRepo()` SHALL return the Supabase repository only when both `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` are set, and otherwise MUST return the demo repository. Both implementations MUST satisfy the base `Repo` contract and expose their runtime through `kind`; care hub features MUST be accessed as an optional `care` capability, with missing capability raising `CareUnavailableError`.

#### Scenario: Missing Supabase variables select demo

- **WHEN** either Supabase variable is absent or blank
- **THEN** `getRepo()` returns a repository with kind `demo`

#### Scenario: Supabase variables select hosted repository

- **WHEN** both Supabase variables are set
- **THEN** `getRepo()` returns a repository with kind `supabase`

#### Scenario: Missing care capability is explicit

- **WHEN** a repository has no care capability and a caller requires it
- **THEN** `requireCareRepo` throws `CareUnavailableError` and pages can render the unavailable state

### Requirement: Demo store persists versioned seed data to JSON

The demo repository SHALL persist to `DEMO_DATA_FILE` when set, otherwise `.data/demo-db.json` under the project directory or the system temp directory on Vercel, and MUST seed demo churches, users, groups, resources, catalog entries, evidence, runs, consent and surveys when the file is missing or has an unexpected database version; mutations MUST save and reset MUST rebuild seed data.

#### Scenario: Seed file is created on first load

- **WHEN** the demo repository loads with no store file
- **THEN** seeded demo data is built and persisted with database version 6

#### Scenario: Custom data file is honoured

- **WHEN** `DEMO_DATA_FILE` points to a temporary JSON path
- **THEN** demo reads and writes use that path and do not touch the default store

#### Scenario: Reset discards mutations

- **WHEN** demo data is reset after changes
- **THEN** the store is reseeded and the changes are gone

### Requirement: Supabase reads and writes respect cookie sessions and RPC boundaries

Hosted repositories SHALL perform user-scoped reads and mutations through the cookie-bound Supabase server client so row-level security applies, and care evidence reads MUST use the `evidence_for_leader` and `evidence_for_pastor` RPC boundaries; no cookie client access may bypass RLS policies.

#### Scenario: Leader evidence loads through the RPC

- **WHEN** a hosted leader opens a group care view
- **THEN** evidence is fetched from `evidence_for_leader` with the leader's group id

#### Scenario: Pastor evidence loads through the RPC

- **WHEN** a hosted pastor opens care for their church
- **THEN** evidence is fetched from `evidence_for_pastor` with their church id

#### Scenario: Cookie-bound client carries the session

- **WHEN** a hosted repository creates its browser-session server client
- **THEN** it reads and refreshes Supabase auth cookies and tolerates cookie writes from Server Components

### Requirement: Service-role access stays server-only for trusted paths

The service-role Supabase client SHALL be imported only by server-side modules such as repositories, server actions, route handlers and scripts, MUST never be used from client components, and MUST be restricted to trusted operations that validate input or call locked RPCs; it MUST throw when the URL or service role key is missing.

#### Scenario: Client components never import admin client

- **WHEN** client components are compiled or scanned
- **THEN** none import the service-role admin module

#### Scenario: Locked operations use the service client

- **WHEN** the app submits a survey response, appends member care evidence by token, updates shared care payloads or records a connector run
- **THEN** the call runs through the server-only service client or a locked RPC

#### Scenario: Missing service credentials fail loudly

- **WHEN** service client creation runs without the URL or service role key
- **THEN** it throws a configuration error instead of making unauthenticated calls

### Requirement: AI runtime selects OpenAI or deterministic mocks

The AI adapter SHALL be enabled only when `OPENAI_API_KEY` is set and `MOCK_AI` is not `1`; disabled or failed AI paths MUST return deterministic mock embeddings, keyword tags, template rationales, mock session plans or fallback summaries so demo and tests remain offline-capable without changing severity or privacy rules.

#### Scenario: Mock mode disables OpenAI calls

- **WHEN** `MOCK_AI` is `1` or `OPENAI_API_KEY` is absent
- **THEN** embeddings and generated wording come from deterministic mocks without network calls

#### Scenario: AI failure falls back

- **WHEN** an enabled AI call throws or returns invalid schema output
- **THEN** the deterministic fallback result is returned and the failure is logged server-side

### Requirement: Health endpoint reports runtime selection

`GET /api/health` SHALL be dynamic and MUST return JSON `{ ok: true }` with `storage` equal to `supabase` or `demo` according to configuration and `ai` equal to `openai` or `mock` according to AI availability.

#### Scenario: Offline health response

- **WHEN** the app runs in demo mode with mock AI
- **THEN** health returns `ok: true`, `storage: "demo"` and `ai: "mock"`

#### Scenario: Hosted health response

- **WHEN** Supabase and OpenAI are configured for the running server
- **THEN** health returns `ok: true`, `storage: "supabase"` and `ai: "openai"`

### Requirement: Repository parity covers care projections and legacy rows

Automated parity tests SHALL run identical care evidence through the demo repository and the Supabase care repository mappings and assert equal leader and pastor privacy projections, redacted crisis rows and normalization of legacy follow-up rows missing contacted time or status history.

#### Scenario: Leader and pastor projections match

- **WHEN** parity fixtures are projected through both repositories
- **THEN** normalized visible and redacted evidence sets are equal for leaders and pastors

#### Scenario: Legacy follow-up payloads normalize

- **WHEN** a stored follow-up payload lacks `contactedAt` or `statusHistory`
- **THEN** reading it yields null contacted time and an empty history rather than undefined or an error

### Requirement: Outreach confirmation and default-filled care records have repository parity

`DemoRepo` and `SupabaseRepo` SHALL both persist flag-bound outreach confirmation timestamps and default-derived care note titles and due times through `CareRepo`, and parity tests MUST verify identical observable scorecard and care views across both runtimes. Confirmation writes MUST merge only the confirmation timestamp into the stored payload, MUST NOT patch the top-level status column, and MUST keep the first stored timestamp on repeated calls without a second write.

#### Scenario: Parity suite covers confirmation updates

- **WHEN** the repository parity suite runs against demo and hosted test adapters
- **THEN** identical outreach confirmations and default-filled records produce identical projected views and scorecard results

#### Scenario: Repeated confirmation keeps the first timestamp

- **WHEN** a confirmation is written at time t1 and again at a later time t2
- **THEN** the stored value remains t1, the second call performs zero update patches, and top-level status is unchanged

### Requirement: Outreach confirmation field survives read-back in both runtimes

Both runtimes SHALL map outreachConfirmedAt from stored evidence payload back onto check-in and follow-up evidence records when loading evidence, so a written confirmation is observable on subsequent reads without schema changes.

#### Scenario: Hosted row deserializers read back outreachConfirmedAt

- **WHEN** a check-in or follow-up row carries outreachConfirmedAt in its payload
- **THEN** both hosted row-to-evidence mappers return that timestamp on the evidence record, and absent or null payload values yield null or undefined

#### Scenario: Written confirmation appears in rebuilt scorecard

- **WHEN** a repository writes a confirmation and evidence is reloaded through the same repository
- **THEN** the rebuilt scorecard marks the reachable flag confirmed with hoursToConfirmation derived from the persisted timestamp identically in demo and hosted adapter tests

### Requirement: Non-tracking prayer triage and support counts have runtime parity

`DemoRepo` and `SupabaseRepo` SHALL both persist prayer severity tiers inside evidence `payload` JSONB and update aggregate `prayed_count` without requiring reaction, view or actor-reference tables, and parity tests MUST assert identical projected boards and group journey series across runtimes.

#### Scenario: Parity tests pass without engagement tables

- **WHEN** parity suite runs against demo store and Supabase adapter mocks or test database without `care_prayer_reactions` data
- **THEN** projected prayer boards, support counts and group journey outputs are identical
