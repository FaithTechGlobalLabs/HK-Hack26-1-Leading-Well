# Pastor early warning

The pastor care overview at `/pastor/care` ranks groups and shared follow-ups in an attention
queue with deterministic reasons, lists leader support requests and shared prayers, and links to
each group's care page. `/pastor/care/[groupId]` shows the group care brief, pulse trend, shared
timeline, follow-ups and resources, with unshared crisis items reduced to redacted safety flags.
Group briefs carry aggregate prayer severity counts, shared prayers carry severity badges when
they have a severity, and the group page includes the 12-week aggregate group journey.

## Sub-features

- `pastor-signin` signs in from the landing page and reaches `/pastor/care` after the one-time consent gate.
- `pastor-queue` shows the attention queue with ranked items, reasons and links to group care.
- `pastor-group-open` opens a group's care page with brief, pulse trend, timeline and follow-ups.
- `pastor-redaction` hides anonymous crisis text and names, showing only redacted safety flags.
- `pastor-support` lists open leader support requests on the overview.
- `pastor-severity` shows `Watch prayers`, `Concern prayers` and `Crisis prayers` totals on each group brief and a severity badge on shared prayers that have a severity.
- `pastor-concern-reason` raises `Prayer raised a concern` on the attention queue from an unshared concern prayer without exposing its text.
- `pastor-journey` shows the 12-week aggregate group journey on the group care page with permitted milestones only.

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
- **Follow-up on the group page.** `wait --testid pastor-follow-ups`; `text --testid follow-up-status-ev-followup-1` prints `Open`; `click --testid follow-up-mark-contacted-ev-followup-1`, `wait --count 1 --testid follow-up-trail-ev-followup-1`, then `text --testid follow-up-status-ev-followup-1` prints `Contacted` and `text --testid follow-up-trail-ev-followup-1` shows `Pastor Demo (Pastor)` in the trail.
- **Severity counts and shared prayers.** On `/pastor/care`, `text --all --testid group-brief` shows Tuesday Night Care Group with `Watch prayers: 1`, `Concern prayers: 2`, `Crisis prayers: 0` and reasons `Prayer raised a concern` and `Prayer to watch`; Friday Women's Group shows all zeros. `text --testid pastor-prayers` includes the shared hospital prayer with `Concern` and excludes unshared prayers. `count --text "wrestling with doubt"` prints `0`; `count --text "Please pray for my family relationships."` prints `0`.
- **Aggregate concern from an unshared prayer.** From fresh seed, on `/care/demo-care-2` run `check --testid prayer-consent`, `fill --testid prayer-text --value "Unique hospital probe for group two"`, `click --testid prayer-submit`, `wait --testid prayer-result`; then `drive.mjs reset`, sign in as pastor again. `text --testid attention-item-group-group-demo-2` shows `Concern`, `Friday Women's Group`, `Prayer raised a concern`; `text --selector '[data-testid="group-brief"]:has-text("Friday Women")'` shows `Concern prayers: 1`; `count --text "Unique hospital probe for group two"` prints `0`.
- **Journey and hidden milestones.** On `/pastor/care/group-demo`, `wait --testid group-journey`, `count --selector '[data-testid^="journey-week-"]'` prints `12`; `text --testid journey-milestones-empty` prints `No answered prayers to show in the last 12 weeks.`; `text --selector '[data-testid="pastor-timeline"] li:has-text("Please pray for my mother")'` shows `Prayer`, `Concern` and the shared body.
- **Proof.** With the browser on `/pastor/care`, run the direct command `node .claude/skills/verify-leading-well/scripts/drive.mjs screenshot --path "$PROOF/pastor-care.png"`. With it on `/pastor/care/group-demo` after the redaction counts, run `node .claude/skills/verify-leading-well/scripts/drive.mjs screenshot --path "$PROOF/pastor-group-care.png"` and `node .claude/skills/verify-leading-well/scripts/drive.mjs aria --path "$PROOF/pastor-group-care.aria.txt" > /dev/null`. Keep the transcript as `$PROOF/journey.log`; the `0` counts are part of the proof.

## Gotchas

- If a leader or pastor cookie is already saved, `/` shows `Welcome back` and the demo buttons are absent. Run `drive.mjs reset` before signing in as pastor; signing in as leader first and then as pastor needs a sign-out or reset.
- The consent gate can appear after a role switch or `Reset demo data`; click `consent-accept --optional` before waiting on page testids.
- Anonymous crisis check-ins and prayers deliberately carry no text or name in the pastor view. Prove their absence with `count --text`, not by searching for the member's identity.
- Exact `safety-flag` counts depend on how many crisis check-ins are stored. The seeded store has 1 on `group-demo`; each new member crisis check-in adds one (2 after one such check-in). Assert `>= 1` for the flag and exact `0` only for hidden text, or start from a fresh store.
- The attention queue order and reasons are deterministic (no AI), so they are stable proof targets.
- The group care page uses the same follow-up testids and button labels as the leader page (`follow-up-status-<id>`, `follow-up-mark-contacted-<id>`, `follow-up-trail-<id>`); the status-history actor text shows the role (`Pastor Demo (Pastor)`).
- `pastor-prayers` lists only prayers with `shareWithPastor: true`; visibility alone does not hide a prayer from the pastor (a leaders-only prayer that is also shared would appear). The seeded leaders-only prayer has `shareWithPastor: false`, so on the fresh seed it never appears on the overview or group page. Use a string unique to a hidden prayer (for example `wrestling with doubt`) for `count --text` absence checks; the shared hospital prayer legitimately appears.
- Severity badges render only when a prayer has a severity (the seeded `Please pray for wisdom…` leader prayer has none and shows no badge). Only unshared crisis items become redacted `safety-flag`s; a crisis item with `shareWithPastor: true` is shown in full.
- Seeded severity counts assume a fresh store: Tuesday `Watch prayers: 1`, `Concern prayers: 2`, `Crisis prayers: 0`; Friday all zero. A member prayer with a concern keyword (`hospital`) posted on `/care/demo-care-2` raises Friday to `Concern prayers: 1` and adds `Prayer raised a concern` to the queue without exposing its body. `Reset demo data` restores the seed.
- On `/pastor/care/group-demo`, Ka Yan's answered prayer is not shared with the pastor, so the journey shows `journey-milestones-empty` rather than a milestone.
