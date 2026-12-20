# Architecture Research

**Domain:** Leading Well care hub — subsequent feature additions (follow-up lifecycle, weekly leader digest, ranked pastor triage)
**Researched:** 2026-12-20
**Confidence:** HIGH (grounded in current `app/src` code)

## Standard Architecture

### System Overview

```text
┌────────────────────────────────────────────────────────────────────────────┐
│ Next.js App Router (server components by default)                          │
│  /leader (digest card)        /leader/care/[groupId] (status buttons)      │
│  /pastor/care (ranked queue)  /pastor/care/[groupId] (status buttons)      │
│  Client islands: copy-digest-button.tsx, existing ActionForm/ActionButton  │
└───────────────┬────────────────────────────────────────────────────────────┘
                │ server actions ("use server" in app/**/actions.ts) + revalidatePath
                ▼
┌────────────────────────────────────────────────────────────────────────────┐
│ Service layer: app/src/lib/care/service.ts                                 │
│  setFollowUpStatus (validate transition + actor, call repo)                │
│  getLeaderGroupCare / getLeaderWeeklyDigest                                │
│  getPastorCareOverview (extended with triage queue)                        │
│  Pure builders: digest.ts (build + format), triage.ts (rank + reason)      │
└───────┬───────────────────────┬────────────────────────┬───────────────────┘
        │                       │                        │
        ▼                       ▼                        ▼
┌───────────────┐   ┌───────────────────────┐   ┌───────────────────────────┐
│ privacy.ts    │   │ engine.ts             │   │ CareRepo (repo.ts)        │
│ projectForView│   │ analyzeCare,          │   │  DemoRepo (JSON file)     │
│ er / visible* │   │ weeklyPulse           │   │  SupabaseRepo (RLS RPCs + │
│ (single truth)│   │ (deterministic)       │   │  service-role mutations)  │
└───────────────┘   └───────────────────────┘   └───────────────────────────┘
                                                           │
                                             ┌─────────────┴─────────────┐
                                             │ care_evidence + RPCs       │
                                             │ (migration only if         │
                                             │  status check widened)     │
                                             └───────────────────────────┘
```

### Component Responsibilities

| Component | Responsibility | Existing / New |
|-----------|----------------|----------------|
| `app/src/lib/care/types.ts` | `FollowUpStatus = "open" \| "contacted" \| "done"`; `FollowUpEvidence` gains `statusHistory` + `contactedAt` (or generic trail); digest/triage view types | Modify |
| `app/src/lib/care/repo.ts` | `CareRepo.updateFollowUp(id, status, patch)` carries actor/timestamp history; contract shared by Demo/Supabase | Modify |
| `app/src/lib/data/demo.ts` | Persist follow-up status, `contactedAt`, `statusHistory`; demo seed rows get empty history | Modify |
| `app/src/lib/data/supabase.ts` | `toCareRow`/`toEvidence` map history fields; `updateFollowUp` patches `status`, `completed_at`, payload (`statusHistory`, `contactedAt`); RPCs return payload | Modify |
| `app/src/lib/care/service.ts` | Enforce allowed transitions and role/group access in `setFollowUpStatus`; extend `getPastorCareOverview` with triage; add `getLeaderWeeklyDigest` (or assemble in page from service outputs) | Modify |
| `app/src/lib/care/privacy.ts` | Keep `projectForViewer` as sole visibility rule; follow-up projection already requires share-with-pastor for pastor and same group for leader; redacted fallback unchanged | Reuse (tests extend) |
| `app/src/lib/care/engine.ts` | Deterministic severity/signals; decide whether `openFollowUps`/`overdue_follow_ups` count `contacted` as not-done (recommended: yes) | Modify (small, tested) |
| `app/src/lib/care/triage.ts` | **New pure module:** build ranked attention items from `{ groups: PastorGroupSummary[], followUps }` with reason codes + severity rank; no AI, no I/O | New |
| `app/src/lib/care/digest.ts` | **New pure module:** `buildWeeklyDigest(input, now)` filters this HK week's action items; `formatDigestText(digest, labels)` returns plain text for copy | New |
| `app/src/lib/care/time.ts` (optional) | Lift `mondayStart`/`weekRange` from `pilot/scorecard.ts` if shared; otherwise import from `pilot/scorecard.ts` | Optional small refactor |
| `app/src/components/care/copy-digest-button.tsx` | **New client island:** copies digest text via `navigator.clipboard.writeText` with textarea fallback; `aria-live` confirmation | New |
| `app/src/app/leader/page.tsx` | Render weekly digest card per leader (or per group) with `data-testid` | Modify |
| `app/src/app/leader/care/[groupId]/page.tsx` | Show `contacted` state, actor/time trail; status controls call state actions | Modify |
| `app/src/app/pastor/care/page.tsx` | Render ranked attention queue (groups + follow-ups) with one-line reason and link | Modify |
| `app/src/app/pastor/care/[groupId]/page.tsx` | Show `contacted` state + actor/time; actions for contacted/done | Modify |
| `app/src/app/leader/care/actions.ts`, `app/src/app/pastor/care/actions.ts` | Accept `"open" \| "contacted" \| "done"`; revalidate `/leader`, group care, `/pastor/care`, pastor group, `/pastor/hub` | Modify |
| `app/messages/{en,zh-Hant}.json` | New labels (statuses, digest title/copy, triage reasons, empty states) in both locales | Modify |
| `app/supabase/migrations/<new>.sql` | Widen `care_evidence.status` check to include `contacted` (schema change → **human gate**) | New (approval) |

## Recommended Project Structure

```text
app/src/lib/care/
├── types.ts          # status union + history types
├── repo.ts           # CareRepo contract
├── privacy.ts        # projectForViewer / visible*
├── engine.ts         # deterministic analysis (status predicate update)
├── triage.ts         # NEW pure ranking + reason codes
├── digest.ts         # NEW pure weekly digest + text formatter
├── service.ts        # access control, repo orchestration, read models
└── __tests__/
    ├── engine.test.ts, privacy.test.ts, connectors.test.ts
    ├── triage.test.ts, digest.test.ts          # NEW
    └── supabase-repo-parity.test.ts            # extend history parity
app/src/components/care/
└── copy-digest-button.tsx                        # NEW client island
app/src/app/leader/page.tsx                       # digest card
app/src/app/leader/care/[groupId]/page.tsx        # lifecycle UI
app/src/app/pastor/care/page.tsx                  # triage queue
app/src/app/pastor/care/[groupId]/page.tsx        # lifecycle UI
app/supabase/migrations/<timestamp>_followup_contacted.sql  # gated
```

### Structure Rationale

- Follows existing layering: pages call `service.ts`; only `service.ts` and pure modules touch repo data; UI never filters evidence itself.
- Pure `triage.ts` / `digest.ts` keep ranking and text formatting unit-testable without Next.js, Supabase, or i18n runtime.
- No new service or table; derived read models live with the care domain.

## Architectural Patterns

### Pattern 1: Derived read model computed per request

**What:** Digest and triage are computed in the service layer from current evidence/projections; nothing is persisted except the follow-up status change itself.

**When to use:** Weekly digest and attention queue because freshness matters, data volume per church is small, and persistence adds schema/RLS/migrations.

**Trade-off:** A digest is not "frozen" — if a follow-up is completed mid-week the digest reflects that. Acceptable for an in-app action list; revisit if users ask for "last week's digest" archive.

### Pattern 2: Command mutation through service + CareRepo with append-only history

**What:** `setFollowUpStatus(followUpId, status, user, repo)` validates role/group access (existing `ownedGroup`/`accessibleGroup` logic), validates allowed transitions, appends `{ status, byId, byName, at }` to `statusHistory`, sets `contactedAt`/`completedAt`, then delegates to `care.updateFollowUp(...)`. Server action calls it and `revalidatePath`s all affected routes.

**When to use:** Any follow-up status change from leader group page, pastor group page, or hub.

**Trade-off:** Storing `statusHistory` in the JSON payload avoids new columns/RPC signature changes, but is only indexable via `status` column. Keep `status` column authoritative for queries/checks; history is display/audit. Must sanitize/cap history length (or allow small array — follow-ups change rarely).

### Pattern 3: Projection-first read models

**What:** Digest and triage take already-projected data (`visibleTimeline` / `visibleFollowUps`, `PastorGroupSummary` built with `projectForViewer`) and never raw `Evidence`. Redacted anonymous crisis rows contribute only what `projectForViewer` exposes (a redacted flag), never names, notes, themes, or scores. Cohort suppression (`MIN_COHORT = 3`) remains in `engine.ts`.

**When to use:** Always for care UI/data. A privacy unit test should assert digest/triage outputs contain no unshared member note/name.

**Trade-off:** Slightly less raw data available for triage (e.g., can't name an anonymous crisis member) — that is the point.

## Data Flow

### Request Flow

**Status change (leader or pastor):**

```text
UI small form (ActionForm / ActionButton with bound server action)
  → app/src/app/{leader,pastor}/care/actions.ts (requireUser, revalidatePath)
    → service.setFollowUpStatus(followUpId, status, user, repo)
      - find item in care.listChurchEvidence(user.church_id) or listGroupEvidence
      - role check: pastor needs same church + shareWithPastor;
                   leader must own item's group (existing logic)
      - transition check (open→contacted→done; reopen allowed)
      - build history entry { status, byId: user.id, byName: displayNameOf(user), at: nowIso() }
      - care.updateFollowUp(id, status, patch)
        - DemoRepo: mutate JSON item, save()
        - SupabaseRepo: mutatePayload(id, { status, completed_at }, { status, completedAt, contactedAt, statusHistory })
    → revalidatePath: /leader, /leader/care/[groupId], /pastor/care, /pastor/care/[groupId], /pastor/hub
```

**Weekly leader digest (`/leader`):**

```text
LeaderPage RSC → getLeaderGroupSnapshots(user) [existing] + per-group projected follow-ups/timeline
  → digest.buildWeeklyDigest({ groups, now, locale }) (HK Monday week window via scorecard helpers)
  → formatDigestText(digest, labels) using getTranslations("leader")/("care") labels
  → render card + <CopyDigestButton text={...} />
```

**Pastor triage (`/pastor/care`):**

```text
PastorCarePage RSC → getPastorCareOverview(user)
  → load church evidence ONCE via care.listChurchEvidence(church.id)
  → group evidence by groupId (replaces per-group listGroupEvidence calls)
  → for each group: analyzeCare(scope:"pastor") + visibleTimeline/visibleFollowUps
  → triage.buildAttentionQueue({ groups, now })
      groups ranked by severity (crisis > concern > watch > ok)
      then deterministic tie-breakers (crisis count, open support, overdue follow-ups, oldest overdue days, name)
      follow-up items ranked by overdue urgency + status/severity, each with reasonCode
  → render ranked list; each row links to /pastor/care/[groupId]
```

### State Management

- No global client store. Server components read fresh data; mutations are server actions + `revalidatePath`.
- Copy button holds transient `copied` state; no persistence.
- URL query params optional for digest week filter — not required in v1 (current week only unless product asks otherwise).

### Key Data Flows

- `FollowUpEvidence.status` (column) is authoritative for filtering/counts; `statusHistory` + `contactedAt` in payload serve display/audit.
- `analyzeCare` reads evidence and produces `CareAnalysis.signals` — the same signal codes (`crisis`, `support_request`, `overdue_follow_ups`, `low_trend`, `attendance_drop`, `contact_request`, `leader_capacity`) become triage reason codes and digest action items.
- i18n labels flow from `messages/*.json` into server-rendered pages and into `formatDigestText` (pass labels in; keep lib locale-agnostic).

## Scaling Considerations

- **Small-church pilot scale (dozens–hundreds of evidence rows per church):** in-memory grouping is fine.
- **First bottleneck:** `getPastorCareOverview` currently calls `care.listChurchEvidence` once *and* `care.listGroupEvidence` per group; in Supabase mode a pastor's `listGroupEvidence` calls `evidence_for_pastor` (whole church) and filters per group, so cost grows O(groups × rows). Triage work should refactor to one church-evidence fetch grouped by `groupId`.
- **AI polish:** `polishAnalysis` is invoked per group sequentially. Do not add AI calls to triage reasons or digest; optionally leave polish as-is. Consider parallelizing polish only if latency is measured as an issue (out of scope).
- **Digest text:** cap at current week + leader's groups; plain text assembly is trivial.

## Anti-Patterns

- **Ranking in the page component or via LLM** — put ranking + reason codes in pure `triage.ts`, tested deterministically; AI cannot change severity/signals.
- **Persisting derived digests or triage snapshots** — unnecessary schema/migration surface for a read model.
- **Filtering evidence in pages/components** — breaks the privacy invariant; always use `projectForViewer`/`visible*`.
- **New cron/queue/notification service** — out of scope; digest is pull-based.
- **Changing `analyzeCare` thresholds** — invariants say deterministic thresholds stay; only the follow-up status predicate may change (with tests).

## Integration Points

### External Services

- None new. Existing Supabase (hosted) and OpenAI (optional wording polish) remain unchanged.

### Internal Boundaries

- `CareRepo` interface (`repo.ts`) — both `DemoRepo` and `SupabaseRepo` must implement updated `updateFollowUp`; parity test enforces matching behavior.
- Privacy boundary (`privacy.ts`) — digest/triage consume projected outputs only.
- Engine boundary (`engine.ts`) — severity/signals are deterministic; triage only orders/groups existing signals.
- Pilot scorecard (`src/lib/pilot/scorecard.ts`) — 48h contact metric already counts leader/pastor care notes or follow-ups in same group; status history timestamps can support future precision but no change required now.
- i18n (`messages/en.json`, `messages/zh-Hant.json`) — every new key in both; `src/__tests__/messages.test.ts` guards parity.

### Build Order Recommendation

1. **Phase 1 — Follow-up status lifecycle:** types → (approved) migration → repo/Demo/Supabase parity + mapping → service transition/history/access checks → CSV connector/status schema alignment (`connectors.ts` only accepts `open|done` today) → leader/pastor UI + actions + messages → tests (engine predicate, privacy, parity, e2e).
2. **Phase 2 — Weekly leader digest:** pure `digest.ts` + week window (reuse HK Monday helper) → `/leader` digest card + copy client island → messages → unit tests (privacy, empty states, locale text) + e2e.
3. **Phase 3 — Pastor triage queue:** pure `triage.ts` ranking/reasons → refactor `getPastorCareOverview` single-fetch grouping → `/pastor/care` queue UI + links → messages → unit tests + e2e + performance sanity.

## Sources

- `.planning/PROJECT.md`, `.planning/codebase/ARCHITECTURE.md`, `.planning/codebase/CONCERNS.md`.
- `app/src/lib/care/service.ts` (`getLeaderGroupSnapshots`, `getLeaderGroupCare`, `getPastorCareOverview`, `setFollowUpStatus`, `createFollowUp`).
- `app/src/lib/care/privacy.ts`, `types.ts`, `engine.ts`, `repo.ts`, `connectors.ts`.
- `app/src/lib/data/demo.ts`, `supabase.ts`; `app/supabase/migrations/20261218010000_care_hub.sql`, `20261218010100_care_hub_rls.sql`.
- `app/src/app/leader/page.tsx`, `app/src/app/leader/care/[groupId]/page.tsx`, `app/src/app/pastor/care/page.tsx`, `app/src/app/pastor/care/[groupId]/page.tsx`, actions files.
- `app/src/lib/pilot/scorecard.ts` — HK Monday week helpers and 48h metric.
