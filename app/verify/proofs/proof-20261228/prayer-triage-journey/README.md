# Proof: prayer board engagement + prayer triage and group journey

- Run date: 2026-12-28
- Run directory: `/tmp/leading-well-verify` (removed by `verify-app.sh stop`)
- Base URL: `http://127.0.0.1:3310` (offline demo mode: `storage=demo`, `ai=mock`)
- Entry points:
  - Member capability link `/care/demo-care` and `/care/demo-care-2`
  - Leader `/` → `demo-leader` → `/leader` → `open-care-hub` → `/leader/care/group-demo`
  - Pastor `/` → `demo-pastor` → `/pastor/care` → `attention-link-group-group-demo` → `/pastor/care/group-demo`

## Feature IDs and artifacts

- `member-notice`, `member-react`, `member-seen` — `member-journey.log`, `member-reacted.png`,
  `member-reacted.aria.txt` (prayer posted, reaction toggled `Prayed · 1` / `Pray · 0` with
  `aria-pressed`, seen count `1 member saw this` after reload, store: severity `watch`,
  reactions `1`, views `1`).
- `leader-severity-board`, `leader-alerts`, `leader-reach-out`, `leader-journey` —
  `leader-journey.log`, `leader-care.png`, `leader-care.aria.txt` (12 journey weeks, Ka Yan
  answered milestone, two concern alerts with no prayer bodies, reach-out follow-up created and
  shown as `Open` on the timeline with no prayer body, store follow-up title only).
- `pastor-severity`, `pastor-journey`, `pastor-concern-reason` — `pastor-journey.log`,
  `pastor-care.png`, `pastor-group-care.png`, `pastor-group-care.aria.txt`,
  `pastor-aggregate-concern.log` (aggregate severity counts, shared-prayer badges, hidden
  unshared prayers, 12-week journey, empty milestones for unshared answered prayer, concern
  reason from a unique unshared prayer with text absent from the page).
- Leader reaction/seen count and the empty-group journey were also verified via `drive.mjs`
  (see `prayer-board-engagement.md` and `prayer-triage-journey.md`).

## Helper fix during this run

`drive.mjs text` now scrolls the element into view and falls back to `textContent`, because
`.defer-render` care-hub timelines use `content-visibility: auto` and return empty `innerText`
for offscreen rows.
