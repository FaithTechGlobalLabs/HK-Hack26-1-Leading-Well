# web-agent-testers report

Site http://localhost:3218 (local demo, MOCK_AI=1) on 2026-12-26; personas: nadia (Desktop Chrome, 1280x720), tom (iPhone SE, WebKit, 320 px), arjun (Galaxy S24, Chromium, 360 px, increased contrast). Checked the `/pastor/care` attention queue and its links to group care pages.

## Problems (most serious first)

1. **Header brand link target is under 24 px high (minor, sure).** The "Leading Well Demo" link in the header measures 134.5 x 18.8 px on `/pastor/care` and every page checked, below the 24 x 24 px minimum. Seen by all three personas on desktop and phone. Recorded as a known bug in tom's and arjun's saved tests. Screenshot: `web-agent-testers/runs/arjun/062.png`, `web-agent-testers/runs/tom/023.png`. This is existing site-wide header chrome, not part of the attention queue.
2. **Other small links flagged on the start page and `/pastor/care` footer (minor, sure).** "Open member care link" (153 x 21 px), "Open the demo survey" (149 x 21 px), "Study catalog" (91 x 21 px), "Privacy notice" (85 x 19 px). Flagged by the screen list on `/` and `/pastor/care`; outside the queue. Screenshots: `web-agent-testers/runs/tom/002.png`, `web-agent-testers/runs/tom/042.png`, `web-agent-testers/runs/tom/056.png`.
3. **All three queue links share the accessible name "Open group care" (minor, sure).** Each item has exactly one correctly sized link (246 x 36 px on iPhone SE, 286 x 36 px on Galaxy S24) pointing to the right group page, but a screen-reader link list hears "Open group care" three times. Seen by nadia and tom. Screenshots: `web-agent-testers/runs/nadia/002.png`, `web-agent-testers/runs/tom/004.png`, `web-agent-testers/runs/tom/059.png`.
4. **Follow-up queue item inherits its group's "Crisis" badge (minor, may be intended).** Item 2 shows "Crisis" beside "Check in with Ben after two missed meetings" with reason "Overdue follow-up"; on a quick scan arjun read it as a second crisis item. The change spec requires follow-ups to inherit their group's severity, so this may be intended. Screenshot: `web-agent-testers/runs/arjun/063.png`.
5. **Tooling limits (not app bugs).** axe-core was not installed, so `wat axe` was not run. Arjun's increased-contrast rendering could not be emulated by `wat`; contrast was measured on default rendering and passed (5.96:1 to 17.29:1). tom could not name-check the header Menu control through `wat` (the screen list labels it `control "Menu"`); not recorded as a bug.
6. **Replay note.** Replaying the generated tests exposed a Next.js route-announcer collision: after navigation, `getByText` for a group name matched both the page heading and Next's `#__next-route-announcer__`. The affected trace checkpoints were pinned to `nth: 0` and recompiled with `wat compile`; all six tests then passed with no model using `NODE_PATH="$PWD/app/node_modules" BASE_URL=http://localhost:3218 npx --prefix app playwright test -c web-agent-testers/playwright.config.ts --workers=1` (6 passed, Chromium for nadia/arjun and WebKit for tom).

## What worked well

- The queue is visible immediately after "Continue as a pastor": heading, hint, three ranked items (crisis group, crisis shared follow-up, steady group) and clear one-line reasons, with no sideways scrolling, cut text or hidden content at 1280, 360 and 320 px widths.
- Every queue entry has one "Open group care" link that lands on the correct group care page (`/pastor/care/group-demo` for the first two items, `/pastor/care/group-demo-2` for the steady group) and "Care overview" returns to the queue.
- Privacy held in all three runs: the crisis item shows only "Safety concern" with no member name or text, while the only name in the queue ("Ben") belongs to a follow-up shared with the pastor. Muted queue text passed contrast checks.

## Tests

- `web-agent-testers/tests/nadia-pastor-attention-queue.spec.ts`: desktop Chrome path through the queue heading, hint, ranked items, first group care link and back; known bugs: none.
- `web-agent-testers/tests/nadia-queue-item-links.spec.ts`: desktop Chrome path following the follow-up link and steady-group link to their group care pages and back; known bugs: none.
- `web-agent-testers/tests/tom-pastor-attention-queue.spec.ts`: iPhone SE path through all three queue links and back; known bug: header brand link target under 24 px.
- `web-agent-testers/tests/tom-pastor-queue-phone-check.spec.ts`: iPhone SE queue visibility, link accessible name and 24 px target checks; known bugs: none.
- `web-agent-testers/tests/arjun-attention-queue.spec.ts`: Galaxy S24 queue content, contrast and link target checks; known bug: header brand link target under 24 px.
- `web-agent-testers/tests/arjun-queue-to-group.spec.ts`: Galaxy S24 path following the first queue link to the Tuesday Night Care Group page and back; known bugs: none.

Screenshots: `web-agent-testers/runs/<persona>/`, merged HTML report: `web-agent-testers/report/index.html`.

## Weekly digest copy run (2026-12-27)

Site http://localhost:3218 (local demo, MOCK_AI=1); personas: nadia (Desktop Chrome, 1280x720) and tom (iPhone SE, WebKit, 320 px). Checked the `/leader` page header copy control for the weekly digest.

### Result

- The "Copy weekly summary" button sits at the top right of `/leader` on desktop and below the subtitle on iPhone SE, with no horizontal scroll or cut text. It measures 189.1 x 36 px, has the accessible name "Copy weekly summary" from its text, and its 13 px label has 17.29:1 contrast on both viewports.
- Clicking it shows "Copied" on the button. Screenshots: `web-agent-testers/runs/nadia/033.png`, `web-agent-testers/runs/nadia/037.png`, `web-agent-testers/runs/tom/066.png`, `web-agent-testers/runs/tom/070.png`.
- No new problems were found for the copy control. The existing site-wide header brand link target under 24 px was still flagged on both viewports and remains out of scope for this change.
- Replay note: the saved trace that first ran through the pilot consent gate depends on whether the demo store already has staff consent, so it was re-saved after consent was accepted. With leader and pastor consent present in the running demo store, all eight generated tests pass with no model using `NODE_PATH="$PWD/app/node_modules" BASE_URL=http://localhost:3218 npx --prefix app playwright test -c web-agent-testers/playwright.config.ts --workers=1` (8 passed: the six attention queue tests plus the two copy-control tests).

### New tests

- `web-agent-testers/tests/nadia-copy-weekly-digest.spec.ts`: desktop Chrome path signing in as the demo leader, checking the copy control's target size, accessible name and contrast, then clicking it; known bugs: none.
- `web-agent-testers/tests/tom-copy-weekly-digest-phone.spec.ts`: iPhone SE path checking the same three measures and the copy click on a 320 px viewport; known bugs: none.
- Traces: `web-agent-testers/traces/nadia-copy-weekly-digest.trace.json`, `web-agent-testers/traces/tom-copy-weekly-digest-phone.trace.json`.


## Phase 1 and Phase 2 remediation run (2026-12-27)

Site http://localhost:3218 (local demo, `MOCK_AI=1`, fresh `DEMO_DATA_FILE`, empty Supabase and OpenAI env); personas: nadia (Desktop Chrome, 1280x720) and tom (iPhone SE, WebKit, 320 px). Leader and pastor staff consent were accepted in the demo store before the runs. The root Playwright scaffold and root `node_modules` have been removed; replay from the repository root uses the app's Playwright and its installed WebKit browser.

### What was checked

- **Phase 1 follow-up lifecycle (nadia and tom):** signed in as the demo leader, opened `/leader/care/group-demo`, created a follow-up (`Wat nadia lifecycle probe` / `Wat tom lifecycle probe`), and moved it open to contacted, done and reopened. The status text and persisted status trail updated each time. On nadia, Mark contacted was clicked and Mark done/Reopen were activated through Tab and Enter; after every transition keyboard focus was on the stable `follow-up-status-*` element rather than the document body, and the focus ring was visible. On tom the same focus target held after tap, contacted -> done -> reopened, and all three trail entries rendered.
- **Accessibility measures:** follow-up buttons measured 123.1 x 36 px (Mark contacted), 91.5 x 36 px (Mark done) and 72.8 x 36 px (Reopen), all above the 24 px target minimum, with accessible names from their text and 17.29:1 text contrast (15.33:1 on the pressed Reopen state noted during measurement). The status element measured 17.29:1. On the 320 px phone no page reported sideways scrolling (`wat` would print a sideways warning when `scrollWidth` exceeds the viewport).
- **Phase 2 weekly action list (nadia and tom):** on `/leader`, verified the "This week" section and Hong Kong week range, follow-up/support/signal rows and dates, and that each row's "Open group care" link measured 103.5 x 24 px with accessible name "Open group care" and 7.47:1 contrast; row text measured 17.29:1 and empty-state text 5.96:1. Following the link landed on `/leader/care/group-demo`. Created an empty group and verified "No actions this week." on desktop and at 320 px with no sideways scrolling or cut controls. The weekly copy control was re-checked on both viewports (189.1 x 36 px, accessible name "Copy weekly summary", 17.29:1) and clicking showed "Copied".

### Findings

- No blockers in the Phase 1 follow-up lifecycle or Phase 2 weekly action list. The focus retention and live-region behavior covered by the app e2e tests held; the wat traces record the stable status focus checkpoints and trail visibility.
- The pre-existing site-wide header brand link remains under 24 px high on desktop and phone (134 x 19 px on tom, 178 x 21 px on nadia), and the repeated "Open group care" link label remains a minor screen-reader repetition, both already reported above and out of scope for this run.
- Replay needs a demo store that already has leader and pastor staff consent accepted and retains the recorded follow-up rows and empty group from these runs; the follow-up lifecycle traces target the recorded row identifiers. Ambiguous text checkpoints were pinned to `nth: 0`, and an explicit sign-in URL wait was added to the new follow-up traces, then recompiled with `wat compile`. The demo server must stay running on port 3218.

### New tests and replay

- `web-agent-testers/tests/nadia-follow-up-lifecycle.spec.ts` (trace `web-agent-testers/traces/nadia-follow-up-lifecycle.trace.json`)
- `web-agent-testers/tests/tom-follow-up-lifecycle-phone.spec.ts` (trace `web-agent-testers/traces/tom-follow-up-lifecycle-phone.trace.json`)
- `web-agent-testers/tests/nadia-weekly-action-list.spec.ts` (trace `web-agent-testers/traces/nadia-weekly-action-list.trace.json`)
- `web-agent-testers/tests/tom-weekly-action-list-phone.spec.ts` (trace `web-agent-testers/traces/tom-weekly-action-list-phone.trace.json`)

Replay all 12 generated tests without a model from the repository root:

```
NODE_PATH="$PWD/app/node_modules" BASE_URL=http://localhost:3218 npx --prefix app playwright test -c web-agent-testers/playwright.config.ts --workers=1
```

Result: 12 passed (Chromium for nadia/arjun, WebKit for tom), including the six earlier attention-queue tests and the two earlier copy-control tests. The HTML report is regenerated with `wat report` at `web-agent-testers/report/index.html`; new screenshots are under `web-agent-testers/runs/nadia/` and `web-agent-testers/runs/tom/`.
