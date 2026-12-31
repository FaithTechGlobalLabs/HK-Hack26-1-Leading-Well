# Research: Consolidated leader resource library for biblical, spiritual, and group-leading growth

- **Date:** 2026-12-30
- **Verdict:** adopt
- **Ask from:** Product owner feedback on P2 (2026-12-30): equipping leaders in biblical knowledge, spiritual growth, and group-leading skills is important, and one core product idea is consolidating useful resources into the platform so leaders can choose what their group goes through together.

## Claim

Consolidating curated biblical, spiritual-formation, and group-leading resources into a leader-facing library inside Leading Well — with deterministic tag-based matching from group-care themes — will equip leaders with concrete group content choices and advance leader equipping (P2) without adding clerical burden (P5) or diluting care-loop quality (P6).

## Principles check

- P2 (revised) names biblical knowledge, spiritual growth, and group-leading skills as the leader's equipping domain (distinct from crisis handling, which belongs to pastors/staff). A consolidated resource library is direct P2 infrastructure.
- P6 (revised) allows and welcomes scope expansion when quality and UX bar are met — so this must ship as one clean, mobile-first chooser, not another disconnected dashboard tab.
- P5 / P7: recommendations must be filterable and explainable by tags/theme (deterministic matching first), only referencing real catalog items, never fabricating studies or pushing generic curriculum onto crisis situations.
- Existing assets (codebase evidence): `app/data/bibleproject.json` and `app/data/rightnow-sample.csv` seed global resources (`npm run seed:catalog`); `src/lib/engine/recommend.ts` already implements filter -> tag overlap + vector merge -> MMR selection, and `src/lib/catalog/` loads seeds. Today's catalog UI (`/pastor` study catalog and `/leader/seasons/[id]` planner) serves planning workflows rather than a quick leader "what can our group go through together?" chooser (leader header has only `/leader` and `/assistant`).

## Goals check

- Goals served: G2 (concrete next-step guidance includes group-content choices) and G4 (expansion gated on UX quality and navigation clarity). Backed by subsystem goal `Consolidated group resource library for leaders`.
- Baselines measured 2026-12-30: 0% of weekly action items carry a resource choice; 0 leader primary-nav links to resources; pastor header has `/pastor` catalog link; unit suite 243/243 green and typecheck exit 0.
- Guardrails: 0 fabricated resource IDs/URLs, 0 crisis items offered curriculum in place of HK support lines + pastor/staff routing, existing E2E and unit suites stay 100% green.

## Cheapest falsifying check

Rungs 1–3: (1) Audit existing catalog seeds (`data/bibleproject.json`, `data/rightnow-sample.csv`) and `TEACHING_RESOURCES` in `connectors.ts` for tag coverage across group-care themes — if fewer than 3 real resources match a theme, surface an honest "no matching resource yet" state rather than padding; (2) timeboxed 3-day scratch prototype of a single `/leader` resource chooser (theme filter -> up to 6 cards with duration/language/format tags -> 1-tap "use with group" link); (3) Playwright 390px test asserting <=1 tap from leader home to chooser, <=2 taps to a resource detail/link, 0 page errors, 0 horizontal overflow. Pre-registered thresholds: adopt after build if >=90% of target formation themes return >=3 real catalog matches OR honest tagged gaps are listed for content sourcing; adapt taxonomy (not UI) if tag overlap misses common Cantonese group needs; reject only if leader task completion on weekly care actions regresses in E2E.

## Observation vs interpretation

Observation: catalog data and matching code already exist in the repo; they are wired to pastor/planner views, not a leader chooser. Lifeway reports 36% of churches give no group-leader training and top training topics are encouragement/spiritual growth/curriculum/teaching — aligning with resource equipping (U.S. Protestant sample caveat applies). Interpretation: reusing existing catalog/recommendation code into a clean leader chooser is cheaper and lower-risk than building a new content system, provided seed coverage gaps (especially Cantonese/translated video content for HK groups) are measured before promising breadth.

## Next steps (require human approval before implementation)

1. Audit HK-relevant language/translation coverage in existing catalog seeds and decide which external catalogs (RightNow Media, BibleProject Chinese, local HK church resources) are licensed to link or embed.
2. Open an OpenSpec proposal for the leader resource chooser citing G2, G4 and this note, reusing `recommend.ts` and existing catalog storage rather than duplicating resource tables.
