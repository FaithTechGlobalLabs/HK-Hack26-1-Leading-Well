## ADDED Requirements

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
