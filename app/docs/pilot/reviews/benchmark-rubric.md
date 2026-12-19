# Planning Center quality benchmark rubric

Planning Center (`https://www.planningcenter.com` product and help pages) is the benchmark for clarity, navigation, setup flow, accessibility, mobile first viewport, consistency, recovery and performance, not a visual clone. Leading Well keeps its green and neutral care brand and existing design tokens.

## Dimensions (score 1 to 5)

| Dimension | 5 | 4 | 3 | 2 | 1 |
|---|---|---|---|---|---|
| Navigation | One clear primary path per role; header fits 320px; every route reachable; current location clear. | Clear role paths; one minor ambiguity. | Mostly clear with a dead end or ambiguous label. | Confusing navigation or broken mobile header. | Routes unreachable or overlapping chrome. |
| Onboarding | Sign-in or demo entry is one decision; setup steps are obvious; privacy notice reads plainly. | Clear entry with a small extra step or unclear hint. | Entry works but requires inference. | Entry is blocked or misleading. | Cannot start without help. |
| Accessibility | WCAG 2.2 AA: contrast, focus order, names, targets >= 24px, keyboard selection/scroll, reduced motion, semantic headings. | AA with a minor nit. | One medium accessibility gap. | Multiple mediums or one high gap. | Blocks assistive tech use. |
| Mobile first viewport | Support/safety and next action visible before scroll at 320/360/390; no horizontal page scroll; text >= 13px. | Fits and reads well with a minor density nit. | Needs a small scroll or has a cramped row. | Key action hidden or clipped. | Overflows or hides safety content. |
| Visual consistency | Single type scale, one sans family, consistent cards/buttons, <= 1 status badge per card, no nested borders. | Consistent with one minor deviation. | Mixed sizes or surfaces in one area. | Inconsistent across pages. | Ad-hoc styles throughout. |
| Recovery and error handling | Errors keep input, explain in plain language, offer retry; crisis resources first; empty states helpful. | Clear errors with a small copy nit. | Error path exists but loses context or is vague. | Error path dead-ends. | Crash or silent failure. |
| Performance | Demo e2e full suite under 30s; pages render quickly; no runaway client bundles; hosted latency measured or clearly gapped. | Fast demo run; hosted unmeasured by environment. | Noticeable slowness in one flow. | Slow across flows. | Blocking performance failure. |

## Severity

- **Critical:** data leak, inaccessible safety content, broken core route or build.
- **High:** fails an audit success criterion, WCAG AA, mobile first viewport or a required guard.
- **Medium:** clear usability/consistency gap with a workaround.
- **Low:** polish, nit or documentation drift.

## Evidence rules

- Every finding names severity, file:line or rendered URL, observed behaviour and the head SHA reviewed.
- Every score names the head SHA and the evidence used. Do not fabricate scores or member data.
- Screenshots live under `docs/pilot/media/` as `before-*.png` / `after-*.png` and contain no member data.
- Loop stops after round 3; a remaining High is recorded as an operator decision, not a clean pass.
