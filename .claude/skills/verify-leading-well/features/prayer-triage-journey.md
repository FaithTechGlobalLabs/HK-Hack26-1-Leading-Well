# Prayer triage and group journey

Leaders see crisis, concern and watch prayers sorted and badged on the group board, crisis and
concern prayers in a prayer-alert panel with a reach-out follow-up action, and a deterministic
12-week group journey with answered-prayer milestones. Pastors see aggregate severity counts on
group briefs, severity badges on shared prayers, aggregate-only journey buckets, and concern
attention reasons from unshared prayers without exposing their content.

## Sub-features

- `leader-alerts` lists crisis and concern prayers from the last 14 days (no watch prayers and no prayer bodies).
- `leader-reach-out` creates an open follow-up from an alert with a due date, without copying the prayer body.
- `leader-severity-board` sorts the leader prayer board by severity and shows a `severity-badge` (`Crisis` / `Concern` / `Watch`) on prayers with severity; a `none` prayer has no badge.
- `leader-journey` shows a 12-week group journey table and answered-prayer milestones; a group with no activity shows an empty state.
- `pastor-severity` shows `Watch prayers`, `Concern prayers` and `Crisis prayers` totals on each group brief and a severity badge on shared prayers.
- `pastor-journey` shows the 12-week journey on the pastor group care page with aggregate-only buckets and permitted milestones only.
- `pastor-concern-reason` raises `Prayer raised a concern` on the attention queue for a group from an unshared concern prayer without exposing its text.

## How to get to it (user POV)

- Leader: `/` → `Continue as a leader` (`demo-leader`) → `/leader` → `Open care hub` (`open-care-hub`) → `/leader/care/group-demo`.
- Pastor: `/` → `Continue as a pastor` (`demo-pastor`) → `/pastor/care`; attention-queue link (`attention-link-group-group-demo`) → `/pastor/care/group-demo`.
- Leader group journey empty state: `/leader` → create a new group → `Open care hub` on its card.

## Driving it with drive.mjs

Preconditions:

- Instance healthy (`verify-app.sh doctor` prints `DOCTOR: OK`), fresh seed or `Reset demo data`.
- Leader sign-in starts with `drive.mjs reset`, then `goto /`, `click --testid demo-leader`, `wait --url /leader$`, `click --testid consent-accept --optional`, `wait --testid group-card`, `click --testid open-care-hub`, `wait --url group-demo$`, `wait --testid care-brief`.
- Seeded `group-demo` prayers: concern `ev-prayer-1` (anonymous, `Please pray for my mother who is in hospital. I feel alone in this.`, shared with pastor), concern `ev-prayer-3` (leaders-only, `I'm wrestling with doubt and finding it hard to pray.`), watch `ev-prayer-5` (anonymous, `Please pray for my family relationships.`), no severity `ev-prayer-4` (Leader Demo), answered `ev-prayer-2` (Ka Yan, `Thank you - my job interview went well!`, not shared with pastor).

- **Leader journey.** On `/leader/care/group-demo`, `wait --testid group-journey`, `count --selector '[data-testid^="journey-week-"]'` prints `12`; `text --testid journey-milestone --nth 0` shows `Ka Yan` and `Thank you - my job interview went well!`.
- **Leader alerts.** `count --selector '[data-testid^="prayer-alert-item-"]'` prints `2`; `text --testid prayer-alert` shows two `A prayer needs follow-up` cards with `Concern`, `Anonymous` and `Start follow-up`, and no prayer body. `text --testid prayer-alert-item-ev-prayer-1` starts `A prayer needs follow-up`, `Concern`, `Anonymous` (the date is relative to today, `ago(3)` in the seed — do not assert an absolute date).
- **Leader severity sort.** `text --testid leader-prayer-list` lists rows in deterministic order: `wrestling with doubt` (Concern, Leaders only) → `Please pray for my mother who is in hospital.` (Concern) → `Please pray for my family relationships.` (Watch) → `Pray for wisdom and rest as I shepherd this group.` (no badge) → `Thank you - my job interview went well!` (Answered, Ka Yan — last here because it has no severity and is the older `none` prayer, not because answered is a sort band).
- **Reach-out follow-up.** `fill --selector '[data-testid="prayer-reach-out-ev-prayer-1"] input[name="due_at"]' --value "2027-01-15"`, `click --selector '[data-testid="prayer-reach-out-ev-prayer-1"] button'`, `wait --testid reach-out-created-ev-prayer-1`, `text --testid reach-out-created-ev-prayer-1` prints `Follow-up created and added to the care hub timeline.` Then `text --selector '[data-testid="leader-care-timeline"] [data-testid^="follow-up-row-"]:has-text("Reach out after prayer alert")'` shows an `Open` follow-up due `2027-01-15` with `Mark contacted` / `Mark done` and no prayer body. Store check: `node -e 'const d=require(process.argv[1]); console.log(JSON.stringify({reachOut:d.evidence.filter(e=>e.kind==="follow_up"&&e.title==="Reach out after prayer alert").length}))' "$VERIFY_RUN_DIR/demo-db.json"` prints `{"reachOut":1}`.
- **Empty group journey.** Signed in as leader, `goto /leader`, `wait --testid group-card`, `fill --selector '#group-name' --value "Verify Empty Group 1"`, `click --role button --name "Create group"`, `wait --text "Verify Empty Group 1"`, `click --selector '[data-testid="group-card"]:has-text("Verify Empty Group 1") [data-testid="open-care-hub"]'`, `wait --url /leader/care/`, `wait --testid group-journey`. `text --testid group-journey-empty` prints `No group activity in the last 12 weeks yet.`; `count --selector '[data-testid^="journey-week-"]'` prints `0`; `count --testid prayer-alert` prints `0`.
- **Pastor overview.** Reset cookies and demo data, then sign in as pastor (`goto /`, `click --testid demo-pastor`, `wait --url /pastor/care$`, `click --testid consent-accept --optional`, `wait --testid pastor-care-page`, `wait --testid attention-queue`). `text --all --testid group-brief` shows Tuesday Night Care Group with `Watch prayers: 1`, `Concern prayers: 2`, `Crisis prayers: 0` and the reasons `Prayer raised a concern` and `Prayer to watch`; Friday Women's Group shows all zeros. `count --text "wrestling with doubt"` prints `0`; `count --text "Please pray for my family relationships."` prints `0`. `text --testid pastor-prayers` includes the shared hospital prayer with `Concern` and excludes unshared prayers.
- **Pastor group journey.** `click --testid attention-link-group-group-demo`, `wait --url group-demo$`, `wait --testid pastor-group-care`, `wait --testid group-journey`. `count --selector '[data-testid^="journey-week-"]'` prints `12`; `text --testid journey-milestones-empty` prints `No answered prayers to show in the last 12 weeks.`; `count --testid safety-flag` prints `1`; `count --text "wrestling with doubt"` prints `0`; `text --selector '[data-testid="pastor-timeline"] li:has-text("Please pray for my mother")'` shows `Prayer`, `Concern` and the shared body.
- **Pastor concern reason from an unshared prayer.** From fresh seed, post a concern prayer on `/care/demo-care-2`: `goto /care/demo-care-2`, `wait --testid member-care-page`, `check --testid prayer-consent`, `fill --testid prayer-text --value "Unique hospital probe for group two"`, `click --testid prayer-submit`, `wait --testid prayer-result`. Then `drive.mjs reset` (cookies only — do **not** click `Reset demo data`, which would wipe the probe) and sign in as pastor as above. `text --testid attention-item-group-group-demo-2` shows `Concern`, `Friday Women's Group`, `Prayer raised a concern`; `text --selector '[data-testid="group-brief"]:has-text("Friday Women")'` shows `Concern prayers: 1`; `count --text "Unique hospital probe for group two"` prints `0`.

## Gotchas

- `.defer-render` lists (care hub timelines, ledgers) use `content-visibility: auto`: offscreen rows have an empty `innerText`. `drive.mjs text` scrolls the element into view and falls back to `textContent`, so read rows with `text`; `body` can still miss deferred rows.
- `prayer-alert` covers crisis and concern prayers only; watch prayers stay on the board. Do not assert the watch prayer is absent from the whole page — it is listed on the leader board. Scope `text --testid prayer-alert` instead.
- Alert cards never show the prayer body (only severity, date and author label). For absence checks use `count --text` with a string that appears only inside a hidden prayer (e.g. `wrestling with doubt`), or scope to `text --testid prayer-alert`.
- Leader board order is deterministic: crisis → concern → watch → none, newest first within a tier. `Answered` is a status label, not a sort band (an answered prayer with severity stays in its severity band). Never target a specific leader-board prayer with `--nth`; use `li:has-text("...")`.
- Seed timestamps are relative to now (`ago(n)` days), so never assert an absolute date; alert dates and journey week starts shift every day. Week rows follow Hong Kong Mondays.
- Below the container breakpoint the journey table is hidden and a mobile list renders instead (`journey-weeks-mobile`, `journey-mobile-week-<weekStart>`); the `journey-week-*` rows stay in the DOM, so the count is 12 at any viewport.
- The leader dashboard weekly digest also surfaces prayer signals (`weekly-item-signal-prayer_concern`, `weekly-item-signal-prayer_watch`) and the group card shows a severity badge. `Mark answered` / `Reopen` on the leader board changes answered counts and journey milestones.
- Pastor overview seed counts assume a fresh store: Tuesday `Concern prayers: 2`, `Watch prayers: 1`; Friday all zero until a member posts. `Reset demo data` restores this.
- On `/pastor/care/group-demo` the answered milestone is intentionally hidden (`journey-milestones-empty`), while the leader journey shows Ka Yan's answered milestone. Crisis prayers are not seeded; posting a crisis-keyword prayer produces a redacted pastor `safety-flag` and a `Crisis` leader alert.
- A member prayer containing a concern keyword such as `hospital` is enough to raise `Prayer raised a concern` for a previously steady group; the probe text itself must never appear on the pastor page.
