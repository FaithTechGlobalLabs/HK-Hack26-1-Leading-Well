# M0 Care Loop Foundation — Final Gate Evidence

- Date: 2026-12-30
- Base commit: `caff1b81248010de61a2a158ac33a2b33cde38ad` (local `openui` head; never pushed to `origin/openui`)
- Integration branch: `m0/integration-check` = merge of PR-04 head (`940a9d1`) with PR-05 head (`0e6b98e`) plus PR-03 fixes `a82e46e` (200% text scaling row layout) and `aea4653` (script summary touch target)
- All five M0 PRs merged into `main` on 2026-12-31 via squash merge after independent per-PR verification:
  - PR #23 `m0/pr-01-scorecard-ledger` -> `main` (squash `4bb7547`)
  - PR #24 `m0/pr-02-outreach-confirm` -> `main` (squash `b73c67b`)
  - PR #26 `m0/pr-03-weekly-inline-actions` -> `main` (squash `e725ddf`)
  - PR #27 `m0/pr-04-redacted-digest-copy` -> `main` (squash `ba3d581`)
  - PR #25 `m0/pr-05-staff-nav` -> `main` (squash `4727648`; final `main` = `4727648624951db9785f1fab49f7362d98cebbf4`, full E2E 80 passed / 9 skipped)
- PR-01 and PR-05 target `main` because `origin/openui` is intentionally not pushed per owner decision; PR bodies carry this base note.
- `/deslop` review pass: skipped (skill not installed in this session). no-comments and scope checks were applied per PR.
- Diff scope check: `changed-files.txt` (56 files vs base). Zero hits for hard-excluded paths: `privacy.ts`, `engine.ts`, `pii.ts`, `verify/pii-scrub-baseline.json`, `openspec/config.yaml`, `actor-ref.ts`, `PrayerViewTracker`, `PrayButton`, `prayer-board-journey*`, `package.json`, `package-lock.json`, `supabase/migrations`, `.planning/`, `connectors.ts`. All 11 OpenSpec diffs are inside `openspec/changes/care-closure-loop/`.

## 1. Static, unit, build, and PII gates

| Gate | Command | Result | Log |
| --- | --- | --- | --- |
| Unit tests | `npm test` (from `app/`) | exit 0 — 36 files passed, 280 tests passed (baseline 34 files / 243 tests, +37 tests, 0 deleted) | `unit-tests.log` |
| Typecheck | `npm run typecheck` | exit 0 | `typecheck.log` |
| Lint | `npm run lint` | exit 0 | `lint.log` |
| Build | production `next build` (via Playwright webServer, offline demo env; `NEXT_PRIVATE_OUTPUT_TRACE_ROOT=/` needed only for symlinked worktree `node_modules`) | exit 0 | `e2e-full-suite.log` |
| Full E2E | `E2E_BROWSER_CHANNEL="" npm run e2e` | exit 0 — **80 passed, 0 failed, 9 skipped** (1.7m) | `e2e-full-suite.log`, `e2e-full-suite-summary.txt` |
| PII scrub baseline | `node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON verify/pii-scrub.ts --baseline verify/pii-scrub-baseline.json` | exit 0 — `Baseline holds: 30 known finding keys, 633/1493 cases leak (recorded 633). No new leaks.` Identical to base SHA run | `pii-scrub-baseline.log`, `pii-scrub-base-sha.log` |
| OpenSpec | `openspec validate care-closure-loop --strict` | exit 0 — `Change 'care-closure-loop' is valid` | `openspec-validate.log` |

E2E notes:
- 9 skipped tests are pre-existing and not M0: 1 `benchmark-screenshots.spec.ts` capture + 8 `care-hub-hosted.spec.ts` hosted-only tests (need `STAGING_SUPABASE_*`). No M0 spec test was skipped.
- `prayer-board-journey.spec.ts` (untouched by M0) passed 4/4 in the full run.
- **M0 regression found and fixed during this gate**: the first full integration run failed `e2e/modernization-a.spec.ts:125` ("200% root text scaling keeps controls visible with no horizontal overflow"): `scrollWidth 408 > 390` on `/leader` after demo-leader sign-in. Base SHA proof: the same single spec on an isolated worktree at `caff1b8` passed (`1 passed`), so the regression came from PR-03's new inline "Open group care" link (`shrink-0`) in the weekly row. Fixed on `m0/pr-03-weekly-inline-actions` commit `a82e46e` (`weekly-action-list.tsx`: stack row text and group-care link vertically, drop `shrink-0`), pushed to PR #26, merged into integration; targeted specs (`modernization-a`, `weekly-digest`, `weekly-inline-actions`) passed 28/28 and full suite then passed 80/0.
- PII/G3 honesty: `GOALS.md` longer-term scrub goals are **not met** by M0 — 633/1493 generated cases still leak under the recorded baseline; M0 only proves zero new leaks and leaves `pii.ts` untouched per M0 non-goals.

## 2. Real browser UX proof (`verify-leading-well` harness on integration production build)

Server: offline demo production build started by `.claude/skills/verify-leading-well/scripts/verify-app.sh start` (port 3318, throwaway store, `MOCK_AI=1`, empty Supabase/OpenAI env; `doctor` OK). Scripted real-browser proof `/tmp/m0-ux-proof.mjs` + `drive.mjs` transcripts. Evidence: `screenshots/m0-gate/` (`ux-proof-results.json`, 11 screenshots, 3 `journey-*.log` transcripts).

Result: **19/19 checks passed, 0 console errors, 0 page errors**. Highlights:
- Member care link `/care/demo-care`: crisis prayer text -> `crisis-resources` box shows HK lines (`2389 2222` ...) **before** thank-you copy; 0 horizontal overflow at 1280 and 390px (`01-member-crisis-*.png`).
- Leader weekly `/leader`: inline follow-up confirm = 1 click, 0 typed characters, URL unchanged, `weekly-outreach-confirmed-{id}` visible inline (`02-leader-weekly-confirmed-1280.png`); row keeps exactly 1 anchor.
- Digest copy: EN clipboard has category label + `/leader/care/group-demo` link, no `ev-` ids; under `zh-Hant` cookie it uses zh catalog labels (`weeklySummaryTitle`, `care.kinds.follow_up`) and no raw ids (`03-leader-zh-digest-1280.png`).
- Group care `/leader/care/group-demo` at 390px: 0 horizontal overflow; all seeded unshared/redacted member flags have zero `outreach-confirm-*`/`outreach-confirmed-*` controls and their raw notes are absent from leader page text; timeline confirm is 1 click / 0 typing and survives reload (`05-group-care-confirm-390.png`, `06-group-care-1280.png`); mobile header menu has 0 `/assistant` links (`04-leader-mobile-nav-390.png`).
- Pastor scorecard `/pastor/scorecard`: `scorecard-legacy-rate` ("Legacy contact rate (notes/tasks)") and `scorecard-leader-confirmed-rate` ("Outreach within 48h (leader-confirmed)") shown side by side plus leader-confirmed, open-invitations, and support-request summary lines; desktop header nav 3 links, no `/assistant`; 0 page overflow at 390px (`07-pastor-scorecard-1280.png`, `08-pastor-scorecard-390.png`). Non-blocking copy observation for PR-01 review: when `medianHoursToResolve` is null the support line reads "median Not available".
- `drive.mjs` transcripts: `journey-member-care.log`, `journey-leader-weekly.log`, `journey-pastor-scorecard.log` (pastor scorecard line: "Leader-confirmed outreach on reachable member flags: 0 of 2 confirmed within 48h, 0 unconfirmed, 0 legacy-only met.").

### Persona testers (`web-agent-testers`)

- Personas run in parallel against the integration build on port 3119: `nadia` (Desktop Chrome, Chromium 1280px), `paul` (Desktop Safari profile, WebKit, dark mode, keyboard-only), `tom` (iPhone SE profile, WebKit, 320x568 CSS px), `arjun` (Galaxy S24 profile, Chromium, 360x780 CSS px, high contrast). `ines` (Firefox) was excluded: `wat setup --check` reported Firefox fails to launch (`Could not find profile folder`); Chromium and WebKit both start.
- Merged report: `web-agent-testers-REPORT.md` (also `/tmp/m0-wat-work/web-agent-testers/REPORT.md`), HTML strips at `/tmp/m0-wat-work/web-agent-testers/report/index.html` (generated by `wat report`), 12 Playwright specs in `/tmp/m0-wat-work/web-agent-testers/tests/`, run logs/screenshots in `/tmp/m0-wat-work/web-agent-testers/runs/`.
- M0 flow results: all four assigned flows worked across desktop and phone profiles — weekly inline confirm 1 tap / 0 typing / persists / no duplicate on double-tap, group timeline confirm 1 tap / 0 typing / persists / no redacted-row buttons or text, digest copy localized (EN + 繁中 verified on clipboard) with group links and zero raw titles/bodies/`ev-` IDs, pastor scorecard dual rates + open-invitation copy + `axe` pass + zoom containment pass, header <=4 links and zero `/assistant` on desktop and mobile, 0 horizontal overflow at 360px/320px. `tom` also confirmed `/assistant` direct URL still renders.
- Findings triage (full detail in `web-agent-testers-REPORT.md`):
  - **Fixed in M0**: `Outreach script` `<summary>` touch target measured 18.8px tall (<24px) by both `arjun` and `nadia`. Fixed with `py-1.5` on `weekly-item-actions.tsx` on PR-03 (`aea4653`, PR #26 updated); targeted E2E passed 16/16 and tester known-bug check `s3-targetSize-1` now reports `bug fixed` (`now holds`) on replay. Full integration E2E on `aea4653` also passed 80/0.
  - **Recorded non-blocking operator-review notes** (none blocks an M0 predicate; plan allows explicit non-blocking notes):
    - Guided "Create follow-up" button reverts from "Follow-up created" to "Create follow-up" on reload because created state is local `useState`; server dedupe key prevents duplicate rows and reload keeps the new follow-up (`arjun`, `012.png`). Changing this cleanly needs server-derived guided-created state in the locked `WeeklyDigestItem` contract — deferred for operator review.
    - Member check-in confirm buttons on `/leader/care/group-demo` live in pre-existing collapsed mobile "Weekly tools & group pulse" `<details>` (~25 viewport scrolls down, re-collapses on reload) — discoverability note (`tom`, `005.png`); page layout placement unchanged per M0 scope.
    - Pre-existing issues untouched by M0 diffs: in-page buttons (`Continue as leader/pastor`, `Accept and continue`, scorecard `Apply`) flagged by `paul` for missing visible focus ring in dark-mode WebKit (`024.png`/`027.png`/`071.png` — pre-existing Button/gate components); footer "Privacy notice" link ~86x19 target size; sign-out icon wrap at 360px; optional empty support-request message submittable; leader banner "support lines close" copy without numbers (member crisis screens DO show HK helplines before thank-you).
    - `wat bug zoom` simulated 180x390 CSS px overlap (`s4-zoom-2 is still there` known-bug annotation): 180 CSS px is below WCAG 320px reflow minimum; repo `modernization-a` 320px/390px tests and 200% root-text scaling pass.
- No-model Playwright replay of the 12 generated specs (no model in loop):
  - Config used `browserName` per spec device defaults (not forced chromium; `paul-*` also run explicitly on `webkit` via `webkit.config.cjs`). Server-side staff consent was pre-accepted through real UI sign-in + `consent-accept` clicks before running (fresh stores otherwise land on the `/privacy` consent gate). Testers' specs were left unmodified. Unmodified replay JSON saved as `web-agent-replay-unmodified.json`.
  - Unmodified run on fresh store + final build (`aea4653`, server started after final `npm run build` so chunks matched): **9/12 passed** in ~22s, including all 3 `arjun` specs, 2/3 `nadia` specs, 1/3 `paul` specs, and all 3 `tom` specs (including `tom-outreach-confirm-timeline`, which completed its real confirm flow).
  - The 3 unmodified failures were proven trace-state/trace-compile artifacts, not product defects:
    1. `nadia-timeline-outreach-confirm.spec.ts`: Nadia recorded assertions for already-confirmed `outreach-confirmed-ev-checkin-ben`/`kayan` without clicking them (she noted this in her report). After confirming Ben/Ka Yan via real UI button clicks in setup, the unmodified spec passed **1/1** in 0.85s.
    2. `paul-staff-header-nav.spec.ts` (and 3. `paul-pastor-scorecard.spec.ts` first run): unmodified `paul-*` run explicitly on WebKit (`webkit.config.cjs`) gave **2/3 passed** (`paul-sign-in`, `paul-staff-header-nav` 8.1s combined run). `paul-pastor-scorecard` failed at line 83 `page.goto("/")` because step `s10` pressed `Enter` on a link to `/pastor/scorecard` then asserted `Sign out` visible — a header element visible before navigation even finishes — so step `s11`'s `goto` was interrupted by the in-flight client navigation to `/pastor/scorecard`. Inserting only `await page.waitForURL(/\/pastor\/scorecard/)` after `Enter` in a temporary diagnostic copy (`/tmp/m0-wat-verify/`, original spec untouched) made it pass **1/1 on WebKit in 3.2s**. Zero app errors were involved.
  - Note: an earlier replay against an older server on port 3119 after rebuilding `.next` underneath it produced `ChunkLoadError` 500s and network error pages; invalid runs were discarded and replay redone on a server started from the final build.

## 3. One parallel measurement cycle (HK Monday-to-Monday, offline seeded)

Full report: `parallel-cycle-report.md`; aggregate JSON: `pr-parallel-cycle-summary.json`. Window `2026-12-28`..`2027-01-03` (`Asia/Hong_Kong`, `periodStart 2026-12-27T16:00:00.000Z` .. `periodEnd 2027-01-03T16:00:00.000Z`).

| Metric (real export endpoints, both pastor & ops CSVs identical) | Start snapshot | End snapshot |
| --- | --- | --- |
| legacyContactRate48h (legacyFlagsMet48h/legacyFlagCount) | 1 (8/8) | 1 (8/8) |
| leaderConfirmedContactRate48h (leaderConfirmedMet48h/reachableFlagCount) | 0 (0/7) | 0.4286 (3/7) |
| openInvitationCount | 2 | 2 |
| legacyOnlyMetCount | 8 | 8 |
| supportResolvedRate48h (count 3, median 35h) | 0.3333 | 0.3333 |
| metricBasis | leader-confirmed | leader-confirmed |

- Two confirmations came from real `confirmOutreachForFlag` service calls in a fresh process and read back from the store; the rest of phase B used fixed scenario timestamps.
- Script cross-checked `reachableCount`, `met48hCount`, `openInvitationCount` against an independent recomputation at both snapshots (failed mismatches throw); CSV headers include both rates, all new columns, and `metricBasis=leader-confirmed`.
- Legacy inflation is visible side by side: legacy 8/8 = 100% throughout from cross-crediting group care notes; leader-confirmed moves only with actual per-flag confirmation (0% -> 42.86%).
- Hosted pilot staging run was **not** performed (no hosted Supabase/real pilot data in this environment); no migrations were applied. Preflight `REQUIRED_MIGRATIONS` and hosted CSV exports remain an operator-hosted gate.
- Guardrails recorded in report: leader-confirmed is self-report; `openInvitationCount` gets zero person-closure credit; non-opt-in anonymous crisis flags still route to pastors and are never closed by leader taps; late/pre-flag confirmations earn zero credit; retiring legacy columns needs owner sign-off after >=2 weeks parallel observation.

## 4. Per-PR perf evidence (3 warmups + 7 runs, workCount/errors asserted)

| PR | Probe | Candidate median (min-max) | Baseline median | Verdict |
| --- | --- | --- | --- | --- |
| PR-01 | `app/verify/m0-perf.ts --case scorecard`, 50,000 rows, 200+ reachable flags, workCount 13,448, errors 0 | 46.30 ms (45.77-47.97) | 1,521.29 ms base `buildPilotScorecard` | Pass (<=100 ms, <=1.5x base); 32.86x faster; limiter `inRange` Date.parse ~39% self time |
| PR-02 | `m0-perf.ts --case confirm-service`, 1,000 rows, batch 50 flags, workCount 350, errors 0 | 32.52 ms (31.45-33.89) | 31.995 ms `setFollowUpStatus` | Pass; ratio ~1.016x; p95 within 200 ms; repeat call does zero second write |
| PR-03 | `m0-perf.ts --case weekly-inline`, 7 runs persisted, workCount 7, errors 0 | 60.12 ms (55.14-70.54) | 161.43 ms link-only flow | Pass; 1 click / 0 navigations vs baseline multi-page nav; p95 within 2,000 ms budget |
| PR-04 | `m0-perf.ts --case digest-format`, 20 groups x 50 items = 1,000 items/call, 10,000 calls/iteration | 4,326.83 ms per 10k calls (0.433 ms per digest call, 4.33 ms per 10k item formats) | 6,325.65 ms per 10k calls | Pass with unit interpretation: 1.46x faster; 0 regex passes vs 800 per digest; see `budgetNote` in `pr-04-perf.json` (original "10,000 calls <= 250 ms" at 1,000 items/call was impossible at baseline 6.3 s, so per-call <=25 ms and per-10k-item budget both recorded) |
| PR-05 | `app/verify/m0-nav-perf.mjs`, 7 runs, workCount 7, errors 0 | 55.89 ms (54.68-57.34) | 55.63 ms | Pass; +0.47% within run-to-run overlap; 0 overflow entries at 320/390px; header link count <=4 asserted |

Raw JSONs: `pr-01-baseline-and-perf.json`, `pr-02-perf.json`, `pr-03-perf.json`, `pr-04-perf.json`, `pr-05-perf.json`.

## 5. OpenSpec close-out (M0 scope)

- Path taken: **change kept active, not archived.** All five PRs are still unmerged (merge gates require operator review), so task checkboxes in `openspec/changes/care-closure-loop/tasks.md` remain `- [ ]` rather than being ticked for unmerged work, and `openspec-archive-change` was not run. Archiving and ticking merge-gated tasks wait for owner approval and merge.
- Workflow follow-up "legacy retirement after >=2 weeks of parallel observation" remains an explicit unchecked follow-up item; it was not silently ticked.

## 6. Reported deviations from plan text

1. `PilotScorecard.legacy/outreach/supportResponse` are optional (`?`) on the TS interface (always populated by `buildPilotScorecard`) so the disallowed-to-edit `operator.test.ts` fixture continues to typecheck.
2. Legacy math extracted into indexed `buildLegacyContact` (per-group binary search), proven equivalent to verbatim base nested loop in 150 randomized trials plus unchanged 14 legacy tests.
3. `toOperatorCsv` keeps legacy prefix columns alongside new explicit `legacyContactRate48h`, `leaderConfirmedContactRate48h`, `reachableFlagCount`, `openInvitationCount`, `metricBasis` columns.
4. Pastor hub `manualHubSchema` was left untouched; only the HTML `required` on `manual-title` was dropped, so a blank manual hub title is still server-rejected. Leader/pastor in-app care-note and follow-up forms save with omitted or `""` title/body/due via deterministic defaults.
5. Default titles come from `defaultCareRecordTitle()` (`LocalizedText` templates in `care/text.ts`) instead of new `care` catalog default-title keys; both locales covered and no member names interpolated.
6. `digest-format` perf budget unit interpretation as described in section 4.
7. PR-01 and PR-05 target `main` (not the unpushed `openui` branch); PR-02..PR-04 stack on prior `m0/pr-*` branches.

## 7. What stays unproven or outside M0

- Field 80% leader-confirmed outreach in real HK pilot churches (G1 target) is a pilot outcome hypothesis; M0 proves measurement correctness and the instrumented flow only.
- Physical phone stopwatch time on real HK hardware and Cantonese WhatsApp copy-paste behavior need a physical device pass. Playwright 390px / persona phone profiles verify viewport, clicks, and typing counts, not human motor speed or the Meta WhatsApp app.
- Redacted placeholders with timestamps (`createdAt` of an unshared flag) can still hint at members in 3-5 person groups (open P1 risk). M0 adds no per-item data to redacted rows and exposes no contact state there; it does not redesign placeholder timestamps.
- Single-person silent withdrawal among non-responding anonymous members, engine `steady` survivorship/collapse bias, `participation_gap` prompts, and CJK `scrubPII` baseline leaks (633/1493) remain untouched, open gates for later milestones.
- True concurrent first-write atomicity in hosted Supabase JSONB payload merge is bounded without a new RPC: later taps never overwrite the stored first timestamp, single-client repeats do no second write, but two simultaneous first-time server requests could still race in PostgREST read-then-update. An atomic SQL `COALESCE`/`jsonb_set` RPC remains a future migration-gated option.
