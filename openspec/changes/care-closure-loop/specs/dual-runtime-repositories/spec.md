## ADDED Requirements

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
