# Weekly Digest Copy Specification

## Purpose

Adds a one-button copyable English plain-text summary of the weekly leader digest, with a clipboard fallback, accessible status feedback and privacy-safe content matching the on-screen digest.

## Requirements

### Requirement: DIGEST-04 One copy control on /leader

The `/leader` page SHALL render one copy control for the leader's weekly digest when the care capability is available and the leader owns at least one group with a digest, and MUST omit the control when care is unavailable or the leader owns no groups.

#### Scenario: Copy control is available for the leader

- **WHEN** a signed-in leader with care access opens `/leader`
- **THEN** the page shows one copy control for the weekly digest

#### Scenario: Control omitted without care access

- **WHEN** the active repository has no care capability or the leader owns no groups
- **THEN** `/leader` renders no copy control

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

### Requirement: DIGEST-05 Privacy-safe copied summary

The copied summary SHALL be derived only from privacy-projected digest items and MUST NOT embed raw free-text follow-up titles or support-request bodies, using localized category labels and group deep links instead. Redacted or anonymous rows never reveal names, notes, prayer bodies, themes, subjects, contact state or raw evidence identifiers, and visibility comes from projection.

#### Scenario: Redacted and hidden details never appear in copied text

- **WHEN** a group has an unshared anonymous crisis check-in or prayer, a non-projected care note or prayer, or a follow-up subject
- **THEN** the copied text contains none of the member name, note, prayer body, themes, subject, contact state or raw evidence identifiers and surfaces only the generic localized warning signal where the on-screen digest does

#### Scenario: Free-text titles and support bodies are omitted

- **WHEN** a follow-up title contains a member name or a support request body contains personal details
- **THEN** the copied text contains none of that raw free text and shows localized category labels and group links instead

### Requirement: Copy control copy exists in both message catalogs

New copy-control labels, confirmation and fallback messages SHALL exist in both the English and Traditional Chinese message catalogs with identical key trees, authored in English and mirrored into Traditional Chinese for this milestone.

#### Scenario: Copy control labels resolve in both locales

- **WHEN** `/leader` renders in either supported locale
- **THEN** the copy control label, copied confirmation, failure guidance and fallback text label resolve from both catalogs with matching keys

#### Scenario: English summary wording is independent of UI locale

- **WHEN** the UI locale is Traditional Chinese
- **THEN** the copied summary uses English catalog wording for its title, week range, statuses, dates and labels

### Requirement: DIGEST-05 Copied summary uses active viewer locale labels

The copied summary SHALL resolve fixed labels from the active viewer locale message catalog and MUST include the Hong Kong Monday 00:00 to next Monday 00:00 week range, each owned group name in page order, and each group's items in the same order as the on-screen digest, or its localized empty-state line when the group has none.

#### Scenario: Traditional Chinese UI copies Traditional Chinese labels

- **WHEN** the UI locale is `zh-Hant` with translated digest labels present and the leader copies the digest
- **THEN** fixed digest labels resolve from the `zh-Hant` catalog and never come from hardcoded English translations

#### Scenario: Summary covers every owned group in page order

- **WHEN** the leader owns multiple groups in the current Hong Kong week
- **THEN** the copied text contains the week range and each group name in page order, with that group's items matching the on-screen list or its localized empty-state line

#### Scenario: Item lines match the on-screen order

- **WHEN** a group has due or overdue follow-ups, open support requests and active warning signals
- **THEN** copied item lines follow the on-screen order using localized category labels, status and due date or generic signal labels, and no item is added, removed or reordered
