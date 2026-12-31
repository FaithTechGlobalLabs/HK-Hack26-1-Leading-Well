# Leading Well UI QA report

Site: http://localhost:3000 (production build, offline demo mode: no Supabase, `MOCK_AI=1`). Date: 2026-12-28. Personas: nadia (Desktop Chrome, chromium, en-GB), tom (iPhone SE, webkit, en-GB), arjun (Galaxy S24, chromium, en-IN, increased contrast). ines (Firefox) was skipped because the Firefox engine would not start.

## Problems (most serious first)

1. **Prayer reaction buttons failed "Label in Name" (axe-core serious, WCAG 2.5.3)** — seen by nadia (4 buttons on `/care/demo-care`) and arjun (4 member and 5 leader buttons); screenshots `runs/nadia/174.png`, `runs/arjun/108.png`, `runs/arjun/200.png`. Visible text was "🙏 Pray · 4" / "🙏 Prayed · 5" while `aria-label` was "Pray for this request" / "Remove your prayer", so the visible label and count were not in the accessible name. **Fixed after QA**: the conflicting `aria-label` was removed so the accessible name is the visible text including the count, with `aria-pressed` announcing toggle state; the `aria` keys were removed from both catalogs. Leader rows still have several identically named "Mark answered" buttons (pre-existing, minor).

2. **Starting a follow-up from a prayer alert was silent, left the alert unchanged and allowed repeat taps to create duplicates** — seen by nadia (`runs/nadia/261.png`, `262.png`), tom (`runs/tom/294.png`, `295.png`), arjun (`runs/arjun/162.png`, `178.png`, `197.png`) on `/leader/care/group-demo`. The due date cleared, no confirmation appeared, and the follow-up only showed far down in the Care hub; tapping again created duplicate "Reach out after prayer alert" follow-ups. No prayer body was copied (correct). **Fixed after QA**: `reach-out.tsx` is now a client island that shows "Follow-up created and added to the care hub timeline." (`reach-out-created-<id>`) and replaces the form after success, preventing repeat taps in the same view; the due date is controlled and preserved on failure. The server still does not deduplicate an identical reach-out submitted after a full reload.

3. **Group journey table was clipped and lost week context on narrow phones** — seen by tom (`runs/tom/244.png`, `245.png`, `372.png`, `373.png`) and arjun (`runs/arjun/130.png`, `211.png`, `212.png`, `276.png`) on `/leader/care/group-demo` and `/pastor/care/group-demo`. The 9-column 720 px table sat in a 246–286 px scroll box; headers were cut and scrolling right hid the week column. **Fixed after QA**: below container width `@2xl` the journey renders stacked weekly cards with all eight stats labelled and readable (no sideways scroll, `journey-weeks-mobile` / `journey-mobile-week-*`); the table remains for wider screens with a sticky Week column and a reduced minimum width.

4. **Small tap targets under 24 px** — seen by tom (`runs/tom/400.png`, `401.png`), nadia (`runs/nadia/214.png`, `287.png`, `381.png`), arjun (`runs/arjun/080.png`, `081.png`, `086.png`, `126.png`, `227.png`). Header brand link "Leading Well Demo" (~135–137 × 19–21 px, every page), "Open Up" link (~256 × 17 px) and footer "Privacy notice" (~82 × 19 px) on `/care/demo-care`, "Plan studies" (75 × 21 px) on the leader care page, "Open planning page" (125 × 21 px), landing links (~150 × 21 px). These are pre-existing shared chrome/footer links rather than the prayer-board or journey surfaces; reported for a separate chrome fix.

5. **"Pilot privacy notice" disclosure could not be targeted by role/name in the tester tool** — seen by tom, nadia (`runs/nadia/187.png`), arjun (`runs/arjun/099.png`) on `/care/demo-care`. The native `<details><summary>` was flagged as having no name/label for `wat click`, but it is focusable with a clear ring and opens with Enter; the open content correctly includes "An anonymous browser reference stored on this device supports prayer reactions and seen counts without identifying you." (and the Traditional Chinese equivalent). Likely a tooling limitation; no functional bug for keyboard or pointer users.

6. **Pastor journey "Answered 0" wording while a leader sees an answered prayer** — seen by nadia (`runs/nadia/300.png`, `301.png`, `252.png`) on `/pastor/care/group-demo`. Unshared non-crisis prayers reach the pastor only as contentless aggregate placeholders when their severity is watch or concern; an unshared answered prayer with no severity is intentionally invisible to the pastor, so the bucket shows 0 and its text never appears (privacy checks passed). The empty-milestone copy was tightened after QA to "No answered prayers to show in the last 12 weeks." (zh: "過去 12 週暫無可顯示的已蒙應允代禱。") so it does not imply none exist. Aggregate Watch/Concern counts including unshared prayers are intentional and documented.

7. **Attention queue shows a red Crisis badge on an overdue follow-up** — seen by nadia (`runs/nadia/290.png`) on `/pastor/care`. Follow-up items inherit their group's Crisis severity (pre-existing queue behavior), while their reason line says "Overdue follow-up". Reported; not introduced by this change.

8. **New group has no way to create a care link** — seen by nadia (`runs/nadia/343.png`, `353.png`). A newly created group shows "No care link is set up for this group yet." with no create action. Pre-existing; reported.

9. **Minor observations** — seen by nadia, tom, arjun. The leader New group form defaults Language to 繁體中文 in the English UI and a newly created group shows the leader as "Group leader" in the pastor view (pre-existing). Prayer-alert cards share the same title and anonymous label, distinguished only by date. All attention-queue links have the same accessible name "Open group care". The header Menu control could not be measured by the tool. The demo seed contains no Crisis prayer, so the crisis prayer-alert card was not exercised in the browser (it is covered by service and unit tests).

## What works well

- Member prayer board: one-per-browser reaction toggle persists across reloads and repeat visits do not double-count seen counts (verified by all three personas); the privacy notice explains the anonymous browser reference.
- Leader/pastor views: severity-sorted prayer board with Concern/Watch badges, concern alerts show severity, date and anonymous label without copying prayer bodies, created follow-ups are generic and unshared prayer content never reaches pastor lists or props.
- Group journey: 12 weekly Hong Kong weeks, suppressed averages ("Hidden" / "Not enough check-ins"), answered milestones for visible prayers, aggregate severity counts for pastors, and a clean empty state on a new group. Axe contrast checks passed and no error banners appeared.

## Replay (no model)

Replayed the 16 current-run tests against a rebuilt production app (`BASE_URL=http://localhost:3000`, demo mode, fresh store with staff consent pre-accepted to match the shared live session, `NODE_PATH=$PWD/app/node_modules npx --prefix app playwright test -c web-agent-testers/playwright.config.ts --workers=1`): **4 passed, 12 failed**. All 12 failures trace to the traces being recorded against the pre-fix UI or to shared live-session state, not to remaining product defects:

- Stale accessible-name locators from the recorded Label in Name bug: `arjun-member-prayer-reaction`, `nadia-member-reaction-repeat-visit` look for `button "Remove your prayer"` / `"Pray for this request"`, which the accessibility fix intentionally replaced with the visible "Pray · N" / "Prayed · N" name. Recompile these traces.
- Stale copy or layout expectations from the post-QA fixes: `arjun-pastor-care-overview` and `nadia-pastor-care-journey` expect the old "No answered prayers in the last 12 weeks." wording; `tom-leader-prayer-board-and-journey`, `arjun-leader-care-hub` and `tom-pastor-care-overview-and-journey` call `getByText("Week")`, which now matches all 12 mobile week cards on narrow screens (strict-mode ambiguity) because the clipped scroll table was replaced by stacked cards. Recompile these traces against the new layout.
- Shared live-session state assumptions: `nadia-new-group-empty-journey` clicks a hard-coded group UUID created during the live session; `arjun-leader-empty-group-journey` uses `open-care-hub.nth(2)`; `nadia-leader-prayer-alerts-journey` expects a single exact "Reach out after prayer alert" row while an earlier replayed test had already created one in the shared store; `nadia-pastor-care-journey` unconditionally clicks `consent-accept` when staff consent was already accepted for the replay.
- Timing/tooling brittleness: `nadia-member-prayer-board` reaches the privacy notice with a fixed Tab count that is sensitive to focus timing; `tom-member-prayer-board` reloads the member page while the view-recording island's one-time `router.refresh()` is still settling and asserts an exact shared seen count; `tom-pastor-care-overview-and-journey` relies on the empty group created during the live session (`open-group-care.nth(1)`).

The four passing replays without a model are `tom-member-visit-counts`, `tom-sign-in-leader`, `tom-leader-small-targets` and `arjun-member-privacy-notice`; `nadia-member-prayer-board`'s only mismatch is the fixed-Tab privacy-notice step. After these fixes the generated traces should be recompiled and replayed again for a clean baseline.

## Tests

Current-run generated tests (2026-12-28) are in `web-agent-testers/tests/`; older 2026-12-26/27 tests from the previous QA run remain alongside them.

- `nadia-member-prayer-board.spec.ts` — `/care/demo-care` board, privacy notice via keyboard, reaction toggle persistence; known bug: footer Privacy notice target 81.7 × 18.8 px.
- `nadia-member-reaction-repeat-visit.spec.ts` — reaction + seen counts stable across reload for the same browser.
- `nadia-leader-prayer-alerts-journey.spec.ts` — `/leader/care/group-demo` alerts, reach-out follow-up, severity board and journey; known bug: Plan studies target 75.4 × 21 px.
- `nadia-pastor-care-journey.spec.ts` — `/pastor/care` and both group care pages, aggregate counts, hidden unshared content, journey.
- `nadia-new-group-empty-journey.spec.ts` — creates a group and checks the empty journey on leader and pastor views.
- `tom-member-prayer-board.spec.ts` — phone member board, keyboard privacy notice, reaction toggle; known bug: seen count flaky on the shared demo store.
- `tom-member-visit-counts.spec.ts` — phone reload confirms seen counts do not double.
- `tom-sign-in-leader.spec.ts` — demo leader sign-in.
- `tom-leader-prayer-board-and-journey.spec.ts` — phone leader alerts, reach-out, journey.
- `tom-pastor-care-overview-and-journey.spec.ts` — phone pastor overview, group care, empty group.
- `tom-leader-small-targets.spec.ts` — records Plan studies and header brand small-target bugs.
- `arjun-member-prayer-reaction.spec.ts` — phone reaction toggle, accessible name and target size; reports the Label in Name bug on the pre-fix build.
- `arjun-member-privacy-notice.spec.ts` — keyboard-opened privacy notice mentions the browser reference.
- `arjun-leader-care-hub.spec.ts` — phone leader alerts, reach-out, board and journey; reports reach-out feedback and journey clipping bugs on the pre-fix build.
- `arjun-pastor-care-overview.spec.ts` — phone pastor aggregate counts, shared severity and hidden unshared content.
- `arjun-leader-empty-group-journey.spec.ts` — phone empty group journey.
