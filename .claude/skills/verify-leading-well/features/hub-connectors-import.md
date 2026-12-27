# Hub connectors and CSV import

The church hub at `/pastor/hub` gives a pastor connector cards for care notes, events,
attendance, follow-ups and teaching resources plus planned live connectors (Google Sheets,
WhatsApp, church management), a pasted-CSV import per connector, manual records, a unified
church timeline and a connector-runs table.

## Sub-features

- `hub-open` renders the hub page, connector cards, timeline and runs table.
- `hub-connectors` shows supported CSV connectors alongside planned live connector cards.
- `hub-import` imports a pasted CSV row into the connector and adds it to the church timeline.
- `hub-reimport` skips the same row on re-import by dedupe key.
- `hub-store` records a connector run and an evidence row with import source metadata.

## How to get to it (user POV)

- Sign in as pastor (`Continue as a pastor`) → header navigation `Hub` → `/pastor/hub`.
- Landing page when signed in as pastor → `Care hub` link → `/pastor/hub`.
- Direct `/pastor/hub` while signed in as the demo pastor.

## Driving it with drive.mjs

Preconditions:

- Instance healthy (`verify-app.sh doctor` prints `DOCTOR: OK`).
- Pastor session: `drive.mjs reset`, then a batch with `goto /`, `wait --testid demo-pastor`, `click --testid demo-pastor`, `wait --url /pastor/care$`, `click --testid consent-accept --optional`, `wait --testid pastor-care-page`.
- Fresh seeded store, with no existing care note titled `Reimport check note`.

- **Open the hub.** `goto /pastor/hub`, `wait --testid hub-page`. `count --testid connector-care_notes` prints `1`; `count --testid connector-google_sheets` prints `1`; the same holds for `connector-events`, `connector-attendance`, `connector-follow_ups`, `connector-whatsapp`, `connector-church_management` and `connector-teaching_resources`.
- **Paste and import a care note.** `fill --selector '[data-testid="hub-import-care_notes"] textarea' --value "occurred_at,group,title,body,subject,share_with_pastor\n2026-12-10,Tuesday Night Care Group,Reimport check note,Follow up about this week meeting,Ben,true"`, `click --testid hub-import-submit-care_notes`, `wait --testid import-result`. `text --testid import-result` prints `Imported 1, skipped 0`; `text --testid hub-timeline` contains `Reimport check note`, `Import`, and the body `Follow up about this week meeting`.
- **Re-import is idempotent.** Click `hub-import-submit-care_notes` again (the pasted CSV is still in the textarea), `wait --text "skipped 1"`, then `text --testid import-result` prints `Imported 0, skipped 1`.
- **Confirm side effects read-only.** `node -e 'const d=require(process.argv[1]); const e=d.evidence.find(x=>x.title==="Reimport check note"); console.log(JSON.stringify({found:!!e, kind:e&&e.kind, body:e&&e.body, source:e&&e.source.kind, connector:e&&e.source.connectorId, runs:d.connectorRuns.filter(r=>r.connector==="care_notes").length}))' "$VERIFY_RUN_DIR/demo-db.json"` prints `found:true, kind:"care_note", body:"Follow up about this week meeting", source:"import", connector:"care_notes"` and one more `care_notes` run than before the import.
- **Proof.** With the browser on `/pastor/hub` after the imports, run these direct commands (the shell quotes the space-containing paths): `node .claude/skills/verify-leading-well/scripts/drive.mjs screenshot --path "$PROOF/pastor-hub.png"` and `node .claude/skills/verify-leading-well/scripts/drive.mjs aria --path "$PROOF/pastor-hub.aria.txt" > /dev/null`. Keep the transcript as `$PROOF/journey.log`; it shows both `Imported 1, skipped 0` and `Imported 0, skipped 1`.

## Gotchas

- The import textarea has no testid; target it with CSS under `[data-testid="hub-import-<connector>"]`. The submit button has `data-testid="hub-import-submit-<connector>"`; the result paragraph is `import-result`.
- In a double-quoted `--value`, `\n` becomes a real newline. Without it the CSV header and row are on one line and the import fails validation.
- The textarea keeps the pasted CSV after submit, so `count --text "<title>"` can print `2` (timeline plus textarea). Confirm the timeline with `text --testid hub-timeline` or check the stored evidence instead.
- Free text is PII-scrubbed on import: `Call Ben about work` is stored as `[name] about work`. Use a body with no name (as above) or assert only on the title.
- `group` must exactly match an existing group name (`Tuesday Night Care Group`); blank `group` is allowed only for events and attendance. Imports never auto-create groups; a bad group fails the whole file (all-or-nothing).
- An invalid CSV reports a row error instead of an `import-result`; wait on `import-result` only for a valid file.
- `/pastor/hub` requires a pastor session. With a leader cookie the page is not available, so run `drive.mjs reset` and sign in as `demo-pastor` first.
- `import-result` stays mounted between submits, so read it after the second click to see `Imported 0, skipped 1`.
