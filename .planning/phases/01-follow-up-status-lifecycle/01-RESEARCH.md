# Phase 1: Follow-up Status Lifecycle - Research

**Researched:** 2026-12-20
**Domain:** Care hub follow-up status lifecycle (Next.js server actions + dual CareRepo + Supabase migration)
**Confidence:** HIGH (codebase + tests) / MEDIUM (external API details via Context7)

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions
- **D-01:** Show contextual action buttons on leader and pastor follow-up rows, rendering only the valid next steps with the existing `ActionButton` pattern: Open → "Mark contacted" + "Mark done"; Contacted → "Mark done" + "Reopen"; Done → "Reopen". Preserve existing `data-testid`s and add new message keys (e.g. "Mark contacted") to both `app/messages/en.json` and `app/messages/zh-Hant.json` (English text mirrored).
- **D-02:** Show the full status history under each follow-up on all follow-up surfaces: `/leader/care/[groupId]` (care-hub timeline), `/pastor/care/[groupId]` (follow-ups card), and `/pastor/hub` (linked-records timeline). Each entry displays the new status, actor display name + role, and the change time in Hong Kong local time. Legacy rows with no history render without a trail block (no placeholder, no fabricated entries).
- **D-03:** Reopening a `contacted` or `done` follow-up to `open` clears both `contactedAt` and `completedAt` to `null` so the row reflects its current open state; the append-only trail preserves the history. CSV-imported follow-ups keep `completedAt: null` and no trail entries (no fabricated timestamps).

### the agent's Discretion
- Exact trail markup and Hong Kong date/time format (follow the existing `Asia/Hong_Kong` conventions).
- Follow-up creation is not logged as a trail entry; history starts with the first status transition (legacy rows default to an empty trail).
- Role-label fallback when a staff display name is missing; never show staff email addresses.

### Deferred Ideas (OUT OF SCOPE)
None — discussion stayed within phase scope.

</user_constraints>

> **Approved UI contract (must follow, do not redesign):** `.planning/phases/01-follow-up-status-lifecycle/01-UI-SPEC.md` (approved 2026-12-20). It fixes exact copy, markup, spacing, classes, labels, fallback rules and `data-testid` names. See "Pattern 5: Contextual controls + trail rendering (approved UI contract)" in the Architecture Patterns section below.

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| FOLLOW-01 | Leader can move a group follow-up `open → contacted → done` from leader group care page; pastor can do the same for shared follow-ups from pastor group care page | `setFollowUpStatus` transition map + widened `FollowUpStatus`; contextual `ActionButton` rows on `/leader/care/[groupId]` and `/pastor/care/[groupId]` (plus `/pastor/hub`); service + e2e tests |
| FOLLOW-02 | Leader/pastor can reopen `contacted` or `done` back to `open` (preserving reopen behavior) | `contacted → open` and `done → open` transitions; reopen clears `contactedAt`/`completedAt`; history preserved; service + e2e tests |
| FOLLOW-03 | Every status change records actor id + display name/role and timestamp, and trail is shown on the follow-up in leader and pastor views | Server-derived `FollowUpStatusChange` appended in `setFollowUpStatus`; `statusHistory` in `FollowUpEvidence`; trail markup on the 3 surfaces; next-intl HK formatter; tests |
| FOLLOW-04 | DemoRepo and SupabaseRepo persist status, actor/timestamp trail, `contactedAt`/`completedAt` under same `CareRepo` contract with parity tests; legacy rows render gracefully | `CareRepo.updateFollowUp` object payload; `DemoRepo.updateFollowUp`; `SupabaseCareRepo.mutatePayload` + `toEvidence` normalization; parity tests + legacy/no-trail tests |
| FOLLOW-05 | Follow-up CSV import accepts/validates `open`, `contacted`, `done`, all-or-nothing validation and idempotent dedupe unchanged | `parseFollowUps` status enum update + `FOLLOW_UP_STATUSES` shared constant; `connectors.test.ts` additions; `NewEvidence` must include empty history/null `contactedAt` |
| FOLLOW-06 | Engine counts `contacted` as not done: `openFollowUps` includes open + contacted; overdue counts any not-done past-due; other thresholds/signals unchanged | Two predicates in `engine.ts` (`overdue` filter lines 183-185, `openFollowUps` line 219); add contacted cases to `engine.test.ts`; thresholds untouched |
| FOLLOW-07 | Supabase migration widens `care_evidence.status` check constraint to include `contacted`; applied only after explicit product-owner approval; no fabricated legacy timestamps | Draft migration file (`ALTER TABLE ... DROP CONSTRAINT IF EXISTS ... ADD CONSTRAINT ...`); `REQUIRED_MIGRATIONS` sync; approval gate; no backfill; SQL assertion suggestion |
| FOLLOW-08 | `setFollowUpStatus` enforces access rules (leader owns group; pastor same church + `shareWithPastor`) and valid transitions server-side, rejecting invalid requests | Keep/strengthen existing access checks in `setFollowUpStatus`; Zod-validate target status; explicit transition table; explicit role branch; service unit tests for forbidden role/group/transition |
</phase_requirements>

## Project Constraints (from AGENTS.md)

Actionable directives extracted from `/Users/yellow-fever/.../HK-Hack26-1-Leading-Well/AGENTS.md` (same invariants as root `CLAUDE.md`):

- **Privacy invariant:** all evidence visibility goes through `projectForViewer` / `visible*` in `app/src/lib/care/privacy.ts`; never filter privacy in pages/components. Unshared anonymous crisis/contact rows appear only as redacted flags.
- **PII:** free text is scrubbed with `scrubPII` before storage and before any LLM call; `keywordCrisis` runs on original text as a safety net. (Do not alter PII code in this phase.)
- **Determinism:** AI may polish wording only; it cannot change early-warning severity/signals or thresholds in `app/src/lib/care/engine.ts`.
- **Dual runtime:** offline demo mode (`DemoRepo` + mock AI, `MOCK_AI=1`) must keep working alongside Supabase mode; `supabase-repo-parity` tests must stay green.
- **i18n:** every new UI string goes into both `app/messages/en.json` and `app/messages/zh-Hant.json`; key parity is tested; no `[locale]` route segment. This milestone authors new strings in English and mirrors English into zh-Hant (QUAL-01).
- **Verification:** from `app/`, `npm test`, `npm run typecheck`, `npm run lint`, `npm run build` and `npm run e2e` must pass.
- **Human gates:** ask before changing database schema/migrations, auth/authorization, secrets/env config, or dependencies. The FOLLOW-07 migration must be drafted, **not applied**, until explicit product-owner approval.
- **Existing patterns:** server components by default, client islands only for forms; reuse `app/src/components/ui/*` primitives and `ActionButton`; preserve `data-testid` attributes used by Playwright.
- **UI conventions:** type-scale utilities only (`text-compact`, `text-body`, `text-prose`, `text-title`, `text-heading`, `text-display`); no `text-xs`/`uppercase`; merge classes with `cn()`; copy hygiene test forbids em dashes, spaced en dashes and listed filler/legacy words.
- **No new runtime dependencies** (SPEC §2: "**No new runtime dependencies.**", `[VERIFIED: .planning/SPEC.md:59]`).
- **Project skill:** `.claude/skills/verify-pii-scrub/SKILL.md` is only triggered when changing `app/src/lib/engine/pii.ts`, the survey submission path, or respondent anonymity claims. This phase changes none of those, so the PII scrub verifier is not required.

## Summary

Phase 1 is a vertical contract change through the existing care layering: `app/src/lib/care` types/service/engine/connectors → `CareRepo` implemented by `DemoRepo` and `SupabaseCareRepo` → leader/pastor server actions and pages → `next-intl` messages → one gated SQL migration. No new packages, tables, RPCs, or RLS policies are needed. The only database change is a draft migration widening the `care_evidence.status` check constraint to include `contacted`; it must not be applied without product-owner approval.

The core is a well-contained transition function in `setFollowUpStatus`: accept only `open | contacted | done`, enforce the access rules that already exist (leader owns group; pastor in same church + `shareWithPastor`), compute timestamps per CONTEXT D-03, and append one `{ status, byId, byName, byRole, at }` entry to an append-only `statusHistory` on the follow-up. Persist via a single `CareRepo.updateFollowUp` object contract; `SupabaseCareRepo` keeps `status` as the row column authority, `completed_at` as the row column, and stores `statusHistory` + `contactedAt` in the existing `payload` JSON through `mutatePayload`. Legacy rows (missing payload fields) default to `contactedAt: null`, `statusHistory: []` with no fabricated entries.

The main traps found in the code: (1) `FollowUpStatus` is `"open" | "done"` and every narrow type site (`types.ts`, `repo.ts`, `service.ts`, `connectors.ts`, actions, UI, fixtures) must widen together; (2) `getPastorCareOverview`/hub count logic and `engine.ts` use `status === "open"`; (3) `setHubFollowUpStatusAction` currently does not revalidate the group pages it was invoked from; (4) `SupabaseCareRepo.updateFollowUp` uses the service-role client inside `mutatePayload`, so parity tests for writes need a mock seam; (5) `displayNameOf` falls back to email, which must **not** be used for trail actors; (6) `FollowUpEvidence` new required fields force every fixture/constructor to update.

**Primary recommendation:** Implement in one vertical slice: types/repo contract → service transition + validation → both repos → engine/CSV updates → service/UI/actions → tests/e2e → draft migration + approval checkpoint; use `FOLLOW_UP_STATUSES` as the single enum source for TypeScript, Zod and CSV parsing.

## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|--------------|----------------|-----------|
| Follow-up status transitions, actor capture, timestamps, append-only trail | API/Backend service (`app/src/lib/care/service.ts`) | Database (RLS/service-role gates writes) | Transition rules and access rules are security logic; must be server-side, not in UI; existing `setFollowUpStatus` lives here |
| Status/trail persistence | Data/Repository (`CareRepo`: `DemoRepo`, `SupabaseCareRepo`) | Database (`care_evidence` table) | Single `CareRepo` contract keeps demo/Supabase parity; row columns + payload JSON |
| Schema allowed values | Database migration (`app/supabase/migrations/`) | — | CHECK constraint is DB-enforced; human approval gate |
| Trail visibility | Domain privacy (`projectForViewer` / `visibleTimeline`) | Service read models | Follow-ups are already projected per viewer; trail rides on the projected `FollowUpEvidence`; never filter in pages |
| Status label / contextual controls / trail render | Frontend Server Components + small `ActionButton` client island | — | Pages are server-rendered; `ActionButton` handles `useActionState`, pending, inline alert; next-intl formats dates in HK timezone |
| Early-warning counts | Domain deterministic engine (`app/src/lib/care/engine.ts`) | — | `openFollowUps`/`overdueFollowUps` are deterministic; no AI; thresholds unchanged |
| Follow-up CSV import | Domain connectors (`app/src/lib/care/connectors.ts`) + import service | — | All-or-nothing validation + idempotent dedupe stays in connector/service layer |
| i18n copy | Messages catalogs (`app/messages/en.json`, `zh-Hant.json`) | — | Key parity enforced by `messages.test.ts`; new strings mirrored English |
| Route revalidation | Server actions (`app/src/app/{leader,pastor}/care/actions.ts`) | Next.js cache | All affected routes must revalidate after mutation |

## Standard Stack

No new libraries, versions, or infrastructure are added. Installed versions confirmed from `app/package.json` and `npm ls` (`[VERIFIED: app/package.json:27-34,37,48-49]`; installed: next 16.4.6, next-intl 4.15.1, typescript 5.9.3, vitest 5.1.0, zod 4.6.7, @playwright/test 1.65.1 `[VERIFIED: npm ls]`).

### Core
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| Next.js | 16.4.6 | App Router server components, server actions, `revalidatePath` | Existing app runtime; mutations already use `"use server"` actions |
| React / React DOM | 19.3.0 | Server-rendered follow-up rows; `ActionButton` client island | Existing UI runtime |
| TypeScript | 5.9.3 (declared `^5`) | Strict types for `FollowUpStatus`, trail, repo contract | Existing strict config; `FollowUpEvidence` discriminated union |
| next-intl | 4.15.1 | Messages + `getFormatter()` HK time formatting | Existing i18n without locale route segment; timezone `Asia/Hong_Kong` in `app/src/i18n/request.ts:11` |
| Zod | 4.6.7 | Validate transition input status enum at service boundary | Existing boundary validation pattern (`app/src/lib/care/service.ts:135-192`) |
| @supabase/supabase-js / @supabase/ssr | 2.119.0 / 0.12.7 | Hosted `SupabaseCareRepo` reads/RPCs + service-role payload patch | Existing data layer; no new RPC/RLS changes |
| Tailwind CSS | 4.3.3 | Existing utility classes for trail/button layout per UI-SPEC | No new CSS system |

### Supporting
| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| Vitest | 5.1.0 | Unit tests (engine, connectors, service, repo parity) | All pure/service tests; run from `app/` |
| Playwright | 1.65.1 | Demo-mode e2e (leader/pastor transitions + trail) | Phase 1 e2e coverage; existing `app/playwright.config.ts` |
| `ActionButton` / `ActionForm` (in-repo) | — | Status control buttons with pending/alert/testId | Reuse for all contextual status buttons; no new client component required |
| `cn()` (in-repo) | — | Class merge helper | If any new markup needs conditional classes (not strictly needed for fixed UI-SPEC strings) |

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| Widening the `care_evidence.status` check with a new migration | Storing `contacted` only in payload while column stays `open` | Rejected: creates split-brain; SPEC §9.1 requires column status to allow `contacted`; migration is the gated deliverable |
| `statusHistory` JSON array in `payload` | New history table | Out of scope / no new tables; PITFALLS treats payload as appropriate v1; `mutatePayload` already exists |
| `getFormatter()` in server pages | Custom `Intl.DateTimeFormat` or manual string slicing | UI-SPEC explicitly requires `getFormatter().dateTime` with configured timezone; existing `occurredAt.slice(0,10)` is date-only and must not be reused for trail times |
| New status dropdown client component | Existing `ActionButton` | CONTEXT D-01 locked contextual buttons via `ActionButton`; no new client island |

**Installation:** none. `[VERIFIED: .planning/SPEC.md:59]` — no new runtime dependencies.

**Version verification:** No package is added or upgraded; `npm ls` confirms the installed versions above. No registry lookup is needed for this phase.

## Package Legitimacy Audit

No external packages are added, removed, or upgraded in Phase 1 (`[VERIFIED: .planning/SPEC.md:59]`, QUAL-05). The package legitimacy gate is not triggered; no `SLOP`/`SUS` packages to list.

## Architecture Patterns

### System Architecture Diagram

```text
Actor (leader/pastor browser)
  │  clicks contextual ActionButton (server action form)
  ▼
Server action (leader/care/actions.ts | pastor/care/actions.ts)
  │  requireUser / requirePastor → binds followUpId, target status
  ▼
setFollowUpStatus(followUpId, targetStatus, user, repo)  [service.ts]
  │  1. validate targetStatus ∈ FOLLOW_UP_STATUSES  (Zod / enum)
  │  2. load candidate evidence via care.listChurchEvidence(user.church_id)
  │  3. find kind === "follow_up" && id === followUpId  (else AccessError)
  │  4. authorize: pastor → same church && shareWithPastor
  │                leader → repo.getGroup(item.groupId).leader_id === user.id
  │                other role → reject
  │  5. check allowed transition map (open→contacted|done; contacted→done|open; done→open)
  │  6. compute contactedAt / completedAt (reopen clears both)
  │  7. append { status, byId, byName, byRole, at } to [...statusHistory]
  ▼
CareRepo.updateFollowUp(id, { status, contactedAt, completedAt, statusHistory })
  ├── DemoRepo: mutate evidence JSON + save()          (demo/offline runtime)
  └── SupabaseCareRepo: mutatePayload()
        row columns: status, completed_at
        payload JSON: status, completedAt, contactedAt, statusHistory
        (service-role client; access already checked in service)
  ▼
Read paths
  ├── getLeaderGroupCare / getPastorGroupCare / getHubPageData
  │     → visibleTimeline / projectForViewer → ProjectedEvidence (statusHistory intact)
  │     → pages render status label, contextual buttons, trail (HK time via getFormatter)
  ├── analyzeCare(evidence, { now }): openFollowUps = open+contacted; overdue = non-done & due<now
  └── CSV import parseFollowUps: status open|contacted|done → appendEvidence with empty trail
Revalidation after mutation: /leader, /leader/care/[groupId], /pastor/care,
  /pastor/care/[groupId], /pastor/hub (pastor action must receive actual groupId)
Gated side path: migration widens care_evidence.status check to include 'contacted'
  (drafted in repo; applied only after explicit product-owner approval)
```

### Recommended Project Structure (files touched/added)

```text
app/
├── src/lib/care/
│   ├── types.ts                 # FOLLOW_UP_STATUSES, FollowUpStatus, FollowUpStatusChange, FollowUpEvidence fields
│   ├── repo.ts                  # updateFollowUp object contract
│   ├── service.ts               # setFollowUpStatus transitions/actor/trail; createFollowUp defaults; hub stat
│   ├── engine.ts                # contacted counts as not-done (2 predicates only)
│   ├── connectors.ts            # parseFollowUps accepts contacted; empty trail/null contactedAt
│   └── __tests__/
│       ├── fixtures.ts          # followUp builder: contactedAt, statusHistory, contacted status
│       ├── follow-up-status.test.ts   # NEW: transitions, trail, access, invalid input, legacy
│       ├── engine.test.ts       # update/extend overdue + openFollowUps cases
│       ├── connectors.test.ts   # update/extend follow-up status validation
│       └── supabase-repo-parity.test.ts  # new fields, contacted/legacy read parity, update parity
├── src/lib/data/
│   ├── demo.ts                  # seed helper fields, DB_VERSION (optional bump), updateFollowUp
│   └── supabase.ts              # toEvidence defaults, toCareRow payload, updateFollowUp patch
├── src/app/
│   ├── leader/care/actions.ts   # widen status params (FollowUpStatus)
│   ├── pastor/care/actions.ts   # widen status params + revalidate actual groupId
│   ├── leader/care/[groupId]/page.tsx   # labels, contextual buttons, trail, testids
│   ├── pastor/care/[groupId]/page.tsx   # follow-ups card testid, labels/buttons/trail; read-only timeline label
│   └── pastor/hub/page.tsx      # labels, contextual buttons, trail, testids
├── src/lib/pilot/preflight.ts   # add migration to REQUIRED_MIGRATIONS
├── messages/en.json             # new keys in leaderHub, pastorCare, hub, care.staffRole
├── messages/zh-Hant.json        # identical key tree; new values mirror English
├── supabase/migrations/
│   └── 20261220000000_care_hub_contacted_status.sql   # NEW draft, approval gated
├── supabase/tests/care_hub.sql  # optional assertion: contacted allowed, unknown rejected
├── e2e/follow-up-lifecycle.spec.ts     # NEW Phase 1 e2e
└── e2e/care-hub-hosted.spec.ts  # migration ledger list/count sync
```

### Pattern 1: Single enum source + append-only transition in service

**What:** Define `FOLLOW_UP_STATUSES = ["open", "contacted", "done"] as const` in `types.ts`, derive `FollowUpStatus`, and reuse it in Zod (`z.enum(FOLLOW_UP_STATUSES)`) and CSV parsing (`FOLLOW_UP_STATUSES.includes(...)`). Keep the transition table and actor/timestamp rules in `setFollowUpStatus` so every entry point (leader page, pastor group page, hub) shares one implementation.

**When to use:** Always for status changes; actions never compute transitions or timestamps.

**Verified existing contract:**
- `export type FollowUpStatus = "open" | "done";` — `[VERIFIED: app/src/lib/care/types.ts:8]`
- `updateFollowUp(id: string, status: FollowUpStatus, completedAt: string | null): Promise<void>;` — `[VERIFIED: app/src/lib/care/repo.ts:16]`
- Current `setFollowUpStatus` takes `status: "open" | "done"` and ends with `await care.updateFollowUp(followUpId, status, status === "done" ? nowIso() : null);` — `[VERIFIED: app/src/lib/care/service.ts:498-515]` (verbatim line 514)
- `const nowIso = () => new Date().toISOString();` — `[VERIFIED: app/src/lib/care/service.ts:123]`
- `displayNameOf` falls back to email: `return user.display_name ?? user.email ?? "";` — `[VERIFIED: app/src/lib/care/service.ts:125-127]`; **do not use it for `byName`**.

**Required transition behavior (from SPEC §9.1 + D-03):**
- `open → contacted`, `contacted → done`, `open → done`, `contacted → open`, `done → open` allowed; everything else rejected (including same-status no-ops and unknown status strings).
- `contacted`: `contactedAt = at`, `completedAt = null` (from open it is already null).
- `done`: `completedAt = at`; preserve existing `contactedAt` if coming from `contacted`; `contactedAt` stays null from `open → done`.
- reopen to `open`: `contactedAt = null`, `completedAt = null` (D-03).
- trail append: `[...(item.statusHistory ?? []), { status: target, byId: user.id, byName: user.display_name?.trim() || null, byRole: user.role, at }]` — oldest first.
- Never set `byName` from `user.email`; never accept actor fields from client/form data; never rewrite existing trail entries.
- Return a server-derived `groupId` (or the updated item) from `setFollowUpStatus` so the pastor actions can revalidate group routes accurately (see Pitfall 4).

**Suggested repository update shape:**
```ts
// app/src/lib/care/repo.ts
export interface FollowUpStatusUpdate {
  status: FollowUpStatus;
  contactedAt: string | null;
  completedAt: string | null;
  statusHistory: FollowUpStatusChange[];
}
updateFollowUp(id: string, update: FollowUpStatusUpdate): Promise<void>;
```
Object payload avoids positional-order mistakes and mirrors the SPEC requirement that `SupabaseRepo` "patches row columns (`status`, `completed_at`) and payload (`statusHistory`, `contactedAt`)" (`[VERIFIED: .planning/SPEC.md:220]`).

### Pattern 2: Supabase payload mapping + legacy defaults

**What:** Supabase stores `status` and `completed_at` in columns (row is authoritative on read) and `statusHistory` + `contactedAt` in the existing JSON `payload`. Demo stores the same domain fields in the JSON evidence row.

**Verified existing mapping:**
- `carePayload` strips base fields and returns the rest as payload — `[VERIFIED: app/src/lib/data/supabase.ts:59-62]`; therefore new fields on `FollowUpEvidence` automatically enter payload on insert.
- `toCareRow` sets `status: e.kind === "prayer" || e.kind === "follow_up" || e.kind === "support_request" ? e.status : null` and `completed_at: e.kind === "follow_up" ? e.completedAt : null` — `[VERIFIED: app/src/lib/data/supabase.ts:83-84]`.
- `toEvidence` currently sets only `status` and `completedAt` for follow-ups — `[VERIFIED: app/src/lib/data/supabase.ts:109-112]`; extend with `contactedAt = payload.contactedAt ?? null` and `statusHistory = Array.isArray(payload.statusHistory) ? payload.statusHistory : []`.
- `mutatePayload` reads current `payload`, then updates `{ ...patchRow, payload: { ...(row.payload ?? {}), ...patchPayload } }` using `createSupabaseServiceClient()` — `[VERIFIED: app/src/lib/data/supabase.ts:254-259]`. Current `updateFollowUp` calls `mutatePayload(id, { status, completed_at: completedAt }, { status, completedAt })` — `[VERIFIED: app/src/lib/data/supabase.ts:261-263]`. Extend the payload patch with `contactedAt` and `statusHistory`; keep row columns limited to `status`, `completed_at` (there is **no** `contacted_at` column in `care_evidence`; adding one is not in scope).
- `DemoRepo.updateFollowUp` currently sets only `item.status = status; item.completedAt = completedAt; save();` — `[VERIFIED: app/src/lib/data/demo.ts:745-751]`. Extend with `contactedAt` and `statusHistory`; tolerate missing legacy arrays (`item.statusHistory ?? []`).
- Seeded helper currently types status as `"open" | "done"` and computes `completedAt` only — `[VERIFIED: app/src/lib/data/demo.ts:349-368]`; update status type to `FollowUpStatus`, add explicit `contactedAt: null, statusHistory: []`. Existing seeds: `ev-followup-1` open shared; `ev-followup-2` done private; `ev-followup-g2-1` done shared — `[VERIFIED: app/src/lib/data/demo.ts:401-402,414]`. Leaving their `statusHistory` empty naturally exercises legacy/no-trail rendering.
- `DemoDb` has `const DB_VERSION = 5;` — `[VERIFIED: app/src/lib/data/demo.ts:72]`; bumping to 6 re-seeds local demo data with the new explicit fields (prior bumps followed seed-shape changes). Legacy tolerance is still required for Supabase rows and tests.

### Pattern 3: Engine predicates (deterministic, thresholds unchanged)

**Verified current code:**
- Overdue filter: `(e) => e.kind === "follow_up" && e.status === "open" && Date.parse(e.dueAt) < nowMs` — `[VERIFIED: app/src/lib/care/engine.ts:183-185]`.
- `const openFollowUps = evidence.filter((e) => e.kind === "follow_up" && e.status === "open").length;` — `[VERIFIED: app/src/lib/care/engine.ts:219]`.
- Thresholds that must not change: `FOLLOWUP_WARN_DAYS = 7`, `FOLLOWUP_CONCERN_DAYS = 14` — `[VERIFIED: app/src/lib/care/engine.ts:22-23]`.

**Required change (FOLLOW-06):** replace both `status === "open"` checks with not-done semantics: `status === "open" || status === "contacted"` (explicit predicates are clearer than `!== "done"` for unexpected legacy statuses). Overdue signal level logic and all other signals remain untouched. Existing test `engine.test.ts:132-141` already asserts done items are ignored; add contacted cases (not due vs past due 8 days watch / 15 days concern; `stats.openFollowUps` includes open + contacted; two contacted overdue → concern count).

**Additional status filter found:** `getHubPageData` computes its own hub tile `openFollowUps: evidence.filter((e) => e.kind === "follow_up" && e.status === "open").length` — `[VERIFIED: app/src/lib/care/service.ts:839]`. Recommendation: update to include `contacted` too so the "Open follow-ups" hub tile matches the engine/semantics; it is not explicitly named in FOLLOW-06 (see Open Questions).

### Pattern 4: CSV connector status validation

**Verified current code:**
- `parseFollowUps` validates `const status = values.status?.trim() || "open"; if (status !== "open" && status !== "done") { rowErrors.push({ row: row.row, column: "status", code: "invalid_enum" }); }` — `[VERIFIED: app/src/lib/care/connectors.ts:293-296]`.
- Item creation casts `status: status as "open" | "done", completedAt: null` — `[VERIFIED: app/src/lib/care/connectors.ts:320-321]`.
- `FOLLOW_UPS_COLUMNS` has optional `status` column with example `"open"`; sample row status `open` — `[VERIFIED: app/src/lib/care/connectors.ts:355-363,410]`.
- `importConnectorCsv` validates all rows and only appends when `parsed.errors.length === 0` — `[VERIFIED: app/src/lib/care/service.ts:622-635]`; dedupe via `dedupeKeyFor` in `ingest.ts` hashes normalized row or uses `external_id` (`[VERIFIED: app/src/lib/care/ingest.ts:21-29]`).

**Required:** accept `open`, `contacted`, `done` (use shared `FOLLOW_UP_STATUSES`), reject anything else with the existing `invalid_enum` error. CSV items must include `contactedAt: null` and `statusHistory: []` (D-03: no fabricated timestamps/trail entries; `completedAt` remains `null` even when status is `done` unless existing behavior says otherwise — keep existing `completedAt: null`). Dedupe behavior unchanged.

### Pattern 5: Contextual controls + trail rendering (approved UI contract)

Follow `01-UI-SPEC.md` exactly. Verbatim contract marks:

- **Surfaces:** `/leader/care/[groupId]` (`leader-care-timeline`, follow-up rows in `data.hubRecords`); `/pastor/care/[groupId]` follow-ups card (add `data-testid="pastor-follow-ups"`; `pastor-timeline` read-only status label only, no buttons/trail/per-id testids); `/pastor/hub` (`hub-timeline`) — `[VERIFIED: .planning/phases/01-follow-up-status-lifecycle/01-UI-SPEC.md:135-139,190]`.
- **Labels:** `open` → `Open`, `contacted` → `Contacted`, `done` → `Done`; never colour-only — `[VERIFIED: 01-UI-SPEC.md:143-146]`.
- **Buttons (only valid next steps, in this order):** Open: `Mark contacted`, `Mark done`; Contacted: `Mark done`, `Reopen`; Done: `Reopen`; wrapper `<div className="flex flex-wrap items-start gap-2" data-testid="follow-up-actions-{id}">`; reuse `ActionButton` default outline/sm; no filled/accent, no confirmation, no optimistic update — `[VERIFIED: 01-UI-SPEC.md:148-155]`.
- **Trail markup when `statusHistory` non-empty only:**
  - Block: `<div data-testid="follow-up-trail-{id}" className="mt-1 rounded-md border bg-muted/30 px-4 py-2">`
  - Heading: `<p className="text-compact font-medium">{t("statusHistory")}</p>`
  - List: `<ol className="mt-1 flex flex-col gap-1 text-compact text-muted-foreground">`, oldest first
  - Entry: `<li className="break-words"><span className="font-medium text-foreground">{statusLabel}</span> · {actor} · {time}</li>`
  - `[VERIFIED: 01-UI-SPEC.md:160-168]`
- **Actor fallback:** render `{byName} ({role})` (e.g. `Leader Demo (Leader)`); missing/empty `byName` → role label alone; missing `byRole` → name without suffix; neither → omit actor segment; never email or raw actor id — `[VERIFIED: 01-UI-SPEC.md:166]`.
- **Trail entry role:** `byRole: "leader" | "pastor"` captured at transition time; entries lacking `byRole` render name without role suffix — `[VERIFIED: 01-UI-SPEC.md:166]`.
- **Time:** `getFormatter()` from `next-intl/server`, `format.dateTime(new Date(at), { dateStyle: "medium", timeStyle: "short" })`; request formatter is configured with `timeZone: "Asia/Hong_Kong"` (`[VERIFIED: app/src/i18n/request.ts:5-12]`); do not reuse `occurredAt.slice(0, 10)` for trail timestamps — `[VERIFIED: 01-UI-SPEC.md:167]`.
- **New `data-testid`s:** `pastor-follow-ups`, `follow-up-row-{id}`, `follow-up-status-{id}`, `follow-up-actions-{id}`, `follow-up-mark-contacted-{id}`, `follow-up-mark-done-{id}`, `follow-up-reopen-{id}`, `follow-up-trail-{id}`; preserve existing testids like `leader-care-timeline`, `pastor-group-care`, `pastor-timeline`, `hub-timeline`, `hub-page`, `leader-follow-up-form`, `pastor-follow-up-form` — `[VERIFIED: 01-UI-SPEC.md:177-190]`.
- **New i18n keys (both catalogs; English text mirrored into zh-Hant):** `contacted`, `markContacted`, `statusHistory` in `leaderHub`, `pastorCare`, `hub`; `care.staffRole.leader` = `"Leader"`, `care.staffRole.pastor` = `"Pastor"`; existing `done`, `open`, `markDone`, `reopen` unchanged in all three namespaces (zh-Hant existing translations stay as-is) — `[VERIFIED: 01-UI-SPEC.md:109-127]`. Existing en keys confirmed: `leaderHub` `done/open/markDone/reopen` at `app/messages/en.json:636-639`, `pastorCare` at `:693-702`, `hub` at `:813-816`; `care.staffRole` does not exist yet (checked both catalogs). Existing zh-Hant values: `done=已完成`, `open=待處理`, `markDone=標記為完成`, `reopen=重新開啟`.

**Verified current page code to change:**
- Leader: follow-up status label `e.status === "done" ? t("done") : t("open")` and single toggle button `setFollowUpStatusStateAction.bind(null, groupId, e.id, e.status === "open" ? "done" : "open")` with `label={e.status === "open" ? t("markDone") : t("reopen")}` — `[VERIFIED: app/src/app/leader/care/[groupId]/page.tsx:271-273,282-293]`; card `data-testid="leader-care-timeline"` — `:254`.
- Pastor group page: same 2-way label in `pastor-timeline` (`:95-96`) and follow-ups card (`:175-187`, card at `:161-165` has no `data-testid` yet); `followUps = data.timeline.filter((p) => p.evidence.kind === "follow_up" && !p.redacted)` — `:36`.
- Pastor hub: same 2-way label and toggle button in `hub-timeline` — `[VERIFIED: app/src/app/pastor/hub/page.tsx:209-231]`; card testid `:181`.
- `ActionButton` signature: `action: (prev: ActionState, formData: FormData) => Promise<ActionState>`; renders `<Button type="submit" ... data-testid={testId}>`, `disabled={pending || disabled}`, `aria-busy={pending}`, and `<p role="alert" className="text-compact text-destructive">` with `common.formError`/`formErrorUnavailable` — `[VERIFIED: app/src/components/care/action-form.tsx:68-101]`. Error copy matches UI-SPEC (`common.formError` = "That did not save. Please check the fields and try again.", `[VERIFIED: app/messages/en.json]` via node check).

### Pattern 6: Actions and revalidation

**Verified current code:**
- Leader actions: `revalidateGroup(groupId)` revalidates `/leader/care/${groupId}`, `/leader`, `/pastor/care`, `/pastor/care/${groupId}`, `/pastor/hub` — `[VERIFIED: app/src/app/leader/care/actions.ts:19-25]`. Status actions typed `"open" | "done"` at `:88`, `:151`, `:227`; state wrapper catches errors and returns `{ ok: false, error: "invalid" }` — `:227-234`.
- Pastor actions: `revalidateAll(groupId?)` revalidates `/pastor/hub`, `/pastor/care`, `/pastor`, `/leader`, and only when `groupId` is passed adds `/pastor/care/${groupId}`, `/leader/care/${groupId}` — `[VERIFIED: app/src/app/pastor/care/actions.ts:26-35]`. `setHubFollowUpStatusAction` calls `revalidateAll()` with **no groupId** — `[VERIFIED: app/src/app/pastor/care/actions.ts:75-79]`. Status params typed `"open" | "done"` at `:75`, `:81`, `:152`.
- Revalidation matters for both views and future Phase 2 digest; adjust `setHubFollowUpStatusAction` to call `revalidateAll(actualGroupId)` (from `setFollowUpStatus` return value), and check `setFollowUpStatusAction` keeps `revalidateGroup(groupId)`.

> **Next.js note:** `revalidatePath` on server actions updates affected paths; for dynamic segments the literal path `/leader/care/${groupId}` is used here (pattern + type not needed) — `[CITED: Context7 /vercel/next.js docs/01-app/03-api-reference/04-functions/revalidatePath.mdx]` (MEDIUM confidence; existing code pattern).

### Pattern 7: Access checks and server-side rejection (FOLLOW-08)

**Verified current `setFollowUpStatus`:**
- Finds only `kind === "follow_up" && e.id === followUpId` in `care.listChurchEvidence(user.church_id)`; otherwise throws `AccessError("Follow-up not found")`.
- Pastor: `if (item.churchId !== user.church_id || !item.shareWithPastor) throw new AccessError("Follow-up not found");`
- Else branch (leader): loads `group = await repo.getGroup(item.groupId)` and checks `!group || group.leader_id !== user.id` → throws.
- `[VERIFIED: app/src/lib/care/service.ts:498-515]`.

**Required additions:** explicit `user.role === "leader"` branch (reject any other role); validate target status is in `FOLLOW_UP_STATUSES` before/after locating item; validate transition after access check (avoid leaking existence/state to unauthorized callers); do not trust `status` string or actor fields from the client; keep error throwing so existing state action catches and surfaces inline `role="alert"`. Existing group-access helpers `ownedGroup` / `accessibleGroup` / `requirePastor` are defined at `[VERIFIED: app/src/lib/care/service.ts:213-232]`.

### Anti-Patterns to Avoid
- **Computing transitions or actor in the page/action:** client-visible logic can drift; all rules belong in `setFollowUpStatus`.
- **Using `displayNameOf(user)` for trail actor:** it falls back to `user.email ?? ""`; leak of staff email violates UI-SPEC. Use `user.display_name?.trim() || null`.
- **Adding `contacted_at` column or new table/RPC/RLS policy:** SPEC puts `contactedAt` in payload and only widens the status check; new DB objects are `Ask first`/out of scope.
- **Backfilling timestamps or history in the migration/read mapping:** legacy rows must keep `contactedAt: null`, `statusHistory: []`, and no trail block.
- **Leaving `openFollowUps`/overdue filtering `status === "open"`:** contacted items would vanish from attention; update engine (and hub stat) explicitly.
- **A single "Mark done"/"Reopen" toggle on the UI:** replace with valid-next-step contextual buttons per D-01; keep testids and `ActionButton`.
- **Calling `revalidateAll()` without groupId from the pastor group page:** group pages can stay stale; derive groupId server-side.
- **Filtering follow-ups/trail in components:** consume projected evidence from service; `projectForViewer` already restricts followers to leader/pastor shared rules (`[VERIFIED: app/src/lib/care/privacy.ts:85-86,108-109,127-129]`).
- **Assuming `getFormatter` output is byte-identical to UI-SPEC example:** use its API/options/timezone; tests should assert status/actor/time presence rather than a locale-pinned punctuation string (see Open Questions).

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Status enum / validation | Hand-coded checks in each action/UI | `FOLLOW_UP_STATUSES` const tuple + `z.enum` + shared `FollowUpStatus` | Prevents split-brain between TS, Zod, CSV, DB check |
| Status controls forms | New client dropdown/state component | Existing `ActionButton` (`ActionForm` only for multi-field forms) | Already handles `useActionState`, pending, `aria-busy`, inline `role="alert"`, testId |
| Date/time formatting | Custom `Intl.DateTimeFormat`/string slicing | `getFormatter()` from `next-intl/server` with existing HK timezone | UI-SPEC requires it; timezone configured in `i18n/request.ts` |
| Persistence plumbing | New repository layer/event table | Existing `CareRepo.updateFollowUp` + `mutatePayload` + Demo JSON | Contract already used by both runtimes; parity tests target it |
| Engine aggregation | Re-deriving counts in pages/UI | `analyzeCare` stats/`openFollowUps`/`overdueFollowUps` | Determinism invariant; thresholds centralized |
| CSV validation | Ad-hoc status parsing in import UI | `parseFollowUps` + `FOLLOW_UP_STATUSES` | All-or-nothing validation and dedupe already implemented |
| Migration tooling | Custom script to alter constraint | Timestamped SQL migration in `app/supabase/migrations/` | Existing migration ledger + `REQUIRED_MIGRATIONS` preflight |
| HK time/window helpers | New date library/helpers | Existing `app/src/lib/pilot/scorecard.ts` helpers if needed (not needed for trail time) | No new dependencies allowed |

**Key insight:** The codebase already has every mechanism needed (server actions, `ActionButton`, `mutatePayload`, engine predicates, connector validation, next-intl formatter); this phase is contract evolution, not new infrastructure.

## Runtime State Inventory

> Included because Phase 1 changes database schema (FOLLOW-07) and persisted evidence shape.

| Category | Items Found | Action Required |
|----------|-------------|-----------------|
| Stored data | `care_evidence` rows of kind `follow_up` in Supabase have `status` in `open|done` (constraint allows `open|answered|done|resolved`), `completed_at` column, payload without `statusHistory`/`contactedAt`. Demo JSON rows likewise lack new fields. | New writes/updates include new payload fields; read path defaults missing fields to `statusHistory: []`, `contactedAt: null`. **No data migration/backfill**; no fabricated timestamps or trail entries. |
| Live service config | None — no external service holds follow-up status; no n8n/config/CRM integration. | None. |
| OS-registered state | None — no scheduled tasks, pm2/launchd/systemd registrations. | None. |
| Secrets/env vars | None — no new env vars; existing `NEXT_PUBLIC_SUPABASE_*`, `SUPABASE_SERVICE_ROLE_KEY` only. | None. |
| Build artifacts | Demo store file `.data/demo-db.json` (or `DEMO_DATA_FILE`) is versioned JSON (`DB_VERSION = 5`). Old files lack new follow-up fields. | Tolerate missing fields in code; optionally bump `DB_VERSION` to 6 so demo store re-seeds with explicit fields. No DB binaries/assets. |

## Common Pitfalls

### Pitfall 1: Status split-brain across types, validation, DB, repos, CSV, fixtures
**What goes wrong:** Updating only the TS union or only the DB allows typecheck to pass while Supabase rejects `contacted`, or CSV import fails, or fixtures lack new required fields.
**Why it happens:** `FollowUpStatus` is referenced in `types.ts`, `repo.ts`, `service.ts`, `engine.ts`, `connectors.ts`, `demo.ts`, `supabase.ts`, `fixtures.ts`, action parameter unions, and UI conditionals; `care_evidence.status` check is in SQL; `NewEvidence` derivations require new FollowUpEvidence fields in all constructors.
**How to avoid:** One shared `FOLLOW_UP_STATUSES` tuple; update all constructors (`createFollowUp` service, `parseFollowUps`, demo seed helper, test fixtures) with `contactedAt` and `statusHistory`; update every `"open" | "done"` union; run `npm run typecheck` and full tests.
**Warning signs:** TypeScript errors in fixtures/demo, CSV test failure, Supabase update rejected by check constraint.

### Pitfall 2: Migration constraint name / approval gate
**What goes wrong:** Migration applied/drafted incorrectly: old constraint name differs so drop silently misses it; or migration is applied without product-owner approval; or adding `contacted` column/table beyond scope.
**Why it happens:** `care_evidence.status` constraint was created inline (`status text check (status in ('open', 'answered', 'done', 'resolved'))` — `[VERIFIED: app/supabase/migrations/20261218010000_care_hub.sql:28]`); Postgres auto-names it (assumed `care_evidence_status_check` — `[ASSUMED]`, verify on staging).
**How to avoid:** Draft `20261220000000_care_hub_contacted_status.sql` with `drop constraint if exists care_evidence_status_check` then `add constraint care_evidence_status_check check (status in ('open', 'contacted', 'answered', 'done', 'resolved'))`; before applying, verify actual constraint name via `pg_constraint`; add `REQUIRED_MIGRATIONS`; keep explicit approval checkpoint; never backfill rows.
**Warning signs:** `constraint ... does not exist` or old check still rejecting `contacted`; preflight reports missing new migration; `staging-verification.md`/hosted test count becomes stale (8 vs 9).

### Pitfall 3: Reopen/timestamp semantics
**What goes wrong:** Reopen leaves stale `completedAt`/`contactedAt`, or trail is truncated/overwritten, or imported rows get fabricated timestamps.
**Why it happens:** Current `updateFollowUp` overwrites status/completedAt only; easy to forget clearing both fields; CSV import currently sets `completedAt: null` but new `contacted` rows must also have `contactedAt: null` and no trail.
**How to avoid:** Centralize timestamp calculation in `setFollowUpStatus` per D-03; append history immutably; test full sequences open→contacted→done→open and CSV `contacted`/`done` imports.
**Warning signs:** After reopen `contactedAt` still non-null; trail missing earlier entries; CSV row has invented `at`.

### Pitfall 4: Stale views after pastor status changes (revalidation gap)
**What goes wrong:** Pastor changes a status on `/pastor/care/[groupId]` or `/pastor/hub`; group page/leader page still shows previous status/trail until hard refresh.
**Why it happens:** `setHubFollowUpStatusAction` calls `revalidateAll()` without groupId, so `/pastor/care/${groupId}` and `/leader/care/${groupId}` are not revalidated (`[VERIFIED: app/src/app/pastor/care/actions.ts:26-35,75-79]`).
**How to avoid:** Have `setFollowUpStatus` return the followed-up item's `groupId` (or accept/derive it server-side) and call `revalidateAll(groupId)`; keep leader `revalidateGroup(groupId)` covering both roles' routes.
**Warning signs:** E2E navigates to statement/reloads and passes while same-page UI stale; add an assertion without full page reload where feasible.

### Pitfall 5: Actor email leak / wrong actor source
**What goes wrong:** Trail displays `leader@example.org` when `display_name` is null or actor is taken from client.
**Why it happens:** `displayNameOf` returns `user.display_name ?? user.email ?? ""` (`[VERIFIED: app/src/lib/care/service.ts:125-127]`); UI-SPEC forbids emails/raw ids, and some profiles are provisioned without `display_name` (see provisioning migration inserts only user_id/church/role/locale).
**How to avoid:** Capture `byId: user.id`, `byName: user.display_name?.trim() || null`, `byRole: user.role` server-side; render role label fallback per UI-SPEC; add tests with `display_name: null` (render "Leader"/"Pastor" only) and assert email absent.
**Warning signs:** Trail contains `@`; test with null display_name shows blank parentheses `()`.

### Pitfall 6: `FollowUpEvidence` new required fields break constructors/parity
**What goes wrong:** Adding `contactedAt`/`statusHistory` to the interface fails typecheck in fixtures, demo seed, connectors, and parity rows; or Supabase rows lacking payload fields produce `undefined` and diverge from DemoRepo `[]`/`null`.
**Why it happens:** `NewEvidence = DistributiveOmit<Evidence, "id" | "createdAt">` propagates required fields (`[VERIFIED: app/src/lib/care/types.ts:125-126]`); parity `normalize` compares full projected evidence (`[VERIFIED: app/src/lib/care/__tests__/supabase-repo-parity.test.ts:156-165]`).
**How to avoid:** Update every constructor; normalize missing fields in `toEvidence` and UI/service helpers; add legacy-row parity test (SQL row without payload fields → `statusHistory: []`, `contactedAt: null`).
**Warning signs:** `Property 'statusHistory' is missing` TS errors; parity diff `undefined` vs `[]`.

### Pitfall 7: Supabase write parity tests hit service-role env guard
**What goes wrong:** Calling `SupabaseCareRepo.updateFollowUp` in tests throws `NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required for this operation`.
**Why it happens:** `mutatePayload` imports `createSupabaseServiceClient()` directly (`[VERIFIED: app/src/lib/data/supabase.ts:254-259; app/src/lib/supabase/admin.ts:7-11]`), ignoring the constructor-injected `client()` used by read parity tests. Vitest clears Supabase env (`[VERIFIED: app/vitest.config.ts:10]`).
**How to avoid:** In `supabase-repo-parity.test.ts`, mock `../../supabase/admin` (or inject a service-client factory) and build a stateful mock capturing the `update` patch; assert row columns `{ status, completed_at }` and payload `{ status, contactedAt, completedAt, statusHistory }` match DemoRepo after the same transition sequence.
**Warning signs:** Test throws env error; parity tests only cover reads.

### Pitfall 8: Engine/hub semantics drift
**What goes wrong:** `contacted` items disappear from `openFollowUps`/overdue, or hub tile still excludes them; thresholds accidentally changed.
**Why it happens:** Multiple `status === "open"` predicates exist beyond `setFollowUpStatus`: `engine.ts:184`, `engine.ts:219`, `service.ts:839` (hub stat); easy to miss one.
**How to avoid:** Change both engine predicates explicitly to `open || contacted`; update hub stat consistently (recommended); add engine tests for contacted due/not-due/done and assert existing threshold tests unchanged; do not alter any constant in `engine.ts:14-26`.

### Pitfall 9: CSV all-or-nothing/dedupe regression
**What goes wrong:** Adding statuses breaks sample parsing, or imported `contacted` rows create timestamps/trail, or idempotency changes.
**Why it happens:** `parseFollowUps` hard-codes statuses; `normalized` payload feeds dedupe; tests pin `dedupeKey: "follow_ups:fu-1"`.
**How to avoid:** Extend the allowed set only; keep `completedAt: null`, `contactedAt: null`, `statusHistory: []`; keep existing tests and add contacted accept/unknown reject; verify import rejects all rows when any row is invalid (service-level all-or-nothing).

### Pitfall 10: Playwright e2e shared state/retries and brittle time strings
**What goes wrong:** E2E asserts initial seeded status after a prior test/retry mutated it; or asserts exact formatted time/order that varies by locale/ICU.
**Why it happens:** One production server + single `DEMO_DATA_FILE` per run; `workers: 1`, `retries: 2` in CI; demo store not reset per test (`[VERIFIED: app/playwright.config.ts:7-9,19-22]`).
**How to avoid:** Either create a unique new follow-up via the leader form and scope assertions to its row, or make transitions state-driven; assert status labels, actor strings, trail order and presence of a time rather than a fixed punctuation string; keep existing `data-testid`s.

### Pitfall 11: i18n key scan / copy hygiene failure
**What goes wrong:** `messages.test.ts` misses dynamic keys or fails key parity; `copy.test.ts` flags banned wording/dashes.
**Why it happens:** `messages.test.ts` scans literal/template calls on `getTranslations`/`useTranslations` bindings (`[VERIFIED: app/src/__tests__/messages.test.ts:31-43,51-61]`); copy test bans em dash, spaced en dash, filler/legacy phrases (`[VERIFIED: app/src/__tests__/copy.test.ts:25-37]`).
**How to avoid:** Use literal keys or simple template pattern (`statusHistory`, `contacted`, etc.) in both catalogs; mirror English into zh-Hant per QUAL-01; keep namespaces exact; use no banned copy.

## Code Examples

### Transition + trail update (service)
```ts
// Pattern grounded in existing service.ts:498-515; constants match SPEC §9.1
const ALLOWED_NEXT: Record<FollowUpStatus, readonly FollowUpStatus[]> = {
  open: ["contacted", "done"],
  contacted: ["done", "open"],
  done: ["open"],
};

export async function setFollowUpStatus(
  followUpId: string,
  status: FollowUpStatus,
  user: AppUser,
  repo: Repo = getRepo(),
): Promise<{ groupId: string }> {
  const parsed = followUpStatusSchema.safeParse(status); // z.enum(FOLLOW_UP_STATUSES)
  if (!parsed.success) throw new AccessError("Invalid status");
  const care = requireCareRepo(repo);
  const evidence = await care.listChurchEvidence(user.church_id);
  const item = evidence.find((e): e is FollowUpEvidence => e.kind === "follow_up" && e.id === followUpId);
  if (!item) throw new AccessError("Follow-up not found");
  if (user.role === "pastor") {
    if (item.churchId !== user.church_id || !item.shareWithPastor) throw new AccessError("Follow-up not found");
  } else if (user.role === "leader") {
    const group = await repo.getGroup(item.groupId);
    if (!group || group.leader_id !== user.id) throw new AccessError("Follow-up not found");
  } else {
    throw new AccessError("Follow-up not found");
  }
  if (!ALLOWED_NEXT[item.status]?.includes(parsed.data)) throw new Error("Invalid follow-up transition");
  const at = nowIso();
  const next = parsed.data;
  let contactedAt = item.contactedAt ?? null;
  let completedAt = item.completedAt ?? null;
  if (next === "contacted") contactedAt = at;
  if (next === "done") completedAt = at;
  if (next === "open") { contactedAt = null; completedAt = null; }
  const statusHistory = [
    ...(item.statusHistory ?? []),
    { status: next, byId: user.id, byName: user.display_name?.trim() || null, byRole: user.role, at },
  ];
  await care.updateFollowUp(followUpId, { status: next, contactedAt, completedAt, statusHistory });
  return { groupId: item.groupId };
}
```
Note: exact error class for invalid transition is a planner choice; current state actions catch any thrown error and return `{ ok: false, error: "invalid" }` (`[VERIFIED: app/src/app/leader/care/actions.ts:227-234]`, `[VERIFIED: app/src/app/pastor/care/actions.ts:152-159]`), which renders `common.formError`.

### Supabase update mapping
```ts
// Extends existing supabase.ts:254-263; row columns are status + completed_at only.
async updateFollowUp(id: string, update: FollowUpStatusUpdate): Promise<void> {
  await this.mutatePayload(
    id,
    { status: update.status, completed_at: update.completedAt },
    {
      status: update.status,
      contactedAt: update.contactedAt,
      completedAt: update.completedAt,
      statusHistory: update.statusHistory,
    },
  );
}
```

### Contextual controls markup (per approved UI-SPEC)
```tsx
// Wrapper per 01-UI-SPEC.md:151-155; ActionButton already renders form/button/alert.
<div className="flex flex-wrap items-start gap-2" data-testid={`follow-up-actions-${e.id}`}>
  {e.status === "open" && (
    <ActionButton
      action={setFollowUpStatusStateAction.bind(null, groupId, e.id, "contacted")}
      label={t("markContacted")}
      testId={`follow-up-mark-contacted-${e.id}`}
    />
  )}
  {e.status !== "done" && (
    <ActionButton
      action={setFollowUpStatusStateAction.bind(null, groupId, e.id, "done")}
      label={t("markDone")}
      testId={`follow-up-mark-done-${e.id}`}
    />
  )}
  {e.status !== "open" && (
    <ActionButton
      action={setFollowUpStatusStateAction.bind(null, groupId, e.id, "open")}
      label={t("reopen")}
      testId={`follow-up-reopen-${e.id}`}
    />
  )}
</div>
```
(Button order in UI-SPEC is Open: contacted, done; Contacted: done, reopen; Done: reopen; this condition ordering matches.)

### Hong Kong trail time via next-intl
```tsx
// next-intl server API documented at Context7 /amannn/next-intl (docs/usage/dates-times.mdx)
// plus apps docs: getFormatter is awaitable in async Server Components.
import { getFormatter, getTranslations } from "next-intl/server";
const format = await getFormatter();
const time = format.dateTime(new Date(entry.at), { dateStyle: "medium", timeStyle: "short" });
```
`[CITED: Context7 /amannn/next-intl docs/usage/dates-times.mdx & docs/environments/server-client-components.mdx]` (MEDIUM confidence; fetched 2026-12-20); timezone confirmed `timeZone: "Asia/Hong_Kong"` in `[VERIFIED: app/src/i18n/request.ts:5-12]`.

### Migration draft (approval gated — do not apply)
```sql
-- Widen care_evidence.status to allow follow_up 'contacted'. No row backfill.
alter table care_evidence
  drop constraint if exists care_evidence_status_check;

alter table care_evidence
  add constraint care_evidence_status_check
  check (status in ('open', 'contacted', 'answered', 'done', 'resolved'));
```
`[CITED: Context7 /supabase/supabase docs alter table ... drop/add constraint; inline check naming convention `<table>_<column>_check`]`; auto-name is `[ASSUMED]` pending staging check (see Assumptions).

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| `FollowUpStatus = "open" | "done"` (`types.ts:8`) | `"open" | "contacted" | "done"` (+ shared `FOLLOW_UP_STATUSES`) | Phase 1 | All constructors/unions/UI labels must widen together |
| Single status toggle + optional `completedAt` | Contextual next-step buttons + append-only trail `{status, byId, byName, byRole?, at}` + `contactedAt` | Phase 1 | Actor/timestamp recorded and displayed; reopen clears timestamps but history remains |
| DB check allows `open|answered|done|resolved` | Adds `contacted` via gated migration | Phase 1 (after approval) | Hosted writes to contacted require migration applied |
| Engine counts only `status === "open"` as open/overdue | Counts `open` + `contacted` as not done / overdue | Phase 1 | Contacted items retain visibility in warnings; thresholds unchanged |
| CSV `follow_ups.status` accepts `open|done` | Accepts `open|contacted|done`; imported trail empty | Phase 1 | Contacted imports validate; no fabricated timestamps |

**Deprecated/outdated:** none introduced. Existing `done`/`open`/`markDone`/`reopen` message keys and zh-Hant translations remain unchanged.

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | The inline `status text check (...)` constraint in `20261218010000_care_hub.sql` is auto-named `care_evidence_status_check` (Postgres `<table>_<column>_check` convention) | Architecture Patterns / Pitfalls | Migration could leave old check in place or fail to drop; `contacted` writes still rejected. Verify actual name on staging before applying or use a discovery `DO` block |
| A2 | Trail date rendered by `getFormatter().dateTime(..., { dateStyle: "medium", timeStyle: "short" })` is acceptable per UI-SPEC even if ICU output differs from the illustrative `20 Dec 2026, 11:47 am` (Node Intl for `en` produced `Dec 20, 2026, 11:47 AM`) | UI contract / e2e | E2E asserting an exact string could be flaky across locales/ICU. UI-SPEC says "e.g."; assert presence/shape instead |
| A3 | `getHubPageData.stats.openFollowUps` (pastor hub tile) should count `open` + `contacted` like engine `openFollowUps` | Engine / Architecture | Tile excludes contacted while care brief includes them; low correctness/UX risk |
| A4 | CSV-imported `contacted` rows store `contactedAt: null` and `statusHistory: []` (no fabricated timestamps beyond explicitly stated no trail/no completedAt) | CSV / Data model | If a contacted import were expected to have a timestamp, impossible to fabricate safely; current interpretation matches D-03 |
| A5 | Pilot scorecard (`contactTime`) continues to read follow-up `createdAt`/`completedAt` only; `contactedAt` is not wired into 48h metric this phase | Open Questions / Scope | Pilot metric may under-credit contacted-only follow-ups; explicit non-goal for Phase 1 |
| A6 | `byName` is captured from `user.display_name` only; if that value itself happens to be an email string it would render (no additional email-shape filter specified) | Service / UI fallback | UI-SPEC says never show staff email; add a defensive guard if product wants strictness |
| A7 | `byRole` is optional on the stored trail entry type for backward/legacy compatibility while the service always writes it on new entries | Data model | Older entries without role render name-only per UI-SPEC; low risk |
| A8 | Demo seed shape change may bump `DB_VERSION` from 5 to 6; legacy row tolerance remains in service/UI/Supabase mapping | Data / Demo | If not bumped, local demo JSON keeps old rows (still tolerated); if bumped, local demo data resets (acceptable) |

## Open Questions (RESOLVED)

1. **Constraint name / migration approval owner**
   - What we know: FOLLOW-07 needs product-owner approval before applying; no Supabase CLI/staging credentials are present locally; the constraint was created inline and is assumed named `care_evidence_status_check`.
   - What's unclear: exact constraint name on the deployed DB, and who/when applies the migration.
   - Recommendation: draft migration with `if exists`; include an explicit approval checkpoint in the plan and a pre-apply check query (`select conname, pg_get_constraintdef(oid) from pg_constraint where conrelid = 'care_evidence'::regclass and contype = 'c';`); do not run SQL in this phase. If approval stalls, keep code/tests/demo working and document hosted `contacted` writes as blocked.
   - RESOLVED: The plan 01-05 draft migration uses `drop constraint if exists care_evidence_status_check` / `add constraint care_evidence_status_check` and documents the pre-apply `pg_constraint` name query; plan 01-06 is the blocking product-owner approval checkpoint and no SQL runs in this phase.

2. **Should `getHubPageData`'s "Open follow-ups" tile include `contacted`?**
   - What we know: FOLLOW-06 explicitly scopes engine `openFollowUps`; the hub tile is separately computed at `service.ts:839` using `status === "open"`.
   - What's unclear: whether "Open follow-ups" tile means strictly `open` or "not done" like the care brief.
   - Recommendation: include `open` + `contacted` (not done) for consistency with engine semantics and UI copy; low risk, no existing test pins the old count.
   - RESOLVED: Yes. Plan 01-02 Task 1 updates `getHubPageData.stats.openFollowUps` to count `open` + `contacted` (not done), matching engine not-done semantics.

3. **Should the pilot 48-hour scorecard use `contactedAt` as first contact?**
   - What we know: `contactTime` currently uses follow-up `createdAt`/`completedAt` (`[VERIFIED: app/src/lib/pilot/scorecard.ts:152-160]`); reopening clears `completedAt`; new `contactedAt` exists but is cleared on reopen.
   - What's unclear: whether product wants contacted status to count as contact in pilot metrics.
   - Recommendation: no change in Phase 1 (not in FOLLOW-01..08); note for product owner/Phase 5.
   - RESOLVED: No. `app/src/lib/pilot/scorecard.ts` stays unchanged in Phase 1 (out of FOLLOW-01..08 scope); the question is noted for the product owner/Phase 5.

4. **Trail time display exact string**
   - What we know: UI-SPEC prescribes `getFormatter().dateTime` with `dateStyle: "medium", timeStyle: "short"` and HK timezone; it says "e.g." because ICU output varies.
   - What's unclear: whether e2e should pin exact punctuation; node Intl for `en` gave `Dec 20, 2026, 11:47 AM` vs example `20 Dec 2026, 11:47 am`.
   - Recommendation: implement exactly the API/options; e2e asserts status, actor string, and that the entry has a formatted time (e.g., regex containing `:\d{2}` plus AM/PM or localized equivalent), not an exact locale string.
   - RESOLVED: Render with `getFormatter().dateTime(new Date(at), { dateStyle: "medium", timeStyle: "short" })` in `Asia/Hong_Kong`; e2e asserts status, actor text and a formatted time pattern (`/\d{1,2}:\d{2}/`), never an exact locale string.

5. **Playwright e2e state isolation**
   - What we know: one production server and one `DEMO_DATA_FILE` per run; tests share state; CI retries can repeat a test after mutations.
   - What's unclear: whether to mutate the seeded follow-up `ev-followup-1` or create a unique follow-up via the leader form.
   - Recommendation: create a unique follow-up title via `leader-follow-up-form` (with share-with-pastor checked) or scope by row text/state; assert trail persistence via reload; cover leader `/leader/care/[groupId]`, pastor `/pastor/care/[groupId]` follow-ups card (and read-only timeline label), and `/pastor/hub`.
   - RESOLVED: Each e2e test creates a unique follow-up title via the leader or pastor form and scopes locators by row/testid; leader, pastor group care and hub lifecycle tests live in `app/e2e/follow-up-lifecycle.spec.ts` with reload persistence, and the approved `frontend-quality.spec.ts` assertion excludes only the `[data-testid^="follow-up-trail-"]` bordered well.

6. **Per-kind vs shared status check constraint**
   - What we know: current DB check is table-wide across all kinds; "Other kinds keep their existing statuses" in SPEC §9.1 (`[VERIFIED: .planning/SPEC.md:219]`) could read as only follow-ups allowing `contacted`.
   - What's unclear: whether to add a kind-conditional DB check (e.g., `kind = 'follow_up' or status <> 'contacted'`).
   - Recommendation: keep existing shared-enum pattern and widen the list only; app-level unions for prayers/support stay unchanged; avoids new migration complexity and matches current schema design.
   - RESOLVED: Keep the existing table-wide shared status enum and widen its allowed values to include `contacted`; app-level unions for prayers/support requests stay unchanged.

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|-------------|-----------|---------|----------|
| Node.js / npm | Build/test/typecheck/e2e | ✓ | v26.13.0 / npm 12.2.1 | — |
| Vitest + app node_modules | Unit tests | ✓ | 5.1.0 installed | — |
| Playwright + Google Chrome | E2E demo lane | ✓ | 1.65.1 / Chrome app present | Bundled Chromium via `E2E_BROWSER_CHANNEL=""` after `npx playwright install chromium` (not verified) |
| Offline demo runtime | Demo parity/tests/e2e | ✓ | Supabase/OpenAI env empty; `.data/demo-db.json` present | — |
| Supabase CLI | Migration create/reset/apply | ✗ | — | Manual SQL file + approval gate; no hosted verification in this environment |
| Staging Supabase credentials + `psql` target | Apply migration, `care_hub.sql`, hosted e2e, `verify:rls`, preflight | ✗ (psql client 16.16 present; no DB connection) | — | Demo mode + parity unit tests; hosted checks recorded as manual pending credentials (known blocker in STATE.md) |
| Docker (optional local Postgres verification) | Verify constraint auto-name against real Postgres | CLI present (29.10.1) but daemon unavailable | — | Assume constraint name and verify on staging; or add discovery `DO` block in migration |

**Missing dependencies with no fallback:**
- Supabase CLI/staging credentials — needed to actually apply/verify the FOLLOW-07 migration against Postgres and run hosted RLS/e2e lanes. Not blocking Phase 1 code/demo work; plan must include the approval checkpoint and avoid claiming migration applied.

**Missing dependencies with fallback:**
- Docker daemon unavailable — fallback: staging SQL verification or robust migration drop-by-discovery.
- Bundled Chromium not confirmed — fallback: installed Google Chrome (default channel) works.

## Validation Architecture

`workflow.nyquist_validation` is `true` in `.planning/config.json:27` (`[VERIFIED: .planning/config.json:23-28]`), so validation is required.

### Test Framework
| Property | Value |
|----------|-------|
| Framework | Vitest 5.1.0 (unit/service/parity), Playwright 1.65.1 (e2e) |
| Config file | `app/vitest.config.ts` (Node env, clears `OPENAI_API_KEY`/`NEXT_PUBLIC_SUPABASE_URL`), `app/playwright.config.ts` (demo build on port 3100) |
| Quick run command | `cd app && npx vitest run src/lib/care/__tests__/engine.test.ts src/lib/care/__tests__/connectors.test.ts src/lib/care/__tests__/follow-up-status.test.ts src/lib/care/__tests__/supabase-repo-parity.test.ts` |
| Full suite command | `cd app && npm test` (and `npm run typecheck && npm run lint && npm run build`; `npm run e2e` at phase gate) |

### Phase Requirements → Test Map
| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| FOLLOW-01 | leader/pastor contextual transitions open→contacted→done on pages | unit + e2e | `npx vitest run src/lib/care/__tests__/follow-up-status.test.ts` (Wave 0); `npm run e2e -- e2e/follow-up-lifecycle.spec.ts` (Wave 0) | ❌ Wave 0 |
| FOLLOW-02 | reopen contacted/done → open; clears timestamps, keeps trail | unit + e2e | same new test + e2e spec | ❌ Wave 0 |
| FOLLOW-03 | actor id/name/role + timestamp recorded and trail rendered/fallback | unit + e2e | new service tests + e2e spec; optional component render test if shared trail component extracted | ❌ Wave 0 |
| FOLLOW-04 | Demo/Supabase parity for status, trail, contactedAt/completedAt; legacy rows | unit (parity) | `npx vitest run src/lib/care/__tests__/supabase-repo-parity.test.ts` | ✅ exists (update; mock service client) |
| FOLLOW-05 | CSV accepts/validates open/contacted/done; all-or-nothing/dedupe | unit | `npx vitest run src/lib/care/__tests__/connectors.test.ts` | ✅ exists (update) |
| FOLLOW-06 | engine counts contacted as not done; other thresholds unchanged | unit | `npx vitest run src/lib/care/__tests__/engine.test.ts` | ✅ exists (update) |
| FOLLOW-07 | migration draft widens constraint; approval gate; no fabrication | manual/SQL (staging only) | Static review + `psql -f supabase/tests/care_hub.sql` on staging (blocked here); `npm test` covers `preflight` sync | ✅ preflight test exists; SQL lane manual-only because no credentials |
| FOLLOW-08 | service rejects invalid role/group/transition | unit | `npx vitest run src/lib/care/__tests__/follow-up-status.test.ts` (Wave 0) | ❌ Wave 0 |

### Sampling Rate
- **Per task commit:** quick Vitest command above (plus `npm run typecheck`).
- **Per wave merge:** `cd app && npm test`.
- **Phase gate:** `cd app && npm test && npm run typecheck && npm run lint && npm run build && npm run e2e`.

### Wave 0 Gaps
- [ ] `app/src/lib/care/__tests__/follow-up-status.test.ts` — new service tests covering FOLLOW-01, 02, 03, 08 (DemoRepo seeded transitions, reopening clears timestamps, trail actor fallback/null display name, invalid role/group/transition, legacy item with missing fields, creation starts empty trail).
- [ ] `app/e2e/follow-up-lifecycle.spec.ts` — new Playwright spec covering leader and pastor transitions + trail on `/leader/care/[groupId]`, `/pastor/care/[groupId]` follow-ups card (and read-only `pastor-timeline` label), `/pastor/hub`, and persistence across reload.
- [ ] Update `app/src/lib/care/__tests__/fixtures.ts` `followUp` builder (`FollowUpStatus`, `contactedAt`, `statusHistory`, optional contacted status).
- [ ] Update existing `engine.test.ts`, `connectors.test.ts`, `supabase-repo-parity.test.ts` (including stateful/mocked service-client update parity).
- [ ] Migration file `app/supabase/migrations/20261220000000_care_hub_contacted_status.sql` + `REQUIRED_MIGRATIONS` + `e2e/care-hub-hosted.spec.ts` ledger list sync (draft; approval gate for applying).
- [ ] No framework install required — Vitest and Playwright already configured.

## Security Domain

`security_enforcement` is `true` and `security_asvs_level` is `1` in `.planning/config.json:52-53` (`[VERIFIED: .planning/config.json:52-53]`).

### Applicable ASVS Categories
| ASVS Category | Applies | Standard Control |
|---------------|---------|------------------|
| V2 Authentication | no | No auth flow changes; existing `requireUser`/`requireRole`/`requirePastor` guards remain |
| V3 Session Management | no | No session/cookie changes |
| V4 Access Control | yes | `setFollowUpStatus` enforces leader owns group; pastor same church + `shareWithPastor`; reject other roles; actions call `requireUser`/`requirePastor`; RLS/RPCs unchanged (`care_evidence` has no direct authenticated select/update, `[VERIFIED: app/supabase/migrations/20261218010100_care_hub_rls.sql:13-15]`) |
| V5 Input Validation | yes | Zod enum (`FOLLOW_UP_STATUSES`) in service for target status; CSV status validation via shared enum; reject unknown status/transition; never trust client actor/timestamps; `followUpId` lookup rejects non-follow-up/missing |
| V6 Cryptography | no | No new cryptography; timestamps server-generated (`nowIso`), trail is append-only by service design (not cryptographically signed; DB write privileged paths remain service-role/RLS-gated) |

### Known Threat Patterns for this stack
| Pattern | STRIDE | Standard Mitigation |
|---------|--------|---------------------|
| IDOR: leader/pastor updates another group's/unshared follow-up via crafted action call | Elevation of Privilege / Information Disclosure | Service-side lookup + ownership/share checks; return `AccessError("Follow-up not found")`; existing `listChurchEvidence` scoping; tests per role/group |
| Mass assignment: client supplies `byId`/`byName`/`byRole`/`at` | Tampering | Action signatures only accept followUpId + target status; actor and timestamp derived server-side from authenticated `AppUser`/`nowIso()` |
| Invalid transition / enum tampering (`status="bogus"`, `done→contacted`) | Tampering | Zod enum parse + explicit `ALLOWED_NEXT` transition table; reject without mutating stored row/trail |
| Staff email/PII exposure in trail | Information Disclosure | Capture `byName` from `display_name` only (null fallback), never email/raw id; UI renders role fallback; tests assert no email |
| XSS via staff display name in trail | Tampering | React JSX escapes strings; no `dangerouslySetInnerHTML`; UI-SPEC fixed markup |
| Direct `care_evidence` tampering from browser | Tampering | No authenticated select/insert/update grants/policies; writes via server actions/service-role only; migration only widens check constraint, no grants/RLS change |
| Privacy leak of unshared follow-up/trail to pastor or member | Information Disclosure | Follow-up visibility stays in `projectForViewer` (`leader` sees group; `pastor` only `shareWithPastor`; member gets null); pages consume projected data; tests keep privacy projection green |
| Demo store race / stale views | — | Revalidate all affected paths; sequential e2e; avoid parallel mutations against DemoRepo JSON |

## Sources

### Primary (HIGH confidence)
- `app/src/lib/care/types.ts:8,106-114,186-197` — `FollowUpStatus`, `FollowUpEvidence`, `CareStats`.
- `app/src/lib/care/repo.ts:16` — `CareRepo.updateFollowUp` contract.
- `app/src/lib/care/service.ts:123-127,213-232,465-515,622-635,679-843` — actor/access/create/status/hub/read models.
- `app/src/lib/care/engine.ts:14-26,183-198,219` — thresholds, overdue/openFollowUps predicates.
- `app/src/lib/care/connectors.ts:271-327,355-363,410` — follow-up CSV parsing/columns/sample.
- `app/src/lib/care/privacy.ts:85-86,108-109,127-129` — follow-up visibility rules.
- `app/src/lib/data/demo.ts:72,96-100,349-425,745-751` — demo seed and update.
- `app/src/lib/data/supabase.ts:59-62,83-84,91-118,254-263` — payload mapping, `toEvidence`, `mutatePayload`, update.
- `app/src/lib/supabase/admin.ts:7-11`, `app/src/lib/supabase/server.ts:4-22`, `app/vitest.config.ts:4-11` — service client env guard and test env.
- `app/src/app/leader/care/actions.ts:19-25,88-93,148-155,227-234`; `app/src/app/pastor/care/actions.ts:26-35,75-83,152-159` — actions/revalidation.
- `app/src/app/leader/care/[groupId]/page.tsx:254-293`; `app/src/app/pastor/care/[groupId]/page.tsx:36,66,95-96,161-190`; `app/src/app/pastor/hub/page.tsx:181,209-231` — surfaces.
- `app/src/components/care/action-form.tsx:68-101` — `ActionButton` contract.
- `app/messages/en.json:636-639,693-702,813-816`; `app/messages/zh-Hant.json` (key parity verified via node check); `app/src/i18n/request.ts:5-12`.
- `app/supabase/migrations/20261218010000_care_hub.sql:13-34`; `20261218010100_care_hub_rls.sql:13-15,146-213`; `app/supabase/tests/care_hub.sql`.
- `app/src/lib/pilot/preflight.ts:7-16`; `app/src/lib/pilot/__tests__/preflight.test.ts:43-48`; `app/e2e/care-hub-hosted.spec.ts:16-25,85`; `app/docs/pilot/staging-verification.md:26,68`; `app/docs/pilot/onboarding.md:8`.
- `app/src/lib/care/__tests__/fixtures.ts:154-171`; `engine.test.ts:132-141`; `connectors.test.ts:94-109`; `supabase-repo-parity.test.ts:54-104,129-154`.
- `.planning/phases/01-follow-up-status-lifecycle/01-UI-SPEC.md:109-190,200-210`; `.planning/SPEC.md:215-222`; `.planning/config.json:27,52-53`; `.planning/research/PITFALLS.md:9-64`.
- Session test run: `npx vitest run src/lib/care/__tests__/engine.test.ts src/lib/care/__tests__/connectors.test.ts src/lib/care/__tests__/supabase-repo-parity.test.ts src/lib/care/__tests__/privacy.test.ts` → 4 files, 32 tests passed (2026-12-20).

### Secondary (MEDIUM confidence)
- Context7 `/amannn/next-intl` — `getFormatter` available in async Server Components; `format.dateTime(date, { dateStyle: "medium", timeStyle: "short" })`; docs `/docs/usage/dates-times.mdx`, `/docs/environments/server-client-components.mdx` (fetched 2026-12-20; nearest indexed version 4.16.4 for requested 4.15.1).
- Context7 `/vercel/next.js` — `revalidatePath` literal path vs dynamic pattern + type semantics (v16.4.5 docs).
- Context7 `/supabase/supabase` — `ALTER TABLE ... DROP/ADD CONSTRAINT`; inline check constraint auto-name convention `<table>_<column>_check` (pg_jsonschema error example `customer_metadata_check`).

### Tertiary (LOW confidence)
- Exact Postgres auto-generated constraint name on this project's deployed schema (not queried; see Assumptions A1 and Open Questions).
- New zh-Hant wording is intentionally English mirror only (per QUAL-01/UI-SPEC; no native translation this phase).

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH — existing versions confirmed in `package.json`/`npm ls`, no new deps allowed/needed.
- Architecture: HIGH — every integration point verified in source with line numbers; service/repo/page contracts explicit.
- Pitfalls: HIGH — grounded in exact current predicates, revalidation gap, service-client mock seam, legacy data path, and existing test constraints.
- External API details (next-intl getFormatter, Next revalidatePath): MEDIUM — Context7 docs fetched (nearest indexed version 4.16.4/16.4.5); existing code already uses patterns that support these.
- Migration constraint auto-name: LOW/ASSUMED — verify on staging before apply.

**Research date:** 2026-12-20
**Valid until:** 2027-01-19 (30 days; stable codebase, no fast-moving dependencies)
