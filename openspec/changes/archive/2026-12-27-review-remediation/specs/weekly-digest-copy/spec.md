## MODIFIED Requirements

### Requirement: DIGEST-04 Clipboard copy with fallback and selectable text

Activating the copy control SHALL copy the plain-text summary using the Clipboard API, SHALL attempt a fallback copy when the Clipboard API rejects, is unavailable or throws while accessed, and MUST expose the summary as the single selectable read-only text area when copying still fails. Any temporary fallback element MUST be removed after the attempt even when the fallback throws.

#### Scenario: Clipboard API copy succeeds

- **WHEN** the leader activates the copy control and the Clipboard API accepts the write
- **THEN** the summary text is on the clipboard

#### Scenario: Clipboard API fails and fallback copy succeeds

- **WHEN** the Clipboard API rejects or is unavailable and the fallback copy succeeds
- **THEN** the summary text is on the clipboard

#### Scenario: Clipboard access throws and fallback succeeds

- **WHEN** reading the clipboard API throws a security error and the fallback copy succeeds
- **THEN** the copy control reports success and shows no fallback text area

#### Scenario: Clipboard access throws and fallback fails

- **WHEN** reading the clipboard API throws and the fallback copy returns false or throws
- **THEN** the page shows failure guidance and exactly one selectable, read-only text area containing the full summary, with no temporary element left behind

#### Scenario: Copy failure exposes selectable text

- **WHEN** both clipboard paths fail
- **THEN** the page shows a selectable, read-only text area containing the full summary

### Requirement: DIGEST-04 Accessible copy status

Copy success and failure SHALL be announced through an `aria-live` status region, with failure guidance telling the leader how to use the selectable text. On fallback success, keyboard focus MUST return to the copy control; on failure, it MUST move to the fallback text area with its text selected. Repeated attempts MUST keep exactly one fallback text area.

#### Scenario: Success is announced

- **WHEN** the summary is copied by either clipboard path
- **THEN** the status region announces that copying succeeded

#### Scenario: Failure is announced

- **WHEN** both clipboard paths fail
- **THEN** the status region announces the failure guidance

#### Scenario: Keyboard fallback success restores focus

- **WHEN** a keyboard user activates the copy control and the clipboard API throws while the fallback succeeds
- **THEN** focus returns to the copy control

#### Scenario: Failure focuses the selectable text

- **WHEN** both clipboard paths fail and the fallback text area appears
- **THEN** focus moves to the fallback text area with its full text selected

#### Scenario: Repeated failure keeps one fallback text area

- **WHEN** the leader activates the copy control twice while both paths fail
- **THEN** exactly one fallback text area remains visible and focused
