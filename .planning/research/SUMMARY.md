# Project Research Summary

**Project:** Leading Well — care hub depth milestone (Hong Kong church care hub)
**Domain:** Small-group leader and pastor care workflows in an existing Next.js 16 / Supabase app
**Researched:** 2026-12-20
**Confidence:** HIGH (codebase) / MEDIUM (competitor feature comparison)

> Note: researcher subagents were unavailable (provider usage limit), so this research was compiled inline by the orchestrator from the codebase, `.planning/PROJECT.md`, and primary/secondary web sources.

## Executive Summary

Leading Well already ships a member care link, leader group care view, pastor early-warning overview, CSV care hub, privacy projection, and deterministic analysis engine. This milestone adds three tightly connected capabilities chosen by the product owner: (1) a **follow-up status lifecycle** (`open → contacted → done` with who/when), (2) a **weekly leader digest** at `/leader` with a copyable plain-text summary, and (3) a **ranked pastor attention queue** of groups and open follow-ups with one-line deterministic reasons. Success is leaders acting on flagged care needs within 48 hours (matching the existing pilot scorecard metric).

No new libraries or infrastructure are needed. The existing Next.js server components + server actions + `revalidatePath` pattern, `CareRepo` dual runtime (demo JSON + Supabase), `projectForViewer` privacy projection, deterministic `analyzeCare` engine, and `next-intl` en/zh-Hant plumbing cover all three features. The main non-code dependency is widening the `care_evidence.status` check constraint to allow `contacted` (database migration requires product-owner approval per project rules).

## Key Findings

### Recommended Stack

Use the existing stack unchanged. No cron/queue (digest is computed per request), no email/WhatsApp SDKs (copyable text only), no chart or state libraries, no date library (HK Monday-week helpers already exist in `app/src/lib/pilot/scorecard.ts`). The only new client code is a small copy-to-clipboard island using the browser Clipboard API with a textarea/`execCommand` fallback for non-secure contexts.

**Core technologies:** Next.js 16.4.6 App Router, React 19.3, TypeScript strict, Tailwind v4, next-intl 4.15, Supabase Postgres/RLS/RPCs, DemoRepo JSON store, Zod 4, Vitest 5, Playwright 1.65.
**Not adding:** job queues/cron, notification providers, LLM ranking, digest persistence tables, date/chart/state libs.

### Expected Features

**Must have (v1):**
- Follow-up status lifecycle `open → contacted → done` (+ reopen) recording actor and timestamp per change, shown on leader and pastor group pages and counted in stats.
- Weekly action list on `/leader` for the leader's groups, using Hong Kong Monday-week boundaries, with a copyable localized plain-text summary (no automatic delivery).
- Ranked attention queue on `/pastor/care` containing groups and open/contacted follow-ups ordered deterministically by urgency, each with a one-line reason and link to the group page.
- Full en/zh-Hant labels and privacy-safe output (no unshared/redacted details in digest or triage).

**Should have (v1.x):** digest delivery/reminders, follow-up owner assignment and due-date editing, one-step contact logging, snooze/dismiss in triage.
**Defer (v2+):** live connectors, member accounts/consent withdrawal, PII scrub expansion, digest archive/analytics.

**Anti-features:** email/WhatsApp push digests, cron reminders, AI ranking/reasons, acting on items directly from the pastor overview, Kanban/sorting UI, owner/snooze fields in v1.

### Architecture Approach

Keep the existing layering: pages → `app/src/lib/care/service.ts` → `CareRepo` with `privacy.ts` and `engine.ts` as boundaries. Phase 2–3 will add two pure, unit-tested modules under `app/src/lib/care/` (triage ranking + reason codes, and weekly digest selection + plain-text formatter) and one small client island for copying. Extend `FollowUpEvidence` with `statusHistory`/`contactedAt` (stored in the existing JSON payload via `mutatePayload`, keeping the `status` column authoritative) and update `DemoRepo`/`SupabaseRepo` in parity. Refactor `getPastorCareOverview` to load church evidence once and group by `groupId` instead of calling `listGroupEvidence` per group (O(groups × rows) today). Do not add tables, cron, or AI calls for ranking.

**Major components:** types/repo/demo/supabase status history mapping; `service.setFollowUpStatus` transition + access checks; pure `digest.ts`/`triage.ts`; `/leader` digest card + copy island; `/pastor/care` ranked queue; leader/pastor action + UI updates; en/zh-Hant message keys; one approved migration widening the status check.

### Critical Pitfalls

1. **Status split-brain:** `contacted` must be added consistently across TypeScript union, Zod/actions, DB check constraint (migration + approval), `DemoRepo`/`SupabaseRepo`, parity tests, and CSV follow-up import (currently only allows `open|done`).
2. **Privacy leak in digest/triage:** build only from `projectForViewer`/`visible*` outputs and analysis stats; never raw evidence. Copy text must not contain member note bodies or names/details hidden by redaction; add privacy tests.
3. **Deterministic semantics drift:** decide once that `contacted` counts as *not done* for `openFollowUps` and `overdue_follow_ups`, update `engine.ts` tests explicitly, and keep triage ordering pure (no LLM, thresholds unchanged).
4. **Cross-role staleness & HK week:** both leader and pastor actions must revalidate `/leader`, group pages, `/pastor/care`, `/pastor/hub`; digest weeks follow the existing Hong Kong Monday-start helper.

## Implications for Roadmap

### Phase 1: Follow-up status lifecycle
**Rationale:** Foundational data/contract change that both digest and triage read. Also resolves the migration/parity risk up front.
**Delivers:** `open → contacted → done` (+ reopen) with actor/timestamp history; visible and actionable on leader and pastor group views; updated counts/engine semantics; CSV import alignment; migration approved/applied.
**Avoids:** Pitfall 1 (status split-brain), Pitfall 3 (engine drift).
**Research flag:** Database migration approval required before applying SQL; if approval stalls, scope reverts to `open|done` + history and escalate.

### Phase 2: Weekly leader digest
**Rationale:** Delivers immediate leader value on `/leader`; depends on Phase 1 follow-up states.
**Delivers:** In-app weekly action list for a leader's groups (HK Monday week) + copyable plain-text summary with clipboard fallback, en/zh-Hant.
**Avoids:** Pitfall 2 (privacy), Pitfall 4 (week boundary, copy UX).
**Research flag:** Confirm exact digest item set (e.g., follow-ups due/overdue + open support requests + pulse signals + shared prayers) during requirements/discuss.

### Phase 3: Pastor ranked attention queue
**Rationale:** Builds on lifecycle statuses and existing deterministic signals; can be developed in parallel with Phase 2 after Phase 1, but ships as its own vertical slice.
**Delivers:** Ranked list on `/pastor/care` of groups and open/contacted follow-ups with one-line deterministic reasons and links; `getPastorCareOverview` refactored to single church-evidence fetch.
**Avoids:** Pitfall 2 (privacy in reasons), performance trap (O(groups × rows)).
**Research flag:** Confirm tie-breaker ordering and reason wording with requirements; keep deterministic.

### Phase Ordering Rationale

- Follow-up lifecycle must land first because both digest and triage reference `contacted` and actor history.
- Digest is lower-risk and directly serves the chosen success metric from the `/leader` entry point; triage then extends the same primitives to pastors.
- Each phase is an end-to-end vertical slice (repo → service → UI → i18n → tests) per the chosen Vertical MVP structure and Fine granularity.

### Research Flags

- **Needs product owner decision during requirements:** overdue semantics for `contacted` (recommended: counts as not done/overdue), digest item types, triage tie-breakers, zh-Hant status terminology.
- **Human gate:** widening `care_evidence.status` check constraint (migration).
- **Skip deeper research needed:** stack is settled; no new integrations. Standard workflow planning is sufficient for phases.

## Confidence Assessment

| Area | Confidence | Notes |
|------|------------|-------|
| Stack | HIGH | Versions read from `app/package.json`; patterns verified in existing source files. |
| Features | HIGH for scope / MEDIUM for competitor context | Scope fixed by `PROJECT.md` + user answers; competitor info from vendor docs/blogs (2026). |
| Architecture | HIGH | Grounded in `service.ts`, `privacy.ts`, `engine.ts`, repos, RPCs, routes. |
| Pitfalls | HIGH | Each pitfall maps to specific existing files/tests (constraint, CSV parser, N+1 loop, privacy helpers). |

### Gaps to Address

- No direct pilot-leader/pastor interviews in this research; feature validation comes from selected pain points and existing pilot docs (`app/docs/pilot/`).
- Hosted Supabase migration/testing cannot run here without staging credentials; DB check change and RPC parity must be verified when credentials are available.
- Existing PII scrub gaps (Chinese names, single English names; unscrubbed follow-up/care-note `subject`) remain out of scope but affect copy/paste sharing; tracked as known debt, not silently fixed.
- Actor display names fall back to email in `displayNameOf`; decide whether history/copy should show role label fallback instead to avoid exposing staff emails.

## Sources

### Primary (HIGH confidence)
- `.planning/PROJECT.md` — milestone scope, out-of-scope, success metric, constraints.
- `.planning/codebase/` (ARCHITECTURE.md, STACK.md, CONCERNS.md) — mapped 2026-12-20.
- `app/package.json`, `app/README.md`, `CLAUDE.md` — versions, commands, invariants.
- `app/src/lib/care/{service,privacy,engine,types,repo,connectors}.ts` — current behavior.
- `app/src/lib/data/{demo,supabase}.ts`; `app/supabase/migrations/20261218010000_care_hub.sql`, `20261218010100_care_hub_rls.sql`.
- `app/src/app/{leader,pastor}/**` pages and actions — current UI/action wiring.
- `app/src/lib/pilot/scorecard.ts` — HK week helpers and 48h contact metric.

### Secondary (MEDIUM confidence)
- Planning Center Groups — https://www.planningcenter.com/groups
- Planning Center People — https://www.planningcenter.com/people
- Notebird, "Pastoral Care in Planning Center" — https://www.notebird.app/blog/how-to-track-pastoral-care-in-planning-center
- OurChurchCare, "Planning Center for Pastoral Care" — https://ourchurchcare.com/resources/planning-center-for-pastoral-care-what-it-covers-where-it-falls-short-and-how-to-close-the-gap
- ChMS Help Center, "Interactions: Pastoral Care" — https://www.chmshelpdesk.com/hc/en-us/articles/28238745828763-Interactions-Pastoral-Care
- CareNote — https://www.carenote.app/
- Addy Osmani, "How to write a good spec for AI agents" (for SPEC.md expectations) — https://addyosmani.com/blog/good-spec/

### Tertiary (LOW confidence)
- Clipboard API fallback behavior across browsers — standard MDN guidance; verify in e2e/manual check.
- zh-Hant label choices (待跟進 / 已聯絡 / 已完成) — needs native-speaker/product confirmation during UI phase.
