# Phase 1: Follow-up Status Lifecycle - Discussion Log

> **Audit trail only.** Do not use as input to planning, research, or execution agents.
> Decisions are captured in CONTEXT.md — this log preserves the alternatives considered.

**Date:** 2026-12-20
**Phase:** 1-follow-up-status-lifecycle
**Areas discussed:** Status controls, Trail display, Reopen timestamp semantics

---

## Status controls

| Option | Description | Selected |
|--------|-------------|----------|
| Contextual buttons | Show only valid next steps: Open → "Mark contacted" + "Mark done"; Contacted → "Mark done" + "Reopen"; Done → "Reopen". Reuses ActionButton and existing testids. | ✓ |
| Status dropdown | One select (Open / Contacted / Done) plus Save per follow-up; new client component and extra click. | |
| All actions shown | Show Mark contacted, Mark done and Reopen on every row, disabling invalid ones. | |

**User's choice:** Contextual buttons (Recommended)
**Notes:** All three recommendations accepted. User asked for 3 questions before answering, so the three gray areas were decided in one batch.

---

## Trail display

| Option | Description | Selected |
|--------|-------------|----------|
| Full trail everywhere | Every status change listed under the follow-up on the leader group page, pastor group page, and /pastor/hub timeline (status, actor name + role, Hong Kong date/time); legacy rows show no trail block. | ✓ |
| Group pages only | Full history on /leader/care/[groupId] and /pastor/care/[groupId] only; /pastor/hub unchanged. | |
| Latest change only | One compact line per follow-up (latest status, actor, time) on all views. | |
| Full trail + legacy note | Full trail on all three views plus a muted "No status history yet" line for legacy rows. | |

**User's choice:** Full trail everywhere (Recommended)
**Notes:** No placeholder for legacy rows; no fabricated history.

---

## Reopen timestamp semantics

| Option | Description | Selected |
|--------|-------------|----------|
| Clear both | Reopen resets contactedAt and completedAt to null; trail keeps history; CSV-imported rows keep completedAt null and no trail. | ✓ |
| Preserve last values | Keep the most recent contactedAt/completedAt after reopen as historical info. | |
| Clear completedAt only | Clear completedAt on reopen but keep contactedAt as "last reached" info. | |

**User's choice:** Clear both (Recommended)
**Notes:** Accepted as recommended.

---

## Agent's Discretion

- Exact trail markup and Hong Kong date/time format.
- Whether follow-up creation is logged in the trail (default: only status transitions are logged; legacy rows start with an empty trail).
- Role-label fallback when a staff display name is missing (never expose staff email).

## Deferred Ideas

None — discussion stayed within phase scope.
