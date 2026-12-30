## REMOVED Requirements

### Requirement: DIGEST-05 English summary content matches the on-screen digest

**Reason**: Hardcoded English labels ignored the viewer locale and encouraged raw free-text fields to be copied into pasted messages.

**Migration**: Replaced by the active viewer locale summary requirement below, which also omits raw free-text title and body content in favor of localized category labels and links.

## ADDED Requirements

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

## MODIFIED Requirements

### Requirement: DIGEST-05 Privacy-safe copied summary

The copied summary SHALL be derived only from privacy-projected digest items and MUST NOT embed raw free-text follow-up titles or support-request bodies, using localized category labels and group deep links instead. Redacted or anonymous rows never reveal names, notes, prayer bodies, themes, subjects, contact state or raw evidence identifiers, and visibility comes from projection.

#### Scenario: Redacted and hidden details never appear in copied text

- **WHEN** a group has an unshared anonymous crisis check-in or prayer, a non-projected care note or prayer, or a follow-up subject
- **THEN** the copied text contains none of the member name, note, prayer body, themes, subject, contact state or raw evidence identifiers and surfaces only the generic localized warning signal where the on-screen digest does

#### Scenario: Free-text titles and support bodies are omitted

- **WHEN** a follow-up title contains a member name or a support request body contains personal details
- **THEN** the copied text contains none of that raw free text and shows localized category labels and group links instead
