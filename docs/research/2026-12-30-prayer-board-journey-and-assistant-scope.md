# Research: Ship prayer-board engagement scope and keep /assistant primary before fixing care loop

- **Date:** 2026-12-30
- **Verdict:** reject
- **Ask from:** In-flight OpenSpec change `prayer-board-journey` (0 of 24 tasks complete) and branch `openui` product trajectory. Principles and goal IDs cited below come from the proposed staged PRINCIPLES.md and GOALS.md created earlier in this renewal run (pending human sign-off).

## Claim

Building emoji prayer reactions, member seen counts with a 400-day browser cookie, watch/concern prayer tiers, and keeping OpenUI chat `/assistant` in primary staff navigation now will improve pastor/leader care outcomes toward G1 and G2 without violating P1 or P6.

## Principles check

- P1 violation: `prayer-board-journey/proposal.md` explicitly proposes unique member seen counts from an anonymous httpOnly browser reference; `app/src/lib/care/actor-ref.ts:5` sets `lw_care_ref` maxAge to `60 * 60 * 24 * 400` (400 days). PRD §1.4.1 (`PRD.md`) specifies zero persistent member cookies for unlinked intake.
- P6 violation: expands engagement surfaces while the core follow-through loop fails G1 and G2 baselines; P4 and P6 also conflict with promoting `/assistant` chat into primary care navigation.
- P3 conflict: proposal frames a "blind counter" of prayers as an engagement blind spot to fix — optimizes proxy counters rather than outreach.

## Goals check

- Goal served: none of G1, G2, G3 directly. G4 target explicitly calls for `/assistant` out of primary header and vanity counters off primary KPI strips.
- Baseline (measured 2026-12-30): `/assistant` is 1 of 4 pastor header links (25%) and 1 of 2 leader header links (50%) in `site-header.tsx`. Reachable member `wantsContact` check-ins account for 0% of `FlagKind` flags in G1's scorecard.
- Guardrails at risk: G1 privacy and PII guardrails; `projectForViewer` anonymous boundaries.

## Cheapest falsifying check

Rung 1 (look it up — code and spec inspection) plus Rung 2 (measure what exists — static link counts and line-level reads). Pre-registered thresholds: reject if the proposal requires persistent cross-session member tracking for counters (P1) or serves 0 of G1–G3 while adding primary surfaces (P6); adapt only if re-scoped without cookies/seen counts. No experiment needed once P1 violation was confirmed on read.

## Evidence

Observations:
- `openspec/changes/prayer-board-journey/proposal.md` proposes prayer-emoji reactions, unique member seen counts, and `watch`/`concern`/`crisis` tiers; `openspec list --json` on 2026-12-30 showed `completedTasks: 0, totalTasks: 24`.
- `actor-ref.ts:6` `MEMBER_REF_MAX_AGE = 60 * 60 * 24 * 400`.
- `service.ts:519,551` stores `subject` unscrubbed as a name string; `assistant.ts:65–105` (`evidenceForModel`) passes `displayName`, `subject`, and `leaderName` into tool data (`assistant.ts:143,154,155`), and `api/assistant/route.ts:196` serializes tool results into `role: "tool"` messages for chat completions (line 129), while only user prompt text is scrubbed at `route.ts:126`. In mock/demo mode (`aiEnabled()` false) OpenAI is not called; when OpenAI is enabled, those name fields reach the gateway.

Interpretation: Seen-count tracking is unnecessary to close a care loop and cuts against candor promises; assistant tool payloads widen named-member exposure to external LLMs.

## Verdict and next step

Reject the ask as scoped and sequenced. The killing facts are the 400-day tracking cookie for seen counts (P1 violation and PRD §1.4.1 contradiction) and zero movement on G1–G3 baselines (P6). Next step: close or re-scope `prayer-board-journey` to drop emoji reactions, seen counts, and `lw_care_ref` tracking before any code is written; remove `/assistant` from primary staff header (G4) and review `evidenceForModel` name fields if assistant code remains. PRD §1.4.1 and `CLAUDE.md` are unaffected; no principle amendment proposed (P1 already covers this).
