# M1 verification receipts: prayer-board-journey

Branch: `feat/m1-prayer-board-journey`. Date: 2026-12-31. Mode: offline demo (`MOCK_AI=1`, bundled Chromium via `E2E_BROWSER_CHANNEL=""`).

## Automated gates (run from `app/`)

- `npm test`: 37 files, 297 tests passed (M1 entry baseline: 283).
- `npm run typecheck`, `npm run lint`, `npm run build`: exit 0.
- `E2E_BROWSER_CHANNEL="" npm run e2e`: 80 passed, 9 skipped (pre-existing env-gated skips), 0 failed. Google Chrome is not installed on this machine, so the suite uses bundled Chromium.
- `node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON verify/pii-scrub.ts --baseline verify/pii-scrub-baseline.json`: Baseline holds (30 known finding keys, 633/1493 cases). No new leaks.
- `openspec validate prayer-board-journey --strict`: valid.
- Migration `app/supabase/migrations/20261228000000_prayer_board_journey.sql` is byte-identical to `origin/main` and unapplied.

## Browser checks at 1280px and 390px

Run against a production demo server started by `verify-leading-well` on port 3310, plus `web-agent-testers` personas `nadia` (Desktop Chrome, Chromium) and `tom` (iPhone SE, WebKit).

Observed pass predicates (orchestrator-run browser script and persona runs):

- Member support tap on `/care/demo-care` increments `Pray · N` and sets no `lw_care_ref` cookie (`cookies` returned `[]`).
- Member page GET with legacy cookie `lw_care_ref=abc123` responds with `set-cookie: lw_care_ref=; Path=/care; Max-Age=0`.
- Member board shows only `Pray · N` and `Answered` labels: no reaction emoji labels, no seen/viewed counters, no severity badges (screenshot `screenshots/member-phone-390.png`).
- Leader group care (`/leader/care/group-demo`) shows `Concern` prayer alerts and `Start follow-up`, pulse `-` at 1 and 2 check-ins and `3.6` at 3, and answered milestones with no member names (`screenshots/leader-care-phone-390.png`).
- Pastor `/pastor/care` attention queue order/reasons are Crisis Tuesday (`Safety concern`), overdue follow-up (`Overdue follow-up`), Friday group (`No active warning signals`); `prayer_concern` does not promote Friday group (`screenshots/pastor-care-desktop.png`).
- Horizontal overflow at 390px was 0 on `/care/demo-care`, `/leader/care/group-demo`, `/pastor/care`, and `/pastor/care/group-demo`.

## Persona findings and dispositions

Merged report: `web-agent-testers/REPORT.md` at repo root.

- Pre-existing layout/a11y findings reported, not fixed in M1 to keep scope surgical: same-purple journey legend, sideways 12-week breakdown region without `tabindex`, translucent sticky header on scroll, small footer/link targets (18.8px and 21px), `EN` 4.40:1 and `Crisis` 4.13:1 contrast, bottom bar overlap at max scroll.
- Tool artifact: `wat` cannot click the native `<summary>` "Weekly breakdown" by role, but keyboard Shift+Tab + Enter toggles it.

## Model-free Playwright replay of generated tests

Generated specs live in `web-agent-testers/tests/` (6 files for nadia and tom M1 paths) and are committed with their traces.

Replay method: each spec ran in isolation against a freshly seeded `DemoRepo` store (`DEMO_DATA_FILE` copied per test from a baseline with leader and pastor consent pre-accepted, since persona recording shared one store and skipped consent steps that later contexts did not show). Chromium launched without a model via `@playwright/test` CLI.

Result: 6 of 6 passed.

One trace fix was needed and regenerated with `wat compile`: `tom-member-prayer-board.trace.json` step `s16` targeted button name `"Pray · 7"` while its own checkpoints targeted `{ testId: "pray-button", nth: 0 }`; the earlier step in the same trace had incremented another prayer so exact count labels shifted. Updated `s16` target to `{ "testId": "pray-button", "nth": 0 }`, ran `wat compile`, and re-ran the spec to exit 0.

Note: pre-existing historical traces/tests under `web-agent-testers/` from Dec 26–28 (such as reaction-repeat or visit-counts paths) assert features retired by M1 and were left untouched as historical artifacts; they are not part of `app/e2e/` or CI.
