## ADDED Requirements

### Requirement: Non-tracking prayer triage and support counts have runtime parity

`DemoRepo` and `SupabaseRepo` SHALL both persist prayer severity tiers inside evidence `payload` JSONB and update aggregate `prayed_count` without requiring reaction, view or actor-reference tables, and parity tests MUST assert identical projected boards and group journey series across runtimes.

#### Scenario: Parity tests pass without engagement tables

- **WHEN** parity suite runs against demo store and Supabase adapter mocks or test database without `care_prayer_reactions` data
- **THEN** projected prayer boards, support counts and group journey outputs are identical
