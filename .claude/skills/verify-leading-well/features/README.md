# Leading Well verification map

This directory is the maintained source for verifying the user-facing behavior of Leading Well.
Read this index before driving the app, then use the matching feature file as the recipe. The app
runs in offline demo mode only (see `../SKILL.md`); hosted Supabase/OpenAI lanes are out of scope.

## Baseline preconditions

- Launch with `.claude/skills/verify-leading-well/scripts/verify-app.sh start` (port 3310, run
  dir `/tmp/leading-well-verify`, proof dir `app/verify/proofs/<VERIFY_RUN_ID>`).
- Run `.claude/skills/verify-leading-well/scripts/verify-app.sh doctor` and require `DOCTOR: OK`
  (demo/mock health, seeded store, current build).
- Demo identity is cookie-based: `Continue as a leader` (`demo-leader`) or `Continue as a pastor`
  (`demo-pastor`). Clear saved cookies with `node .claude/skills/verify-leading-well/scripts/drive.mjs reset`.
- Seeded data: church `Grace Community Church (demo)`; groups `group-demo` (Tuesday Night Care
  Group, crisis flag, declining pulse, support request, overdue follow-up, attendance drop) and
  `group-demo-2` (Friday Women's Group, steady); care links `demo-care` and `demo-care-2`; survey
  token `demo`; season `season-demo` with 8 responses. `group-demo` prayers carry severity tiers
  (concern `ev-prayer-1` shared, concern `ev-prayer-3` leaders-only, watch `ev-prayer-5`, answered
  `ev-prayer-2` by Ka Yan) plus reaction and view rows; the group journey covers the last 12 weeks.
- Restore the seed with the landing page's `Reset demo data` button (this also clears staff
  consent, so the consent gate reappears) or `verify-app.sh stop` then `start`.
- Never drive an instance that was not started by this verification run, and never point at
  `app/.data/demo-db.json`.

## Driving conventions

- Start every recipe from the baseline state unless its preconditions say otherwise.
- Prefer `data-testid` handles (`--testid`), then ARIA roles/names, over CSS selectors or
  coordinates. CSS is used only for fields inside plain forms that have no testid.
- Run multi-step journeys with `drive.mjs batch` so page state survives between steps; a single
  `drive.mjs` command reloads the last URL and keeps only cookies.
- Every command is literal. Keep quoted values and flags unchanged.
- Wait on a visible testid or result text (`wait --testid ...` / `wait --text ...`), never a
  fixed sleep.
- `.defer-render` lists (care hub timelines) use `content-visibility: auto`: offscreen rows have an
  empty `innerText`. `text` scrolls the element into view and falls back to `textContent`, so read
  rows with `text`; `body` can still miss deferred rows.
- Restore seeded data after a mutation. Do not remove proof artifacts during cleanup.
- Run `verify-app.sh stop` after the run; evidence in `app/verify/proofs/` survives.

## Proof and skip reporting

- Capture the user action and the resulting state, not only the final screen.
- UI proof includes a full-page screenshot and an ARIA snapshot with the app identity visible.
- Mutation proof includes a reload or second user view and a read-only check of the stored value
  in `$VERIFY_RUN_DIR/demo-db.json`.
- Record the feature ID, entry point, and run directory with every artifact.
- Report an unreachable path with the attempted command and the unmet precondition.
- Do not report a skipped entry point as verified through a different path.

## Feature entry contract

Each feature file starts with an H1 title and one paragraph describing the user-visible
behavior. It then uses exactly four H2 sections in this order.

1. `Sub-features` lists short IDs with one line for each behavior.
2. `How to get to it (user POV)` lists every user entry point.
3. `Driving it with drive.mjs` starts with `Preconditions:` and uses labeled bullets that pair
   each user action with an exact command and observable result.
4. `Gotchas` lists traps that can waste or invalidate a verification run.

Keep implementation details out of the map. Name only user paths, stable handles, required
state, commands, and observable proof.

## Features

- [Member care link](./member-care-link.md) covers the no-login group link: prayer board,
  member prayer and check-in, visibility choices, and crisis-first support lines.
- [Leader group care](./leader-group-care.md) covers demo leader sign-in, the group dashboard,
  group care workspace, leader check-in, support request, prayer and follow-up lifecycle.
- [Pastor early warning](./pastor-early-warning.md) covers the pastor overview, attention queue,
  group care page, redaction of anonymous items, and redacted safety flags.
- [Prayer board engagement](./prayer-board-engagement.md) covers one-per-browser prayer reactions,
  unique member seen counts, and the anonymous browser reference privacy notice.
- [Prayer triage and group journey](./prayer-triage-journey.md) covers leader severity sorting,
  prayer alerts and reach-out follow-ups, the 12-week group journey, and pastor aggregate severity
  counts and concern reasons.
- [Hub connectors and CSV import](./hub-connectors-import.md) covers connector cards, pasted CSV
  import, idempotent re-import, the unified timeline and connector runs.
- [Survey to session plan](./survey-to-session-plan.md) covers the original anonymous survey,
  leader dashboard, recommendations and session plan.
- [Mobile navigation](./mobile-navigation.md) covers the phone-width header menu, role links,
  navigation and panel closing.
