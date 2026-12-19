# Verification and operations critic report (FIX-05)

## Report metadata

- **Role:** Verification and operations critic for the Leading Well 3-church pilot remediation (FIX-05).
- **Caller / purpose:** FIX-05 orchestrator / parent agent, top-tier critic fan-out under `Plan/continue-transient-babbage.md` ("Findings remediation plan" → FIX-05 → Verification and operations critic). This report feeds `app/docs/pilot/quality-benchmark.md` and the FIX-05 merge/fix pass.
- **Task instruction (quoted):** "Audit receipts against claims: inspect git log/diff of the remediation branch and PR branches; check unit/live/perf evidence availability, hosted staging evidence, SQL assertions (app/supabase/tests/care_hub.sql), verify:rls, pilot:preflight, pilot:staging-check, pilot:provision, Jira sync convention (app/docs/pilot/jira-sync.md), and PR file boundaries for remediation commits 45cc74d, dbf615d, 86f2088." / "Write the full report to /private/tmp/lw-wt/remediation/app/docs/pilot/reviews/verification-ops-critic.md (create parent dirs if needed)."
- **Worktree:** `/private/tmp/lw-wt/remediation` (app in `app/`), branch `fix/remediation-2026-12-19`.
- **HEAD audited:** started at `86f2088`. During the audit (17:34:07) the branch advanced to **`bb1648f` `Merge branch 'pilot/pr-13-preflight-docs' into fix/remediation-2026-12-19`**, whose only change is `app/verify/screenshots/pastor-care.png` `234984 → 232869` bytes (restores blob `b529fc`, matching PR-12 head `06438a6` and `Further-epxloration-Dec-2`). Tests/checks below were run at `86f2088`; the merge changed no code or tests. Findings reflect current HEAD `bb1648f` unless noted.
- **Environment facts:** `STAGING_SUPABASE_URL`, `STAGING_SUPABASE_ANON_KEY`, `STAGING_SUPABASE_SERVICE_ROLE_KEY`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `OPENAI_API_KEY` are all unset; `wat` is not installed; PR-05..PR-13 hosted lanes were not executed on real staging. Per instruction, `npm run e2e` was **not** re-run and no servers were started; `/tmp/remediation-e2e.log` was inspected instead.

## Verdict summary

| Severity | Count |
|---|---:|
| Critical | 2 |
| High | 4 |
| Medium | 5 |
| Low | 4 |

The remediation code for FIX-01 and FIX-02 is present and its demo Playwright coverage passes per `/tmp/remediation-e2e.log`; unit tests, typecheck and lint are green; `pilot:staging-check` behaves correctly without credentials; `pilot:preflight` demo mode and `verify:rls` missing-env failure behave as specified. **However, the hosted-verification claim is not established and cannot currently be executed even with credentials:** staging credentials are absent (critical, environment blocker), and the hosted Playwright harness is configured to build/start a demo-mode server while blanking Supabase env (critical, code defect). `pilot:preflight` also silently false-passes in demo mode under the documented staging sequence (high, code defect). No review screenshots/videos, live/perf artifacts, persona runs, or FIX-05 benchmark/Jira final updates exist in the worktree.

## Commands and receipts independently checked

| Check | Command | Exit | Result / evidence |
|---|---|---:|---|
| Unit tests | `cd app && npm test` | 0 | `Test Files 18 passed (18)`, `Tests 114 passed (114)` (run at 86f2088; Duration 682ms). Vitest config warning about CJS/ESM is non-failing. |
| Typecheck | `npm run typecheck` | 0 | `tsc --noEmit` clean. |
| Lint | `npm run lint` | 0 | `eslint` clean. |
| Staging env check (no creds) | `npm run pilot:staging-check` (STAGING_* unset) | 1 | `FAIL STAGING_SUPABASE_URL: missing`, `FAIL STAGING_SUPABASE_ANON_KEY: missing`, `FAIL STAGING_SUPABASE_SERVICE_ROLE_KEY: missing`, `PASS staging_url_differs_from_production: no production URL in this shell to compare`, `PASS no_production_service_key: SUPABASE_SERVICE_ROLE_KEY is unset`. No secret values printed. |
| Staging env check (dummy values) | dummy `STAGING_*` / `NEXT_PUBLIC_SUPABASE_URL` / `SUPABASE_SERVICE_ROLE_KEY` (`example.supabase.co`, `anon-dummy`, etc.) | 1 | With prod service key set: fails `no_production_service_key` without echoing values. With equal staging/prod URL: fails `staging_url_differs_from_production` without echoing values. Confirms no-value printing and both guards. |
| Preflight (demo) | `npm run pilot:preflight` (Supabase env unset) | 0 | `PASS (warning) demo_mode: Demo mode: Supabase env is absent; hosted pilot checks skipped.` Matches PR-13 lane 1 expectation. |
| Preflight (STAGING-only, dummy) | `STAGING_*` set, `NEXT_PUBLIC_*`/`SUPABASE_SERVICE_ROLE_KEY` unset | 0 | **Same demo_mode warning only; hosted checks skipped** — confirms H1 false-green in staging mode. |
| RLS verification (no creds) | `npm run verify:rls` | 1 | `FAIL env: set STAGING_SUPABASE_URL, STAGING_SUPABASE_ANON_KEY and STAGING_SUPABASE_SERVICE_ROLE_KEY`. |
| E2E log (not re-run) | `/tmp/remediation-e2e.log` (2,417 B, mtime 2026-12-19 17:27:36) | pass | 15 tests: 7 passed (`care-hub`, `checkbox-targets`, `member-care-mobile` ×3, `season-privacy`, `smoke`), 8 skipped (all `care-hub-hosted.spec.ts`). Playwright webServer ran `npm run build && npx next start -p 3100`. Log predates commit timestamps (`17:28:37`) by ~1 minute. |
| `wat` | `command -v wat` | — | Not installed. |
| Jira | Atlassian MCP search + comments for CGAI-49..CGAI-61 | — | All 13 issues: status **In Progress**, label **in-review**, updated 17:12+0800, exactly 1 comment each created 17:11+0800 (pre-remediation). See M1. |

## Git / commit / boundary audit

### Remediation commits (FIX-01..FIX-04)

| Commit | Subject | Files changed | Boundary verdict |
|---|---|---|---|
| `45cc74d` | `fix(ui): single language control, mobile-first member care and 24px checkboxes` | 11 files: `e2e/checkbox-targets.spec.ts`, `e2e/member-care-mobile.spec.ts`, `care/[token]/page.tsx`, `leader/care/[groupId]/page.tsx`, `leader/page.tsx`, `pastor/care/[groupId]/page.tsx`, `pastor/resources/[id]/page.tsx`, `care/prayer-form.tsx`, `care/pulse-form.tsx`, `survey/survey-form.tsx`, `components/ui/checkbox.tsx` | **Matches FIX-01 + FIX-02 file lists exactly** (union; no extra files). Implementation spot-checks: `LanguageToggle` remains only in `site-header.tsx`; member care order = header → quiet `CrisisResources` → add-prayer → check-in → board; `Checkbox` is the only `type="checkbox"` in `src` (`size-6 shrink-0 accent-primary`). |
| `dbf615d` | `chore(e2e): keep generated screenshots out of tracked files and document Jira sync` | `docs/pilot/jira-sync.md`, `e2e/care-hub.spec.ts` | Matches FIX-03 intent. `season-privacy.spec.ts` was not edited because it writes no screenshots (`grep screenshot e2e` shows writes only in `care-hub.spec.ts`). `care-hub.spec.ts` now writes to `E2E_SCREENSHOT_DIR ?? os.tmpdir()/leading-well-e2e-screenshots`. |
| `86f2088` | `feat(pilot): add staging verification harness and hosted persona checks` | `docs/pilot/staging-verification.md`, `e2e/care-hub-hosted.spec.ts`, `package.json`, `scripts/check-staging-env.ts` | **Matches FIX-04 file list exactly.** |

### PR branches and screenshot restoration

- PR-01..PR-04 branches (`pilot/pr-01..04-*`) are merged into the remediation branch (`0b3cab6`, `c43e20c`, `2820213`, `f2731ed`).
- PR-05..PR-13 commits (`cceb441` → `4a97246`) are linear; `pilot/pr-13-preflight-docs` is at `b53c580` (`chore(pilot): restore generated pastor-care screenshot`), which restores `app/verify/screenshots/pastor-care.png` from blob `cef186` (234,984 B, introduced by `4a97246` on PR-13) back to `b529fc` (232,869 B, PR-12 head `06438a6` and base `Further-epxloration-Dec-2`).
- At audit start (`86f2088`), the remediation branch was based on `4a97246` and still carried the generated binary; `git diff --stat 06438a6..HEAD -- app/verify/screenshots` showed `pastor-care.png 232869 -> 234984`. At 17:34:07 merge `bb1648f` brought `b53c580` in; current HEAD now shows **empty** diff vs `06438a6` and vs `Further-epxloration-Dec-2` for screenshots (`git diff --stat` output empty), and `git status --short` is clean. FIX-03 restoration is therefore verified at current HEAD, with the caveat in L2.

### File-boundary / plan consistency observations

- PR-01 (`9dadbb7`) also changes `app/vitest.config.ts` (`include: ["src/**/*.test.{ts,tsx}"]`) outside the plan's "touches only `app/src/components/survey/**` and its message keys" rule (needed to run the `.tsx` test).
- Migration timestamps do not follow the program rule's `2026121801..09 / 10 / 11 / 12` mapping: actual files are `20261218010000`, `20261218010100`, `20261218030000`, `20261218040000`, `20261218041000`, `20261218050000` (8 total with the two original migrations). PR-11/PR-12 add no migrations. PR-13's own Files/Verify text expects `20261218050000_pilot_leader_surveys.sql` and "all eight migrations", so the plan itself is internally inconsistent. FIX-04 docs/tests encode the actual eight-migration ledger consistently.
- Several PR diffs touch files not enumerated under their **Files** blocks but required by their **Build/Verify** text (`PR-02` `engine/results.ts`/tests, `PR-06` `care/repo.ts`, `PR-08` types/demo/service/e2e/messages, `PR-10`/`PR-12` `data/types.ts`, `PR-13` `.env.example`/`package.json`/preflight test which conflict with program rule line 51). Not a runtime issue; see L1.

## Findings (ranked)

### Critical

**C1 — Hosted staging verification has never been executed (environment / credential blocker).**
- **Affected:** FIX-04, PR-05..PR-13 live/hosted gates, remediation verification summary bullets 2 and 7; SQL assertions `app/supabase/tests/care_hub.sql`, `npm run verify:rls`, `npm run pilot:preflight` hosted, `npm run pilot:provision` real run, hosted Playwright specs, staging logs under `app/docs/pilot/media/`.
- **Evidence:** All three `STAGING_*` variables are unset. `npm run pilot:staging-check` exits 1 naming all three; `npm run verify:rls` exits 1 (`FAIL env: ...`); `/tmp/remediation-e2e.log` skips all 8 `care-hub-hosted.spec.ts` tests; `app/docs/pilot/media/` is empty (no staging logs); Jira comments for CGAI-53..CGAI-61 state hosted lanes/migration/RLS/provisioning blocked on unset `STAGING_SUPABASE_*`. `care_hub.sql` (assertions for RPC insert, inactive/unknown token rejection, crisis-prayer hiding, anon denial, cross-church pastor read, leader redaction) exists but has never run against a database.
- **Category:** Environment/credential blocker (not proven to be a code defect; SQL itself is unexecuted).
- **Owner / fix:** Operator must provide a scratch staging Supabase project + `STAGING_SUPABASE_URL`, `STAGING_SUPABASE_ANON_KEY`, `STAGING_SUPABASE_SERVICE_ROLE_KEY`; FIX-04 owner runs the documented sequence and commits/links logs; stack remains merge-blocked for PR-05..PR-13 until then.

**C2 — Hosted Playwright harness cannot exercise the staging app even when credentials exist (code defect).**
- **Affected:** `app/e2e/care-hub-hosted.spec.ts` browser tests (member care link/prayer, leader consent/group care, pastor scorecard/export), `app/playwright.config.ts`, FIX-04 hosted lane.
- **Evidence:** `app/playwright.config.ts` `webServer` always runs `npm run build && npx next start -p <PORT>` with `reuseExistingServer: false` and hard-set `NEXT_PUBLIC_SUPABASE_URL: ""`, `NEXT_PUBLIC_SUPABASE_ANON_KEY: ""`, `SUPABASE_SERVICE_ROLE_KEY: ""`. The app's Supabase server/admin clients read `NEXT_PUBLIC_SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_ANON_KEY` / `SUPABASE_SERVICE_ROLE_KEY` (`src/lib/supabase/server.ts:5-10`, `src/lib/supabase/admin.ts:8-10`), never `STAGING_*`. `docs/pilot/staging-verification.md` says to unset those vars, export `STAGING_*`, and "Run the hosted Playwright spec with the staging app running and `E2E_HOSTED=1`, `E2E_CARE_TOKEN=...` plus the `STAGING_*` variables set". Under that sequence Playwright builds/starts a **demo-mode** server on port 3100; the browser tests would hit the demo store/Repo (and `/care/<staging token>` would not exist), while only the direct Supabase admin/anon tests and the `verify:rls` subprocess use staging.
- **Category:** Code defect in verification harness.
- **Owner / fix:** FIX-04 owner. Add a hosted Playwright config/profile (or conditional webServer env) that maps `STAGING_*` to `NEXT_PUBLIC_SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_ANON_KEY` / `SUPABASE_SERVICE_ROLE_KEY` only for the staging build/server (and never when `NEXT_PUBLIC_*` points at production), or points Playwright at an already-running staging app with `reuseExistingServer`/`webServer` disabled; document the exact command.

### High

**H1 — `pilot:preflight` ignores `STAGING_*` and false-passes in demo mode under the documented staging sequence (code defect).**
- **Affected:** `app/scripts/pilot-preflight.ts`, `docs/pilot/staging-verification.md` step 6, `docs/pilot/onboarding.md` steps 1-2, FIX-04 verification ("with staging credentials ... `npm run pilot:preflight` ... pass").
- **Evidence:** `pilot-preflight.ts:19-23` builds `env` only from `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`. `staging-verification.md` step 1 instructs `unset NEXT_PUBLIC_SUPABASE_URL NEXT_PUBLIC_SUPABASE_ANON_KEY SUPABASE_SERVICE_ROLE_KEY` and `export STAGING_SUPABASE_*`; step 6 runs `npm run pilot:preflight`. `isDemoMode()` in `src/lib/pilot/preflight.ts:41-49` returns true when all three app env vars are empty, so `runPreflight` returns only `{ id: "demo_mode", ok: true, warning: true }` and `pilot-preflight.ts:24-28` exits 0. Reproduced with dummy `STAGING_*` and no app env: `PASS (warning) demo_mode: Demo mode: Supabase env is absent; hosted pilot checks skipped.` exit 0 — zero migration/catalog/church/care-link/leader-survey assertions ran. `onboarding.md` step 2 says "Run `npm run pilot:preflight` against staging; every migration line passes", which cannot happen with the documented staging export.
- **Category:** Code defect (verification check produces false green on staging).
- **Owner / fix:** PR-13/FIX-04 owner. Accept `STAGING_SUPABASE_URL` / `STAGING_SUPABASE_ANON_KEY` / `STAGING_SUPABASE_SERVICE_ROLE_KEY` as fallback (or map them explicitly when run against staging), fail loudly when `STAGING_*` are set but app env is empty, and add a test for staging-mode preflight. Keep demo-mode warning only when neither staging nor app env is present.

**H2 — Review/verification media directory is empty; no screenshots or videos exist for any PR or FIX.**
- **Affected:** PR-01..PR-13 review gates (`app/docs/pilot/media/pr-XX-review-*.png`, `pr-XX-review.mp4`); FIX-01 (`fix-01-*.png`), FIX-02 (`fix-02-member-checkboxes.png`, `fix-02-survey-checkbox.png`), FIX-04 (staging logs under media), remediation summary bullet "Every affected PR has before/after screenshots and a short review video under `app/docs/pilot/media/`".
- **Evidence:** `app/docs/pilot/media/` contains 0 files (`ls -la` shows only `.`/`..`; directory untracked/empty); `git ls-files app/docs` contains only 6 markdown docs; no `*.png`/`*.mp4`/`*.webm` other than pre-existing `app/verify/screenshots/` (4 tracked screenshots from the earlier care-hub docs commit). Jira comments describe evidence narratively but link no media; PRs are marked code-ready/in-review without the operator review media the plan requires.
- **Category:** Missing evidence / review gate.
- **Owner / fix:** PR/FIX owners and orchestrator. Capture PII-free before/after screenshots and short videos for the affected UI changes (demo mode is sufficient for FIX-01/02; staging logs once C1 is unblocked), store under `app/docs/pilot/media/`, and reference them in PR/Jira; otherwise record an explicit operator deferral (none exists).

**H3 — Live and performance receipts for PR-01..PR-13 are missing from the worktree; only narrative Jira claims exist.**
- **Affected:** Every PR's "Verify, live" and "Verify, perf" boxes; program rule "A PR is verified only when its unit, live, and perf boxes are all checked"; FIX-05 verification summary.
- **Evidence:** `git ls-files` contains no perf/benchmark/live log, script, or receipt file; `app/docs/pilot/media/` is empty. Jira comments (17:11+0800) claim results without attachments: PR-01 "Live lanes 9 of 10 passed. Blocker: lane 7 quiet support block ... below the fold at 390 px ... Perf median 55 ms head vs 55 ms trunk"; PR-02 "All 10 live lanes passed. Perf median 28 ms vs 27 ms trunk (+3.7%), payload 106,654 B vs 108,291 B"; PR-03 "All 10 live lanes passed. Perf median 0.0095 ms vs 0.006 ms trunk; max 2.08 ms"; PR-04 "Live lanes passed ... Perf median 1.13 ms vs 1.08 ms trunk"; PR-08/10/11/12 claim demo live checks; PR-05..PR-07, PR-09, PR-13 hosted live/perf blocked. PR-01's lane 7 failure is the known defect FIX-01 addresses, but the other 9 lane artifacts and perf logs are not stored anywhere auditable. Only unit tests are reproducible locally (18 files / 114 tests pass).
- **Category:** Missing evidence (some live lanes are locally runnable in demo mode; hosted lanes remain blocked by C1).
- **Owner / fix:** PR/FIX owners. Re-run or publish the demo live lanes and perf probes with saved outputs/screenshots under `app/docs/pilot/media/` or a linked decision trail, and record hosted perf/live as blocked until C1.

**H4 — `wat` is not installed, so all web-agent-testers persona work and FIX-02 size checks are missing (environment blocker).**
- **Affected:** FIX-01 build/verify (`wat start http://localhost:3100/care/demo-care --as tom`, `wat look`, persistent `web-agent-testers/` trace/test/screenshots; persona `tom` at 320×568), FIX-02 build ("Re-run `wat` size checks on `/care/demo-care`"), FIX-04/FIX-05 verification (personas `nadia`, `tom`, `arjun`, `ines` on demo and staging; `web-agent-testers/REPORT.md`; compiled Playwright tests replayed cleanly).
- **Evidence:** `command -v wat` returns not installed; no `web-agent-testers` directory or `REPORT.md` in worktree (`find`/`git ls-files` empty); `app/docs/pilot/media/` empty. The demo Playwright specs cover the narrow mobile/checkbox assertions (`member-care-mobile.spec.ts`, `checkbox-targets.spec.ts`) and pass per `/tmp/remediation-e2e.log`, but the persona traces/tests/4-persona report are absent, and staging persona runs are also blocked by C1.
- **Category:** Environment/tooling blocker.
- **Owner / fix:** Operator/environment owner installs `wat` (or approved control-UI runner); FIX-01/02/04/05 owners run the persona matrix and save `web-agent-testers/REPORT.md` + traces; record deferral if unavailable.

### Medium

**M1 — Jira sync comments are pre-remediation and stale; final evidence updates and exact missing-variable records are incomplete.**
- **Affected:** FIX-03 ("Update CGAI-49 to CGAI-61 after fix PRs merge or after workflow change"; "Jira comment and label updates are visible on all thirteen issues"), FIX-04 ("record exact missing variables on CGAI-53 to CGAI-61"), FIX-05 ("Update CGAI-49 to CGAI-61 with final status comments, PR links, verification evidence"; "Every Jira issue has an In Progress + `in-review` or native In Review status and a final evidence comment").
- **Evidence:** Jira search shows all 13 issues CGAI-49..CGAI-61 in status `In Progress` with `in-review` label, `updated` 17:12+0800, one comment each created 17:11+0800 (before remediation commits at 17:28 and before `b53c580` at 17:26). Comments contain PR #2..#14 links and pre-remediation results; none mention FIX-01..FIX-04, new Playwright specs, `pilot:staging-check`, or the staging harness. CGAI-61's comment lists commit `4a97246` and modified `app/verify/screenshots/pastor-care.png` — stale after restore `b53c580`/merge `bb1648f`. For exact missing variables, CGAI-53 names all three `STAGING_SUPABASE_*`; CGAI-54..CGAI-61 comments use shorthand `STAGING_SUPABASE_* unset` rather than the three variable names.
- **Category:** Process / bookkeeping gap (Jira itself is reachable and convention doc matches status/label state).
- **Owner / fix:** Orchestrator/Jira sync owner. After remediation verification closes, add final evidence comments to CGAI-49..CGAI-61 (including exact `STAGING_SUPABASE_URL`, `STAGING_SUPABASE_ANON_KEY`, `STAGING_SUPABASE_SERVICE_ROLE_KEY`, test/media links, current SHAs), correct CGAI-61's file list/commit, keep In Progress + `in-review` until merge, and remove label/transition only if native In Review is added.

**M2 — Hosted spec coverage does not match `staging-verification.md` claims, and its extra env vars are undocumented (silent skips).**
- **Affected:** `app/e2e/care-hub-hosted.spec.ts`, `app/docs/pilot/staging-verification.md` §8, FIX-04 build requirement "hosted checks for ... operator allowlist denial and cross-church denial".
- **Evidence:** The "signed-out staff and operator routes are denied" test only checks `/ops/pilot` and `/api/ops/pilot/export` as signed-out; there is no signed-in non-allowlisted operator test (e.g., pastor opening `/ops/pilot`), and no browser-level cross-church denial check (only DB-level via `verify:rls` subprocess). `staging-verification.md` claims the spec covers "Operator allowlist denial (`/ops/pilot` returns not found for signed-out and non-allowlisted users) and cross-church denial". The spec also requires `E2E_STAFF_PASSWORD`, `E2E_LEADER_EMAIL`, `E2E_PASTOR_EMAIL`, `E2E_GROUP_ID`; leader/pastor tests call `test.skip(!leaderEmail || !staffPassword || !groupId, ...)` / `test.skip(!pastorEmail || !staffPassword, ...)`, and the doc mentions only `E2E_HOSTED` and `E2E_CARE_TOKEN`. An operator following the doc would get those tests silently skipped while the Playwright run still reports green. (The doc also doesn't explain where `E2E_CARE_TOKEN` comes from.)
- **Category:** Code/doc gap in verification harness.
- **Owner / fix:** FIX-04 owner. Add explicit signed-in non-allowlisted operator denial and cross-church route denial checks (or soften the doc claim), document all required E2E variables and how to obtain the care token/staff credentials, and preferably fail rather than silently skip required hosted assertions when `E2E_HOSTED=1`.

**M3 — `verify:rls` falls back to production env vars and performs destructive setup/cleanup without an internal staging guard.**
- **Affected:** `app/scripts/verify-rls.ts`, staging/production isolation risk (plan Appendix C: "Staging and production Supabase share a project... requires `STAGING_` variables for hosted lanes and checks the project ref before any lane runs").
- **Evidence:** `verify-rls.ts:4-6`: `const url = process.env.STAGING_SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL;` and same fallback for anon/service keys. The script creates auth users, two churches, groups, care links and evidence rows, then deletes the churches/users in `finally` (lines 32-116). If an operator runs `npm run verify:rls` in a shell with production `NEXT_PUBLIC_SUPABASE_URL`/`SUPABASE_SERVICE_ROLE_KEY` and no `STAGING_*`, it targets production. `pilot:staging-check` catches this only if run separately; it is not invoked by `verify:rls` (and `provision-church.ts` has the same fallback for a real run, though production provisioning may be intended via flags/docs).
- **Category:** Ops safety code defect.
- **Owner / fix:** PR-07/FIX-04 owner. Require `STAGING_SUPABASE_*` explicitly in `verify-rls.ts` (refuse when only `NEXT_PUBLIC_*`/`SUPABASE_SERVICE_ROLE_KEY` are set), or invoke the same guard checks before any write; document the staging-only requirement.

**M4 — Staging/onboarding runbook gaps: ignored `--dry-run`, missing `NEXT_PUBLIC_SITE_URL`, no sample config, conflicting app-run instructions.**
- **Affected:** `docs/pilot/onboarding.md` step 1, `docs/pilot/staging-verification.md` §1/§7/§8, `scripts/pilot-preflight.ts`, `scripts/provision-church.ts`, C2.
- **Evidence:** (a) `onboarding.md:7` says `npm run pilot:preflight -- --dry-run`; `pilot-preflight.ts` parses no argv (unknown flags ignored, no dry-run mode), so the flag is a no-op. (b) `staging-verification.md` §1 exports only `STAGING_SUPABASE_*` and unsets production vars; §7 runs `npm run pilot:provision -- --config pilot.json`, but `provision-church.ts:15` uses `NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"` for printed care URLs and invite redirects. Without setting `NEXT_PUBLIC_SITE_URL`, staging provisioning prints `http://localhost:3000/care/...` links and localhost magic-link redirects. (c) No `pilot.json` example or schema is documented anywhere (`find` shows none; parser expects `churches[]` with `pilotKey`/`pastorEmail`/`groups` etc.). (d) §8 says run hosted Playwright "with the staging app running", conflicting with `playwright.config.ts` (see C2) and not stating that the app must be built with `NEXT_PUBLIC_SUPABASE_*` pointing at staging (and `PILOT_OPERATOR_EMAILS` for operator tests).
- **Category:** Doc/script ergonomics and correctness gaps.
- **Owner / fix:** PR-13/FIX-04 owner. Either implement `--dry-run` on preflight or remove it from docs; add `NEXT_PUBLIC_SITE_URL` (and `PILOT_OPERATOR_EMAILS`) to the staging export section; add an example `pilot.json`/schema; align §8 with a working hosted app/Playwright procedure.

**M5 — FIX-05 deliverables and final gates are not yet present (in-progress at audit time).**
- **Affected:** FIX-05 Files/Build/Verification; remediation verification summary bullets 6-8.
- **Evidence:** `app/docs/pilot/quality-benchmark.md` does not exist; `app/docs/pilot/reviews/` was absent before this report (only this verification-ops report is being written; the other three critic reports are not present); no benchmark scores or Planning Center comparison; no operator deferral records for medium findings; zero-critical/high gate cannot be claimed (this report itself has 2 critical / 4 high); `web-agent-testers/REPORT.md` absent (H4); Jira final updates absent (M1). This is expected mid-fan-out but must be closed before any "FIX-05 verified" claim.
- **Category:** Pending work / missing evidence.
- **Owner / fix:** FIX-05 orchestrator. Collect all four critic reports, fix criticals/highs, record operator deferrals for unresolved mediums, write `quality-benchmark.md`, re-run affected Playwright/persona checks, and post final Jira comments.

### Low

**L1 — Plan-boundary and migration-numbering deviations / internal plan contradictions.**
- **Affected:** Plan "Hold the file boundaries" and per-PR Files sections; PR-01..PR-13.
- **Evidence:** PR-01 adds `app/vitest.config.ts`; migration filenames use `20261218010000`, `20261218010100`, `20261218030000`, `20261218040000`, `20261218041000`, `20261218050000` rather than the stated `2026121801..09 / 10 / 11 / 12` ownership (PR-09 uses `041000`, PR-10 uses `050000`, PR-11/12 add none); several PRs touch types/demo/e2e/messages files beyond their Files lists though required by Build text; program rule line 51 for PR-13 conflicts with PR-13 Files. Remediation commits `45cc74d`, `86f2088` match their FIX file lists exactly; `dbf615d` matches FIX-03 intent (restore on PR-13 branch).
- **Category:** Documentation/plan hygiene.
- **Owner / fix:** Plan maintainers/PR owners. Align plan text with the eight-migration ledger or rename migrations before landing; note accepted boundary additions in PR bodies.

**L2 — FIX-03's literal `git show pilot/pr-13-preflight-docs --stat` check is misleading; restoration now verified at HEAD.**
- **Affected:** `Plan/continue-transient-babbage.md` FIX-03 Verification bullet 2.
- **Evidence:** `git show --stat pilot/pr-13-preflight-docs` displays `b53c580 chore(pilot): restore generated pastor-care screenshot` and lists `app/verify/screenshots/pastor-care.png | Bin 234984 -> 232869 bytes`, so the literal check "no longer lists `app/verify/screenshots/pastor-care.png`" fails even though the restore commit is what makes the PR-13 diff (`06438a6..b53c580`) clean. At audit start HEAD `86f2088` still carried the generated blob; merge `bb1648f` during the audit restored `b529fc`, and current `git diff --stat 06438a6..HEAD -- app/verify/screenshots` and vs `Further-epxloration-Dec-2` are empty.
- **Category:** Verification wording / transient branch state (resolved on HEAD).
- **Owner / fix:** Plan owner: change the check to `git diff --stat <PR-12 head>..pilot/pr-13-preflight-docs -- app/verify/screenshots` (empty). Keep `b53c580`/`bb1648f` in the stack.

**L3 — E2E receipt provenance caveat.**
- **Affected:** `/tmp/remediation-e2e.log` used for FIX-01/02/03 e2e verification.
- **Evidence:** Log mtime 17:27:36 predates the commit timestamps of `45cc74d`/`dbf615d`/`86f2088` (17:28:37) and lives in `/tmp`, not the worktree; it includes the new specs, so it reflects the then-working tree. It reports 7 passed / 8 skipped (hosted). No full build log/exit code line is in the log beyond the webServer build notices and passing test list. We did not re-run e2e per instruction.
- **Category:** Receipt provenance.
- **Owner / fix:** FIX-04/05 owner: preserve a final post-commit e2e log (e.g. under media/decision trail) if required for FIX-03/05 audit trail.

**L4 — README has stale hosted-care limitations and omits links to the new staging/Jira docs.**
- **Affected:** `app/README.md` lines 95 and 151 ("A future Supabase migration can add `CareRepo`; no migration is included in this prototype." / "The care hub is demo-mode only. `SupabaseRepo` does not implement `CareRepo`; hosted Supabase mode shows an unavailable notice ..."), and pilot doc links (only onboarding, runbook, scorecard, care-hub-schema listed; `staging-verification.md` and `jira-sync.md` not linked).
- **Evidence:** `grep` of README after PR-05/06/13 still contains those statements, contradicting `SupabaseCareRepo` and the care hub migrations; README pilot section lists four docs and scripts but not the FIX-03/04 docs.
- **Category:** Documentation accuracy.
- **Owner / fix:** PR-13/FIX-04/05 doc owner: remove/replace stale limitations and add links to `staging-verification.md` and `jira-sync.md`.

## Unchecked boxes / gate status

### Remediation plan (FIX-01..FIX-05 + verification summary)

| Item | Status | Notes |
|---|---|---|
| FIX-01 UI changes + `member-care-mobile.spec.ts` | Implemented; e2e test pass per `/tmp/remediation-e2e.log` | Code spot-checks pass (single LanguageToggle, reordered member care, support visible first in spec). |
| FIX-01 `wat` persona `tom` run + trace/test/screenshots folder | **Not done** (H4, env blocker) | `wat` not installed; no `web-agent-testers/`. |
| FIX-01 before/after `fix-01-*.png` | **Not done** (H2) | `app/docs/pilot/media/` empty. |
| FIX-02 Checkbox component + replacements + `checkbox-targets.spec.ts` | Implemented; e2e test pass per log | Only `Checkbox` contains raw `type="checkbox"`; 24×24 `size-6`; consent-disabled assertion present. |
| FIX-02 `wat` size checks + `fix-02-*.png` | **Not done** (H2/H4) | No `wat`, no media. |
| FIX-03 `care-hub.spec.ts` tmp screenshot dir; `jira-sync.md` | Done (`dbf615d`); git clean | `season-privacy.spec.ts` has no screenshot writes, so no edit needed. |
| FIX-03 restore `pastor-care.png` on PR-13 branch | Done (`b53c580`; merged into HEAD via `bb1648f` during audit) | At audit start `86f2088` still had generated blob; current HEAD clean vs PR-12/base. |
| FIX-03 remove generated binary from PR-13 diff | Done on PR-13 branch (`06438a6..b53c580` empty for screenshot) | Literal `git show` wording fails (L2). |
| FIX-03 Jira updates after merge/workflow change | **Not done** (M1) | Comments pre-remediation; convention doc exists. |
| FIX-03 e2e passes + `git status` clean | Pass per log / verified clean | Caveat L3 (log pre-commit, in `/tmp`). |
| FIX-04 `check-staging-env.ts` + script; no-value/no-secret behavior | Done; verified exit 1 + guards with dummy values | Does not print values. |
| FIX-04 `staging-verification.md` | Present but flawed sequence (H1, M2, M4) | Preflight false-green; undocumented E2E vars; missing `NEXT_PUBLIC_SITE_URL`; no sample config. |
| FIX-04 extended hosted spec / skip guard | Partially done (M2; C2 harness) | 8 tests skipped; non-allowlisted operator + browser cross-church checks missing; harness cannot run staging app. |
| FIX-04 run sequence with creds + media logs | **Not done** (C1, C2, H1) | No credentials; logs absent; harness/preflight defects block pass even with creds. |
| FIX-04 no-cred `pilot:staging-check` verification | Pass (independently verified) | Exit 1 names all three; no secret printed. |
| FIX-04 with-creds verification (staging-check, SQL, verify:rls, preflight, hosted Playwright) | **Not done** (C1/C2/H1) | Blocked. |
| FIX-04 web-agent-testers personas `nadia`, `tom`, `arjun`, `ines` | **Not done** (H4/C1) | `wat` absent; no reports. |
| FIX-05 `quality-benchmark.md` + four critic reports | **Pending** (M5) | Only this report being added; other reports and benchmark absent. |
| FIX-05 zero critical/high findings; mediums fixed/deferred | **Not met** (M5) | 2 critical + 4 high open at audit time. |
| FIX-05 `web-agent-testers/REPORT.md` + persona replay | **Not done** (H4) | — |
| FIX-05 Jira final evidence comments | **Not done** (M1) | — |
| Summary: `npm test && typecheck && lint && build && e2e` pass | test/typecheck/lint verified pass; build/e2e evidenced by log (7 pass/8 skip) | `npm run build` not run separately per instruction; e2e webServer ran build. |
| Summary: staging-check with creds + hosted RLS/SQL/provision/preflight | **Not met** (C1/C2/H1) | Blocked/defective. |
| Summary: demo mobile/checkbox/language conditions; accessible names on all routes | Partially evidenced by demo Playwright specs; no screenshots/persona/accessibility audit | Checkbox and mobile specs passed; `wat`/persona and media missing; no evidence for every control on `/pastor/scorecard`, `/ops/pilot` etc. |
| Summary: media for every affected PR | **Not met** (H2) | Directory empty. |
| Summary: clean git status; PR-13 diff no generated binary | Pass at current HEAD `bb1648f` | Clean; screenshot restored; literal wording caveat L2. |
| Summary: benchmark report zero critical/high | **Not met** (M5) | — |
| Summary: Jira CGAI-49..61 final state | **Not met** (M1) | Pre-remediation comments only. |

### PR verification/review gates (summary)

| PR range | Unit evidence | Live / perf evidence | Review media | Staging/hosted |
|---|---|---|---|---|
| PR-01..PR-04 | Present; tests pass in 114-test suite | Only Jira narrative claims (PR-01 9/10 lanes with lane-7 fail; PR-02/03/04 "all 10"; perf medians); no artifacts/scripts | Missing (H2) | Hosted not applicable to demo PRs; PR-01 lane-7 failure covered by FIX-01 |
| PR-05..PR-09 | Present (`supabase-repo-parity`, `guards`, `consent`, `provisioning` tests in suite) | None; hosted blocked | Missing (H2) | **Not executed** (C1); Jira comments record blockers |
| PR-10..PR-13 | Present (`survey`, `scorecard`, `operator`, `preflight` tests in suite) | Demo live claims in Jira for PR-10/11/12; hosted/perf blocked; PR-13 preflight demo checked independently | Missing (H2) | **Not executed** (C1); PR-13 branch restore clean |

## Positive checks (verified good)

- FIX-01/02 code changes are in place and match the planned behavior at the source level; `45cc74d` file boundary exact; `86f2088` file boundary exact.
- Unit tests: 18 files / 114 tests pass; typecheck and lint exit 0.
- `pilot:staging-check`: exit 1 with all three missing `STAGING_*` named; never prints values (confirmed with dummy values); rejects production service key and equal staging/production URLs.
- `pilot:preflight` demo mode exits 0 with the expected demo-mode warning; `verify:rls` without credentials exits 1 with a clear missing-env line.
- SQL assertion file `app/supabase/tests/care_hub.sql` contains assertions for RPC insert + consent version, inactive/unknown token rejection, crisis prayer hidden from board, anon denial, cross-church pastor read zero rows, and leader redaction (not yet executed).
- Docs `onboarding.md`, `runbook.md`, `scorecard.md`, `care-hub-schema.md`, `jira-sync.md` exist; scorecard thresholds (`contact48h: 1`, `leaderCheckinRate: 0.8`, `prayerActivityRate: 0.8`, `matchedSurveyRate: 0.8`) match `scorecard.md`; migration list matches the eight actual files.
- Jira convention document matches observed state: all 13 issues In Progress + `in-review` label, one summary comment each; no issue wrongly marked Done.
- Current HEAD `bb1648f` has clean `git status` and restored `pastor-care.png` matching PR-12/Further.

## Environment vs code-defect classification

- **Environment/credential blockers:** C1 (missing `STAGING_*`), H4 (`wat` not installed), and the staging-persona subset of H4; hosted live/perf evidence in H3. These require operator action/tooling, not code fixes, though the branch must stay blocked.
- **Code/configuration defects in verification harness:** C2 (Playwright webServer blanks Supabase env / demo-only for hosted spec), H1 (`pilot:preflight` ignores `STAGING_*` and false-passes), M2 (missing/undocumented hosted assertions and env vars), M3 (`verify:rls` production fallback), M4 runbook/CLI mismatches.
- **Evidence/process gaps:** H2 (empty media dir), H3 (live/perf artifacts), M1 (Jira stale), M5 (FIX-05 pending), L1-L4.
