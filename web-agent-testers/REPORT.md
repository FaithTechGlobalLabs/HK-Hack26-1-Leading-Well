# Web-agent-testers M1 persona report

Site: http://127.0.0.1:3310 (Leading Well offline demo mode, fresh seed), 2026-12-31, personas: nadia (Desktop Chrome, Chromium) and tom (iPhone SE, WebKit). Note tom's device is 320px wide, so supplementary 390x844 checks are recorded in docs/verification/m1/.

## Problems

1. **Group journey legend uses the same purple for both series, and x-axis labels wrap on phone** (tom, leader and pastor group pages). Pre-existing inline SVG legend styling in group-journey.tsx; M1 changed series data only, not legend colors or labels. Screenshot: web-agent-testers/runs/tom/042.png. Certain.
2. **Weekly breakdown horizontal scroll region is not keyboard-focusable (axe scrollable-region-focusable)** (tom, leader and pastor). The 12-week breakdown table sits in a horizontal overflow strip (248px visible, 2720px scroll width on 320px phone) with no tabindex or region label. Screenshot: web-agent-testers/runs/tom/049.png. Certain.
3. **Sticky header translucency lets scrolling text show behind header controls on scroll** (tom, leader and pastor). Pre-existing site-header styling, untouched by M1. Screenshot: web-agent-testers/runs/tom/036.png. Certain.
4. **Small touch targets and minor contrast misses** (nadia and tom): footer Privacy notice link 85.5x18.8px (minimum 24px), Study catalog link 93.7x21px, EN button contrast 4.40:1, Crisis tag contrast 4.13:1. Pre-existing UI primitives and footer markup. Screenshot: web-agent-testers/runs/nadia/093.png. Certain.
5. **Fixed member bottom bar overlaps footer at max scroll and 200% zoom clips text** (tom, member care link). Pre-existing member layout. Screenshot: web-agent-testers/runs/tom/. Reported via known-bug checks in tom-member-prayer-board.spec.ts. Certain.

## Not M1 regressions / tool artifacts

- Weekly breakdown disclosure could not be clicked by wat by role/name: native summary element responds to keyboard Tab plus Enter (verified by nadia). Screen-reader announcement not separately verified.
- Reach out label: leader prayer alert button is labelled Start follow-up and creates a follow-up titled Reach out after prayer alert. Pre-existing M0 label, unchanged by M1.
- One unreproduced 4-to-7 count jump on tom's first tap: two persona browsers were exercising the same shared demo store concurrently; not reproduced on isolated replay.

## What works well

- Member care board shows only Pray buttons and Answered status (no reaction palette, seen counts, or severity badges) and support tap increments the count without setting the lw_care_ref cookie; legacy lw_care_ref cookie is expired with Max-Age=0 on page GET.
- Leader board and prayer alerts keep concern visibility and reach-out/follow-up action, remove seen/reaction counters, suppress group pulse under 3 check-ins (dash at 1 and 2 check-ins, 3.6 at 3), and show answered milestones without member names.
- Pastor prayer rows show no severity badges or prayed counters, unshared non-crisis prayers produce no aggregate-only placeholder rows, and non-crisis prayer_concern does not change attention queue order or reasons.

## Generated Playwright tests

- web-agent-testers/tests/nadia-member-prayer-board.spec.ts (updated): member support tap and member board privacy/counter suppression. Known bugs: none.
- web-agent-testers/tests/nadia-leader-prayer-board.spec.ts (new): leader sign-in, prayer alerts follow-up, pulse suppression, footer link size known bug, keyboard toggled breakdown. Known bug: Privacy notice target size.
- web-agent-testers/tests/nadia-pastor-prayer-board.spec.ts (new): pastor prayer rows and attention queue invariance, group journey projection. Known bugs: none.
- web-agent-testers/tests/tom-member-prayer-board.spec.ts (updated): phone member board support tap and layout/a11y known-bug checks. Known bugs: fixed bar overlap, zoom/contrast checks recorded by persona.
- web-agent-testers/tests/tom-leader-prayer-journey.spec.ts (new): phone leader journey, pulse suppression, sticky header and breakdown scroll region known-bug checks. Known bugs: contrast/target/breakdown accessibility checks.
- web-agent-testers/tests/tom-pastor-prayer-journey.spec.ts (new): phone pastor queue and journey projection. Known bugs: layout/contrast known-bug checks.

Historical pre-existing traces and tests from Dec 26-28 (for example member-reaction or member-visit-counts paths) are left as historical artifacts and are outside the M1 replay set because they assert features retired by this change.
