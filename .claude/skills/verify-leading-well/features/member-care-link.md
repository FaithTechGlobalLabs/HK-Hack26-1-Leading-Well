# Member care link

The member care link is a no-login capability URL (`/care/demo-care` for Tuesday Night Care
Group, `/care/demo-care-2` for Friday Women's Group) where a member sees group-visible prayers,
posts a prayer request, submits a one-minute check-in, and receives Hong Kong support lines
before any thank-you copy when a safety concern is detected.

## Sub-features

- `member-open` renders the member care page, quiet support block, prayer board and both forms without login.
- `member-prayer` posts a group-visible prayer after ticking consent; the prayer appears on the board and persists.
- `member-prayer-visibility` accepts a leaders-only prayer without showing it on the member board.
- `member-checkin` submits a four-dimension check-in with a note; confirmation appears and the data persists.
- `member-crisis` shows the prominent Hong Kong support lines before the thank-you copy for a safety phrase.
- `member-anonymous` keeps check-ins anonymous by default; sharing a name requires a name.
- `member-react` toggles one reaction per browser on a visible prayer (`Pray · N` ⇄ `Prayed · N`, `aria-pressed`).
- `member-seen` records a unique member view per browser and shows `<n> member(s) saw this`.
- `member-notice` explains the anonymous browser reference in the pilot privacy notice.

## How to get to it (user POV)

- Leading Well landing page → `Open member care link` (`data-testid="demo-member-care"`).
- Direct capability link `/care/demo-care` or `/care/demo-care-2` (shared by the leader from the group care page's `member-share-link` card, which includes a QR code).
- No account or sign-in is needed; the token in the URL is the capability.

## Driving it with drive.mjs

Preconditions:

- Instance healthy (`verify-app.sh doctor` prints `DOCTOR: OK`) at `http://127.0.0.1:3310` (or set `--base` / `VERIFY_BASE`).
- Fresh seeded store (`verify-app.sh start`) or seed restored with `Reset demo data`.
- The seeded board contains `Please pray for my mother who is in hospital. I feel alone in this.` and does not contain `wrestling with doubt` (the seeded leaders-only concern prayer `ev-prayer-3`, hidden from the member board).
- Any saved staff cookie is harmless on this page.

- **Open the page.** Navigate and wait for the page. Run a batch with `goto /care/demo-care` and `wait --testid member-care-page`. The quiet support block (`wait --testid support-resources`) and the `member-prayer-list` region render; `count --text "wrestling with doubt"` prints `0`.
- **Post a group prayer.** Tick consent, fill the text, choose group visibility, submit and wait. Run `check --testid prayer-consent`, `fill --testid prayer-text --value "Please pray for my exam stress."`, `select --testid prayer-visibility --value group`, `click --testid prayer-submit`, `wait --testid prayer-result`. `text --testid prayer-result` reads `Thank you. Your prayer request has been posted.` and `text --testid member-prayer-list` now contains `Please pray for my exam stress.`
- **Leaders-only prayer stays off the member board.** Repeat the form with `check --testid prayer-consent`, `fill --testid prayer-text --value "Leaders only secret request"`, `select --testid prayer-visibility --value leaders`, `click --testid prayer-submit`, `wait --testid prayer-result`; the result confirms, but after `goto /care/demo-care` in the same or a new batch `count --text "Leaders only secret request"` prints `0`.
- **Submit a check-in.** Tick consent, pick the four ratings, enter a note, submit and wait. Run `check --testid pulse-consent`, `click --testid pulse-walk-2`, `click --testid pulse-prayer-2`, `click --testid pulse-fellowship-3`, `click --testid pulse-peace-2`, `fill --testid pulse-note --value "I feel anxious about work."`, `click --testid pulse-submit`, `wait --testid pulse-result`. `text --testid pulse-result` reads `Thank you. Your check-in has been sent.`
- **Crisis-first support.** With the same consent still ticked, `fill --testid pulse-note --value "I don't want to live"`, `click --testid pulse-submit`, `wait --testid crisis-resources`. `text --testid pulse-result` shows the lines `2389 2222`, `2896 0000`, `2382 0000` and `999` before the sentence `Thank you. Your check-in has been sent.`
- **Reaction toggle and seen count.** After posting a fresh prayer (newest row is `--nth 0`), `wait --testid pray-button --count 5`, `wait --text "1 member saw this"` (the view tracker records the new row after the submit refresh; a reload also works), `text --testid pray-button --nth 0` (contains `Pray · 0`), `click --testid pray-button --nth 0`, `wait --text "Prayed · 1"`, `attr --testid pray-button --name aria-pressed --nth 0` (prints `true`), `click --testid pray-button --nth 0`, `wait --text "Pray · 0"`. In a new batch `goto /care/demo-care`, `wait --testid member-care-page`, `wait --testid pray-button --count 5`, `text --testid prayer-seen-count --nth 0` prints `1 member saw this`. Full recipe: [prayer board engagement](./prayer-board-engagement.md).
- **Privacy notice.** `click --selector '[data-testid="member-consent-notice"] summary'`, `text --testid member-consent-notice` contains `An anonymous browser reference stored on this device supports prayer reactions and seen counts without identifying you.`
- **Confirm persistence.** In a new batch run `goto /care/demo-care` and `text --testid member-prayer-list`; the posted prayer is still listed. Read-only store check: `node -e 'const d=require(process.argv[1]); const ev=d.evidence; console.log(JSON.stringify({prayer:ev.filter(e=>e.kind==="prayer"&&e.body==="Please pray for my exam stress.").length,checkin:ev.filter(e=>e.kind==="checkin"&&e.note==="I feel anxious about work.").length,crisis:ev.filter(e=>e.kind==="checkin"&&e.crisis===true).length}))' "$VERIFY_RUN_DIR/demo-db.json"` prints `{"prayer":1,"checkin":1,"crisis":2}` on a fresh store: one stored prayer, one stored check-in with the sample note, and two crisis-flagged check-ins (one seeded plus the one just submitted).
- **Proof.** With the page on `/care/demo-care` and the posted prayer visible, run these as direct commands (not batch lines, so the shell quotes the paths that contain spaces): `node .claude/skills/verify-leading-well/scripts/drive.mjs screenshot --path "$PROOF/member-care.png"` and `node .claude/skills/verify-leading-well/scripts/drive.mjs aria --path "$PROOF/member-care.aria.txt" > /dev/null`. Keep the batch transcript as `$PROOF/journey.log`; it shows the action and confirmation.

## Gotchas

- Members see group-visible, non-crisis prayers only. A `leaders`-only prayer is accepted but never appears on this page; verify it from the leader view (see leader-group-care).
- `prayer-submit` and `pulse-submit` stay disabled until `prayer-consent` / `pulse-consent` is ticked, while the request is pending, and when required text or a required name is missing. Tick consent in the same batch; a separate single command reloads the page and loses the tick.
- The name field appears only after unticking `prayer-anonymous` or ticking `pulse-share-name`, and submit is blocked until a name is entered.
- Free text is PII-scrubbed before storage. Avoid asserting on name-shaped strings in notes or prayer text.
- The crisis block is rendered inside `pulse-result` above the thank-you sentence; prove the order from `text --testid pulse-result`, not from a screenshot alone.
- `member-prayer-list` hides leaders-only prayers and crisis/severity-crisis prayers. The seeded hidden prayer (`wrestling with doubt`) is leaders-only, not crisis-flagged, and the seed has no crisis prayer; absence assertions must target the exact phrase with `count --text`, not the whole page `body`.
- The demo store is cached in the running server; `Reset demo data` or a restart restores the seed, deleting `demo-db.json` while the server runs does not.
- The newest prayer is listed first (`--nth 0`). The view tracker records a just-posted prayer after the submit refresh, so `wait --text "1 member saw this"` succeeds without a reload (a reload also works); do not assert `0 members saw this` right after submit.
- The privacy notice body is inside a closed `<details>`; click its `summary` before reading `text --testid member-consent-notice`.
