# Project Spec: Leading Well — Care Hub Depth Milestone

> Living specification for the AI coding agent. Source of truth for WHAT (this file + `REQUIREMENTS.md`), WHY (`PROJECT.md`), and WHEN (`ROADMAP.md`). Update this file when decisions change. Follows the six-area structure from Addy Osmani's "How to write a good spec for AI agents": Objective, Stack, Commands, Testing, Project Structure, Code Style, Git Workflow, Boundaries, and a step-by-step Plan.

## Context Map (read only the sections you need)

| Section | What it covers | Reference |
|---------|----------------|-----------|
| Objective | Problem, users, core value, success metric | §1 |
| Tech Stack | Exact versions and runtime constraints | §2 |
| Commands | Copy-paste commands (build, test, lint, e2e) | §3 |
| Testing | Frameworks, locations, what must be covered | §4 |
| Project Structure | Where code, tests, planning docs live | §5 |
| Code Style | Conventions + representative snippet | §6 |
| Git Workflow | Commits, branches, planning artifact rules | §7 |
| Boundaries | Always / Ask first / Never | §8 |
| Feature Spec | v1 scope, data/engine rules, out of scope | §9 |
| Step-by-Step Plan | Phases 1–5 with tasks and verification gates | §10 |
| Self-Check | Checklist every agent runs before claiming done | §11 |
| Change Log | Spec revision history | §12 |

---

## 1. Objective

**Who:** Hong Kong church small-group leaders and pastors using Leading Well (brownfield Next.js app in `app/`).

**Problem:** The care hub collects check-ins, prayers, care notes, attendance and follow-ups, but follow-ups only toggle `open`/`done` with no record of who acted or when, leaders have no weekly action list they can share, and pastors must read every group brief to find what needs attention first.

**This milestone delivers three connected capabilities:**
1. **Follow-up status lifecycle** — `open → contacted → done` (reopen allowed) with actor + timestamp trail.
2. **Weekly leader digest** — in-app weekly action list on `/leader` plus a copyable plain-text summary, using the Hong Kong Monday-to-Monday week.
3. **Pastor triage** — deterministic ranked attention queue of groups and open/contacted follow-ups on `/pastor/care`, each with a one-line reason and link.

**Core Value:** Leaders and pastors act on flagged care needs within 48 hours — turning scattered signals into a clear next action for the right person.

**Success metric:** Every flagged member/follow-up gets a logged contact or resolved status within 48 hours (matches the existing pilot `contact48h` metric in `app/src/lib/pilot/scorecard.ts`).

**New this milestone:** New UI strings are authored in English and mirrored into `messages/zh-Hant.json` (English text) so the key-parity test stays green; full Traditional Chinese translations are deferred to v2 (`QUAL-07`).

**Detailed acceptance criteria:** `.planning/REQUIREMENTS.md` (25 v1 requirements), `.planning/ROADMAP.md` (5 phases), `.planning/research/SUMMARY.md`.

## 2. Tech Stack

| Concern | Choice | Version |
|---------|--------|---------|
| Framework | Next.js App Router (RSC + server actions + `revalidatePath`) | 16.4.6 |
| UI runtime | React / React DOM (server-first, small `"use client"` islands) | 19.3.0 |
| Language | TypeScript (strict) | 5.9.3 |
| Styling | Tailwind CSS v4 via `@tailwindcss/turbopack`, tokens in `app/src/app/globals.css` | 4.3.3 |
| i18n | `next-intl` (cookie locale → `Accept-Language` → `en`; no `[locale]` segment; timezone `Asia/Hong_Kong`) | 4.15.1 |
| Validation | Zod | 4.6.7 |
| Data (hosted) | Supabase Postgres + RLS + SECURITY DEFINER RPCs via `@supabase/supabase-js` / `@supabase/ssr` | 2.119.0 / 0.12.7 |
| Data (offline) | `DemoRepo` JSON store (`DEMO_DATA_FILE` or `.data/demo-db.json`) | in-repo |
| AI (optional) | OpenAI SDK with deterministic mock fallback (`MOCK_AI=1` or no key) | 7.57.0 |
| Unit tests | Vitest (Node environment; OpenAI/Supabase env cleared) | 5.1.0 |
| E2E | Playwright (production build on port 3100, offline demo mode) | 1.65.1 |

**No new runtime dependencies.** Do not add date libraries (HK week helpers exist in `app/src/lib/pilot/scorecard.ts`), chart libraries, state managers, queues, cron, email/WhatsApp SDKs, or clipboard packages (`navigator.clipboard` + textarea fallback; existing `app/src/components/copy-button.tsx` is reusable/extendable).

## 3. Commands

Run everything from `app/` unless noted.

| Task | Command |
|------|---------|
| Install | `npm install` |
| Dev server | `npm run dev` (http://localhost:3000) |
| Unit tests (all) | `npm test` |
| Single test file | `npx vitest run src/lib/care/__tests__/engine.test.ts` |
| Single test name | `npx vitest run src/lib/care/__tests__/engine.test.ts -t "overdue follow-ups"` |
| Typecheck | `npm run typecheck` |
| Lint | `npm run lint` |
| Production build | `npm run build` |
| E2E (offline demo) | `npm run e2e` |
| Start production | `npm run start` |
| PII leak verifier | `node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON verify/pii-scrub.ts` |
| Health check | `GET /api/health` (reports `storage: demo\|supabase`, `ai: mock\|openai`) |

`npm run e2e` builds and starts on port 3100 with `MOCK_AI=1`, empty Supabase env, and a throwaway `DEMO_DATA_FILE`. It uses installed Google Chrome (set `E2E_BROWSER_CHANNEL=""` to use bundled Chromium).

## 4. Testing

- **Unit tests:** Vitest files under `app/src/**/__tests__/*.test.ts(x)`. Shared fixtures in `app/src/lib/care/__tests__/fixtures.ts`. Existing suites: `engine.test.ts`, `privacy.test.ts`, `connectors.test.ts`, `supabase-repo-parity.test.ts`, plus `app/src/__tests__/messages.test.ts` (en/zh key parity + used-key existence) and `copy.test.ts` (banned copy words/characters).
- **New unit tests required:** follow-up status transitions + history; engine `contacted` semantics; CSV connector status validation; digest builder/formatter (including week window and empty state); triage ranking/reasons; privacy (redacted anonymous crisis rows never leak into digest, triage, or copy text); Demo/Supabase repo parity for the new lifecycle fields.
- **E2E:** `app/e2e/care-hub.spec.ts` (extend or add a spec) drives demo mode. Cover: follow-up `open → contacted → done` + trail visible on leader and pastor views; `/leader` weekly digest visible + copy summary; `/pastor/care` ranked queue visible. Preserve existing `data-testid` attributes; add new test ids for new controls.
- **Coverage expectation:** every v1 requirement has a unit test, e2e step, or documented manual check. Do not skip tests or delete assertions to get green.
- **Definition of done for any plan:** `npm test`, `npm run typecheck`, `npm run lint` pass; UI/route changes also pass `npm run build`; phase complete runs `npm run e2e`.

## 5. Project Structure

```text
.planning/                          # GSD planning docs (committed)
  PROJECT.md                        # Why + constraints + key decisions
  REQUIREMENTS.md                   # v1/v2/out-of-scope + traceability
  ROADMAP.md                        # 5 phases, goals, success criteria
  STATE.md                          # Current position + blockers
  SPEC.md                           # This spec
  research/{STACK,FEATURES,ARCHITECTURE,PITFALLS,SUMMARY}.md
app/
  src/app/                          # Next.js routes, pages, server actions
    leader/page.tsx                 # /leader (weekly digest card)
    leader/care/[groupId]/page.tsx  # leader group care (lifecycle UI)
    leader/care/actions.ts          # leader server actions
    pastor/care/page.tsx            # /pastor/care (ranked queue)
    pastor/care/[groupId]/page.tsx  # pastor group care (lifecycle UI)
    pastor/care/actions.ts          # pastor server actions
    care/[token]/page.tsx           # member no-login care link (unchanged)
  src/components/
    care/                           # ActionForm, SeverityBadge, pulse forms, unavailable
    copy-button.tsx                 # existing clipboard button (reuse/extend for digest)
    ui/                             # primitives: button, card, badge, input, checkbox, bar
  src/lib/care/
    types.ts                        # Evidence union, FollowUpEvidence, CareAnalysis
    privacy.ts                      # projectForViewer / visible* (single visibility truth)
    engine.ts                       # deterministic analyzeCare / weeklyPulse
    repo.ts                         # CareRepo contract
    service.ts                      # validation, access checks, read models
    connectors.ts / ingest.ts       # CSV connector specs/parsers, dedupe
    text.ts                         # localized care summaries
    __tests__/                      # unit tests + fixtures
  src/lib/data/
    demo.ts                         # DemoRepo (JSON store)
    supabase.ts                     # SupabaseRepo + SupabaseCareRepo
  src/lib/pilot/scorecard.ts        # HK Monday week helpers + 48h metric
  messages/en.json                  # English UI messages
  messages/zh-Hant.json             # Mirror same keys (English text for new items this milestone)
  e2e/                              # Playwright specs
  supabase/migrations/              # SQL migrations (append-only; new file for approved change)
  supabase/tests/care_hub.sql       # SQL assertions (hosted verification)
```

## 6. Code Style

- Match surrounding hand-formatted style: double quotes, semicolons, 2-space indentation, trailing commas, ~100–120 char lines. No formatter config.
- **Server components by default.** Add `"use client"` only to interactive islands; add `"use server"` on line 1 of action modules.
- Named exports for components/services/helpers; `export default` only where Next.js requires it (`page.tsx`, `layout.tsx`, `not-found.tsx`).
- Use `@/` imports across domains; relative imports within a folder.
- UI: only type-scale utilities (`text-compact`, `text-body`, `text-prose`, `text-title`, `text-heading`, `text-display`); no `text-xs` or `uppercase` in primitives; merge classes with `cn()`; reuse `app/src/components/ui/*`.
- Accessibility: `focus-visible` rings, `role="alert"` / `role="status"` / `aria-live`, `aria-busy` on pending submits, `type="button"` for non-submit buttons, minimum `min-h-11` touch targets for buttons/inputs.
- Copy hygiene: no em dashes (`—`) or spaced en dashes in user-facing copy; avoid filler/marketing words enforced by `copy.test.ts`.
- Do not use `any` in domain/UI code; DB row-mapping files may keep the file-level eslint disable.
- Validate every boundary input with Zod; return structured action results; call `revalidatePath` after mutations.

Representative style (existing pattern):

```ts
// app/src/app/leader/care/actions.ts
export async function setFollowUpStatusAction(
  groupId: string,
  followUpId: string,
  status: "open" | "contacted" | "done",
): Promise<void> {
  const repo = getRepo();
  const user = await requireUser(repo);
  await setFollowUpStatus(followUpId, status, user, repo);
  revalidateGroup(groupId);
}
```

```tsx
// app/src/components/care/action-form.tsx style: client island only
"use client";
import { Button } from "@/components/ui/button";
// forms submit via useActionState; announce errors with role="alert"
```

## 7. Git Workflow

- Repo root is `/Users/yellow-fever/Project Folders/Christian Explore and Development /HK-Hack26-1-Leading-Well`; the app lives in `app/`.
- Planning artifacts live in `.planning/` and are committed (`commit_docs: true` in `.planning/config.json`) using GSD tooling: `gsd_run query commit "<message>" --files <paths...>`.
- Conventional commit messages: `docs:`, `chore:`, `feat(scope):`, `fix(scope):`, `test(scope):`. Planning milestones use GSD commits (e.g., `docs: define v1 requirements`).
- Work goes through GSD commands (`/gsd-discuss-phase`, `/gsd-plan-phase`, `/gsd-execute-phase`, `/gsd-quick`, `/gsd-fast`). Commit atomically per plan; do not mix planning-doc edits with code unless the plan says so.
- Branching strategy currently `none` (commit to current branch); `git.create_tag: true`. No PR workflow required for this local milestone.
- Never commit secrets or `.env*` (except `.env.example`), `.next/`, `node_modules/`, Playwright reports/test results, or demo JSON data.

## 8. Boundaries (three tiers)

### Always do
- Read `AGENTS.md` (project instructions generated from `.planning/`) and the relevant planning docs before editing.
- Run tests and typecheck before claiming done: `npm test`, `npm run typecheck`, `npm run lint`; run `npm run build` for route/UI changes and `npm run e2e` for phase completion.
- Route all care evidence visibility through `projectForViewer` / `visible*` in `app/src/lib/care/privacy.ts`; never filter privacy in pages/components.
- Scrub free text with `scrubPII` before storage and before any LLM call; run `keywordCrisis` on original text as the safety net.
- Keep early-warning severity, signals and thresholds deterministic in `app/src/lib/care/engine.ts`; AI may polish wording only and never determines ranking or severity.
- Add every new message key to both `app/messages/en.json` and `app/messages/zh-Hant.json` (English text mirrored this milestone); keep `messages.test.ts` green.
- Persist behavior in both `DemoRepo` and `SupabaseRepo` under `CareRepo`; keep `supabase-repo-parity` tests green and offline demo mode working.
- Preserve existing `data-testid` attributes used by Playwright; add new ones for new controls.
- Validate inputs with Zod at service/action boundaries; enforce role/group access in the service layer (leader owns group; pastor same church + `shareWithPastor`).
- Revalidate all affected routes after mutations (`/leader`, `/leader/care/[groupId]`, `/pastor/care`, `/pastor/care/[groupId]`, `/pastor/hub`).

### Ask first
- Any database schema change or migration — including FOLLOW-07 widening `care_evidence.status` for `contacted`. Do not apply SQL until the product owner explicitly approves.
- Authentication / authorization changes, RLS policies, or new RPCs.
- Secrets / environment configuration changes.
- Adding dependencies or major upgrades.
- Changing or relaxing the deterministic engine thresholds, privacy projection rules, or existing tests/assertions.
- Deleting or rewriting existing planning artifacts, or changing milestone scope.

### Never do
- Commit secrets, keys, tokens, or `.env.local`.
- Bypass `projectForViewer`, PII scrubbing, consent checks, or cohort suppression (`MIN_COHORT = 3`).
- Let AI change severity/signals, rank triage, or generate one-line triage reasons.
- Filter evidence visibility or verify roles in page/component code instead of the service/privacy layer.
- Skip, delete, or weaken failing tests/assertions to get green; never suppress lint/type errors with `@ts-ignore`/eslint-disable in new code.
- Add a `[locale]` route segment or hardcode translated strings outside `messages/*.json`.
- Log raw free text or member data.
- Edit `node_modules/`, `.next/`, or generated build output.
- Add new runtime dependencies or infrastructure (cron, queues, email/WhatsApp delivery) for this milestone.
- Reveal unshared/redacted member names, notes, bodies, or themes in digest, triage, or copied text.

## 9. Feature Spec (v1)

Full requirement IDs and acceptance criteria: `.planning/REQUIREMENTS.md`.

### 9.1 Follow-up lifecycle (`FOLLOW-01`..`FOLLOW-08`)
- `FollowUpStatus = "open" | "contacted" | "done"`. Allowed transitions: `open → contacted`, `contacted → done`, `open → done` (direct completion allowed), reopen `contacted|done → open`; reject unknown statuses/transitions.
- Each change appends `{ status, byId, byName, at }` to an append-only trail on the follow-up; display actor + timestamp in leader and pastor views. Capture display name or role label (avoid exposing staff email in copied/displayed text where possible).
- Legacy rows without a trail default to empty history; do not fabricate timestamps.
- `care_evidence.status` check constraint must allow `contacted` (new migration; human approval gate). Other kinds keep their existing statuses.
- `DemoRepo` and `SupabaseRepo` persist status, trail, `contactedAt`, `completedAt` with parity; `SupabaseRepo` patches row columns (`status`, `completed_at`) and payload (`statusHistory`, `contactedAt`).
- CSV `follow_ups` connector accepts `open | contacted | done`; all-or-nothing validation and dedupe unchanged.
- Engine: `openFollowUps` includes `open` + `contacted`; `overdue_follow_ups` counts any not-done follow-up (`open` or `contacted`) past due. All other thresholds/signals unchanged.

### 9.2 Weekly leader action list (`DIGEST-01`, `02`, `03`, `06`)
- On `/leader`, show a weekly action list per leader group for the current Hong Kong Monday 00:00 → next Monday 00:00 window (reuse `mondayStart`/`weekRange`/HK timezone logic).
- Items come only from projected data (`visibleTimeline`/`visibleFollowUps`) and `CareAnalysis`: open/contacted follow-ups due or overdue, open support requests, active warning signals (`crisis`, `contact_request`, `low_trend`, `attendance_drop`, `leader_capacity`, `overdue_follow_ups`). Empty state when none.
- Each item states what needs action and links to `/leader/care/[groupId]`. No redacted/anonymous member names, notes, bodies, or themes.
- Leader or pastor mutations revalidate `/leader` so changes appear on next render.

### 9.3 Copyable digest summary (`DIGEST-04`, `05`)
- One action copies the weekly digest as English plain text; includes group name(s), week range, and action items matching the on-screen digest.
- Reuse/extend `app/src/components/copy-button.tsx`: Clipboard API with textarea/`execCommand` fallback, accessible confirmation (`aria-live`/`role="status"`), selectable text exposed when copy fails.
- Copy text contains no hidden member note bodies, prayer text, or redacted details.

### 9.4 Pastor ranked attention queue (`TRIAGE-01`..`TRIAGE-05`)
- On `/pastor/care`, show one ranked attention queue of groups and open/contacted shared follow-ups across the church.
- One-line deterministic reason per item derived from `CareAnalysis` signals/stats + follow-up state (no AI).
- Deterministic order: severity band first (`crisis > concern > watch > ok`), then tie-breakers: crisis flag count, open support requests, overdue follow-up count, oldest overdue days, group name A–Z. Follow-up items inherit group severity and rank overdue urgency within it.
- Each item links to `/pastor/care/[groupId]`; only shared follow-ups; cohort suppression and privacy rules hold.
- Refactor `getPastorCareOverview` to fetch church evidence once and group by `groupId` (no per-group church-wide RPC calls); preserve existing overview tiles/briefs/support requests/prayers.

### 9.5 Cross-cutting (`QUAL-01`..`QUAL-06`)
- Message keys identical in `en.json` and `zh-Hant.json`; new strings English and mirrored.
- Privacy tests prove redacted/anonymous rows never leak into digest, triage, or copied text.
- No new runtime dependencies; demo mode works end-to-end; `supabase-repo-parity` and RLS/RPC invariants unchanged.

### Out of scope (do not build)
Push delivery (email/WhatsApp/SMS), live connectors, member accounts/consent withdrawal, PII scrubber expansion, AI ranking/reasons, direct actions on `/pastor/care`, full zh-Hant translations for new strings, new tables/RLS/RPCs for digest/triage, owner assignment/reminders/snooze/one-step contact logging (all v2 or out of scope in `REQUIREMENTS.md`).

## 10. Step-by-Step Plan

Execute via GSD (`/gsd-discuss-phase N` → `/gsd-plan-phase N` → `/gsd-execute-phase N`). Phases are vertical slices; Phase 4 depends only on Phase 1 and may run in parallel with Phases 2–3.

### Phase 1: Follow-up Status Lifecycle
1. Extend `FollowUpStatus` and `FollowUpEvidence` (`types.ts`) with `contacted`, `contactedAt`, `statusHistory`; update `CareRepo.updateFollowUp` contract.
2. Draft the status-constraint migration; **request explicit approval before applying**. Update `REQUIRED_MIGRATIONS` if it tracks files.
3. Update `DemoRepo` and `SupabaseRepo` (`toCareRow`/`toEvidence`/`mutatePayload`) for status + trail; extend `supabase-repo-parity.test.ts`.
4. Update `setFollowUpStatus` (transitions, actor from authenticated user, access checks) and `createFollowUp`; extend connector parser/columns/tests for `contacted`.
5. Update `engine.ts` counts for not-done statuses and tests (existing threshold tests stay green).
6. Update leader/pastor actions, UI controls, labels, and messages (both files); preserve `data-testid`s.
7. Verify: `npm test`, `npm run typecheck`, `npm run lint`, `npm run build`, plus e2e for lifecycle/trail.

### Phase 2: Weekly Leader Action List
1. Add pure digest builder + week-window helper (reuse HK Monday logic); unit tests including empty state and privacy.
2. Extend service/read model for `/leader` digest from projected data + `CareAnalysis`.
3. Render per-group action list on `/leader` with links; add messages; ensure revalidation from leader/pastor actions.
4. Verify: unit tests, typecheck, lint, build, e2e digest visible.

### Phase 3: Copyable Weekly Digest Summary
1. Extend/reuse `CopyButton` with clipboard fallback + accessible status; expose selectable text on failure.
2. Add pure plain-text formatter (English, group(s), week range, matching items) + unit tests asserting no hidden/redacted details.
3. Wire copy control into `/leader` digest; add messages; verify with unit tests + e2e/manual copy check.

### Phase 4: Pastor Ranked Attention Queue
1. Add pure `triage.ts` (ranking + reason codes) + unit tests pinning order/tie-breakers/reasons/privacy.
2. Refactor `getPastorCareOverview` to single church-evidence fetch grouped by `groupId`; build queue items.
3. Render queue on `/pastor/care` with links + reasons; preserve tiles/briefs/testids; add messages.
4. Verify: unit tests, typecheck, lint, build, e2e queue visible.

### Phase 5: Quality Gate & Cross-Runtime Verification
1. Run full suite from `app/`: `npm test`, `npm run typecheck`, `npm run lint`, `npm run build`, `npm run e2e`.
2. Confirm message key parity and privacy tests; check `package.json` for no new dependencies.
3. Verify demo mode end-to-end and `supabase-repo-parity`; record any hosted manual checks/migration approval status.
4. Self-check against `.planning/REQUIREMENTS.md`; mark traceability in `ROADMAP.md`/`STATE.md`.

## 11. Self-Check (run before claiming done)

- [ ] Changed files trace to a requirement/phase in `.planning/ROADMAP.md`; no scope creep.
- [ ] Status transitions reject invalid roles/groups/statuses server-side; actor derived from authenticated user.
- [ ] `contacted` semantics applied in engine + repo parity + CSV connector + UI labels.
- [ ] Digest/triage/copy text built only from `projectForViewer`/`visible*`/`CareAnalysis`; privacy tests cover redacted rows.
- [ ] HK Monday week boundaries used for the weekly digest.
- [ ] Copy fallback + accessible confirmation work when Clipboard API is unavailable.
- [ ] New message keys present in both `en.json` and `zh-Hant.json` (English mirrored); `messages.test.ts` passes.
- [ ] Existing `data-testid`s preserved; new e2e coverage added.
- [ ] `npm test`, `npm run typecheck`, `npm run lint`, `npm run build`, `npm run e2e` pass from `app/`.
- [ ] No new dependencies; demo mode works offline; `supabase-repo-parity` passes.
- [ ] Migration applied only after explicit approval; no fabricated timestamps for legacy rows.
- [ ] Report any spec item not addressed instead of silently skipping it.

## 12. Change Log

| Date | Change | By |
|------|--------|----|
| 2026-12-20 | Initial SPEC.md created from PROJECT.md, REQUIREMENTS.md, ROADMAP.md, research, and Addy Osmani's good-spec guide | Orchestrator |
