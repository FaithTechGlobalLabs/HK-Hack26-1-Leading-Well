---
name: verify-leading-well
description: Drive the Leading Well web app (Care Hub + Care Group Planner) in a real browser to prove a change works. Use when asked to verify a feature, reproduce a UI bug, or capture evidence for a change in app/ — member care link, leader care, pastor early warning, hub CSV import, or the survey-to-session-plan flow.
---

# Verify Leading Well

Leading Well is a Next.js 16 (App Router) + React 19 web app. Users touch it only through the
browser: a no-login member care link, leader and pastor staff pages, a church hub, and the
original anonymous survey → recommendations → session plan flow. There is no CLI surface.

The harness below launches the app in its own **offline demo mode** (local JSON store, mocked
AI, no credentials) on an isolated port, drives it with Playwright through
`scripts/drive.mjs`, and keeps proof artifacts outside the scratch run directory.

Scope: this verifies the offline demo lane. Hosted Supabase/OpenAI behavior is covered by the
repo's `app/e2e/care-hub-hosted.spec.ts` and staging checks, which need `STAGING_SUPABASE_*`
and are not driven here.

## Launch

All paths below are relative to the repo root. The scripts resolve `app/` themselves, so they
work from any cwd.

```bash
# Build app/ with empty Supabase/OpenAI env (overrides any .env.local), start a fresh
# production server on port 3310 with a throwaway store, and wait until it is usable.
.claude/skills/verify-leading-well/scripts/verify-app.sh start
```

`start` prints the values a run needs:

- `READY base=http://127.0.0.1:3310`
- `pid`, `run_dir` (`/tmp/leading-well-verify` by default), `data_file` (`$RUN_DIR/demo-db.json`), `browser_state` (`$RUN_DIR/browser-state.json`), `proof_dir` (`app/verify/proofs/<VERIFY_RUN_ID>`).

What `start` does, and what "ready" means:

- Runs `cd app && env NEXT_PUBLIC_SUPABASE_URL= NEXT_PUBLIC_SUPABASE_ANON_KEY= SUPABASE_SERVICE_ROLE_KEY= OPENAI_API_KEY= MOCK_AI=1 NEXT_TELEMETRY_DISABLED=1 npm run build`.
- Starts `node node_modules/next/dist/bin/next start -p "$PORT"` under the same env plus
  `DEMO_DATA_FILE="$RUN_DIR/demo-db.json"`. Skip the rebuild with `VERIFY_SKIP_BUILD=1` only
  when nothing in `app/src`, `app/messages`, `app/data`, `package.json` or `next.config.ts`
  changed; `doctor` fails on a stale build.
- No migrations or manual seeding exist in demo mode. `DemoRepo` builds and writes the seeded
  store (two groups, care links `demo-care` / `demo-care-2`, survey token `demo`, season
  `season-demo`, 8 responses, evidence) on the first read. `start` waits for
  `/api/health` to report `{"ok":true,"storage":"demo","ai":"mock"}`, `/` to render the demo
  landing (`data-testid="demo-leader"`), and `/care/demo-care` to render the member page; by
  then the store file exists and is seeded.
- Auth is demo-only: clicking `Continue as a leader` (`data-testid="demo-leader"`) or
  `Continue as a pastor` (`data-testid="demo-pastor"`) sets the `demo_user` cookie. No email
  or password is needed.
- Teardown is `verify-app.sh stop` (see Cleanup).

Parallelism and isolation:

- One run owns one port and one run directory. To run another instance beside it:
  `VERIFY_PORT=3311 VERIFY_RUN_DIR=/tmp/leading-well-verify-b VERIFY_RUN_ID=<id> verify-app.sh start`.
  `start` refuses if the port is owned by another process or the recorded PID is alive.
- Two runs must not build `app/` at the same time (both write `app/.next`). Build one
  instance, then start the second with `VERIFY_SKIP_BUILD=1` on its own port.
- Never drive the developer store at `app/.data/demo-db.json` or any instance you did not
  start; the harness always sets `DEMO_DATA_FILE` to its own run directory.

## Doctor

Run this first whenever anything looks off (or after a failed drive):

```bash
.claude/skills/verify-leading-well/scripts/verify-app.sh doctor
```

It is read-only and exits non-zero unless all of these hold: the recorded PID is alive and is
a next server on the configured port; the port listener is that PID; `/api/health` is exactly
`ok:true, storage:demo, ai:mock`; `/` renders the demo landing; `$RUN_DIR/demo-db.json` exists
and holds the seeded groups plus the `demo-care` link; `app/data/bibleproject.json` and
`app/data/rightnow-sample.csv` exist; and `.next/BUILD_ID` is newer than the app sources.
If it reports a stale build or missing store, run `verify-app.sh stop` then `start`.

## Drive

`scripts/drive.mjs` is a small Playwright CLI that uses the app's own `playwright` package and
Playwright's bundled Chromium cache (`~/Library/Caches/ms-playwright`, revision 1255 here).
Google Chrome is not installed on this machine, so do not run `npm run e2e` with its default
`chrome` channel; set `E2E_BROWSER_CHANNEL=""` if you use Playwright's own suite.

State: a run's cookies and last URL are persisted in `$RUN_DIR/browser-state.json` (plus a
`.url` sidecar), so consecutive single commands keep the signed-in session and page. Set
`VERIFY_RUN_DIR` on every `drive.mjs` call if you used a non-default run directory, or pass
`--state` / `--base`. `drive.mjs reset` clears the saved cookies and last URL.

Use **batch** for any multi-step journey (forms, clicks across screens). A single command is
fine for one-shot reads.

```bash
D=.claude/skills/verify-leading-well/scripts/drive.mjs

# One command: opens the last URL, or goto a new one
node "$D" goto /care/demo-care
node "$D" text --testid member-prayer-list

# Multi-step journey in ONE page session (one command per line; # comments allowed)
node "$D" batch <<'EOF'
goto /care/demo-care
wait --testid member-care-page
check --testid prayer-consent
fill --testid prayer-text --value "Please pray for my exam stress."
select --testid prayer-visibility --value group
click --testid prayer-submit
wait --testid prayer-result
text --testid prayer-result
EOF
```

Commands: `goto <path>`, `click`, `fill --value`, `select --value`, `upload --path <file>`,
`check`, `uncheck`, `press --key`, `wait` (`--count <n>` or `--url <regex>`), `count`,
`text [--all]`, `attr --name`, `url`, `body [--full]`,
`screenshot --path <file> [--no-fullpage]`, `aria [--path <file>]`, `cookies`, `reset`.

Locator flags: `--testid <id>` (preferred — the repo preserves `data-testid` values),
`--role <role> [--name <text>] [--exact]`, `--text <text> [--exact]`, or `--selector <css>`;
plus `--nth <n>` and `--optional` (click/check skip when absent, e.g. the one-time consent gate).
Global options: `--base <url>`, `--state <file>`, `--locale <tag>` (default `en-GB`; use
`zh-HK` for Traditional Chinese), `--viewport <WxH>` (default `1280x900`), `--timeout <ms>`,
`--fresh`.

Practical conventions verified against the app:

- Sign-in as staff starts from a clean cookie jar (`node "$D" reset`), then `goto /`, `click --testid demo-leader` (or `demo-pastor`), `wait --url /leader$` (or `/pastor/care$`). Wait for the
  URL with a plain regex, e.g. `wait --url /leader$` or `wait --url group-demo$` (do not wrap
  it in `/…/` literal delimiters).
- A brand-new staff user sees a one-time consent gate (`consent-gate` with a `consent-accept`
  button). Follow every staff sign-in with `click --testid consent-accept --optional` and then
  `wait --testid group-card` (leader) or `wait --testid pastor-care-page` / `attention-queue`
  (pastor). The gate is stored in the demo store, so it stays accepted until reset.
- Server-action buttons update the page in place (no navigation). After clicking a submit
  button, `wait` on its result testid (`prayer-result`, `pulse-result`, `import-result`,
  `survey-thanks`, `support-request-status`) rather than using a sleep.
- Selectors for form fields inside a plain `<form>` use CSS, e.g.
  `--selector '[data-testid="hub-import-care_notes"] textarea'`. In double-quoted `--value`
  strings, `\n` becomes a newline (used for CSV paste).
- The repo path contains spaces. In a batch line, wrap paths/values with spaces in double
  quotes (`screenshot --path "/abs/path/with space.png"`; the line tokenizer honors quotes).
  Prefer running `screenshot` / `aria` as direct commands where the shell expands and quotes
  `"$PROOF/..."` for you.
- Demo state is in memory in the server process: deleting `demo-db.json` while the server
  runs does not reset it. Restore the seed with the landing page's `Reset demo data` button
  (`click --role button --name "Reset demo data"`, then `wait --testid demoSurveyTitle`), or
  `verify-app.sh stop && ... start`. `Reset demo data` keeps the current sign-in cookie;
  `drive.mjs reset` clears cookies but not the store.
- Free text is PII-scrubbed before storage: a CSV note like `Call Ben about work` is stored as
  `[name] about work`, and free-text names/phones change shape. Assert on titles/testids, not
  on a body that contains a name.
- `.defer-render` lists (care hub timelines) use `content-visibility: auto`, so offscreen rows have
  an empty `innerText`. `text` scrolls the element into view and falls back to `textContent`, so
  read rows with `text`; `body` can still miss deferred rows. `wait --text` matches deferred rows
  already, and `wait --optional` is not supported (only `click`/`check`/`uncheck` accept
  `--optional`; use `click --testid <gate> --optional` for the consent gate).
- `upload --selector '...' --path <file>` sets files on a file input (used for CSV upload in the
  hub). `select --selector '#manual-group' --value group-demo` drives native selects.
- Phone-width features (the header mobile menu) need `--viewport 390x844`; the desktop nav is
  hidden below `sm` and the mobile menu is `sm:hidden`.
- `doctor` recomputes `proof_dir` from `VERIFY_RUN_ID`, so pass the same `VERIFY_RUN_ID` to
  `start` and `doctor` (or use the `proof_dir` printed by `start`).

## Evidence

Proofs go in the `proof_dir` printed by `start`, i.e. `app/verify/proofs/<VERIFY_RUN_ID>/`
(override with `VERIFY_ARTIFACTS`; `stop` never deletes this directory). Suggested per-feature
folder, e.g. `.../member-care-link/`:

```bash
PROOF="app/verify/proofs/<run-id>/member-care-link"
mkdir -p "$PROOF"

# Action + resulting state in one transcript
node .claude/skills/verify-leading-well/scripts/drive.mjs batch > "$PROOF/journey.log" 2>&1 <<'EOF'
goto /care/demo-care
...
EOF

# Visible end state
node .claude/skills/verify-leading-well/scripts/drive.mjs screenshot --path "$PROOF/after.png"
node .claude/skills/verify-leading-well/scripts/drive.mjs aria --path "$PROOF/after.aria.txt" > /dev/null

# Side effect, read-only, from the store or a second user view
node -e 'const d=require(process.argv[1]); console.log(d.evidence.filter(e=>e.kind==="prayer").map(e=>e.body))' "$VERIFY_RUN_DIR/demo-db.json"
```

Proof standards:

- Exercise the real user path named in the feature map (landing → click → page). Direct
  route entry is valid only where the route is itself a user entry point (capability links
  `/care/demo-care`, `/s/demo`, staff bookmarks).
- Capture the action and the resulting state, not just a final screenshot: the transcript
  should show the click/fill and the result textid/value afterwards.
- Verify persistence and side effects: reload the page (`goto` the same path in a later step
  or command) and inspect the JSON store read-only, or check a second user view (member post
  visible to leader/pastor as the privacy rules allow).
- Use mocks only at production boundaries: offline demo mode (`MOCK_AI=1`, empty Supabase and
  OpenAI env) is the app's own demo lane and is the only mode this skill drives. Never read or
  write real credentials; do not edit `.env.local` or `app/.data/demo-db.json`.
- Record the feature ID, entry point, and run directory with each artifact. When a journey
  cannot be reached, capture the failing command and unmet precondition and report it as a
  failure — do not substitute another entry point and call it verified.

## Cleanup

```bash
# Stops only the PID recorded in $RUN_DIR/server.pid (verified to be a next server on
# $VERIFY_PORT), waits for exit, and removes $RUN_DIR (store, cookies, logs).
.claude/skills/verify-leading-well/scripts/verify-app.sh stop

# Keep scratch files for debugging; proofs are kept either way
VERIFY_KEEP_RUN=1 .claude/skills/verify-leading-well/scripts/verify-app.sh stop
```

- Never kill by process name (`pkill next`, `killall node`, port-based `lsof | xargs kill`);
  a stray port or PID should be diagnosed with `doctor` first.
- Run `stop` after a failed or interrupted launch attempt too, so no server or port is
  stranded.
- After `stop`, confirm evidence survived: `ls -R app/verify/proofs/<run-id>`.

## Helpers

Both helpers are executable and self-contained in this skill directory:

- `.claude/skills/verify-leading-well/scripts/verify-app.sh` — `start | doctor | stop`.
  Env: `VERIFY_PORT` (3310), `VERIFY_RUN_DIR` (`/tmp/leading-well-verify`),
  `VERIFY_ARTIFACTS` (`app/verify/proofs`), `VERIFY_RUN_ID` (timestamp), `VERIFY_SKIP_BUILD=1`,
  `VERIFY_KEEP_RUN=1`.
- `.claude/skills/verify-leading-well/scripts/drive.mjs` — single command or `batch` on stdin.
  Run `node .claude/skills/verify-leading-well/scripts/drive.mjs help` for the command list.

## Feature map

Read `.claude/skills/verify-leading-well/features/README.md` for the maintained index of
user-facing features, their entry points, exact drive recipes, and gotchas before writing a
proof. Seed features: member care link, leader group care, pastor early warning, hub
connectors and CSV import, survey to session plan, prayer board engagement, prayer triage
and group journey, and mobile navigation.
