# Pastor early warning

The pastor care overview at `/pastor/care` ranks groups and shared follow-ups in an attention
queue with deterministic reasons, lists leader support requests and shared prayers, and links to
each group's care page. `/pastor/care/[groupId]` shows the group care brief, pulse trend, shared
timeline, follow-ups and resources, with anonymous crisis items reduced to redacted safety flags.

## Sub-features

- `pastor-signin` signs in from the landing page and reaches `/pastor/care` after the one-time consent gate.
- `pastor-queue` shows the attention queue with ranked items, reasons and links to group care.
- `pastor-group-open` opens a group's care page with brief, pulse trend, timeline and follow-ups.
- `pastor-redaction` hides anonymous crisis text and names, showing only redacted safety flags.
- `pastor-support` lists open leader support requests on the overview.

## How to get to it (user POV)

- Landing page `/` → `Continue as a pastor` (`data-testid="demo-pastor"`) → `/pastor/care`.
- Header navigation `Care overview` (`/pastor/care`), `Hub` (`/pastor/hub`) and `Catalog` (`/pastor`).
- Attention queue item → `Open group care` link (`attention-link-group-<id>`) → `/pastor/care/group-demo`.
- Direct `/pastor/care/group-demo` or `/pastor/care/group-demo-2` while signed in as the demo pastor.

## Driving it with drive.mjs

Preconditions:

- Instance healthy (`verify-app.sh doctor` prints `DOCTOR: OK`).
- Clear any saved staff cookie with `drive.mjs reset` before signing in as pastor.
- Fresh seeded store: Tuesday Night Care Group is in crisis and ranked first; the shared follow-up `ev-followup-1` and steady Friday Women's Group follow in the queue.
- No member has posted a new crisis check-in (the seeded store has one redacted flag per seeded crisis item; a member crisis check-in adds another).

- **Sign in and overview.** Run `goto /`, `wait --testid demo-pastor`, `click --testid demo-pastor`, `wait --url /pastor/care$`, `click --testid consent-accept --optional`, `wait --testid pastor-care-page`, `wait --testid attention-queue`.
- **Read the queue.** `text --testid attention-item-group-group-demo` contains `Crisis`, `Tuesday Night Care Group`, `Safety concern`; `count --testid attention-item-follow-up-ev-followup-1` prints `1`; `attr --testid attention-link-group-group-demo --name href` prints `/pastor/care/group-demo`. The queue order is `attention-item-group-group-demo`, `attention-item-follow-up-ev-followup-1`, `attention-item-group-group-demo-2`.
- **Support requests.** `text --testid support-requests` contains `Leader Demo` and the seeded message `I feel under-equipped to support a member walking through grief.`
- **Open group care.** `click --testid attention-link-group-group-demo`, `wait --url group-demo$`, `wait --testid pastor-care-brief`, `wait --testid pastor-timeline`.
- **Redaction.** `count --testid safety-flag` prints a number of at least `1`; `count --text "wrestling with doubt"` prints `0`; `count --text "Some days I feel hopeless"` prints `0`. `text --testid pastor-timeline` contains `Safety flag raised`, `A member raised a safety concern. Their name and text are not shown.`, and the shared items such as `Please pray for my mother who is in hospital. I feel alone in this.`
- **Follow-up on the group page.** `wait --testid pastor-follow-ups`; `text --testid follow-up-status-ev-followup-1` prints `Open`; `click --testid follow-up-mark-contacted-ev-followup-1` and `text --testid follow-up-status-ev-followup-1` prints `Contacted`.
- **Proof.** With the browser on `/pastor/care`, run the direct command `node .claude/skills/verify-leading-well/scripts/drive.mjs screenshot --path "$PROOF/pastor-care.png"`. With it on `/pastor/care/group-demo` after the redaction counts, run `node .claude/skills/verify-leading-well/scripts/drive.mjs screenshot --path "$PROOF/pastor-group-care.png"` and `node .claude/skills/verify-leading-well/scripts/drive.mjs aria --path "$PROOF/pastor-group-care.aria.txt" > /dev/null`. Keep the transcript as `$PROOF/journey.log`; the `0` counts are part of the proof.

## Gotchas

- If a leader or pastor cookie is already saved, `/` shows `Welcome back` and the demo buttons are absent. Run `drive.mjs reset` before signing in as pastor; signing in as leader first and then as pastor needs a sign-out or reset.
- The consent gate can appear after a role switch or `Reset demo data`; click `consent-accept --optional` before waiting on page testids.
- Anonymous crisis check-ins and prayers deliberately carry no text or name in the pastor view. Prove their absence with `count --text`, not by searching for the member's identity.
- Exact `safety-flag` counts depend on how many crisis check-ins are stored. The seeded store has 1 on `group-demo`; each new member crisis check-in adds one (2 after one such check-in). Assert `>= 1` for the flag and exact `0` only for hidden text, or start from a fresh store.
- The attention queue order and reasons are deterministic (no AI), so they are stable proof targets.
- The group care page follows the same follow-up testids as the leader page (`follow-up-status-<id>`, `follow-up-mark-contacted-<id>`, `follow-up-trail-<id>`), but its buttons are labelled for the pastor role in the trail.
