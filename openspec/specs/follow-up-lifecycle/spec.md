# Follow-Up Lifecycle Specification

## Purpose

Defines the follow-up status lifecycle from open through contacted to done, its actor and timestamp trail, access and persistence rules, and its effect on deterministic counts and CSV imports.

## Requirements

### Requirement: Follow-up status set and allowed transitions

Follow-ups SHALL use the statuses open, contacted and done. Server-side transitions MUST allow open to contacted, open to done, contacted to done, contacted to open and done to open, and MUST reject every other transition or unknown status without changing the record.

#### Scenario: Forward lifecycle transitions

- **WHEN** a leader marks an open follow-up contacted and then done
- **THEN** the persisted status moves to contacted and then done

#### Scenario: Reopening a follow-up

- **WHEN** a leader or pastor reopens a contacted or done follow-up
- **THEN** its status becomes open

#### Scenario: Invalid transition is rejected

- **WHEN** a request repeats the current status or supplies an unknown status
- **THEN** the service rejects it and the follow-up is unchanged

### Requirement: Status trail records actor and timestamp

Every accepted status change SHALL append a record to the follow-up status history containing the new status, actor id, actor display name when available, actor role and timestamp; legacy rows without a history MUST behave as an empty history without fabricated entries.

#### Scenario: Trail records each change

- **WHEN** a pastor marks a shared follow-up contacted and later done
- **THEN** the trail has two ordered entries with status, actor id, display name or role, and timestamps

#### Scenario: Legacy row has empty history

- **WHEN** a follow-up created before the trail existed is loaded
- **THEN** its history renders empty and no synthetic timestamp is created

### Requirement: Contacted and completion timestamps

Setting a follow-up to contacted SHALL record contactedAt, setting it to done SHALL record completedAt, and reopening it to open MUST clear both contactedAt and completedAt while preserving the status history.

#### Scenario: Lifecycle timestamps and reopen reset

- **WHEN** a follow-up moves open to contacted to done to open
- **THEN** contactedAt and completedAt are set at the relevant steps and both become null on reopen

### Requirement: Access rules for status changes

A leader SHALL change status only for a follow-up in a group they lead, and a pastor MUST change status only for a follow-up in their own church that is shared with the pastor; unauthorized, unshared or unknown follow-ups MUST be rejected without mutation.

#### Scenario: Leader cannot update another group

- **WHEN** a leader tries to update a follow-up in a group they do not lead
- **THEN** the change is rejected and the follow-up is unchanged

#### Scenario: Pastor cannot update unshared follow-up

- **WHEN** a pastor tries to update a follow-up that is not shared with the pastor
- **THEN** the change is rejected

#### Scenario: Authorized actor updates status

- **WHEN** the owning leader or a pastor of the same church acting on a shared follow-up updates the status
- **THEN** the change is accepted

### Requirement: Engine counts contacted as not done

Deterministic analysis SHALL count open and contacted follow-ups as open follow-ups and MUST count past-due open or contacted follow-ups as overdue; done follow-ups are excluded and all other engine thresholds stay unchanged.

#### Scenario: Status counts in analysis

- **WHEN** a group has one open, one past-due contacted and one done follow-up
- **THEN** openFollowUps is 2, overdueFollowUps includes the contacted row and overdue_follow_ups reflects only not-done rows

### Requirement: Follow-up CSV import accepts contacted

Follow-up CSV import SHALL accept the statuses open, contacted and done, default a blank status to open, reject unknown statuses with all-or-nothing validation, and keep idempotent dedupe for re-imports.

#### Scenario: Import contacted row

- **WHEN** a follow-up CSV row specifies status contacted
- **THEN** the row is imported with that status and an empty history

#### Scenario: Unknown status fails whole import

- **WHEN** any row has an unknown status
- **THEN** the import returns a row error and inserts nothing

#### Scenario: Re-import is idempotent

- **WHEN** the same rows are imported twice with the same external ids
- **THEN** the second run skips the already imported rows

### Requirement: Demo and Supabase persistence parity

DemoRepo and SupabaseRepo SHALL persist follow-up status, status history, contactedAt and completedAt identically under the CareRepo contract so the same update yields the same follow-up data in either runtime.

#### Scenario: Parity of persisted updates

- **WHEN** the same status updates are applied through DemoRepo and through the Supabase row and payload mapping
- **THEN** both expose the same status, trail, contactedAt and completedAt

### Requirement: Hosted status constraint requires approval

The hosted care_evidence status constraint SHALL be widened to accept contacted only through its dedicated migration, and that migration MUST NOT be applied without explicit product-owner approval; existing rows keep null contacted and completed timestamps.

#### Scenario: Pending migration appears in preflight

- **WHEN** preflight checks the hosted migration ledger
- **THEN** the status constraint migration is listed as required until it is applied

#### Scenario: Approval gate blocks premature application

- **WHEN** approval has not been recorded
- **THEN** applying the migration is blocked and pre-existing rows are not backfilled with timestamps

### Requirement: Status change keeps keyboard focus and announces the change

Changing a follow-up status on leader group care, pastor group care or the pastor hub SHALL keep keyboard focus on a stable follow-up row or status target rather than letting it fall to the document body after the row re-renders, and SHALL announce the new status and, when available, the actor or trail update through a polite live region. All existing follow-up row, status, action, trail and button identifiers MUST remain present.

#### Scenario: Leader keyboard transition keeps focus and announces

- **WHEN** a leader focuses the mark-contacted button for a follow-up and presses Enter
- **THEN** the status and trail update, focus moves to the follow-up row or status target rather than the body, and the live region contains the new status and actor

#### Scenario: Pastor group care keyboard transition keeps focus and announces

- **WHEN** a pastor activates a follow-up status action from the keyboard on pastor group care
- **THEN** the status and trail update, focus remains on a stable row or status target and the live region announces the new status and actor

#### Scenario: Pastor hub keyboard transition keeps focus and announces

- **WHEN** a pastor activates a follow-up status action from the keyboard on the pastor hub
- **THEN** the status and trail update, focus remains on a stable row or status target and the live region announces the new status and actor

#### Scenario: Repeated transitions keep stable focus

- **WHEN** the follow-up moves from contacted to done and then reopens through keyboard activation
- **THEN** focus stays on the stable row or status target and each live-region announcement reflects the latest status and actor
