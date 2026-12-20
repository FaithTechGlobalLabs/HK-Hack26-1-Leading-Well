---
phase: 01
review: 01-REVIEW.md
titles: json
findings:
  - id: WR-01
    severity: warning
    disposition: open
    title: "Pastor hub open-follow-up tile counts private follow-ups in demo mode"
  - id: WR-02
    severity: warning
    disposition: open
    title: "Pastor-scope analysis counts unshared follow-ups in demo mode"
  - id: WR-03
    severity: warning
    disposition: open
    title: "Follow-up status updates are a non-atomic read-modify-write and can lose trail entries"
  - id: WR-04
    severity: warning
    disposition: open
    title: "Stale action error survives sibling status transitions"
  - id: WR-05
    severity: warning
    disposition: open
    title: "Status transitions drop keyboard focus and are not announced"
  - id: WR-06
    severity: warning
    disposition: open
    title: "All status action failures collapse to the misleading \"check the fields\" error"
  - id: WR-07
    severity: warning
    disposition: open
    title: "zh-Hant follow-up controls and staff roles render English text"
  - id: IN-01
    severity: info
    disposition: open
    title: "Follow-up trail markup and status label are duplicated across three pages"
  - id: IN-02
    severity: info
    disposition: open
    title: "Leader status action revalidates caller-supplied groupId instead of service result"
  - id: IN-03
    severity: info
    disposition: open
    title: "Trail entry key can collide for same-status transitions in the same millisecond"
  - id: IN-04
    severity: info
    disposition: open
    title: "Migration constraint drop fails open if the constraint name differs"
open: 11
total: 11
recorded: 2026-12-20T12:12:02.776Z
---

# Phase 01: Code Review Disposition

| Finding | Severity | Disposition | Source |
|---------|----------|-------------|--------|
| WR-01 | warning | open | - |
| WR-02 | warning | open | - |
| WR-03 | warning | open | - |
| WR-04 | warning | open | - |
| WR-05 | warning | open | - |
| WR-06 | warning | open | - |
| WR-07 | warning | open | - |
| IN-01 | info | open | - |
| IN-02 | info | open | - |
| IN-03 | info | open | - |
| IN-04 | info | open | - |

Dispositions: `open` (recorded, not yet triaged), `fixed`, `skipped`, `deferred`.
Set `deferred` by hand and put the reason in the Source cell; both are preserved. A `|` in the reason is kept as prose and escaped on the next run.
Re-running the gate keeps every row it can. A row the current review no longer reports is kept and its Source cell flagged, so a finding does not leave this record silently. ONE exception: when a finding id is REUSED by a different finding, the earlier decision cannot keep a row — the id is taken — and it is dropped. A RECORDED decision (anything but `open`) is named on the console when that happens; a row still at `open` is replaced silently, because `open` records no decision to lose.
