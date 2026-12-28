# Hub connectors and CSV import

The church hub at `/pastor/hub` gives a pastor connector cards for the four CSV connectors (care
notes, events, attendance, follow-ups), a teaching-resources card, planned live connectors
(Google Sheets, WhatsApp, church management), pasted or uploaded CSV imports, manual records, a
unified church timeline and a connector-runs table.

## Sub-features

- `hub-open` renders the hub page, connector cards with template download links, timeline and runs table.
- `hub-connectors` shows the four CSV connector cards, the teaching-resources card and planned live connector cards.
- `hub-import` imports a pasted CSV row into the connector and adds it to the church timeline.
- `hub-upload` imports a CSV row from a file chosen in the connector file input.
- `hub-reimport` skips the same row on re-import by dedupe key.
- `hub-manual` adds a manual care note, follow-up or event to the timeline; care notes and follow-ups require a group, events may be church-wide.
- `hub-store` records a connector run and an evidence row with import source metadata.

## How to get to it (user POV)

- Sign in as pastor (`Continue as a pastor`) → header navigation `Hub` → `/pastor/hub`.
- Pastor care overview → `Care hub` card (`hub-cta`) → `Open care hub` link → `/pastor/hub`.
- Landing page when signed in as pastor → `Care hub` link → `/pastor/hub`.
- Direct `/pastor/hub` while signed in as the demo pastor (accept the consent gate first).

## Driving it with drive.mjs

Preconditions:

- Instance healthy (`verify-app.sh doctor` prints `DOCTOR: OK`).
- Pastor session: `drive.mjs reset`, then a batch with `goto /`, `wait --testid demo-pastor`, `click --testid demo-pastor`, `wait --url /pastor/care$`, `click --testid consent-accept --optional`, `wait --testid pastor-care-page`.
- Fresh seeded store, with no existing care note titled `Reimport check note` or `Uploaded CSV note`.

- **Open the hub.** From the overview run `click --role link --name "Open care hub"`, `wait --testid hub-page` (or `goto /pastor/hub`, `wait --testid hub-page`). `count --testid connector-care_notes` prints `1`; the same holds for `connector-events`, `connector-attendance`, `connector-follow_ups`, `connector-teaching_resources`, `connector-google_sheets`, `connector-whatsapp` and `connector-church_management`. The teaching-resources card has no import form (it links to the catalog); only the four CSV connectors have `hub-import-<id>` forms.
- **Paste and import a care note.** `fill --selector '[data-testid="hub-import-care_notes"] textarea' --value "occurred_at,group,title,body,subject,share_with_pastor\n2026-12-10,Tuesday Night Care Group,Reimport check note,Follow up about this week meeting,Ben,true"`, `click --testid hub-import-submit-care_notes`, `wait --testid import-result`, `wait --text "Imported 1, skipped 0"`. `text --testid hub-timeline` contains `Reimport check note`, `Import`, and the body `Follow up about this week meeting`.
- **Re-import is idempotent.** Click `hub-import-submit-care_notes` again (the pasted CSV is still in the textarea), `wait --text "Imported 0, skipped 1"`, then `text --testid import-result` prints `Imported 0, skipped 1`.
- **Upload a CSV file.** Write a small CSV (for example `printf 'occurred_at,group,title,body,subject,share_with_pastor\n2026-12-11,Tuesday Night Care Group,Uploaded CSV note,Uploaded body about this week meeting,,true\n' > /tmp/lw-upload-note.csv`), then `upload --selector '[data-testid="hub-import-care_notes"] input[type="file"]' --path /tmp/lw-upload-note.csv`, `click --testid hub-import-submit-care_notes`, `wait --text "Uploaded CSV note"`. `text --testid import-result` prints `Imported 1, skipped 0`.
- **Add a manual record.** `select --selector '#manual-group' --value group-demo`, `fill --selector '#manual-title' --value "Manual timeline note"`, `fill --selector '#manual-body' --value "Manual body about this week meeting"`, `click --selector '[data-testid="hub-manual-form"] button[type="submit"]'`, `wait --text "Manual timeline note"`. The timeline lists the new care note; the submit has no testid.
- **Confirm side effects read-only.** `node -e 'const d=require(process.argv[1]); const e=d.evidence.find(x=>x.title==="Reimport check note"); console.log(JSON.stringify({found:!!e, kind:e&&e.kind, body:e&&e.body, source:e&&e.source.kind, connector:e&&e.source.connectorId, runs:d.connectorRuns.filter(r=>r.connectorId==="care_notes").length}))' "$VERIFY_RUN_DIR/demo-db.json"` prints `found:true, kind:"care_note", body:"Follow up about this week meeting", source:"import", connector:"care_notes"` and `runs:3` after paste + re-import (1 seeded run, then one run per submit including the skipped re-import; `runs:4` after also uploading a file).
- **Proof.** With the browser on `/pastor/hub` after the imports, run these direct commands (the shell quotes the space-containing paths): `node .claude/skills/verify-leading-well/scripts/drive.mjs screenshot --path "$PROOF/pastor-hub.png"` and `node .claude/skills/verify-leading-well/scripts/drive.mjs aria --path "$PROOF/pastor-hub.aria.txt" > /dev/null`. Keep the transcript as `$PROOF/journey.log`; it shows both `Imported 1, skipped 0` and `Imported 0, skipped 1`.

## Gotchas

- The import textarea has no testid; target it with CSS under `[data-testid="hub-import-<connector>"]`. The submit button has `data-testid="hub-import-submit-<connector>"`; the result paragraph is `import-result`. The file input is `input[type="file"]` inside the same form, driven with `upload --selector '...' --path <file>`.
- In a double-quoted `--value`, `\n` becomes a real newline. Without it the CSV header and row are on one line and the import fails validation.
- The textarea keeps the pasted CSV after submit, so `count --text "<title>"` can print `2` (timeline plus textarea). Confirm the timeline with `text --testid hub-timeline` or check the stored evidence instead.
- Free text is PII-scrubbed on import: `Call Ben about work` is stored as `[name] about work`. Use a body with no name (as above) or assert only on the title.
- `group` must exactly match an existing group name (`Tuesday Night Care Group`); blank `group` is allowed only for events and attendance. Imports never auto-create groups; a bad group fails the whole file (all-or-nothing).
- An invalid CSV reports a row error instead of an `import-result` and still records a connector run with `errors > 0` while inserting nothing; wait on `import-result` only for a valid file.
- Every submit records a connector run, including an idempotent re-import that inserts nothing (`Inserted`/`Skipped`/`Errors` columns in `hub-runs`).
- Manual records: `care_note` and `follow_up` require selecting a group in `#manual-group` (the default `Church-wide` is rejected for them); only `event` accepts church-wide. The manual submit has no testid; use `[data-testid="hub-manual-form"] button[type="submit"]`.
- The hub timeline shows redacted unshared crisis items as `Safety flag raised` and uses the same follow-up testids as the other care pages (`follow-up-row-<id>`, `follow-up-status-<id>`, `follow-up-trail-<id>`).
- `/pastor/hub` requires a pastor session. With a leader cookie the page is not available, so run `drive.mjs reset` and sign in as `demo-pastor` first.
- `import-result` stays mounted between submits, so read it after the second click to see `Imported 0, skipped 1`.
