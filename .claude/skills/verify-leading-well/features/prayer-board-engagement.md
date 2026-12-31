# Prayer board engagement

Every prayer row on the member and leader boards carries a prayer-emoji reaction toggle and a
unique member seen count: a member toggles one reaction per browser on group-visible prayers, the
leader toggles one reaction per leader on non-crisis prayers, and the member pilot notice
explains the anonymous browser reference used for reactions and seen counts without identifying
members. Reactions feed the weekly Reactions column of the group journey. The board has no
replies or comments.

## Sub-features

- `member-react` toggles one reaction per browser on a member-visible prayer; the button switches between `Pray · N` and `Prayed · N` with `aria-pressed`.
- `member-seen` records one unique member view per browser when the board renders a prayer and shows `<n> member(s) saw this`.
- `member-notice` explains the anonymous browser reference in the pilot privacy notice (also on `/privacy` and the staff consent gate).
- `leader-react` toggles one leader reaction on a non-crisis leader board prayer; crisis rows render the button but reject the reaction.
- `leader-seen` shows member seen counts on leader board rows; leader views are never counted.
- `engagement-journey` counts member and leader reactions in the weekly Reactions column of the group journey.

## How to get to it (user POV)

- Member: landing `Open member care link` or the leader's `member-share-link` card both point to `/care/demo-care`; `/care/demo-care-2` is a direct capability URL only.
- Leader: `/` → `Continue as a leader` (`demo-leader`) → `/leader` → `Open care hub` (`open-care-hub`) → `/leader/care/group-demo`.

## Driving it with drive.mjs

Preconditions:

- Instance healthy (`verify-app.sh doctor` prints `DOCTOR: OK`), fresh seed or `Reset demo data`.
- Clear any saved staff cookie with `drive.mjs reset` before signing in as leader; the member link needs no cookie.
- On the member board the newest prayer is first, so `--nth 0` targets a prayer posted in the same batch.

- **Member privacy notice.** Open the notice and read it. Run `goto /care/demo-care`, `wait --testid member-care-page`, `click --selector '[data-testid="member-consent-notice"] summary'`, `text --testid member-consent-notice`. The text contains `An anonymous browser reference stored on this device supports prayer reactions and seen counts without identifying you.`
- **Member reaction toggle.** Post a fresh prayer, then toggle its reaction twice. Run `check --testid prayer-consent`, `fill --testid prayer-text --value "Please pray for my exam stress."`, `select --testid prayer-visibility --value group`, `click --testid prayer-submit`, `wait --testid prayer-result`, `wait --testid pray-button --count 5`, `text --testid pray-button --nth 0` (contains `Pray · 0`), `click --testid pray-button --nth 0`, `wait --text "Prayed · 1"`, `attr --testid pray-button --name aria-pressed --nth 0` (prints `true`), `click --testid pray-button --nth 0`, `wait --text "Pray · 0"`, `attr --testid pray-button --name aria-pressed --nth 0` (prints `false`).
- **Member seen count and persistence.** After posting, `wait --text "1 member saw this"` succeeds once the view tracker refreshes the board (a reload also works). In a new batch: `goto /care/demo-care`, `wait --testid member-care-page`, `wait --testid pray-button --count 5`, `text --testid member-prayer-list --nth 0` (lists the posted prayer), `text --testid prayer-seen-count --nth 0` (prints `1 member saw this`). React once (`click --testid pray-button --nth 0`, `wait --text "Prayed · 1"`), then read the store: `node -e 'const d=require(process.argv[1]); const p=d.evidence.find(e=>e.kind==="prayer"&&e.body==="Please pray for my exam stress."); console.log(JSON.stringify({prayers:d.evidence.filter(e=>e.kind==="prayer"&&e.body===p.body).length,severity:p.severity,reactions:(d.prayerReactions||[]).filter(r=>r.evidenceId===p.id).length,views:(d.prayerViews||[]).filter(v=>v.evidenceId===p.id).length}))' "$VERIFY_RUN_DIR/demo-db.json"` prints `{"prayers":1,"severity":"watch","reactions":1,"views":1}`.
- **Leader reaction and seen count.** With the leader signed in and on `/leader/care/group-demo` (see leader-group-care), post a prayer and react by row selector: `fill --testid prayer-text --value "Leader board react sample"`, `click --testid prayer-submit`, `wait --testid prayer-result`, `wait --text "Leader board react sample"`, `text --selector '[data-testid="leader-prayer-list"] li:has-text("Leader board react sample") [data-testid="pray-button"]'` (contains `Pray · 0`), `text --selector '[data-testid="leader-prayer-list"] li:has-text("Leader board react sample") [data-testid="prayer-seen-count"]'` (reads `0 members saw this`), `click --selector '[data-testid="leader-prayer-list"] li:has-text("Leader board react sample") [data-testid="pray-button"]'`, `wait --text "Prayed · 1"`, then click it again and `wait --text "Pray · 0"`.

## Gotchas

- The view tracker runs when the rendered prayer ids change, so a just-posted prayer records its view after the submit refresh. Wait for `1 member saw this` instead of asserting `0 members saw this` first; a reload is also valid proof.
- `pray-button` is per row. On the member board the newest prayer is `--nth 0`; on the leader board rows are sorted by severity band (crisis → concern → watch → none, newest first within a tier; `Answered` is a status label, not a sort band), so target a specific leader-board prayer with `li:has-text("...")` instead of `--nth`.
- A reaction is one per browser/leader: clicking again removes it and decrements the count. The anonymous browser reference is a cookie, so `drive.mjs reset` changes the browser identity.
- `member-prayer-list` hides crisis and leaders-only prayers; seen counts exist only for group-visible prayers. Leader board rows show member seen counts only — a leader-only or newly posted prayer shows `0 members saw this` because leader views are not recorded.
- `leader-react` works only on non-crisis prayers; a crisis row renders `pray-button` but the server rejects the toggle and the button reports `That did not save. Please try again.`.
- `text --testid pray-button` can split the emoji and label onto separate lines; assert on the label substrings (`Pray · N`, `Prayed · N`, `aria-pressed`).
- The privacy notice body sits inside a closed `<details>`: click its `summary` before reading `text --testid member-consent-notice`. The same notice copy renders on `/privacy` and the staff consent gate and localizes with `--locale zh-HK`.
