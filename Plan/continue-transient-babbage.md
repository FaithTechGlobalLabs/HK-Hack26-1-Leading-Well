# Leading Well 3-church pilot plan

## Context

Leading Well is a working care hub and care group planner for Hong Kong churches. Three churches will pilot it on one shared Vercel and Supabase deployment with per-church RLS. Leaders and pastors launch in wave one and members join in wave two through the existing zero-login group link and QR code.
This plan keeps every existing feature including the care hub, member link, hub imports, survey, recommendations, session plans, and demo mode. Consent is captured in app only, with no separate signed church agreement. A failed check or a removed feature fails the pilot.
The first four PRs close the safety, privacy, and recommendation defects recorded in `Leading-Well-statecharts.pdf`, because a pilot must not ship a missing helpline or a leaked name. Later PRs persist the care hub in Supabase, harden per-church access, add consent, provision the 3 churches, add the leader before-and-after survey, and build the pilot scorecard for pastor and operator views.
Done means a stack of small PRs with unit, live, and perf evidence, a 3-church onboarding path, weekly scorecard follow-up on every crisis or support flag within 48 hours, weekly leader check-in and prayer activity, and matched leader before-and-after surveys.

## How to read this

One box is one unit of work. Every box names the evidence that checks it. Check a box only when its evidence exists, a file, a log line, a screenshot, a test run, or a SHA. The body is a how-to. The appendices explain and record.

The program runs `~/.claude/skills/poteto-mode/playbooks/autopilot-stack.md`. The operator lands every PR. PR-05, PR-07, PR-08, PR-09, and PR-10 touch schema, auth, env, or consent, so they stop at merge-ready for an explicit operator gate before landing.

Tests alone are not sufficient verification. A PR is verified only when its unit, live, and perf boxes are all checked.

The live control skill is `control-ui` from `cursor-team-kit`. Each live lane drives the real browser surface against the PR head. Demo lanes run with no Supabase or OpenAI environment variables. Hosted lanes use a scratch Supabase staging project with `STAGING_SUPABASE_URL`, `STAGING_SUPABASE_ANON_KEY`, and `STAGING_SUPABASE_SERVICE_ROLE_KEY`, never the pilot production project.

## Program checklist

### Arm the program

- [ ] State the protocol and this plan to the operator, then stop. Start execution only on the operator's explicit go.
- [ ] Read these from trunk at program start. Re-read them at every tick.
  - [ ] `git show origin/main:app/README.md`
  - [ ] `git show origin/main:app/supabase/migrations/20261114000000_init.sql`
  - [ ] `git show origin/main:app/supabase/migrations/20261114010000_lock_submit_rpc.sql`
  - [ ] `git show origin/main:app/src/lib/care/types.ts`
  - [ ] `git show origin/main:app/src/lib/data/supabase.ts`
  - [ ] `~/.claude/skills/poteto-mode/playbooks/autopilot-stack.md`
  - [ ] `~/.claude/skills/poteto-mode/playbooks/opening-a-pr.md`
  - [ ] `~/.claude/skills/swarm/SKILL.md`
- [ ] On the operator's go, arm the audit tick as `/loop 1h` with the tick prompt below. Never leave the cadence to memory.
- [ ] Use this tick prompt, verbatim. "Re-read the execution playbook from trunk. Audit the operation against it and fix drift in this tick. Probe every active lane and judge progress by side effects only. Stand down a stuck lane and dispatch its replacement now. Then post a short status message to the operator in chat only when the audit found a tracked change that no earlier status message reported, such as a PR opened, a code-ready head, a round launched or closed, a verdict, a merge, a stuck agent and the action taken, a blocker added or cleared, or a decision only the operator can make. Name every such change and nothing else. Do not repeat a table, the merged list, or an unchanged blocker. If the audit found none, end the turn with no reply text. Either way, log this tick's row in your decision trail. The row names the items reported, or none."
- [ ] On the operator's hold or stand-down, send every owner a zero-writes order at once.

### Spawn owners

- [ ] Spawn one owner per PR with the full lifecycle the execution playbook names.
- [ ] Follow this dependency graph. Start dependent work only after its parent merges, or base it on the parent branch when the execution playbook stacks.
  - [ ] PR-01, PR-02, PR-03, PR-04, and PR-05 are independent and first. Each branches from `main`.
  - [ ] PR-06 after PR-05.
  - [ ] PR-07 after PR-06.
  - [ ] PR-08 after PR-07.
  - [ ] PR-09 after PR-08.
  - [ ] PR-10 after PR-08.
  - [ ] PR-11 after PR-06 and PR-10.
  - [ ] PR-12 after PR-11.
  - [ ] PR-13 after PR-09, PR-10, PR-11, and PR-12.
- [ ] Hold the file boundaries. PR-01 touches only `app/src/components/survey/**` and its message keys. PR-02 touches only `app/src/app/leader/seasons/**`, leader result components, and their message keys. PR-03 touches only `app/src/lib/engine/pii.ts` and its tests. PR-04 touches only `app/src/lib/engine/needs.ts`, `recommend.ts`, and the recommendation server guard. PR-05 to PR-09 touch only their named migration timestamp (`2026121801` to `2026121809`). PR-10 owns `2026121810`, PR-11 owns `2026121811`, PR-12 owns `2026121812`. PR-13 touches only `app/scripts/pilot-preflight.ts`, `app/src/lib/pilot/preflight.ts`, `app/docs/pilot/**`, and `app/README.md`.
- [ ] Hold the review gate. PR-01 to PR-13 all change an interaction or a schema and auth surface. They wait for the operator's review in chat with screenshots and a video before merge.

### PR mechanics, for every PR

- [ ] Resolve the forge once. Default to `gh`; if `command -v origin` succeeds and Origin can resolve the repository, use `origin pr` for every PR operation. Record any fallback to `gh`. Never require `gt`.
- [ ] Open the PR ready, never draft, per **Opening a PR**. Use the run's built-in PR tool when it has one, else `origin pr create --status open --base <base-branch>` or `gh pr create --base <base-branch>` according to the resolved forge. A stack child targets its parent branch.
- [ ] Run the repo's lint and typecheck once before the PR-facing push. Push with hooks on.
- [ ] Run `/deslop` before each commit and `/no-comments` before review.
- [ ] Triage every Bugbot and security-reviewer comment per `../references/bugbot-triage.md`.
- [ ] Rebase onto current trunk before the code-ready report and babysit. Keep that merge base in fix rounds. Rebase again only on merge prep, on a `git merge-tree` conflict with trunk, on a CI failure that comes from a change on trunk, or when a known concurrent change to the same files lands.

### Verdict and merge, for every PR

- [ ] A full swarm runs once, at the code-ready head. Another full swarm runs only for new behavior, a redesign, or a large new diff. A rebase, a merge-conflict resolution, or a minor fix gets a single verifier at the new head, and a wording-only change gets none. Run each full swarm per `pstack/skills/swarm/SKILL.md`. One gates lane. The ten live lanes from the PR's **Verify, live** block. The perf lane from its **Verify, perf** block. Two or more audit lanes, each with its own focus, that read the diff and the receipts and distrust the PR body. The root audits the receipts in the merge-ready report before the verdict.
- [ ] Judge every finding by the execution playbook's blocking rule. The verdict is clean when none blocks. A failure on trunk behavior in a lane marked `Regression lane against trunk.` is recorded against trunk and does not block the PR. A new head gets a fresh verdict, except for results that stay valid under the patch-id rule in `playbooks/shipping.md`.
- [ ] Append each clean PR to the operator's stack in dependency order. The operator lands the contiguous verified run bottom-up. The root never merges.

### Boot recipe, for every live lane

Each live lane runs on its own cloud VM at the PR head. Drive through `control-ui` from `cursor-team-kit`.

- [ ] `git fetch origin <head-branch> && git checkout <head SHA>`.
- [ ] Run `cd app && npm ci && npm run build`, then start the app with `cd app && npm run start` in demo mode for demo lanes, or with the staging Supabase variables set for hosted lanes. Wait for `/api/health` to return `200`.
- [ ] Deliver input only through the control skill's commands. Name the read-only diagnostics. Demo lanes read `.data/demo-db.json`, the Playwright trace, and console logs. Hosted lanes read Supabase Studio query results, `supabase db diff`, and `scripts/verify-rls.ts` output.
- [ ] Save every screenshot to `/tmp/swarm-<pr-id>/worker-<n>/<slug>.png` and return the paths with the report.

## PR-01 Fix crisis help on every survey result and failure path (PR-01)

**Depends on.** None.

**Files.**

- [ ] Edit `app/src/components/survey/survey-form.tsx`.
- [ ] Edit `app/src/components/survey/crisis-resources.tsx`.
- [ ] Edit `app/messages/en.json` and `app/messages/zh-Hant.json`.
- [ ] Create `app/src/components/survey/__tests__/survey-help.test.tsx`.

**Build.**

- [ ] In `SurveyForm`, render `CrisisResources` before the thank-you title and body when `result.ok` is true and `result.crisis` is true, so the helplines carry the first focusable heading and appear above all other result copy.
- [ ] Add a `result` shape of `{ ok: boolean; crisis: boolean; reason: "closed" | "invalid" | "error" | null }` and render `CrisisResources` as the first block on `ok: false`, whether the submit returned invalid, the season closed, or the server threw.
- [ ] Keep the quiet support block visible for non-crisis results, below the thank-you copy, with unchanged copy in `en` and `zh-Hant`.
- [ ] Add one message key pair for the failed-submit helpline heading in `app/messages/en.json` and `app/messages/zh-Hant.json`.

**You see.**

- [ ] A survey submit with crisis words shows the Hong Kong helplines before the thank-you heading.
- [ ] A failed submit, a closed-season submit, and a thrown server error each show the helplines as the first block with a readable error line below.

**Verify, unit.** Tests alone are not sufficient verification. A PR is verified only when its unit, live, and perf boxes are all checked.

- [ ] `survey-help.test.tsx` covers four cases, success with crisis, failed submit, closed season, and thrown action, and asserts the helpline element appears before the thank-you element in DOM order. Run `cd app && npm test -- survey-help`.
- [ ] Existing `cd app && npm test`, `npm run typecheck`, and `npm run lint` stay green.

**Verify, live.** Tests alone are not sufficient verification. A PR is verified only when its unit, live, and perf boxes are all checked. Ten lanes on `inherit-parent` at the PR head, per the boot recipe.

- [ ] Lane 1. Regression lane against trunk. Run survey intro, start, enter "I don't want to live", submit, at trunk and head. If trunk lacks the feature, record that and gate the helpline-first end state. Save `crisis-first.png`. Pass when head renders the helplines above the thank-you heading and trunk is recorded.
- [ ] Lane 2. Normal survey submit with no crisis words. Save `survey-normal.png`. Pass when the thank-you card renders and the quiet support block stays below it.
- [ ] Lane 3. Submit after the leader closes the season. Save `survey-closed-help.png`. Pass when the closed notice and helplines both render with helplines first.
- [ ] Lane 4. Submit with the survey action route aborted so the server call throws. Save `survey-error-help.png`. Pass when the error line and helplines both render with helplines first.
- [ ] Lane 5. Chinese crisis text "唔想生存" in the `zh-Hant` locale. Save `crisis-zh.png`. Pass when the Chinese helplines render above the Chinese thank-you copy.
- [ ] Lane 6. English crisis text with a phone number and a name. Save `crisis-redacted.png`. Pass when the helplines render first and no name or phone appears in the UI or demo store.
- [ ] Lane 7. Member care link at `/care/demo-care` before any survey interact. Save `member-care-help.png`. Pass when the quiet support block is visible without scrolling at 390 px width.
- [ ] Lane 8. Mobile 360 px survey crisis submit. Save `crisis-mobile.png`. Pass when the first helpline number is visible within the first viewport.
- [ ] Lane 9. Keyboard Tab from page load after a crisis submit. Save `crisis-focus.png`. Pass when focus lands inside the helpline block before the thank-you button.
- [ ] Lane 10. Non-crisis member check-in on `/care/demo-care`. Save `member-checkin-quiet-help.png`. Pass when the quiet support block remains and no crisis styling appears.

**Verify, perf.** Tests alone are not sufficient verification. A PR is verified only when its unit, live, and perf boxes are all checked.

- [ ] Metric. Time from submit click to first helpline text visible, measured over five runs per side at trunk and head.
- [ ] Probe. A Playwright script using `control-ui` timing marks around the submit click and helpline visibility, run at trunk and at head, interleaved.
- [ ] Baseline. Record trunk's five-run median first, with trunk showing the helplines below the thank-you copy and absent on failure.
- [ ] Rule. Head fails if the five-run median exceeds trunk by more than 100 ms or the end-to-end submit-to-helpline median exceeds 800 ms locally.

**Review gate.** The operator reviews before merge.

- [ ] Copy lane 1 and lane 3 screenshots into `app/docs/pilot/media/pr-01-review-crisis-first.png`.
- [ ] Record a 30 to 60 second video of the crisis submit and failed submit on a lane VM. Save it as `app/docs/pilot/media/pr-01-review.mp4`.
- [ ] Post the screenshots and the video in chat. Stop at merge-ready. Wait for the operator's click.

**Merge.**

- [ ] Root's clean verdict at the exact head SHA.
- [ ] Bugbot triage done.
- [ ] Rebased onto current trunk after the verdict, patch-id unchanged.
- [ ] Operator lands PR-01 from the verified stack.

## PR-02 Remove personal details from leader season results (PR-02)

**Depends on.** None.

**Files.**

- [ ] Edit `app/src/app/leader/seasons/[id]/page.tsx`.
- [ ] Edit `app/src/components/leader/season-results.tsx` if the display is extracted during the change.
- [ ] Edit `app/messages/en.json` and `app/messages/zh-Hant.json`.
- [ ] Create `app/e2e/season-privacy.spec.ts`.

**Build.**

- [ ] Remove the `sharedNames` list and its render block from the leader season page so a member's opted-in name never appears on a season, needs, or recommendation screen.
- [ ] Remove the raw `comments` list from the leader season page. Keep the aggregate need profile, response count, and recommendations that depend only on numeric aggregates.
- [ ] Remove the `commentsTitle`, `commentsHint`, and `sharedNames` message keys from `en` and `zh-Hant`, and add one short aggregate-only note that says written answers are summarised without names.
- [ ] Add a server-side projection helper in `app/src/app/leader/seasons/[id]/page.tsx` or `app/src/lib/engine/results.ts` that returns counts, needs, and recommendations with no `display_name` and no `free_text_scrubbed` field, and add a unit test for that shape.

**You see.**

- [ ] A leader whose member opted in to share a name sees the aggregate group need and recommendation list with no member name and no raw comment anywhere.

**Verify, unit.** Tests alone are not sufficient verification. A PR is verified only when its unit, live, and perf boxes are all checked.

- [ ] Create `app/src/lib/engine/__tests__/results.test.ts` asserting the projection has no `display_name` or `free_text_scrubbed` keys for a seeded 5-response season. Run `cd app && npm test -- results`.
- [ ] Existing `cd app && npm test`, `npm run typecheck`, and `npm run lint` stay green.

**Verify, live.** Tests alone are not sufficient verification. A PR is verified only when its unit, live, and perf boxes are all checked. Ten lanes on `inherit-parent` at the PR head, per the boot recipe.

- [ ] Lane 1. Regression lane against trunk. Open the seeded leader season with a shared name at trunk and head. If trunk lacks the feature, record that and gate the absence of the name at head. Save `season-no-name.png`. Pass when head shows no member name and trunk is recorded as leaking it.
- [ ] Lane 2. Seeded leader season needs screen. Save `season-needs.png`. Pass when group needs and counts render.
- [ ] Lane 3. Seeded leader recommendations screen. Save `season-recs.png`. Pass when recommendations render with no name or comment text.
- [ ] Lane 4. Member submits a response with `share_with_leader` true and display name "Peter Chan", then leader reloads the season. Save `season-new-name-absent.png`. Pass when "Peter Chan" appears nowhere in the leader DOM or visible text.
- [ ] Lane 5. A comment containing "Peter Chan will lead next week". Save `season-comment-absent.png`. Pass when that sentence appears nowhere on the leader screen.
- [ ] Lane 6. Chinese response with "阿明會來" and shared name. Save `season-zh-absent.png`. Pass when the name and sentence appear nowhere on the leader screen.
- [ ] Lane 7. Pastor catalog page. Save `pastor-catalog-holds.png`. Pass when no survey names or comments appear, preserving the statechart rule that already held there.
- [ ] Lane 8. Member care link still shows its own prayer board and check-in UI unchanged. Save `member-care-unchanged.png`. Pass when the member flow renders as on trunk.
- [ ] Lane 9. Leader home lists groups and seasons with no member names. Save `leader-home.png`. Pass when only group and season titles render.
- [ ] Lane 10. Mobile 360 px leader season screen. Save `season-mobile.png`. Pass when the aggregate-only layout has no horizontal scroll and no personal detail.

**Verify, perf.** Tests alone are not sufficient verification. A PR is verified only when its unit, live, and perf boxes are all checked.

- [ ] Metric. Server response time for `/leader/seasons/[id]` over five requests at trunk and head, plus HTML payload byte size.
- [ ] Probe. The Playwright script timing navigation response and reading `Content-Length` or response body size, run at trunk and head, interleaved.
- [ ] Baseline. Record trunk's median response time and payload size first.
- [ ] Rule. Head fails if median response time exceeds trunk by more than 10% or the HTML payload grows above trunk.

**Review gate.** The operator reviews before merge.

- [ ] Copy lane 1 and lane 4 screenshots into `app/docs/pilot/media/pr-02-review-season.png`.
- [ ] Record a 30 to 60 second video of a member sharing a name and the leader season reload. Save it as `app/docs/pilot/media/pr-02-review.mp4`.
- [ ] Post the screenshots and the video in chat. Stop at merge-ready. Wait for the operator's click.

**Merge.**

- [ ] Root's clean verdict at the exact head SHA.
- [ ] Bugbot triage done.
- [ ] Rebased onto current trunk after the verdict, patch-id unchanged.
- [ ] Operator lands PR-02 from the verified stack.

## PR-03 Catch names in sentences and Chinese text in the PII scrubber (PR-03)

**Depends on.** None.

**Files.**

- [ ] Edit `app/src/lib/engine/pii.ts`.
- [ ] Create `app/src/lib/engine/__tests__/pii.test.ts`.

**Build.**

- [ ] Extend the English name rules so a capitalised given name followed by a capitalised surname is redacted when it sits after a verb or preposition, covering "Peter Chan will lead next week" and "pastor david prayed with me" while leaving sentence-initial common words alone.
- [ ] Extend the Chinese rules so a two or three character name followed by a verb or modal such as 會, 來, 去, 說, or 話 is redacted, covering "阿明會來", and surname plus given name without an honorific is redacted after verbs.
- [ ] Add regression fixtures in `pii.test.ts` for the four statechart misses, "Peter Chan will lead next week", "pastor david prayed with me", "My wife Mary is sick", and "阿明會來", and keep the existing phone, HKID, email, and "call me [name] [phone]" fixtures passing.
- [ ] Add a non-redaction fixture for ordinary faith phrases such as "I am called to serve" and "God will lead us" so the scrubber does not blank normal prose.

**You see.**

- [ ] After a member submits free text with a name in a sentence, the stored and displayed text contains `[name]` or `[姓名]` instead of the name.

**Verify, unit.** Tests alone are not sufficient verification. A PR is verified only when its unit, live, and perf boxes are all checked.

- [ ] `pii.test.ts` passes all new and existing fixtures. Run `cd app && npm test -- pii`.
- [ ] Existing `cd app && npm test`, `npm run typecheck`, and `npm run lint` stay green.

**Verify, live.** Tests alone are not sufficient verification. A PR is verified only when its unit, live, and perf boxes are all checked. Ten lanes on `inherit-parent` at the PR head, per the boot recipe.

- [ ] Lane 1. Regression lane against trunk. Submit "Peter Chan will lead next week" at the member care prayer form at trunk and head. If trunk lacks the feature, record the leak and gate redaction at head. Save `pii-peter-chan.png`. Pass when head shows `[name] will lead next week` and no leak in `.data/demo-db.json`.
- [ ] Lane 2. Submit "pastor david prayed with me" on the care link. Save `pii-pastor-david.png`. Pass when the displayed board text shows `pastor [name] prayed with me`.
- [ ] Lane 3. Submit "My wife Mary is sick" on the care link. Save `pii-wife-mary.png`. Pass when the board shows `My wife [name] is sick`.
- [ ] Lane 4. Submit "阿明會來" in `zh-Hant` on the care link. Save `pii-zh-ahming.png`. Pass when the board shows `[姓名]會來`.
- [ ] Lane 5. Submit "call me on 6123 4567". Save `pii-phone.png`. Pass when the stored text contains `[phone]` and no digits.
- [ ] Lane 6. Submit a normal prayer with no personal detail. Save `pii-normal.png`. Pass when the prayer text renders unchanged.
- [ ] Lane 7. Submit "I am called to serve" and "God will lead us". Save `pii-faith-phrases.png`. Pass when both render unchanged.
- [ ] Lane 8. Survey free text with a name is scrubbed before the member sees any result. Save `pii-survey.png`. Pass when the demo store's `free_text_scrubbed` has no full name.
- [ ] Lane 9. Member check-in note with "Dr Chan will visit". Save `pii-note.png`. Pass when the stored note has `Dr [name] will visit`.
- [ ] Lane 10. Chinese check-in note with a name after a verb. Save `pii-zh-checkin.png`. Pass when the stored note is redacted and the member sees the confirmation.

**Verify, perf.** Tests alone are not sufficient verification. A PR is verified only when its unit, live, and perf boxes are all checked.

- [ ] Metric. Scrubber runtime on a 600-character mixed English and Chinese text, measured over 1000 iterations at trunk and head.
- [ ] Probe. A Node microbenchmark importing `scrubPII`, run at trunk and head, interleaved.
- [ ] Baseline. Record trunk's median per-call time first.
- [ ] Rule. Head fails if the median exceeds trunk by more than 1 ms or any single call exceeds 5 ms.

**Review gate.** The operator reviews before merge.

- [ ] Copy lane 1 and lane 4 screenshots into `app/docs/pilot/media/pr-03-review-pii.png`.
- [ ] Record a 30 to 60 second video of both prayer submissions and the stored text. Save it as `app/docs/pilot/media/pr-03-review.mp4`.
- [ ] Post the screenshots and the video in chat. Stop at merge-ready. Wait for the operator's click.

**Merge.**

- [ ] Root's clean verdict at the exact head SHA.
- [ ] Bugbot triage done.
- [ ] Rebased onto current trunk after the verdict, patch-id unchanged.
- [ ] Operator lands PR-03 from the verified stack.

## PR-04 Use only given survey answers in recommendations (PR-04)

**Depends on.** None.

**Files.**

- [ ] Edit `app/src/lib/engine/needs.ts`.
- [ ] Edit `app/src/lib/engine/recommend.ts`.
- [ ] Edit `app/src/lib/services.ts` or the recommendation server action to enforce the minimum response count.
- [ ] Edit `app/src/lib/engine/__tests__/needs.test.ts` and `recommend.test.ts`.

**Build.**

- [ ] Change `computeMastery` so an area with no quiz answer and no confidence answer produces no mastery value instead of 0.5, and an area with quiz answers but skipped confidence uses quiz accuracy alone without the 0.5 confidence fill.
- [ ] Change `groupTagNeed` to compute prevalence, mean, and urgency only from members who actually answered that area, so an untouched area has count 0 and need 0 and never enters recommendations.
- [ ] Change the group need profile builder to omit areas with zero responders instead of writing 0.25 for an unanswered area.
- [ ] Guard the server recommendation path so fewer than 3 responses returns an empty result with code `insufficient_responses`, matching the disabled UI button, even when called directly.

**You see.**

- [ ] A survey where one Bible area is skipped shows no need and no recommendation for that area.
- [ ] A directly invoked recommendation request with 1 or 2 responses returns an empty result instead of a plan.

**Verify, unit.** Tests alone are not sufficient verification. A PR is verified only when its unit, live, and perf boxes are all checked.

- [ ] `needs.test.ts` asserts an untouched area has no need entry, a skipped confidence uses quiz accuracy alone, and a fully answered area matches the existing expected mastery. Run `cd app && npm test -- needs`.
- [ ] `recommend.test.ts` asserts fewer than 3 responses returns `insufficient_responses` and 3 complete responses still recommends. Run `cd app && npm test -- recommend`.
- [ ] Existing `cd app && npm test`, `npm run typecheck`, and `npm run lint` stay green.

**Verify, live.** Tests alone are not sufficient verification. A PR is verified only when its unit, live, and perf boxes are all checked. Ten lanes on `inherit-parent` at the PR head, per the boot recipe.

- [ ] Lane 1. Regression lane against trunk. Submit the same fully answered demo survey at trunk and head, then open recommendations. If trunk lacks the feature, record it and gate the head recommendation set. Save `reco-full.png`. Pass when the head recommendation set matches trunk for the same complete answers.
- [ ] Lane 2. Submit a survey skipping one Bible area. Save `reco-skipped-area.png`. Pass when that area appears in no need row and no recommendation reason.
- [ ] Lane 3. Answer the quiz for one area and skip its confidence question. Save `reco-skip-confidence.png`. Pass when the displayed mastery equals quiz accuracy without a 0.5 confidence blend.
- [ ] Lane 4. One response only on a new season. Save `reco-one-response.png`. Pass when the recommendations button stays disabled and the needs screen shows counts only.
- [ ] Lane 5. Direct server action call with 2 responses. Save `reco-two-direct.png`. Pass when the response is the empty `insufficient_responses` state.
- [ ] Lane 6. Three complete responses. Save `reco-three.png`. Pass when needs and recommendations appear.
- [ ] Lane 7. Existing seeded demo season. Save `reco-demo-seeded.png`. Pass when the seeded season still shows its expected need profile and recommendations.
- [ ] Lane 8. Chinese locale survey with a skipped area. Save `reco-zh.png`. Pass when Chinese labels render and the skipped area is absent.
- [ ] Lane 9. Existing session plan generation from a complete season. Save `plan-still-works.png`. Pass when the approved plan flow renders unchanged.
- [ ] Lane 10. Member survey thank-you page after complete answers. Save `survey-complete.png`. Pass when the survey completes and the result screen renders.

**Verify, perf.** Tests alone are not sufficient verification. A PR is verified only when its unit, live, and perf boxes are all checked.

- [ ] Metric. Time to compute group needs and recommendations for 200 synthetic responses over five runs at trunk and head.
- [ ] Probe. A Node script calling the pure engine exports on the same fixture, run at trunk and head, interleaved.
- [ ] Baseline. Record trunk's five-run median first.
- [ ] Rule. Head fails if the median exceeds trunk by more than 15% or exceeds 500 ms.

**Review gate.** The operator reviews before merge.

- [ ] Copy lane 2 and lane 3 screenshots into `app/docs/pilot/media/pr-04-review-reco.png`.
- [ ] Record a 30 to 60 second video of the skipped-area survey and needs screen. Save it as `app/docs/pilot/media/pr-04-review.mp4`.
- [ ] Post the screenshots and the video in chat. Stop at merge-ready. Wait for the operator's click.

**Merge.**

- [ ] Root's clean verdict at the exact head SHA.
- [ ] Bugbot triage done.
- [ ] Rebased onto current trunk after the verdict, patch-id unchanged.
- [ ] Operator lands PR-04 from the verified stack.

## PR-05 Add care hub schema with per-church RLS and member-link RPCs (PR-05)

**Depends on.** None.

**Files.**

- [ ] Create `app/supabase/migrations/20261218010000_care_hub.sql`.
- [ ] Create `app/supabase/migrations/20261218010100_care_hub_rls.sql`.
- [ ] Create `app/docs/pilot/care-hub-schema.md`.

**Build.**

- [ ] Add a `care_links` table with token, church id, group id, active flag, and unique token constraint.
- [ ] Add a single `care_evidence` table keyed by `dedupe_key`, with church id, nullable group id, kind check over checkin, prayer, care_note, support_request, event, attendance, follow_up, occurred at, created at, source jsonb, typed payload jsonb, and indexed query columns for author role, crisis, visibility, share flags, status, completed at, and resolved at.
- [ ] Enable RLS on both tables. Leaders read evidence only for groups where `groups.leader_id = auth.uid()`. Pastors read only rows where `church_id = public.my_church_id()`. No authenticated role inserts directly into `care_evidence`; writes go through validated RPCs.
- [ ] Add security definer RPCs `get_care_link(token)`, `submit_care_prayer(token, payload)`, `submit_care_checkin(token, payload)`, `increment_prayed(prayer_id, token)`, and `list_group_prayers(token)` that reject inactive or unknown tokens, store consent version and privacy flags from the payload, hide crisis prayers from the public board result, and return only group-visible non-crisis prayers. Lock `submit_care_checkin` and `submit_care_prayer` to `service_role` like `submit_survey_response`.
- [ ] Add an `evidence_for_leader(group_id)` and `evidence_for_pastor(church_id)` read path or redacted view that strips anonymous crisis rows to a flag-only row with no note, scores, or name, so redaction holds at the database boundary.

**You see.**

- [ ] A fresh Supabase database has the care tables, policies, and RPCs, and an anon client cannot read `care_evidence`, while a valid token lists only group-visible prayers.

**Verify, unit.** Tests alone are not sufficient verification. A PR is verified only when its unit, live, and perf boxes are all checked.

- [ ] Create `app/supabase/tests/care_hub.sql` with SQL assertions for insert through RPC, inactive token rejection, cross-church select returning zero rows, and crisis prayer hidden from the board. Run it against `supabase db reset` on the staging project.
- [ ] Existing `cd app && npm test`, `npm run typecheck`, and `npm run lint` stay green.

**Verify, live.** Tests alone are not sufficient verification. A PR is verified only when its unit, live, and perf boxes are all checked. Ten lanes on `inherit-parent` at the PR head, per the boot recipe.

- [ ] Lane 1. Regression lane against trunk. Apply migrations on a fresh staging database at trunk and head. Save `pr05-migrate.png`. Pass when head applies cleanly and trunk is recorded as lacking the care tables.
- [ ] Lane 2. Seed a church, group, and active care link through service role. Save `pr05-seed.png`. Pass when the link row and group exist in Supabase Studio.
- [ ] Lane 3. Call `list_group_prayers` with the anonymous key and valid token. Save `pr05-board-rpc.png`. Pass when only group-visible non-crisis prayers return.
- [ ] Lane 4. Call `submit_care_prayer` with the service role and valid token. Save `pr05-prayer-insert.png`. Pass when one row lands with the church id and group id.
- [ ] Lane 5. Call `submit_care_prayer` with an inactive or unknown token. Save `pr05-token-reject.png`. Pass when the RPC returns an error and inserts zero rows.
- [ ] Lane 6. Query `care_evidence` as anon key. Save `pr05-anon-denied.png`. Pass when the query returns zero rows or a permission error.
- [ ] Lane 7. Leader A queries own group evidence. Save `pr05-leader-own.png`. Pass when own group rows return.
- [ ] Lane 8. Pastor A queries church evidence. Save `pr05-pastor-own.png`. Pass when own church rows return and other church rows do not.
- [ ] Lane 9. Pastor A queries church B rows by id. Save `pr05-cross-church.png`. Pass when zero rows return.
- [ ] Lane 10. Insert a crisis check-in for a group and query the leader redacted path. Save `pr05-crisis-redacted.png`. Pass when only a flag row returns with null note, null scores, and null name.

**Verify, perf.** Tests alone are not sufficient verification. A PR is verified only when its unit, live, and perf boxes are all checked.

- [ ] Metric. Board RPC latency and leader evidence query latency on a group with 1000 rows.
- [ ] Probe. SQL `explain analyze` and timed RPC calls through `curl` against staging, run at trunk and head. Trunk has no table, so record that and time only head.
- [ ] Baseline. Record the fresh-database head baseline on the first run after seeding 1000 rows.
- [ ] Rule. Head fails if `list_group_prayers` median exceeds 200 ms, `evidence_for_leader` median exceeds 300 ms, or any policy query shows a sequential scan on `care_evidence` without the church or group index.

**Review gate.** The operator reviews before merge.

- [ ] Copy lane 1 and lane 9 screenshots into `app/docs/pilot/media/pr-05-review-schema.png`.
- [ ] Record a 30 to 60 second video of applying the migration and running the cross-church query. Save it as `app/docs/pilot/media/pr-05-review.mp4`.
- [ ] Post the screenshots and the video in chat. Stop at merge-ready. Wait for the operator's click.

**Merge.**

- [ ] Root's clean verdict at the exact head SHA.
- [ ] Bugbot triage done.
- [ ] Rebased onto current trunk after the verdict, patch-id unchanged.
- [ ] Operator lands PR-05 from the verified stack.

## PR-06 Implement SupabaseCareRepo and hosted care hub parity (PR-06)

**Depends on.** PR-05.

**Files.**

- [ ] Edit `app/src/lib/data/supabase.ts`.
- [ ] Edit `app/src/lib/data/index.ts` and `app/src/lib/services.ts`.
- [ ] Edit `app/src/lib/care/service.ts` only to read and write through `CareRepo` with no demo branching.
- [ ] Create `app/src/lib/care/__tests__/supabase-repo-parity.test.ts`.
- [ ] Create `app/e2e/care-hub-hosted.spec.ts`.

**Build.**

- [ ] Implement `CareRepo` on `SupabaseRepo` for `getCareLink`, `getCareLinkForGroup`, `listGroupEvidence`, `listChurchEvidence`, `appendEvidence`, `updateFollowUp`, `updatePrayerStatus`, `incrementPrayed`, `resolveSupportRequest`, `listConnectorRuns`, and `recordConnectorRun`, using the RPCs and tables from PR-05 and the existing service role only for token writes.
- [ ] Return `care: new SupabaseCareRepo(...)` from the Supabase repo factory so hosted care pages stop showing the unavailable notice, while `DemoRepo` and its seed stay the default when Supabase env is absent.
- [ ] Route every evidence row through the same privacy projection used in demo mode and add parity tests that feed identical fixtures to `DemoRepo` and a mocked Supabase client and assert identical projected views for leader and pastor.

**You see.**

- [ ] On the hosted staging deployment, `/care/<token>`, `/leader/care/<groupId>`, `/pastor/care`, and `/pastor/hub` render live Supabase data with the same privacy tiers as demo mode.
- [ ] With no Supabase variables, every demo route still works and resets from the seeded store.

**Verify, unit.** Tests alone are not sufficient verification. A PR is verified only when its unit, live, and perf boxes are all checked.

- [ ] `supabase-repo-parity.test.ts` asserts demo and Supabase projections match for leader and pastor views, including redacted anonymous crisis rows. Run `cd app && npm test -- supabase-repo-parity`.
- [ ] Existing `cd app && npm test`, `npm run typecheck`, and `npm run lint` stay green.

**Verify, live.** Tests alone are not sufficient verification. A PR is verified only when its unit, live, and perf boxes are all checked. Ten lanes on `inherit-parent` at the PR head, per the boot recipe.

- [ ] Lane 1. Regression lane against trunk. Run the existing demo care hub path at trunk and head with no Supabase env. Save `demo-care-hub.png`. Pass when the member, leader, and pastor demo screens match trunk.
- [ ] Lane 2. Hosted member care link loads the group board and prayer form. Save `hosted-member-link.png`. Pass when the page renders with no unavailable notice.
- [ ] Lane 3. Hosted member posts a prayer to the group board. Save `hosted-prayer.png`. Pass when the prayer appears in the board and a row exists in staging `care_evidence`.
- [ ] Lane 4. Hosted member submits a crisis check-in. Save `hosted-crisis.png`. Pass when the member sees helplines first and the leader sees only a redacted flag.
- [ ] Lane 5. Hosted leader submits a check-in and support request. Save `hosted-leader-checkin.png`. Pass when both rows persist and the group pulse updates.
- [ ] Lane 6. Hosted pastor opens `/pastor/care`. Save `hosted-pastor-care.png`. Pass when the early-warning card lists the group and open support request.
- [ ] Lane 7. Hosted pastor imports a care notes CSV in `/pastor/hub`. Save `hosted-hub-import.png`. Pass when the import summary reports inserted rows and the timeline shows them.
- [ ] Lane 8. Hosted leader copies the care link and opens the QR dialog. Save `hosted-share-link.png`. Pass when the copied URL opens the hosted member link.
- [ ] Lane 9. Hosted demo reset is hidden or disabled as on trunk, and demo reset still works with no env. Save `demo-reset.png`. Pass when demo reset restores the seeded store.
- [ ] Lane 10. Hosted privacy parity check with one shared check-in and one anonymous crisis check-in. Save `hosted-privacy.png`. Pass when the leader sees the shared check-in and only a redacted flag for the crisis row.

**Verify, perf.** Tests alone are not sufficient verification. A PR is verified only when its unit, live, and perf boxes are all checked.

- [ ] Metric. Hosted member link first contentful paint and hosted prayer submit round trip. Trunk lacks the hosted care feature, so record that and gate the absolute head budgets plus the visible end state.
- [ ] Probe. Playwright timing marks against the staging deployment, run at trunk and head, interleaved.
- [ ] Baseline. Record that trunk shows the unavailable notice and no measurable care flow.
- [ ] Rule. Head fails if hosted member link first contentful paint exceeds 2.0 s, prayer submit round trip exceeds 1.5 s, or the existing demo care hub path exceeds trunk by more than 10%.

**Review gate.** The operator reviews before merge.

- [ ] Copy lane 4 and lane 7 screenshots into `app/docs/pilot/media/pr-06-review-hosted.png`.
- [ ] Record a 30 to 60 second video of the hosted member, leader, and pastor flow. Save it as `app/docs/pilot/media/pr-06-review.mp4`.
- [ ] Post the screenshots and the video in chat. Stop at merge-ready. Wait for the operator's click.

**Merge.**

- [ ] Root's clean verdict at the exact head SHA.
- [ ] Bugbot triage done.
- [ ] Rebased onto current trunk after the verdict, patch-id unchanged.
- [ ] Operator lands PR-06 from the verified stack.

## PR-07 Harden roles and verify cross-church isolation (PR-07)

**Depends on.** PR-06.

**Files.**

- [ ] Create `app/supabase/migrations/20261218030000_harden_rls.sql`.
- [ ] Create `app/scripts/verify-rls.ts`.
- [ ] Edit `app/src/app/leader/page.tsx`, `app/src/app/leader/care/[groupId]/page.tsx`, `app/src/app/pastor/care/page.tsx`, and `app/src/app/pastor/hub/page.tsx`.
- [ ] Create `app/src/lib/supabase/guards.ts`.
- [ ] Edit `app/package.json` with `"verify:rls": "tsx scripts/verify-rls.ts"`.

**Build.**

- [ ] Restrict `resources_write` and `resource_tags_write` so a pastor can write only church-owned resources or catalog rows for their own church, and global resource edits require the service role.
- [ ] Tighten `profiles_update_self`, `groups_insert`, and `groups_update` so a leader cannot change role, church, or `leader_id`, and a pastor can create groups only inside their own church.
- [ ] Add `requireRole` and `requireGroupAccess` in `guards.ts` and call them at the top of every leader and pastor page so a signed-in user with the wrong role or church is redirected before any data loads. Keep demo cookie behavior working when Supabase is absent.
- [ ] Write `verify-rls.ts` to create two temporary churches, one pastor, one leader, and one group each through the admin API, then use anon-key clients to assert cross-church reads and writes return zero rows or errors. It deletes both churches at the end.

**You see.**

- [ ] A signed-out visitor to `/leader` or `/pastor/care` is sent to sign in. A leader who changes a group id in the URL cannot see another group's care data. `npm run verify:rls` prints a pass line for every cross-church assertion.

**Verify, unit.** Tests alone are not sufficient verification. A PR is verified only when its unit, live, and perf boxes are all checked.

- [ ] Create `app/src/__tests__/guards.test.ts` asserting role and church checks allow own group and reject other group, other church, and wrong role. Run `cd app && npm test -- guards`.
- [ ] Existing `cd app && npm test`, `npm run typecheck`, and `npm run lint` stay green.

**Verify, live.** Tests alone are not sufficient verification. A PR is verified only when its unit, live, and perf boxes are all checked. Ten lanes on `inherit-parent` at the PR head, per the boot recipe.

- [ ] Lane 1. Regression lane against trunk. Run `npm run verify:rls` at trunk and head. If trunk lacks the feature, record that and gate the head pass output. Save `pr07-verify-rls.png`. Pass when head prints all assertions passed and exits 0.
- [ ] Lane 2. Signed-out visit to `/leader`. Save `pr07-leader-signed-out.png`. Pass when the sign-in page renders and the leader dashboard does not.
- [ ] Lane 3. Signed-out visit to `/pastor/care`. Save `pr07-pastor-signed-out.png`. Pass when the sign-in page renders.
- [ ] Lane 4. Leader A opens Leader B group URL. Save `pr07-leader-other-group.png`. Pass when access is denied and no evidence text renders.
- [ ] Lane 5. Leader A opens `/pastor/care`. Save `pr07-leader-pastor-route.png`. Pass when access is denied.
- [ ] Lane 6. Pastor A opens Pastor B group care URL. Save `pr07-pastor-other-group.png`. Pass when access is denied and no evidence text renders.
- [ ] Lane 7. Pastor A tries to update a global resource through the anon client. Save `pr07-global-resource-write.png`. Pass when the update affects zero rows.
- [ ] Lane 8. Leader tries to update own profile role to pastor. Save `pr07-role-escalation.png`. Pass when the update affects zero rows or is rejected.
- [ ] Lane 9. Demo mode sign-in as leader and pastor still opens the care pages. Save `pr07-demo-signed-in.png`. Pass when both demo flows render.
- [ ] Lane 10. Two-church evidence seed shows no row from church B in church A's leader or pastor screen. Save `pr07-church-isolation.png`. Pass when every visible group and evidence label belongs to church A.

**Verify, perf.** Tests alone are not sufficient verification. A PR is verified only when its unit, live, and perf boxes are all checked.

- [ ] Metric. Added latency of the auth guard redirect per protected page request, measured over ten requests at trunk and head.
- [ ] Probe. Playwright timing of navigation start to final response for a signed-in leader page, run at trunk and head, interleaved.
- [ ] Baseline. Record trunk's ten-request median first.
- [ ] Rule. Head fails if median added latency exceeds 60 ms or a signed-in page load exceeds 1.0 s locally.

**Review gate.** The operator reviews before merge.

- [ ] Copy lane 1 and lane 4 screenshots into `app/docs/pilot/media/pr-07-review-rls.png`.
- [ ] Record a 30 to 60 second video of `npm run verify:rls` and the cross-group denial in browser. Save it as `app/docs/pilot/media/pr-07-review.mp4`.
- [ ] Post the screenshots and the video in chat. Stop at merge-ready. Wait for the operator's click.

**Merge.**

- [ ] Root's clean verdict at the exact head SHA.
- [ ] Bugbot triage done.
- [ ] Rebased onto current trunk after the verdict, patch-id unchanged.
- [ ] Operator lands PR-07 from the verified stack.

## PR-08 Add versioned in-app pilot consent (PR-08)

**Depends on.** PR-07.

**Files.**

- [ ] Create `app/supabase/migrations/20261218040000_pilot_consent.sql`.
- [ ] Create `app/src/lib/pilot/consent.ts`.
- [ ] Create `app/src/components/pilot/consent-gate.tsx`.
- [ ] Edit `app/src/app/leader/page.tsx`, `app/src/app/pastor/care/page.tsx`, and `app/src/app/pastor/hub/page.tsx` to wrap content in the gate.
- [ ] Edit `app/src/components/care/pulse-form.tsx` and `app/src/components/care/prayer-form.tsx` to require the member consent checkbox.
- [ ] Edit `app/messages/en.json` and `app/messages/zh-Hant.json`.
- [ ] Create `app/src/lib/pilot/__tests__/consent.test.ts`.

**Build.**

- [ ] Add `PILOT_CONSENT_VERSION = "2026-12-pilot-1"` and plain-language `en` and `zh-Hant` copy in `consent.ts`. The copy states what data is collected, who can see what under the privacy tiers, and that the scorecard uses aggregates only. No separate signed agreement is linked or required.
- [ ] Add a `pilot_consents` table with user id for staff, nullable evidence id or token hash for anonymous members, church id, group id, role check of pastor, leader, or member, consent version, and accepted at. Enable RLS so staff read and write only their own row and members write only through the member RPCs.
- [ ] Add `pilot_consent_accepted(church_id, role, version)` RPC or query and gate pastor and leader pages until a row exists for the current version. Accepting records the version and timestamp, and a version bump re-prompts.
- [ ] Require the member consent checkbox in the care link check-in and prayer forms before submit, and store the consent version on the evidence row through `submit_care_checkin`, `submit_care_prayer`, and the demo path.

**You see.**

- [ ] A pastor or leader on first sign-in sees the consent card and cannot reach care pages until accepting. A member on the care link must tick the in-app consent box before posting a prayer or check-in.

**Verify, unit.** Tests alone are not sufficient verification. A PR is verified only when its unit, live, and perf boxes are all checked.

- [ ] `consent.test.ts` asserts version match, missing consent blocks, stale version blocks, and both locales have every consent key. Run `cd app && npm test -- consent`.
- [ ] Existing `cd app && npm test`, `npm run typecheck`, and `npm run lint` stay green.

**Verify, live.** Tests alone are not sufficient verification. A PR is verified only when its unit, live, and perf boxes are all checked. Ten lanes on `inherit-parent` at the PR head, per the boot recipe.

- [ ] Lane 1. Regression lane against trunk. Sign in as demo pastor and open `/pastor/care` at trunk and head. If trunk lacks the gate, record that and gate the gate plus post-accept care page. Save `consent-pastor-gate.png`. Pass when head shows the gate first and care content after accept.
- [ ] Lane 2. Pastor accepts consent. Save `consent-pastor-accepted.png`. Pass when `/pastor/care` renders and a consent row exists for the current version.
- [ ] Lane 3. Leader first sign-in. Save `consent-leader-gate.png`. Pass when `/leader` shows the gate and care cards do not render.
- [ ] Lane 4. Leader accepts consent. Save `consent-leader-accepted.png`. Pass when leader care cards render.
- [ ] Lane 5. Member care link in English, checkbox unchecked. Save `consent-member-en.png`. Pass when the consent copy renders and submit is disabled.
- [ ] Lane 6. Member care link in `zh-Hant`. Save `consent-member-zh.png`. Pass when the Chinese consent copy renders and submit is disabled until ticked.
- [ ] Lane 7. Member ticks consent and posts a prayer. Save `consent-member-posted.png`. Pass when the prayer posts and the stored row carries the consent version.
- [ ] Lane 8. Member ticks consent and submits a check-in. Save `consent-member-checkin.png`. Pass when the check-in posts with the consent version.
- [ ] Lane 9. Bump `PILOT_CONSENT_VERSION` in a test build and reload an accepted pastor page. Save `consent-version-bump.png`. Pass when the gate returns for the new version.
- [ ] Lane 10. Consent copy check. Save `consent-copy.png`. Pass when no external signed agreement link, download, or signature field appears in either locale.

**Verify, perf.** Tests alone are not sufficient verification. A PR is verified only when its unit, live, and perf boxes are all checked.

- [ ] Metric. Added consent check latency on a protected page load and a member submit, measured at trunk and head.
- [ ] Probe. Playwright timing of page response and form submit, run at trunk and head, interleaved.
- [ ] Baseline. Record trunk's median protected page load and member submit first.
- [ ] Rule. Head fails if the extra round trip adds more than 80 ms to page load or more than 120 ms to member submit.

**Review gate.** The operator reviews before merge.

- [ ] Copy lane 1 and lane 5 screenshots into `app/docs/pilot/media/pr-08-review-consent.png`.
- [ ] Record a 30 to 60 second video of pastor accept and member consent submission. Save it as `app/docs/pilot/media/pr-08-review.mp4`.
- [ ] Post the screenshots and the video in chat. Stop at merge-ready. Wait for the operator's click.

**Merge.**

- [ ] Root's clean verdict at the exact head SHA.
- [ ] Bugbot triage done.
- [ ] Rebased onto current trunk after the verdict, patch-id unchanged.
- [ ] Operator lands PR-08 from the verified stack.

## PR-09 Provision pilot churches and complete the leader onboarding path (PR-09)

**Depends on.** PR-08.

**Files.**

- [ ] Create `app/src/lib/pilot/provisioning.ts` with the pure plan builder.
- [ ] Create `app/scripts/provision-church.ts`.
- [ ] Edit `app/package.json` with `"pilot:provision": "tsx scripts/provision-church.ts"`.
- [ ] Edit `app/src/app/onboarding/page.tsx`, `app/src/components/onboarding-forms.tsx`, and `app/src/app/auth/actions.ts`.
- [ ] Create `app/src/lib/pilot/__tests__/provisioning.test.ts`.

**Build.**

- [ ] Add a `pilot_churches` table or church columns for `pilot_key`, `pilot_started_at`, `after_survey_at`, and `pilot_active`, and add a `groups.care_token` or use `care_links` as the single link source. Keep one source of truth for the group member link.
- [ ] Build `provision-church.ts` with flags `--pilot-key`, `--name`, `--locale`, `--pastor-email`, `--group "Name:Leader email,Leader email"`, and `--dry-run`. It uses the service role to create or reuse the church, create auth users by email through the admin invite API, upsert pastor and leader profiles, create groups with the leader as `leader_id`, create an active `care_links` row per group, and print the invite code, group care URLs, and magic links. Re-running the same key changes nothing and prints the existing ids.
- [ ] Add `pilot_key` display or lookup in onboarding so a church created by the script is the same row a pastor sees, and show a clear error when a leader email already belongs to another church.
- [ ] Keep self-serve `create_church` and `join_church` working for demo and non-pilot use, and mark the 3 pilot churches as pilot in the database only.

**You see.**

- [ ] `npm run pilot:provision -- --dry-run` prints the 3-church plan with church names, pastor emails, groups, leaders, and care links without writing anything. A real run prints created ids and can be re-run with the same output.

**Verify, unit.** Tests alone are not sufficient verification. A PR is verified only when its unit, live, and perf boxes are all checked.

- [ ] `provisioning.test.ts` asserts the plan builder parses the 3-church config, rejects duplicate leader emails across churches, and stays idempotent by `pilot_key`. Run `cd app && npm test -- provisioning`.
- [ ] Existing `cd app && npm test`, `npm run typecheck`, and `npm run lint` stay green.

**Verify, live.** Tests alone are not sufficient verification. A PR is verified only when its unit, live, and perf boxes are all checked. Ten lanes on `inherit-parent` at the PR head, per the boot recipe.

- [ ] Lane 1. Regression lane against trunk. Run onboarding self-serve create-church at trunk and head in hosted staging. Save `pr09-selfserve.png`. Pass when both create a church and land on `/pastor/care`, with the consent gate at head.
- [ ] Lane 2. Dry-run 3-church provisioning. Save `pr09-dry-run.png`. Pass when the output lists 3 churches, 3 pastors, and at least one group per church with care URLs and zero writes.
- [ ] Lane 3. Provision the 3 churches for real on staging. Save `pr09-provision.png`. Pass when 3 churches, 3 groups, 3 care links, and 6 profiles exist.
- [ ] Lane 4. Re-run the same provision command. Save `pr09-idempotent.png`. Pass when ids match and no duplicate rows are created.
- [ ] Lane 5. Pastor magic link opens the consent gate then `/pastor/care` with only their church groups. Save `pr09-pastor-onboarded.png`. Pass when the gate appears, accept works, and groups are church scoped.
- [ ] Lane 6. Leader signs in with the email from the provision output. Save `pr09-leader-onboarded.png`. Pass when the leader sees their own group and no other group.
- [ ] Lane 7. Leader opens the group care link and QR printed by the script. Save `pr09-care-link-qr.png`. Pass when the member link loads the correct group name.
- [ ] Lane 8. Church 2 pastor opens Church 1 group URL. Save `pr09-isolation.png`. Pass when access is denied.
- [ ] Lane 9. Duplicate leader email across two churches in the config. Save `pr09-duplicate-email.png`. Pass when the script exits non-zero with the email named and makes no partial church write.
- [ ] Lane 10. Demo mode onboarding and demo sign-in still work with no env. Save `pr09-demo-onboarding.png`. Pass when demo pastor and leader sign-in still land on their care pages.

**Verify, perf.** Tests alone are not sufficient verification. A PR is verified only when its unit, live, and perf boxes are all checked.

- [ ] Metric. Wall-clock runtime of provisioning 3 churches and re-running idempotently against staging.
- [ ] Probe. `time npm run pilot:provision -- --config pilot.json` at head only, since trunk lacks the script. Record the trunk fact and time head.
- [ ] Baseline. Record the first clean staging run's runtime.
- [ ] Rule. Head fails if the first run exceeds 30 s or the idempotent re-run exceeds 10 s.

**Review gate.** The operator reviews before merge.

- [ ] Copy lane 2 and lane 5 screenshots into `app/docs/pilot/media/pr-09-review-onboarding.png`.
- [ ] Record a 30 to 60 second video of dry-run, provision, and pastor sign-in. Save it as `app/docs/pilot/media/pr-09-review.mp4`.
- [ ] Post the screenshots and the video in chat. Stop at merge-ready. Wait for the operator's click.

**Merge.**

- [ ] Root's clean verdict at the exact head SHA.
- [ ] Bugbot triage done.
- [ ] Rebased onto current trunk after the verdict, patch-id unchanged.
- [ ] Operator lands PR-09 from the verified stack.

## PR-10 Add the leader before-and-after survey (PR-10)

**Depends on.** PR-08.

**Files.**

- [ ] Create `app/supabase/migrations/20261218050000_pilot_leader_surveys.sql`.
- [ ] Create `app/src/lib/pilot/survey.ts`.
- [ ] Create `app/src/app/leader/pilot-survey/page.tsx` and `app/src/components/pilot/leader-survey-form.tsx`.
- [ ] Edit `app/src/app/leader/page.tsx` to add the survey card.
- [ ] Edit `app/src/lib/data/demo.ts` and `app/src/lib/data/supabase.ts` to add `PilotSurveyRepo` methods or extend `Repo`.
- [ ] Edit `app/messages/en.json` and `app/messages/zh-Hant.json`.
- [ ] Create `app/src/lib/pilot/__tests__/survey.test.ts`.

**Build.**

- [ ] Define `LeaderSurveyResponse` as id, church id, group id, leader id, phase check of `before` or `after`, cycle key from the church `pilot_started_at`, answers with six 1-to-5 Likert items, optional comment scrubbed with `scrubPII`, and submitted at. One row per leader, phase, and cycle.
- [ ] Add the `pilot_leader_surveys` table with RLS that allows a leader to read, insert, and update only their own rows and a pastor to read aggregate query output for their own church only. The operator scorecard reads aggregates through the service role.
- [ ] Add the six in-app items, confidence supporting a struggling member, awareness of group wellbeing, clarity on what to do after a crisis flag, feeling supported by the church, time burden of preparation, and overall satisfaction with the care tools. Show `before` until `after_survey_at`, then show `after`, and lock the second phase until `after_survey_at` passes.
- [ ] Seed matched before and after rows for the demo leader so demo mode shows the survey card and scorecard data.

**You see.**

- [ ] A leader sees a before survey link from `/leader` until the pilot midpoint and an after survey link afterward. Submitting stores one response per phase in demo and hosted modes.

**Verify, unit.** Tests alone are not sufficient verification. A PR is verified only when its unit, live, and perf boxes are all checked.

- [ ] `survey.test.ts` asserts phase selection from `pilot_started_at` and `after_survey_at`, one response per cycle, required item validation, and PII scrub on the comment. Run `cd app && npm test -- survey`.
- [ ] Existing `cd app && npm test`, `npm run typecheck`, and `npm run lint` stay green.

**Verify, live.** Tests alone are not sufficient verification. A PR is verified only when its unit, live, and perf boxes are all checked. Ten lanes on `inherit-parent` at the PR head, per the boot recipe.

- [ ] Lane 1. Regression lane against trunk. Open `/leader` at trunk and head. If trunk lacks the survey, record that and gate the survey card plus form at head. Save `survey-leader-card.png`. Pass when the head card shows the before survey and the link opens the form.
- [ ] Lane 2. Leader submits a before survey in demo mode. Save `survey-before-demo.png`. Pass when the confirmation renders and a row exists in `.data/demo-db.json`.
- [ ] Lane 3. Leader submits a before survey in hosted staging. Save `survey-before-hosted.png`. Pass when a row exists with the leader id and `phase=before`.
- [ ] Lane 4. Before midpoint `after` link is locked. Save `survey-after-locked.png`. Pass when the after form does not accept a submission.
- [ ] Lane 5. Move `after_survey_at` before now and submit the after survey. Save `survey-after-open.png`. Pass when the after form submits and stores `phase=after`.
- [ ] Lane 6. Resubmit the before survey. Save `survey-upsert.png`. Pass when the existing row updates and no duplicate is created.
- [ ] Lane 7. Comment with a name is scrubbed before storage. Save `survey-comment-pii.png`. Pass when the stored comment contains `[name]` and no name.
- [ ] Lane 8. Leader B opens Leader A survey response via API or URL. Save `survey-rls.png`. Pass when the query returns zero rows.
- [ ] Lane 9. `zh-Hant` leader sees Chinese survey items and validation. Save `survey-zh.png`. Pass when Chinese copy renders and submits.
- [ ] Lane 10. Pastor does not see an individual leader's survey answers on `/pastor/care`. Save `survey-pastor-no-individual.png`. Pass when no individual item answer renders.

**Verify, perf.** Tests alone are not sufficient verification. A PR is verified only when its unit, live, and perf boxes are all checked.

- [ ] Metric. Survey form load and submit round trip at trunk and head.
- [ ] Probe. Playwright timing marks on `/leader/pilot-survey`, run at trunk and head, interleaved. Trunk lacks the route, so record that and use absolute budgets.
- [ ] Baseline. Record that trunk returns 404 for the survey route.
- [ ] Rule. Head fails if form load exceeds 1.2 s or submit round trip exceeds 1.0 s locally.

**Review gate.** The operator reviews before merge.

- [ ] Copy lane 2 and lane 5 screenshots into `app/docs/pilot/media/pr-10-review-survey.png`.
- [ ] Record a 30 to 60 second video of before submit, locked after, and open after. Save it as `app/docs/pilot/media/pr-10-review.mp4`.
- [ ] Post the screenshots and the video in chat. Stop at merge-ready. Wait for the operator's click.

**Merge.**

- [ ] Root's clean verdict at the exact head SHA.
- [ ] Bugbot triage done.
- [ ] Rebased onto current trunk after the verdict, patch-id unchanged.
- [ ] Operator lands PR-10 from the verified stack.

## PR-11 Build the pilot scorecard engine and pastor scorecard (PR-11)

**Depends on.** PR-06 and PR-10.

**Files.**

- [ ] Create `app/src/lib/pilot/scorecard.ts`.
- [ ] Create `app/src/lib/pilot/__tests__/scorecard.test.ts`.
- [ ] Create `app/src/app/pastor/scorecard/page.tsx`.
- [ ] Create `app/src/components/pilot/scorecard.tsx`.
- [ ] Create `app/src/app/api/pastor/scorecard/export/route.ts`.
- [ ] Edit `app/src/app/pastor/care/page.tsx` to link to `/pastor/scorecard`.
- [ ] Edit `app/src/lib/data/demo.ts` and `app/src/lib/data/supabase.ts` with the scorecard query methods.
- [ ] Edit `app/messages/en.json` and `app/messages/zh-Hant.json`.

**Build.**

- [ ] Define `PilotScorecard` as church id, period start and end, list of `FlagOutcome` with flag id, kind of `crisis_checkin` or `support_request`, group id, createdAt, firstContactAt, hoursToFirstContact, met48h, and the flag rows that still have no contact.
- [ ] Count first contact as the earliest `follow_up` created or completed after the flag or `care_note` created after the flag in the same group by a leader or pastor. A crisis check-in and an open support request each create one flag. A flag with no contact stays unmet and appears in an open flags list.
- [ ] Add weekly buckets starting Monday in the church locale. Compute active leaders as leaders with a profile in the church, leadersCheckedIn as distinct leader check-in authors per week, leaderCheckinRate, memberPrayers as member-authored prayers, answeredPrayers, prayedCount, and activeGroupsWithPrayer.
- [ ] Compute survey section as invited leaders, before count, after count, matched pairs, mean before and after for each item, and mean delta per item from `pilot_leader_surveys`.
- [ ] Build `/pastor/scorecard` with period selector, flag table with 48-hour badge, weekly table, survey summary, and CSV export through the RLS-scoped pastor client. Demo mode renders the seeded demo church rows with no Supabase env.

**You see.**

- [ ] A pastor opens `/pastor/scorecard` and sees every crisis and support flag in the selected week with met or missed 48-hour contact, weekly leader check-in and prayer totals, and before and after survey means for their own church only.

**Verify, unit.** Tests alone are not sufficient verification. A PR is verified only when its unit, live, and perf boxes are all checked.

- [ ] `scorecard.test.ts` covers a flag contacted at 47h59m, a flag contacted at 48h01m, a care note as first contact, a follow-up before the flag not counting, an open flag with no contact, a crisis check-in plus support request as two flags, weekly prayer counts, and matched survey pairs. Run `cd app && npm test -- scorecard`.
- [ ] Existing `cd app && npm test`, `npm run typecheck`, and `npm run lint` stay green.

**Verify, live.** Tests alone are not sufficient verification. A PR is verified only when its unit, live, and perf boxes are all checked. Ten lanes on `inherit-parent` at the PR head, per the boot recipe.

- [ ] Lane 1. Regression lane against trunk. Open `/pastor/care` at trunk and head. Save `scorecard-link.png`. Pass when head adds the scorecard link and the care overview matches trunk.
- [ ] Lane 2. Demo pastor opens `/pastor/scorecard`. Save `scorecard-demo.png`. Pass when flag outcomes, weekly activity, and survey summary render from seeded data.
- [ ] Lane 3. Hosted flag contacted by a care note within 48 hours. Save `scorecard-met48.png`. Pass when the flag row shows met with hours under 48.
- [ ] Lane 4. Hosted flag contacted after 48 hours. Save `scorecard-missed48.png`. Pass when the row shows missed and hours over 48.
- [ ] Lane 5. Open flag with no contact. Save `scorecard-open-flag.png`. Pass when the open flags list names the group and flag kind with no member name.
- [ ] Lane 6. Weekly leader check-in table. Save `scorecard-weekly-checkin.png`. Pass when the rate equals checked leaders over active leaders for the week.
- [ ] Lane 7. Weekly prayer activity table. Save `scorecard-prayer.png`. Pass when member prayer count, answered count, and prayed count match seeded rows.
- [ ] Lane 8. Survey summary shows matched pairs and before and after means. Save `scorecard-survey.png`. Pass when only leaders with both phases count in the mean delta.
- [ ] Lane 9. Export CSV. Save `scorecard-export.png`. Pass when the downloaded CSV has the same numbers as the screen and no member names or free text.
- [ ] Lane 10. Pastor B cannot load Church A scorecard or export. Save `scorecard-isolation.png`. Pass when isolation is denied and CSV returns no Church A rows.

**Verify, perf.** Tests alone are not sufficient verification. A PR is verified only when its unit, live, and perf boxes are all checked.

- [ ] Metric. Scorecard query and first render time for a seeded church with 20 groups, 40 leaders, and 5000 evidence rows over five runs at head. Trunk lacks the scorecard, so record that and use an absolute budget.
- [ ] Probe. Playwright timing of `/pastor/scorecard` and the export route against seeded staging, five runs, interleaved with a demo run.
- [ ] Baseline. Record that trunk has no scorecard route and record the first seeded head run.
- [ ] Rule. Head fails if median scorecard first render exceeds 1.5 s, export exceeds 1.0 s, or any count query runs longer than 500 ms.

**Review gate.** The operator reviews before merge.

- [ ] Copy lane 2 and lane 4 screenshots into `app/docs/pilot/media/pr-11-review-scorecard.png`.
- [ ] Record a 30 to 60 second video of the pastor scorecard and CSV export. Save it as `app/docs/pilot/media/pr-11-review.mp4`.
- [ ] Post the screenshots and the video in chat. Stop at merge-ready. Wait for the operator's click.

**Merge.**

- [ ] Root's clean verdict at the exact head SHA.
- [ ] Bugbot triage done.
- [ ] Rebased onto current trunk after the verdict, patch-id unchanged.
- [ ] Operator lands PR-11 from the verified stack.

## PR-12 Add the operator cross-church scorecard and exports (PR-12)

**Depends on.** PR-11.

**Files.**

- [ ] Create `app/src/lib/pilot/operator.ts`.
- [ ] Create `app/src/app/ops/pilot/page.tsx` and `app/src/app/api/ops/pilot/export/route.ts`.
- [ ] Create `app/src/lib/pilot/__tests__/operator.test.ts`.
- [ ] Edit `app/.env.example` with `PILOT_OPERATOR_EMAILS=` and a note that it is server-only.
- [ ] Edit `app/messages/en.json` and `app/messages/zh-Hant.json`.

**Build.**

- [ ] Add `PILOT_OPERATOR_EMAILS` as a comma-separated server-only allowlist and a `requireOperator` helper in `operator.ts` that checks the signed-in Supabase email and returns not found for missing config, signed-out users, and non-allowlisted users.
- [ ] Build the operator data loader on the server with the service role, returning one `PilotScorecard` per active pilot church plus an aggregate row with totals, weighted 48-hour rate, weekly sums, and matched survey pairs across churches. Never return member names, member ids, prayer bodies, or free text.
- [ ] Build `/ops/pilot` with per-church tabs, aggregate row, weekly trend, open 48-hour flags, survey deltas, and CSV export. Keep the route out of leader and pastor navigation.
- [ ] Add demo mode behavior where `/ops/pilot` returns not found unless a demo operator cookie matches a configured demo allowlist, so default demo stays closed.

**You see.**

- [ ] An allowlisted operator opens `/ops/pilot`, sees the 3 churches and an aggregate scorecard with no member personal data, and downloads one CSV with per-church and aggregate sections.

**Verify, unit.** Tests alone are not sufficient verification. A PR is verified only when its unit, live, and perf boxes are all checked.

- [ ] `operator.test.ts` asserts allowlist parsing, non-allowlisted denial, aggregate math for 48-hour rate as met over total flags, and weekly sums across churches. Run `cd app && npm test -- operator`.
- [ ] Existing `cd app && npm test`, `npm run typecheck`, and `npm run lint` stay green.

**Verify, live.** Tests alone are not sufficient verification. A PR is verified only when its unit, live, and perf boxes are all checked. Ten lanes on `inherit-parent` at the PR head, per the boot recipe.

- [ ] Lane 1. Regression lane against trunk. Open `/ops/pilot` as an allowlisted user at trunk and head. Save `ops-dashboard.png`. Pass when trunk returns 404, recorded, and head renders the operator view.
- [ ] Lane 2. Signed-out visit to `/ops/pilot`. Save `ops-signed-out.png`. Pass when the route returns not found.
- [ ] Lane 3. Signed-in pastor who is not on the allowlist opens `/ops/pilot`. Save `ops-pastor-denied.png`. Pass when the route returns not found.
- [ ] Lane 4. Allowlisted operator sees all 3 pilot churches. Save `ops-three-churches.png`. Pass when three church tabs and one aggregate row render.
- [ ] Lane 5. Per-church scorecard matches the pastor scorecard for Church 1. Save `ops-parity.png`. Pass when flag and weekly numbers match.
- [ ] Lane 6. Aggregate row totals. Save `ops-aggregate.png`. Pass when flag counts equal the sum of the three churches and the 48-hour rate is total met over total flags.
- [ ] Lane 7. Open flags across all three churches. Save `ops-open-flags.png`. Pass when every open flag names church, group, kind, and age with no member name.
- [ ] Lane 8. Operator CSV export. Save `ops-export.png`. Pass when the CSV contains per-church and aggregate sections and no prayer body or member name.
- [ ] Lane 9. Missing `PILOT_OPERATOR_EMAILS` config. Save `ops-no-config.png`. Pass when `/ops/pilot` returns not found.
- [ ] Lane 10. Demo mode with default cookie. Save `ops-demo-closed.png`. Pass when `/ops/pilot` returns not found and all existing demo care pages still render.

**Verify, perf.** Tests alone are not sufficient verification. A PR is verified only when its unit, live, and perf boxes are all checked.

- [ ] Metric. Operator aggregate load and CSV export time for 3 churches with the seeded 20 groups and 5000 evidence rows each.
- [ ] Probe. Playwright timing and `curl` timing on `/ops/pilot` and `/api/ops/pilot/export`, five runs, at head. Trunk has no route, so record that and use absolute budgets.
- [ ] Baseline. Record that trunk returns 404 for the route.
- [ ] Rule. Head fails if aggregate load exceeds 2.0 s, CSV export exceeds 1.5 s, or the view leaks any member identifier in the response body.

**Review gate.** The operator reviews before merge.

- [ ] Copy lane 4 and lane 7 screenshots into `app/docs/pilot/media/pr-12-review-ops.png`.
- [ ] Record a 30 to 60 second video of the operator view, church tabs, and CSV export. Save it as `app/docs/pilot/media/pr-12-review.mp4`.
- [ ] Post the screenshots and the video in chat. Stop at merge-ready. Wait for the operator's click.

**Merge.**

- [ ] Root's clean verdict at the exact head SHA.
- [ ] Bugbot triage done.
- [ ] Rebased onto current trunk after the verdict, patch-id unchanged.
- [ ] Operator lands PR-12 from the verified stack.

## PR-13 Add pilot preflight and the 3-church onboarding runbook (PR-13)

**Depends on.** PR-09, PR-10, PR-11, and PR-12.

**Files.**

- [ ] Create `app/src/lib/pilot/preflight.ts`.
- [ ] Create `app/scripts/pilot-preflight.ts`.
- [ ] Edit `app/package.json` with `"pilot:preflight": "tsx scripts/pilot-preflight.ts"`.
- [ ] Create `app/docs/pilot/onboarding.md`.
- [ ] Create `app/docs/pilot/runbook.md`.
- [ ] Create `app/docs/pilot/scorecard.md`.
- [ ] Edit `app/.env.example` and `app/README.md`.
- [ ] Create `app/src/lib/pilot/__tests__/preflight.test.ts`.

**Build.**

- [ ] Build preflight checks for required env vars, Supabase migration ledger containing every migration through `20261218050000_pilot_leader_surveys.sql`, catalog resource count above zero, three active pilot churches with active care links and matched leaders, at least one before survey per leader, and demo mode warning when env is absent.
- [ ] Make `pilot-preflight.ts` print one pass or fail line per check, exit non-zero on any fail, and never print secret values.
- [ ] Write `onboarding.md` as the 3-church path. Cover staging dry run, production migrations, catalog seed, one provision command per church, pastor magic-link and consent, leader sign-in and before survey, week two leader check-in, wave-two member link and QR handout, and weekly scorecard review. Mark each step with an owner and a check.
- [ ] Write `runbook.md` for the 48-hour rule, including the daily open-flag check in `/pastor/scorecard` and `/ops/pilot`, who contacts a flagged group, how a care note or follow-up closes the clock, and the weekly Monday export. Write `scorecard.md` with the definitions and proposed thresholds used in PR-11 and PR-12.
- [ ] Update `README.md` to point to the pilot docs and the new scripts, and keep demo quick-start unchanged.

**You see.**

- [ ] `npm run pilot:preflight` prints a pass for every check on a ready preview and fails with a named line for each missing env, migration, church, leader, or survey. The onboarding doc gives one ordered checklist per church.

**Verify, unit.** Tests alone are not sufficient verification. A PR is verified only when its unit, live, and perf boxes are all checked.

- [ ] `preflight.test.ts` asserts each check fails with a named reason for a missing env, missing migration, zero catalog rows, church without care link, and leader without before survey. Run `cd app && npm test -- preflight`.
- [ ] Existing `cd app && npm test`, `npm run typecheck`, `npm run lint`, `npm run build`, and `npm run e2e` stay green.

**Verify, live.** Tests alone are not sufficient verification. A PR is verified only when its unit, live, and perf boxes are all checked. Ten lanes on `inherit-parent` at the PR head, per the boot recipe.

- [ ] Lane 1. Regression lane against trunk. Run `npm run pilot:preflight` with no env at trunk and head. Save `preflight-demo.png`. Pass when trunk lacks the script, recorded, and head prints a demo-mode pass with warning and exits 0.
- [ ] Lane 2. Preflight on the seeded staging preview. Save `preflight-hosted.png`. Pass when every check passes and exit is 0.
- [ ] Lane 3. Remove one required env var and run preflight. Save `preflight-missing-env.png`. Pass when the named var check fails, exit is non-zero, and no secret value prints.
- [ ] Lane 4. Drop one migration from staging and run preflight. Save `preflight-missing-migration.png`. Pass when the migration check fails with the missing timestamp.
- [ ] Lane 5. Leader without a before survey triggers a preflight fail. Save `preflight-missing-survey.png`. Pass when the leader or group is named without personal member data.
- [ ] Lane 6. Open `app/docs/pilot/onboarding.md` from the README link. Save `onboarding-doc.png`. Pass when the 3-church checklist and wave-one and wave-two sections render.
- [ ] Lane 7. Open `app/docs/pilot/runbook.md`. Save `runbook-doc.png`. Pass when the 48-hour daily check and escalation owner are present.
- [ ] Lane 8. Open `app/docs/pilot/scorecard.md`. Save `scorecard-doc.png`. Pass when the thresholds match the values in `scorecard.ts`.
- [ ] Lane 9. Full demo regression, reset demo data, then walk member care link, leader care, pastor warning, hub CSV import, survey, and session plan. Save `demo-full-regression.png`. Pass when every existing feature works in demo mode.
- [ ] Lane 10. Full e2e suite on the PR head. Save `e2e-green.png`. Pass when `npm run e2e` exits 0 and includes the original care hub and smoke specs.

**Verify, perf.** Tests alone are not sufficient verification. A PR is verified only when its unit, live, and perf boxes are all checked.

- [ ] Metric. Preflight runtime against the seeded staging preview, and production build time and first-load JS size compared with trunk.
- [ ] Probe. `time npm run pilot:preflight` at head and `npm run build` at trunk and head, interleaved.
- [ ] Baseline. Record trunk build time and route first-load JS first.
- [ ] Rule. Head fails if preflight exceeds 10 s, any route first-load JS grows more than 10% over trunk, or `npm run build` exceeds trunk by more than 20%.

**Review gate.** The operator reviews before merge.

- [ ] Copy lane 2 and lane 6 screenshots into `app/docs/pilot/media/pr-13-review-preflight.png`.
- [ ] Record a 30 to 60 second video of preflight passing and the onboarding checklist. Save it as `app/docs/pilot/media/pr-13-review.mp4`.
- [ ] Post the screenshots and the video in chat. Stop at merge-ready. Wait for the operator's click.

**Merge.**

- [ ] Root's clean verdict at the exact head SHA.
- [ ] Bugbot triage done.
- [ ] Rebased onto current trunk after the verdict, patch-id unchanged.
- [ ] Operator lands PR-13 from the verified stack.

## Close the program

- [ ] Every box above is checked with its evidence.
- [ ] The operator has received the 3-church onboarding path, the scorecard definitions, and the launch-go checklist.
- [ ] Reply to the operator with the report the execution playbook names.

## Appendix A. Prototype evidence

No throwaway prototypes were run for this plan. The evidence base is the statechart replay in `Leading-Well-statecharts.pdf` checked against the app on 2 December 2026. It records four defects. A person in crisis does not always see helplines first and sees none on failed submit. Personal details appear on leader season screens and escape the scrubber in four named examples. The recommendation engine fills defaults for unanswered areas and skipped confidence. Those four findings became PR-01 to PR-04. The operator answered three plan questions before drafting. The scorecard lives in operator and pastor views. The 48-hour rule stops at first logged follow-up or care note contact. Members join wave two through the existing zero-login group link. Open questions that stay unproven until execution are the hosted Supabase latency budgets in PR-06, PR-11, and PR-12, and the live RLS behavior on staging in PR-05 and PR-07.

## Appendix B. Alternatives rejected

- One Supabase project and one Vercel project per church was rejected because the pilot runs on one shared deployment with per-church RLS.
- Member accounts with magic-link sign-in were rejected because wave two stays on the zero-login member link and keeps the current privacy model.
- A separate signed church agreement was rejected because consent is in-app only.
- An external survey form for the leader before-and-after survey was rejected because the scorecard reads matched leaders in-app and keeps the single deployment.
- A SQL-only scorecard with manual exports was rejected because the operator chose both an operator view and a pastor view inside the app.
- Closing the 48-hour clock at flag resolution was rejected because the operator chose first logged follow-up or care note contact as the gate.

## Appendix C. Risks

- Cross-church data leak through a missing policy or service-role misuse. Owned by PR-05 and PR-07. The owner watches `verify-rls.ts` and every live lane that asserts denial.
- Crisis helplines regress on a new failure path. Owned by PR-01. The owner watches all four failure lanes and the DOM-order unit test.
- PII scrubber still misses a name pattern or over-redacts normal prose. Owned by PR-03 and PR-10. The owner watches the fixed fixtures and the non-redaction fixtures on every PR.
- Recommendation defaults creep back into the engine. Owned by PR-04. The owner watches the untouched-area and skipped-confidence tests.
- Staging and production Supabase share a project. Owned by the boot recipe and PR-05 to PR-12. The owner requires `STAGING_` variables for hosted lanes and checks the project ref before any lane runs.
- Vercel demo store is ephemeral at `/tmp`. Owned by PR-13. The owner keeps demo lanes local and treats hosted pilots as Supabase only.
- Small sample size in the scorecard hides a miss or exposes a person. Owned by PR-11 and PR-12. The owner checks aggregates only, no member names, and flags open rows individually.
- Operator allowlist is misconfigured. Owned by PR-12. The owner watches the missing-config denial lane and keeps the allowlist server-only.

## Appendix D. Links and reading list

- `PRD.md` and `app/README.md` for the product rules and current architecture.
- `Leading-Well-statecharts.pdf` for the four replayed defects and the statechart rules behind PR-01 to PR-04.
- `app/supabase/migrations/20261114000000_init.sql` and `20261114010000_lock_submit_rpc.sql` for the existing tables, RLS helpers, and RPC lock pattern.
- `app/src/lib/care/types.ts`, `repo.ts`, `privacy.ts`, `engine.ts`, and `service.ts` for the care domain and privacy tiers.
- `app/src/lib/data/demo.ts` and `supabase.ts` for the two repo implementations that must stay in parity.
- `app/src/lib/engine/needs.ts`, `recommend.ts`, `pii.ts` for PR-03 and PR-04.
- PR-05, PR-07, PR-08, and PR-10 get `pstack/skills/how/SKILL.md` and `pstack/skills/interrogate/SKILL.md` before build.
- The decision trail follows `pstack/skills/show-me-your-work/SKILL.md` and stays local unless the operator asks for a committed record.

## Appendix E. Pilot scorecard definitions

- Crisis flag. A check-in with `crisis=true` creates a flag at its `created_at`. One check-in is one flag.
- Support flag. A `support_request` with `status=open` creates a flag at its `created_at`. Resolving it does not erase the flag outcome.
- First logged contact. The earliest `follow_up` created or completed after the flag, or `care_note` created after the flag, in the same group, authored by a leader or pastor. Contact before the flag does not count.
- 48-hour rule. Met when first contact is at or before `flag.created_at + 48 hours`. A flag with no contact stays open and counts as missed for the period once it is older than 48 hours.
- Weekly leader check-in. Monday to Sunday in the church locale. Active leaders are profiles with role `leader` in the church. Checked leaders are distinct leader check-in authors that week. Rate equals checked over active.
- Weekly prayer activity. Member-authored prayers posted that week, prayers marked answered that week, and total prayed counts that week, per church and per group. Active groups with prayer counts groups with at least one member prayer or three prayed taps that week.
- Leader before-and-after survey. Six Likert items scored 1 to 5. Before is captured from consent to `after_survey_at`. After is captured after `after_survey_at`. Only leaders with both phases in the same cycle enter matched pairs and mean deltas.
- Proposed pass thresholds for pilot review, adjustable by the operator. 48-hour rule at 100% of flags with contact within 48 hours. Weekly leader check-in at 80% of active leaders or more. Prayer activity at one or more member prayer or three or more prayed taps in 80% of active groups per week. Survey at 80% of leaders with matched before and after. These thresholds live in `scorecard.ts` so the doc and the screen agree.

## Appendix F. 3-church onboarding path

1. Operator prepares staging and production. Apply migrations, seed the catalog, and run `npm run pilot:preflight -- --dry-run` for each church config. The dry run lists church, pastor, groups, leaders, and care links with zero writes.
2. Operator provisions each church with `npm run pilot:provision -- --pilot-key <key> --name <name> --locale <locale> --pastor-email <email> --group "<group>:<leader email>"`. Save the printed invite code, care URLs, and magic links in the operator's private checklist. Re-running the same key is safe.
3. Pastor opens the magic link, accepts the in-app pilot consent, confirms groups, leaders, and care links in `/pastor/care` and `/pastor/hub`, and imports any existing CSV records.
4. Each leader opens the magic link, accepts in-app consent, opens their group in `/leader/care/<groupId>`, completes the before survey at `/leader/pilot-survey`, and shares the group link or QR with members after wave two opens.
5. Wave one runs two weeks with leaders and pastors only. Weekly Monday review in `/pastor/scorecard` and `/ops/pilot` checks open flags, leader check-in rate, and prayer activity. Every crisis or support flag gets a logged follow-up or care note within 48 hours.
6. Wave two. Leaders hand out the zero-login group link or QR. Members read the in-app consent copy and tick the box on their first prayer or check-in. No member account is created.
7. Pilot close. After the pilot window, leaders complete the after survey. Operator exports the per-church and aggregate CSV and compares before and after means, 48-hour contact rate, weekly check-in rate, and prayer activity per church.

---

# Findings remediation plan (2026-12-19)

## Context

PR-01 to PR-13 are open as PRs #2 to #14 on the `Further-epxloration-Dec-2` stack. Unit, typecheck, lint, build and demo e2e checks pass, but live browser testing with `pierridotite/web-agent-testers`, PR review checks, and the Jira sync exposed six gaps that must close before the shared pilot deployment is safe and pleasant to use:

- **F1. Duplicate language control.** `/care/demo-care` and `/s/demo` render the global `SiteHeader` language toggle and a second page-level `LanguageToggle` (`src/components/site-header.tsx:40`, `src/app/care/[token]/page.tsx:41`, `src/components/survey/survey-form.tsx:261`). web-agent-testers persona `tom` saw two EN/繁中 button pairs on member care.
- **F2. Support, consent and member actions are buried on small screens.** `/care/demo-care` is 2437 px tall at 320 px width; the quiet `CrisisResources` block sits at y≈2139 px, and the prayer and check-in forms sit below the long seeded prayer board. This is the same root cause as the PR-01 lane 7 failure.
- **F3. Checkbox targets are below 24×24 px.** Raw `<input type="checkbox">` controls in `prayer-form.tsx`, `pulse-form.tsx`, `survey-form.tsx` and staff forms are 12×12 px. web-agent-testers reported 3 targets under 24 px on the member prayer form.
- **F4. Hosted staging verification was not executed.** `STAGING_SUPABASE_URL`, `STAGING_SUPABASE_ANON_KEY`, and `STAGING_SUPABASE_SERVICE_ROLE_KEY` are unset, so PR-05 to PR-13 RLS, SQL, provisioning and hosted e2e lanes are unverified on a real staging database.
- **F5. Jira cannot represent In Review.** The CGAI workflow only exposes To Do, In Progress and Done. PR-01 to PR-13 are In Progress with an `in-review` label and status comments. This needs an operator workflow fix or a recorded convention.
- **F6. Verification artefact dirtying a PR.** PR-13 includes a modified tracked `app/verify/screenshots/pastor-care.png` generated by the e2e run. E2E runs must not mutate tracked files.
- **F7. Quality benchmark not yet run.** The loop's final top-tier critic fan-out against the Planning Center benchmark has not happened.

The goal is a clean, mobile-first member and staff experience, a fully verified staging path, clean PR/artefact hygiene, and an independent quality gate that matches the Planning Center bar for clarity, accessibility, and recovery.

## Program rules for this remediation

- Work in new branches based on `pilot/pr-13-preflight-docs` while the PR-05 to PR-13 stack is open; retarget to `Further-epxloration-Dec-2` only after the stack lands.
- Keep every existing `data-testid`, route, demo cookie, and hosted path.
- Every fix names its evidence: existing test result, new test result, Playwright screenshot, web-agent-testers trace/test, or staging log.
- Do not merge any PR; stop at merge-ready with operator review media for every interaction change.
- Use the same review media folder `app/docs/pilot/media/` for before/after screenshots and videos, with no member names or free text.

## FIX-01 Single language control and mobile-first member care

**Depends on.** PR-01 and PR-08 stack.

**Files.**

- [ ] Edit `app/src/app/care/[token]/page.tsx`.
- [ ] Edit `app/src/components/survey/survey-form.tsx`.
- [ ] Add `app/e2e/member-care-mobile.spec.ts`.

**Build.**

- [ ] Delete the `LanguageToggle` import and render from the member care page header (`src/app/care/[token]/page.tsx` lines 2 and 41). The root `SiteHeader` in `src/components/site-header.tsx` remains the single language control for every route.
- [ ] Delete the `LanguageToggle` import and render from `SurveyForm` (`src/components/survey/survey-form.tsx` lines 6 and 261); keep the group and season heading and progress bar. The global header keeps the control reachable on `/s/[token]`.
- [ ] Reorder the member care page children in `MemberCarePage`: group header, quiet `<CrisisResources prominent={false} locale={locale} />`, add-prayer card, check-in card, then the prayer board card. Keep `member-care-page`, `member-prayer-list`, `member-prayer-form`, `member-pulse-form`, and all form test ids.
- [ ] Add `app/e2e/member-care-mobile.spec.ts` with Playwright checks:
  - At 390×844 on `/care/demo-care`, exactly one EN button and one 繁中 button are visible; the quiet support heading (`supportTitle`) has a bounding box fully inside the viewport before any scrolling.
  - At 320×568, the quiet support heading is visible before scrolling, `member-prayer-form` and `member-pulse-form` appear before `member-prayer-list`, and `document.documentElement.scrollWidth <= 320`.
  - At 390×844 on `/s/demo`, the intro step has exactly one EN/繁中 button pair.
- [ ] Re-run web-agent-testers persona `tom` against `/care/demo-care` at 320×568 and save the trace, test and screenshots under a persistent `web-agent-testers/` run folder; record the path in the PR body.

**Verification.**

- [ ] `cd app && npx playwright test e2e/member-care-mobile.spec.ts` passes.
- [ ] Existing `npx playwright test e2e/care-hub.spec.ts e2e/smoke.spec.ts` passes; `npm test`, `npm run typecheck`, `npm run lint` stay green.
- [ ] `wat start http://localhost:3100/care/demo-care --as tom` followed by `wat look` shows no duplicate language buttons and no support heading below the first viewport.
- [ ] Capture before/after at 390×844 and 320×568 in `app/docs/pilot/media/fix-01-*.png`.

## FIX-02 Accessible 24 px checkbox targets across member, survey and staff forms

**Depends on.** FIX-01 branch.

**Files.**

- [ ] Add `app/src/components/ui/checkbox.tsx` (or export `Checkbox` and `checkboxClass` from `app/src/components/ui/input.tsx`).
- [ ] Edit `app/src/components/care/prayer-form.tsx`, `app/src/components/care/pulse-form.tsx`, `app/src/components/survey/survey-form.tsx`.
- [ ] Edit `app/src/app/leader/page.tsx`, `app/src/app/leader/care/[groupId]/page.tsx`, `app/src/app/pastor/care/[groupId]/page.tsx`, `app/src/app/pastor/resources/[id]/page.tsx`.
- [ ] Add `app/e2e/checkbox-targets.spec.ts`.

**Build.**

- [ ] Define one reusable `Checkbox` input with `size-6 shrink-0 accent-primary` (24×24 px minimum), preserving `type="checkbox"`, `data-testid`, `checked`, `defaultChecked`, `onChange`, `name`, and `disabled` props. Put every checkbox inside a label whose row has `min-h-11 items-center` where it is a form choice.
- [ ] Replace the raw checkboxes in the member prayer form (`prayer-share-pastor`, `prayer-anonymous`, `prayer-consent`), member pulse form (`pulse-share-name`, `pulse-share-pastor`, `pulse-wants-contact`, `pulse-consent`), survey share-name checkbox (`share-name`), leader care forms (`share_with_pastor`, `rightnow`), pastor group care form, and pastor resource tag checkboxes. Do not change visible copy or test ids.
- [ ] Add `app/e2e/checkbox-targets.spec.ts` that scrolls each checkbox into view and asserts `boundingBox().width >= 24` and `height >= 24` on `/care/demo-care` (prayer and check-in forms), `/s/demo` (step F), `/leader`, `/leader/care/group-demo`, `/pastor/care/group-demo`, and `/pastor/resources/[id]`. It also asserts the consent submit button is disabled until `prayer-consent` is checked.
- [ ] Re-run `wat` size checks on `/care/demo-care` and record that no checkbox appears in the under-24 px list.

**Verification.**

- [ ] `cd app && npx playwright test e2e/checkbox-targets.spec.ts` passes.
- [ ] Existing care-hub, smoke, season-privacy and hosted-skip specs pass; full `npm test`, `npm run typecheck`, `npm run lint` stay green.
- [ ] Screenshots `app/docs/pilot/media/fix-02-member-checkboxes.png` and `fix-02-survey-checkbox.png` show 24 px targets and unchanged copy.

## FIX-03 Clean e2e artefacts and settle the Jira status convention

**Depends on.** None; independent of the UI fixes.

**Files.**

- [ ] Edit `app/e2e/care-hub.spec.ts` and `app/e2e/season-privacy.spec.ts` where screenshots are written.
- [ ] Add `app/docs/pilot/jira-sync.md`.
- [ ] Restore `app/verify/screenshots/pastor-care.png` on the PR-13 branch to the version at the PR-12 head, removing the generated binary diff from PR-13.

**Build.**

- [ ] Change e2e screenshot writes to use `process.env.E2E_SCREENSHOT_DIR ?? path.join(os.tmpdir(), "leading-well-e2e-screenshots")`, or only write into `verify/screenshots` when `E2E_SCREENSHOTS=1`. Ensure `npm run e2e` leaves `git status --short` clean.
- [ ] In PR-13, revert only the generated `app/verify/screenshots/pastor-care.png` change to the PR-12 version; do not rewrite unrelated commits.
- [ ] Document the Jira sync rule in `app/docs/pilot/jira-sync.md`: CGAI workflow currently exposes To Do, In Progress and Done. Use status In Progress plus the `in-review` label, add a comment naming modified files and evidence, and move to Done only after merge. If an operator adds In Review to the CGAI workflow, transition all thirteen issues from the label queue and remove the label.
- [ ] Update CGAI-49 to CGAI-61 after the fix PRs merge or after the workflow change, using the same status-comment rule.

**Verification.**

- [ ] `cd app && npm run e2e` passes and `git status --short` shows no modified tracked screenshot.
- [ ] `git show pilot/pr-13-preflight-docs --stat` no longer lists `app/verify/screenshots/pastor-care.png`.
- [ ] Jira comment and label updates are visible on all thirteen issues.

## FIX-04 Staging verification harness and hosted lane execution

**Depends on.** PR-05 to PR-13 stack and FIX-01/02 branches for hosted UI checks.

**Files.**

- [ ] Add `app/scripts/check-staging-env.ts` and package script `"pilot:staging-check": "tsx scripts/check-staging-env.ts"`.
- [ ] Create `app/docs/pilot/staging-verification.md`.
- [ ] Extend `app/e2e/care-hub-hosted.spec.ts` with hosted persona assertions and a skip-only guard when `STAGING_*` is absent.

**Build.**

- [ ] `check-staging-env.ts` prints one pass/fail line per required variable (`STAGING_SUPABASE_URL`, `STAGING_SUPABASE_ANON_KEY`, `STAGING_SUPABASE_SERVICE_ROLE_KEY`) without ever printing a value. It fails if any is missing, and if `STAGING_SUPABASE_URL` equals `NEXT_PUBLIC_SUPABASE_URL` or `SUPABASE_SERVICE_ROLE_KEY` is set for production in the same shell, to prevent staging lanes hitting production.
- [ ] `docs/pilot/staging-verification.md` gives the exact operator sequence: export staging variables, `npm run pilot:staging-check`, apply migrations (`supabase db reset` or migration push to staging only), `psql "$STAGING_SUPABASE_URL" -f supabase/tests/care_hub.sql`, `npm run verify:rls`, `npm run pilot:preflight`, `npm run pilot:provision -- --config pilot.json --dry-run`, real provision on staging, and hosted web-agent-testers run.
- [ ] Add hosted checks for: member care link renders and posts prayer with consent version; leader consent gate and group care; pastor scorecard and CSV export; operator allowlist denial and cross-church denial; `verify:rls` all assertions pass; migration ledger includes all eight migrations.
- [ ] Run the sequence once credentials exist. Record logs under `app/docs/pilot/media/` and paste pass lines in the PR body. If credentials stay absent, keep the PR blocked and record the exact missing variables on CGAI-53 to CGAI-61.

**Verification.**

- [ ] Without credentials: `npm run pilot:staging-check` exits non-zero naming each missing variable and never prints a secret.
- [ ] With staging credentials: `npm run pilot:staging-check`, SQL tests, `npm run verify:rls`, `npm run pilot:preflight` and hosted Playwright specs all pass; `STAGING_SUPABASE_URL` differs from any production URL.
- [ ] Re-run `web-agent-testers` against the staging URL with personas `nadia`, `tom`, `arjun` (and `ines` after `wat setup` fixes Firefox) and save reports.

## FIX-05 Top-tier critic fan-out and Planning Center quality benchmark

**Depends on.** FIX-01 to FIX-04.

**Files.**

- [ ] Add `app/docs/pilot/quality-benchmark.md` with the rubric and results.
- [ ] Save critique reports and screenshots under `app/docs/pilot/media/` or a local decision trail; do not commit any member data or secrets.

**Build.**

- [ ] At the fixed HEAD of the remediation stack, fan out four independent critic agents in parallel, each reading the diffs and running the real demo or staging app:
  1. **Accessibility and mobile UX critic.** Checks touch targets (24×24), focus order, language controls, screen reader labels, 200% zoom, dark contrast, 320/360/390 px layouts, and whether member actions, consent and support are reachable in the first viewport. Benchmarks clarity and mobile density against Planning Center.
  2. **Privacy and security critic.** Reviews care RLS, RPC locking, token validation, redaction at the database boundary and `projectForViewer`, consent gating, PII scrubber fixtures, cross-church isolation, service-role usage, and secret handling. Attempts to break the boundaries.
  3. **Product and flow critic.** Benchmarks the core flows and copy against Planning Center: sign-in/onboarding clarity, member prayer and check-in flow, leader care and survey, pastor scorecard, operator view, empty/loading/error states, navigation labels, visual hierarchy and consistency.
  4. **Verification and operations critic.** Audits the receipts against the PR claims: unit, live, perf, hosted staging evidence, SQL assertions, `verify-rls`, preflight, Jira sync comments and PR file boundaries. Flags any unchecked box or missing evidence.
- [ ] Merge findings into one ranked report: severity (critical/high/medium/low), affected screen, evidence link or screenshot, and owner.
- [ ] Fix every critical and high finding in this remediation stack. Fix medium findings or record an explicit operator deferral with reason. Re-run the affected persona and Playwright tests after each fix.
- [ ] Record the final benchmark comparison in `docs/pilot/quality-benchmark.md`: Planning Center dimensions (navigation, onboarding, accessibility, mobile first viewport, visual consistency, recovery/error handling, performance), score, evidence, and any remaining accepted gap.
- [ ] Update CGAI-49 to CGAI-61 with final status comments, PR links, verification evidence, and the Jira convention from FIX-03.

**Verification.**

- [ ] All four critic reports exist and are linked in `app/docs/pilot/quality-benchmark.md`.
- [ ] Zero open critical or high findings; every medium finding is fixed or has an operator-approved deferral.
- [ ] `web-agent-testers` personas `nadia`, `tom`, `arjun` and `ines` run against demo and staging, with `web-agent-testers/REPORT.md` and compiled Playwright tests replaying cleanly.
- [ ] Every Jira issue has an In Progress + `in-review` or native In Review status and a final evidence comment.

## Remediation verification summary

- [ ] `cd app && npm test && npm run typecheck && npm run lint && npm run build && npm run e2e` all pass.
- [ ] `npm run pilot:staging-check` passes with staging credentials, and hosted RLS/SQL/provision/preflight lanes pass.
- [ ] On `/care/demo-care` at 390×844 and 320×568, support is visible before scroll, prayer and check-in forms precede the board, there is one language toggle pair, every checkbox is at least 24×24 px, and the page has no horizontal scroll.
- [ ] On `/s/demo`, `/leader`, `/leader/care/[groupId]`, `/pastor/care`, `/pastor/scorecard`, `/ops/pilot`, every control has an accessible name and target size; language toggle is unique.
- [ ] Every affected PR has before/after screenshots and a short review video under `app/docs/pilot/media/`.
- [ ] `git status --short` is clean after `npm run e2e`; PR-13 diff contains no generated screenshot binary.
- [ ] Critic benchmark report shows zero critical/high findings and all medium items fixed or explicitly deferred by the operator.
- [ ] Jira CGAI-49 to CGAI-61 reflect the final state with modified-file and evidence comments.
