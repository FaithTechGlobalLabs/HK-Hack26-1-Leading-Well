# Remediation plan: adversarial review findings (branch `dec26-new`)

## Context

The four-adversary review of `dec26-new` (merge base `main` `dc7dfaa` through the working tree) confirmed eight defects or verification gaps, plus one stray-tooling concern. Baseline gates are already green (`npm test` 170/170, typecheck, lint, build, e2e 33 passed / 9 hosted skipped, PII baseline, OpenSpec 16 specs valid), so these are behavioral, accessibility, and coverage gaps rather than existing test failures.

The goal is to fix every verified finding on the branch without weakening any privacy, determinism, runtime-parity, i18n, or dependency invariant, and to leave each fix covered by a regression test plus OpenSpec deltas and web-agent-testers evidence.

Confirmed decisions from the user:

1. **48-hour scorecard**: count the earliest valid contact time at or after the flag among follow-up creation, `contactedAt`, `completedAt`, and `statusHistory` contact entries.
2. **Privacy fix scope**: all pastor read paths (`getPastorCareOverview`, `getPastorGroupCare`, `getHubPageData`).
3. **Cleanup / QA**: delete the stray root Playwright scaffold and add web-agent-testers coverage for the Phase 1 follow-up lifecycle and Phase 2 weekly action list.

## Constraints

- Work in `app/` for all npm scripts. No new runtime dependencies; `app/package.json` and `app/package-lock.json` stay unchanged.
- No database schema, migration, RLS, or RPC changes. `20261220000000_care_hub_contacted_status.sql` stays unapplied.
- All visibility decisions remain in `app/src/lib/care/privacy.ts` (`projectForViewer`, `visibleTimeline`); pages and components never filter evidence.
- Do not change `app/src/lib/care/engine.ts` thresholds, signals, or severity logic; do not relax existing tests or assertions.
- Preserve every existing `data-testid`. New controls get new `data-testid` values.
- Message keys go into both `app/messages/en.json` and `app/messages/zh-Hant.json` with identical trees (English mirrored into `zh-Hant.json`); run `src/__tests__/copy.test.ts` and `messages.test.ts`.
- `.planning/` is historical input and is not edited.
- Playwright uses bundled Chromium on this machine: always `E2E_BROWSER_CHANNEL=""`. Hosted Supabase e2e stays skipped without staging credentials.
- Behavior changes go through one OpenSpec change with delta specs, then get archived into `openspec/specs/` after verification.

## Work plan

### 0. OpenSpec change and repository hygiene (blocking first)

**OpenSpec change** — create `review-remediation` with `openspec new change` and author proposal, delta specs, design, and tasks (validate `--strict` before coding). Delta outline:

- `pastor-care` (MODIFIED): analysis, trend, hub `openFollowUps`, and linked-record counts derive from privacy-projected evidence for pastor viewers, matching Supabase `evidence_for_pastor`.
- `pastor-attention-queue` (MODIFIED): group entries and follow-up entries use projected analysis/evidence; unshared follow-ups never affect severity, reason, rank, or hub stats.
- `pilot-consent-and-scorecard` (MODIFIED): first contact includes `contacted` contact time (`contactedAt`/trail) and earliest of follow-up creation, contact, or completion.
- `weekly-digest-copy` (MODIFIED): scenarios for clipboard access throwing (getter raises) falling through to fallback/failure UI, and for fallback cleanup/focus behavior.
- `follow-up-lifecycle` (ADDED): status change keeps keyboard focus and announces the new status and actor through a live region; all three follow-up surfaces keep existing test ids.
- `bilingual-ui`: existing requirement and "Missing source key is detected" scenario already cover object-form translator bindings; no spec text change expected.

**Remove stray root scaffold** (untracked files from `npm init playwright`):

- Delete `package.json`, `package-lock.json`, `playwright.config.ts`, `tests/example.spec.ts` (and empty `tests/`), `.github/workflows/playwright.yml` (and empty `.github/`), and root `.gitignore`.
- Keep `app/package.json`, `app/playwright.config.ts`, `app/.gitignore`, and the whole `web-agent-testers/` directory.
- Remove the root `node_modules` only if nothing else needs it. Before removing it, make the web-agent-testers replay command resolve `@playwright/test` from `app/node_modules` (for example `NODE_PATH="$PWD/app/node_modules" BASE_URL=... npx --prefix app playwright test -c web-agent-testers/playwright.config.ts`, or the equivalent from `app/` with `-c ../web-agent-testers/playwright.config.ts`); verify it runs and update the replay note in `web-agent-testers/REPORT.md`.
- Verify: `npm run build` from `app/` no longer prints the multiple-lockfiles / inferred-workspace-root warning, and `git status --short` no longer lists the six root paths.

### 1. Close projected-evidence parity in analysis read paths (Finding 1)

**Files:** `app/src/lib/care/service.ts`

- In `getPastorCareOverview` (`service.ts` ~790-840): for each group create the pastor `CareViewer` and compute `timeline = visibleTimeline(viewer, evidence)` first. Feed `timeline.map((p) => p.evidence)` into `analyzeCare` and `deriveLeaderName`; derive `prayers`, `supportRequests`, `followUps` from the same timeline (already done). Compute `hub.linkedRecords` from the projected totals rather than `churchEvidence.length`. Queue inputs then use the projected `analysis`, so unshared follow-ups cannot change group severity, reason, or rank.
- In `getPastorGroupCare` (~854-875): compute `timeline` first and use projected evidence for `analyzeCare`, `weeklyPulse`, and `deriveLeaderName`. Keep `timeline` in the returned data.
- In `getHubPageData` (~878-906): derive `stats.openFollowUps` by counting projected `timeline` entries with `kind === "follow_up"` and status `open`/`contacted` (not raw `evidence`). `linkedRecords` already uses `timeline.length`.
- **Same-root-cause audit (recommended companion):** `getLeaderGroupCare` (~718, 757) and `getLeaderGroupSnapshots` (~781-784) have the same raw-input divergence against Supabase's `evidence_for_leader` predicate (`app/supabase/migrations/20261218010100_care_hub_rls.sql:146-177` filters unshared member check-ins and other leaders' check-ins). Apply the same projected-evidence input there and keep digest building from `visibleTimeline`. If any leader test pins old severity, update the expectation only where the projected behavior is the correct privacy behavior; never relax the projection itself.

**Tests:** add `app/src/lib/care/__tests__/pastor-projection.test.ts` (follow the style of `triage.test.ts` and the fixtures in `__tests__/fixtures.ts`):

- Seed a demo group with an unshared past-due follow-up (`shareWithPastor: false`). Assert `getPastorCareOverview` queue group entry is `ok`/`steady` with no `overdue_follow_ups`, no follow-up entry, and `getPastorGroupCare` analysis/trend ignore the row, and `getHubPageData` `openFollowUps`/`linkedRecords` match projected counts.
- Wrap the same demo repo in a hosted-style proxy whose `listChurchEvidence` applies the `evidence_for_pastor` predicate (filters unshared follow-ups, as the adversary probe did) and assert identical overview/queue/group/hub output across both shapes.
- Mirror the test for the leader scope (unshared member check-in filtered by `evidence_for_leader`) if the companion fix lands.
- Extend `app/src/lib/care/__tests__/supabase-repo-parity.test.ts` only if a repository-level contract is needed; the defect is in the service layer's analysis input.

**Verify:** `npx vitest run src/lib/care/__tests__/pastor-projection.test.ts`, then `npm test`; `npm run typecheck`, `npm run lint`.

### 2. Make `CopyButton` failure-safe, leak-free, and focus-stable (Findings 2 and 3)

**File:** `app/src/components/copy-button.tsx`

- Move the clipboard property read inside the `try` (`copyText`): access `navigator.clipboard` and `writeText` inside a single try/catch so a throwing getter (`SecurityError` in restricted/embedded contexts) falls through to `copyWithTextarea` instead of rejecting the handler.
- Rewrite `copyWithTextarea` with `try / finally`: create the temporary textarea with `readonly`, `aria-hidden="true"`, `tabIndex={-1}`, append, focus/select, call `document.execCommand("copy")`, and remove it in `finally` so a throwing `execCommand` cannot leak it. Restore focus to the copy button (via a `buttonRef` on the `Button`) after the temporary element is removed when it had taken focus.
- Add a `textareaRef` and, when `state === "failed"`, focus and select the single readonly fallback textarea (`data-testid="${testId}-fallback"`) in an effect so keyboard users land directly on the selectable text. Repeated attempts must keep exactly one visible fallback textarea and no hidden leftovers.
- Keep the `role="status"` / `aria-live="polite"` region and existing button label behavior, including `copiedLabel`, `failedLabel`, and `textareaLabel` props for all existing call sites (`leader/care/[groupId]`, `leader/seasons/[id]`, `leader`).

**Tests:** extend `app/e2e/weekly-digest.spec.ts`:

- Clipboard getter throws `SecurityError` and `execCommand` returns false: fallback textarea appears, failure status text is shown, `pageerror` count is zero.
- Clipboard getter throws and `execCommand` succeeds: button/status show "Copied", no fallback textarea.
- `execCommand` throws: exactly one fallback textarea remains (count stays 1 after a second click), focus is on the fallback textarea with its value selected, no page errors.
- Keyboard path: focus the copy button and press Enter. On fallback success focus stays on the copy button; on failure focus moves to the fallback textarea.
- Keep the existing success, zh-Hant English-content, and clipboard-rejection cases passing; adjust the existing failure test to assert the new focus target and textarea count.

**Verify:** `E2E_BROWSER_CHANNEL="" npx playwright test e2e/weekly-digest.spec.ts`; plus unit/typecheck/lint.

### 3. Count `contacted` as first contact in the 48-hour scorecard (Finding 4)

**File:** `app/src/lib/pilot/scorecard.ts` (`contactTime`, ~148-164)

- Collect valid timestamps at or after `flagTime` from: follow-up `createdAt`, `contactedAt` when present, `completedAt` when present, and `statusHistory` entries whose `status` is `"contacted"` or `"done"` (covers legacy/imported rows where a dedicated timestamp is null). Return the minimum valid timestamp; ignore null or unparsable values.
- Keep `open: first == null`, `met48h: first <= flagTime + 48h`, and the existing "at or after the flag" boundary. A contacted-only follow-up now closes the flag at its contact time; a contacted-then-done follow-up is credited at the earlier contact time, not completion.

**Tests:** extend `app/src/lib/pilot/__tests__/scorecard.test.ts`:

- Contacted at 3h (not done): `firstContactAt` is the contact time, `hoursToFirstContact` 3, `met48h` true, `open` false.
- Contacted at 3h then done at 72h: first contact 3h, `met48h` true.
- Contacted at 50h: first contact 50h, `met48h` false, `open` false.
- Contact before the flag then completion after it: completion time is used.
- Legacy follow-up with null `contactedAt` but a `statusHistory` contacted entry after the flag: history timestamp is used.
- Existing creation-time and completion-time tests remain green.

**Verify:** `npx vitest run src/lib/pilot/__tests__/scorecard.test.ts`, then `npm test`.

### 4. Keep focus and announce follow-up status changes (Finding 5)

**Files:** new client component `app/src/components/care/follow-up-status-controls.tsx`, used in:

- `app/src/app/leader/care/[groupId]/page.tsx`
- `app/src/app/pastor/care/[groupId]/page.tsx`
- `app/src/app/pastor/hub/page.tsx`

**Design:**

- Replace the three per-button `ActionButton` blocks for follow-up status transitions with one shared client component that receives the current `FollowUpStatus`, localized status labels/action labels, and the bound server actions for the allowed transitions (leader: `setFollowUpStatusStateAction.bind(null, groupId, id, target)`; pastor group/hub: `setHubFollowUpStatusStateAction.bind(null, id, target)`). Render the same button test ids (`follow-up-mark-contacted-{id}`, `follow-up-mark-done-{id}`, `follow-up-reopen-{id}`) and keep `follow-up-actions-{id}`, `follow-up-status-{id}`, `follow-up-row-{id}`, and `follow-up-trail-{id}` intact.
- The status span keeps its exact current text (existing e2e asserts `toHaveText("Contacted")`). Add a sibling `role="status"` / `aria-live="polite"` element (e.g. `data-testid="follow-up-announce-{id}"`) that announces the new status and, when available, the actor/trail update after a successful transition.
- Because the clicked button unmounts when revalidation replaces the row's action buttons, the shared component stays mounted across the status prop change and, after a successful submit, moves focus to the follow-up row (add `tabIndex={-1}` to the row container) or the status element so keyboard users are not dropped to `<body>`. Use the component's own pending/success state plus a stable element reference; do not rely on the removed button.
- Reuse the existing server actions and `FormActionState` (`{ ok, error }`). Keep error announcements on the existing `role="alert"` path.

**Tests:** extend `app/e2e/follow-up-lifecycle.spec.ts` for all three surfaces (leader group care, pastor group care, pastor hub):

- Focus Mark contacted, press Enter, wait for Contacted: expect `document.activeElement` to be the row/status target (not `BODY`), expect the live region to contain the new status, and expect the trail entry to appear.
- Repeat through done and reopen; verify focus remains on a stable row element and announcements update.

**Verify:** `E2E_BROWSER_CHANNEL="" npx playwright test e2e/follow-up-lifecycle.spec.ts`; typecheck/lint/unit.

### 5. Guard catalog keys used through object-form translators (Finding 6)

**File:** `app/src/__tests__/messages.test.ts`

- Extend the binding matcher in `usedKeys()` to capture both `getTranslations("ns")` / `useTranslations("ns")` and object-form calls such as `getTranslations({ locale: "en", namespace: "leader" })` (any property order, optional `await`). Every literal key passed to `tEn`/`tCareEn`/`tHubEn` in `weekly-digest-copy.tsx` then participates in the missing-key check.
- Factor the source scanning into a small exported helper if needed and add unit coverage inside the test file: a synthetic object-form binding is detected, and a missing literal key used through it fails the check. Verify manually that temporarily removing `leader.weeklySummaryTitle` from both catalogs now makes `messages.test.ts` fail, then restore the catalogs exactly.

**Verify:** `npx vitest run src/__tests__/messages.test.ts`; `npm test`.

### 6. Fix ignored OpenSpec config rules (Finding 7)

**File:** `openspec/config.yaml` (lines ~105 and ~107)

- Quote the two rule scalars containing `": "` (the i18n requirement rule and the design-grounding rule) so YAML reads them as strings; keep the wording intact. Check the rest of the file with `openspec doctor`.

**Verify:** `openspec doctor` prints no "Rules for ... must be an array of strings" warnings; `openspec validate --all --strict` passes.

### 7. web-agent-testers coverage for Phase 1 and Phase 2 UI (Finding 8)

Run after units 1-4 are merged so the runs verify the fixed focus behavior.

- Start a production demo server for the tester on port 3218 with a fresh `DEMO_DATA_FILE`, `MOCK_AI=1`, and empty Supabase/OpenAI env.
- **Phase 1 follow-up lifecycle** (nadia desktop and tom iPhone SE): sign in as leader, open `/leader/care/group-demo`, create a follow-up, move it contacted then done then reopen; check the trail, focus target, 24 px targets, accessible names, contrast and no horizontal overflow; record `targetSize`, `accessibleName`, `textContrast` and focus checks. Save traces/tests such as `nadia-follow-up-lifecycle` and `tom-follow-up-lifecycle-phone`.
- **Phase 2 weekly action list** (nadia and tom): on `/leader`, check the "This week" sections, item rows, group care links, empty state and wrapping at 320 px on the phone persona; save traces/tests such as `nadia-weekly-action-list` and `tom-weekly-action-list-phone`.
- Re-check the existing copy control on the new run if the page changed; keep the existing attention-queue tests.
- Run `wat report`, update `web-agent-testers/REPORT.md` with a dated section listing what was checked, findings, tests, and the replay command (reflecting the root scaffold removal). Replay all generated tests without a model and confirm all pass; note that the running demo store must have leader and pastor staff consent accepted for the state-dependent traces.

### 8. Final verification and archive

From `app/` unless noted:

- `npm test` (expect new formatter/projection/scorecard/messages tests; all existing tests stay green).
- `npm run typecheck`, `npm run lint`, `npm run build` (no workspace-root lockfile warning after scaffold cleanup).
- `E2E_BROWSER_CHANNEL="" npm run e2e` (full suite; hosted tests remain skipped without staging credentials; expect all offline tests passing including the expanded weekly-digest and follow-up-lifecycle specs).
- `node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON verify/pii-scrub.ts --baseline verify/pii-scrub-baseline.json` (no new leaks).
- `openspec validate review-remediation --strict`, then archive the change, `openspec validate --specs --strict`, `openspec list --json` (zero active changes), `openspec doctor` (no warnings).
- Re-run the adversary probe commands against the updated worktree (or use the converted regression tests) and confirm each previously reported output now matches the required behavior: demo vs hosted queue parity, scorecard contacted contact time, copy getter-throw fallback, single fallback textarea with restored focus, follow-up focus/live announcement, messages key detection, config doctor clean.
- Confirm `git diff -- app/package.json app/package-lock.json` is empty, the contacted-status migration is still unapplied, no RLS/RPC files changed, and `web-agent-testers/REPORT.md` records the new runs. Leave changes uncommitted unless the user asks to commit.

## Out of scope

- Full zh-Hant translations (English mirrored remains the milestone rule).
- Hosted Supabase staging runs and applying the drafted contacted-status migration.
- Engine threshold or signal changes, new RPCs/RLS policies, dependency additions, or edits under `.planning/`.
- The user-approved `follow-up-trail-*` calm-surface exemption in `frontend-quality.spec.ts` stays as-is.
