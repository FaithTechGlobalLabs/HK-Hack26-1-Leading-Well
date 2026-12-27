# Design

## Context

`getLeaderGroupSnapshots` in `app/src/lib/care/service.ts` already returns, per owned group, the deterministic `CareAnalysis` and a `WeeklyDigest` built by `buildWeeklyDigest` in `app/src/lib/care/digest.ts` from `visibleTimeline` output. `WeeklyDigest` carries only safe fields: follow-up id, title, status and due date; support request id, projected body and occurred date; signal code and level. `WeeklyActionList` renders that digest per group on `/leader`.

`app/src/components/copy-button.tsx` is the existing client island used on the leader care and season pages. It calls `navigator.clipboard.writeText` once with no error handling, no fallback and no separate status region.

`/leader` is a server component. Request-locale copy comes from `getTranslations` and `getFormatter`, with the request timezone fixed to `Asia/Hong_Kong`. See `proposal.md` for motivation.

## Goals / Non-Goals

**Goals:**

- One page-level copy control producing an English plain-text summary of the leader's weekly digest for all owned groups.
- Summary items match the on-screen digest exactly in content, order and empty states.
- Clipboard failure never ends in a silent no-op: fallback copy is attempted and selectable text is exposed.
- Successful and failed copies are announced through an accessible status region.
- The shared copy button gains the fallback and status behavior, and existing call sites keep working.

**Non-Goals:**

- Per-group copy controls inside each group card.
- Email, WhatsApp or any delivery channel.
- Changing digest selection, ordering, suppression, privacy projection, engine thresholds or analysis.
- New routes, tables, migrations, RPCs, environment variables or runtime dependencies.
- Full Traditional Chinese translations for new strings.

## Decisions

### D-01 One page-level copy control across owned groups

The requirement says one button and includes group name(s). `/leader` builds one summary from all owned group digests in page order, with the week range once at the top. Per-group buttons inside `WeeklyActionList` were rejected because they multiply controls and leave the plural group-name requirement unaddressed.

### D-02 Pure formatter over `WeeklyDigest`

Add `formatWeeklyDigestText(groups, formatDate, labels)` to `app/src/lib/care/digest.ts`. It accepts only `{ groupName, digest }` entries, a date formatter and a label map, and returns the plain text. Re-deriving items from projected evidence was rejected because it would duplicate selection, ordering and suppression rules already pinned by digest tests. Reading rendered DOM text in the client was rejected because it would be locale-dependent and could pick up hidden text.

Text layout:

- Summary title line, then the week range (`weekStart` to `weekEnd - 1 ms`, matching the on-screen closing Sunday).
- A blank line, then for each group in page order: the group name line followed by either the empty-state line or one bullet per item in digest order.
- Follow-up bullet: `Title (Status, Due date)`. Support request bullet: `body or Support request label (date)`. Signal bullet: localized signal label.

Group care URLs are omitted: the requirement asks for group names, week range and action items, and the on-screen links stay on screen.

### D-03 English text through explicit English translators in a server component

A new server component `app/src/components/care/weekly-digest-copy.tsx` receives `{ groupName, digest }[]`. It builds the summary labels with `getTranslations({ locale: "en", namespace })` and `getFormatter({ locale: "en" })` (timezone remains the request config's `Asia/Hong_Kong`), so the copied text stays English even when the UI locale is Traditional Chinese. Visible control labels use the request-locale translators. The request config in `app/src/i18n/request.ts` is updated to honor the explicit `locale` passed by next-intl before falling back to the cookie/header locale; normal requests are unchanged. Hard-coding English strings was rejected because it bypasses catalog parity and copy hygiene tests.

### D-04 Reuse and extend `CopyButton`

Extend `app/src/components/copy-button.tsx` with required `failedLabel` and `textareaLabel` props and an optional `testId`. The click handler tries `navigator.clipboard.writeText`, then a temporary textarea with `document.execCommand("copy")`, then sets a failed state that renders the summary in a read-only selectable textarea. A `role="status"` / `aria-live="polite"` element announces success and failure; the button keeps its existing copied icon and label swap. Existing leader care and season call sites pass the new common labels. A separate client component was rejected because it would duplicate clipboard logic.

### D-05 Privacy boundary stays at the digest

`formatWeeklyDigestText` consumes only `WeeklyDigest`, whose items are already derived from `visibleTimeline`. It never receives `Evidence`, `ProjectedEvidence`, follow-up subjects, member names, notes, prayer bodies or themes. Group names come from the leader's own group records that the page already renders.

### D-06 New message keys

Add to both catalogs, English mirrored into `zh-Hant.json`:

- `common.copyFailed`: guidance shown when copying fails.
- `common.copyText`: accessible label for the selectable fallback text area.
- `leader.weeklyCopy`: copy control label.
- `leader.weeklySummaryTitle`: first line of the copied summary.

The summary reuses `leader.weeklyRange`, `leader.weeklyEmpty`, `leader.weeklyDue`, `leaderHub.open`, `leaderHub.contacted`, `care.kinds.support_request`, `care.signals.<code>`, and `common.copied`.

## Risks / Trade-offs

- Clipboard API needs a secure context and user gesture, and `document.execCommand` is deprecated. Mitigation: layered attempts, and the final failure path exposes the full text in a selectable textarea so the leader can still copy manually.
- Summary text could drift from the on-screen list. Mitigation: both consume the same `WeeklyDigest` and the same message keys; unit tests pin the text layout and e2e asserts parity.
- The copied summary is always English while the UI may be Traditional Chinese. Mitigation: explicit English translators and formatter, covered by a e2e locale check.
- A status region plus button label change can double-announce. Mitigation: success status text is visually hidden for screen readers only, while the visible confirmation stays on the button.
- Clipboard behavior differs in headless browsers. Mitigation: e2e grants clipboard permissions for the success path and stubs clipboard and fallback copy to fail for the fallback path.
