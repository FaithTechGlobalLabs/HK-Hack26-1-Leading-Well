# Survey to session plan

The original Care Group Planner flow: a member takes the anonymous survey at `/s/demo`, the
leader dashboard at `/leader/seasons/season-demo` updates its response count and needs profile,
generates resource recommendations, and picking one produces a session plan.

## Sub-features

- `survey-submit` completes the eight-screen anonymous survey (intro plus sections A, B1, B2, C, D, E, F; progress shows `Step n of 8`) and shows the thank-you screen.
- `survey-anonymous` keeps the survey anonymous by default; sharing a name requires a name.
- `leader-dashboard` shows the season response count and needs dashboard.
- `recommendations` generates at least three recommendation cards from the deterministic mock AI.
- `session-plan` turns a picked recommendation into a session plan.

## How to get to it (user POV)

- Landing page `/` → `Open the demo survey` link → `/s/demo` (the `demo` token for season `season-demo`).
- Leader sign-in (`Continue as a leader`) → `/leader` → season `Open` link (no testid) → `/leader/seasons/season-demo`, or direct while signed in as the demo leader. The season page's share card (`survey-url`) also exposes the survey URL/QR and the Open/Close survey control.

## Driving it with drive.mjs

Preconditions:

- Instance healthy (`verify-app.sh doctor` prints `DOCTOR: OK`).
- Fresh seeded store with 8 synthetic responses for `season-demo` and no recommendations yet.
- `drive.mjs reset` before the leader half if any staff cookie was saved earlier.

- **Complete the survey.** Run this batch (the answer testids exist only on their own sections, so `--optional` skips them elsewhere, mirroring the repo's smoke test):

  ```
  goto /s/demo
  wait --testid survey-intro
  click --testid survey-next
  click --testid opt-b1_big_story-2 --optional
  click --testid opt-emo-anxiety-4 --optional
  click --testid opt-emo-tiredness-3 --optional
  click --testid survey-next
  ...repeat the three optional answer clicks + survey-next five more times...
  fill --testid free-text --value "Work has been stressful; I'd like to learn how to pray when anxious."
  click --testid survey-submit
  wait --testid survey-thanks
  text --testid survey-thanks-title
  ```

  The first `survey-next` leaves the intro; the six answer+next blocks move through A, B1, B2, C, D and E to F. `text --testid survey-thanks-title` prints `Thank you!`.
- **Leader dashboard.** In a new batch after `reset`: `goto /`, `wait --testid demo-leader`, `click --testid demo-leader`, `wait --url /leader$`, `click --testid consent-accept --optional`, `wait --testid group-card`, `goto /leader/seasons/season-demo`, `wait --testid needs-dashboard`. `text --testid response-count` prints `9 responses` on a fresh store (8 seeded plus the one just submitted).
- **Generate recommendations.** `click --testid generate-recs`, `wait --testid recommendation-card`, `count --testid recommendation-card` prints `4` (the requirement is at least 3).
- **Pick and open the session plan.** `click --testid pick-rec`, `wait --testid session-plan`, `count --testid session-plan` prints `1`. `text --testid session-plan` starts with `Equipping Care`.
- **Confirm side effects read-only.** `node -e 'const d=require(process.argv[1]); console.log(JSON.stringify({responses:d.responses.length, recommendations:d.recommendations.length, plans:d.plans.length}))' "$VERIFY_RUN_DIR/demo-db.json"` prints `9` responses, `4` recommendations and `1` plan.
- **Proof.** With the browser on the season dashboard and the session plan visible, run these direct commands (the shell quotes the space-containing paths): `node .claude/skills/verify-leading-well/scripts/drive.mjs screenshot --path "$PROOF/session-plan.png"` and `node .claude/skills/verify-leading-well/scripts/drive.mjs aria --path "$PROOF/session-plan.aria.txt" > /dev/null`. Keep the transcript as `$PROOF/journey.log`.

## Gotchas

- The three sample answers are optional on most sections; always pass `--optional` so sections where the option does not exist are skipped instead of failing the batch.
- The `demo` survey token and `season-demo` id are seeded. An unknown or inactive survey token renders the not-found/closed survey page; an unknown season id (`/leader/seasons/<bad>`) renders a 404 from `requireSeason` rather than a closed state.
- Survey free text is PII-scrubbed before storage. The sample text above is clean; see the `verify-pii-scrub` skill for the scrubber's own proof.
- After the survey, a saved leader cookie makes `/` show `Welcome back` instead of `demo-leader`; run `drive.mjs reset` before signing in for the dashboard half.
- The response count is `9 responses` only on a fresh or reset store; a reused store counts earlier submissions too.
- Recommendations come from the deterministic mock AI in demo mode (`MOCK_AI=1`), so the card count (`4`) and the first plan title (`Equipping Care`) are stable on a fresh store.
- The survey and dashboard are separate pages with no navigation between them; drive them in separate batches and keep the leader cookie only where needed.
