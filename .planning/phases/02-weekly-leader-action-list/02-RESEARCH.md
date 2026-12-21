# Phase 2: Weekly Leader Action List - Research

**Researched:** 2026-12-21
**Domain:** Next.js App Router server-rendered read model (weekly care digest) on the existing care hub
**Confidence:** HIGH

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

#### Digest placement
- **D-01:** Each group's weekly action list renders inside the existing `/leader` group `Card` as a "This week" section directly under the `care-snapshot` block and above the seasons list and group settings — no new top-level digest card and no expansion of the snapshot block itself.
- **D-02:** Every group card keeps the "This week" section; when a group has no action items the section renders a muted one-line empty state (e.g. "No actions this week", localized) rather than hiding.

#### Item selection rules
- **D-03:** Follow-up items are visible open/contacted follow-ups (`status === "open" || status === "contacted"`) with a due date at or before next Monday 00:00 Hong Kong time (`dueAt <= weekEnd`) — this includes follow-ups overdue from earlier weeks and ones due this week. Follow-ups with no due date are excluded.
- **D-04:** Support request items are visible support requests with `status === "open"` only (matching the engine's `support_request` signal); resolved requests drop off the list.

#### Ordering & overlap
- **D-05:** Items inside a group's list are ordered by type then urgency: follow-ups first (oldest overdue first, then due date ascending), then open support requests (oldest first), then active warning signals by severity (`crisis` > `concern` > `watch`).
- **D-06:** When one or more individual overdue follow-up items are listed for a group, suppress the `overdue_follow_ups` warning signal line for that group. The signal still drives `analyzeCare` severity/summary and appears as a signal item only when active with no overdue follow-up item listed.

#### Week window & signals
- **D-07:** The Hong Kong Monday 00:00 → next Monday 00:00 window (reuse `mondayStart` / `weekRange` from `app/src/lib/pilot/scorecard.ts`) frames the displayed week range and sets the follow-up due cutoff (`weekEnd`). Active warning signals and stats come from the existing 28-day `analyzeCare` unchanged; engine thresholds and signal logic stay untouched.
- **D-08:** Signal items reuse the existing localized labels from `care.signals.<code>` (via `signalLabelKey`); add new message keys only for the digest heading, week range, empty state, and item labels/actions, in both `app/messages/en.json` and `app/messages/zh-Hant.json` (English text mirrored this milestone).

### the agent's Discretion
- Exact heading copy, week-range date formatting via next-intl in `Asia/Hong_Kong`, item icons/spacing, and whether to extract a small shared digest builder/component module under `app/src/lib/care/` and `app/src/components/care/`.
- Whether the digest data is computed by extending `getLeaderGroupSnapshots` or by a separate pure digest builder function called from `/leader`; keep privacy projection in the service/privacy layer, never in page code.
- Exact wording of due-date labels and how an item's link text is composed, within copy hygiene rules (no em dashes, no filler words).

### Deferred Ideas (OUT OF SCOPE)
None — discussion stayed within phase scope.

### Approved UI contract (binding, `02-UI-SPEC.md`)

The approved UI-SPEC fixes the section copy, markup contract, item data contract, and `data-testid` names for this phase (quoted in the sections below with line references). Do not invent alternative copy, badges, borders, icons, or a client component. New `leader` message keys are fixed by `02-UI-SPEC.md:121-127`:

| Key | English copy | Used on |
|-----|--------------|---------|
| `leader.weeklyTitle` | `This week` | Section heading in every group card |
| `leader.weeklyRange` | `{start} to {end}` | Week range line under the heading (non-empty groups only) |
| `leader.weeklyEmpty` | `No actions this week.` | Muted one-line empty state |
| `leader.weeklyDue` | `Due {date}` | Follow-up item meta line |
| `leader.weeklyOpen` | `Open group care` | Per-item link label |

`02-UI-SPEC.md:129` reuses existing keys unchanged: `leaderHub.open` (`Open`) and `leaderHub.contacted` (`Contacted`) for follow-up status labels; `care.kinds.support_request` (`Support request`); `care.signals.<code>`; `care.unavailableShort`.
</user_constraints>

## Project Constraints (from AGENTS.md)

Actionable directives that bind this phase (same authority as locked decisions):

- **Privacy invariant**: All evidence visibility goes through `projectForViewer` and `visible*` helpers in `app/src/lib/care/privacy.ts`; never filter privacy in pages/components. Unshared anonymous crisis/contact rows appear only as redacted flags.
- **PII**: Free text is scrubbed with `scrubPII` before storage and before any LLM call; `keywordCrisis` runs on the original text as a safety net.
- **Determinism**: AI may polish wording only; it cannot change early-warning severity/signals or thresholds in `app/src/lib/care/engine.ts`.
- **Dual runtime**: Offline demo mode (`DemoRepo` + mock AI, `MOCK_AI=1`) must keep working alongside Supabase mode; `supabase-repo-parity` tests must stay green.
- **i18n**: Every new UI string goes into both `app/messages/en.json` and `app/messages/zh-Hant.json`; key parity is tested; no `[locale]` route segment. Translation keys must be string literals bound to a `const t = ...getTranslations/useTranslations("ns")` variable.
- **Copy hygiene**: `app/src/__tests__/copy.test.ts` enforces no em dashes, no spaced en dashes, no filler/marketing words, no legacy pilot/engineering-demo wording in messages and TSX.
- **Design system**: Use type-scale utilities only (`text-compact`, `text-body`, `text-prose`, `text-title`, `text-heading`, `text-display`); no `text-xs`/`uppercase` in UI primitives; merge with `cn()`; reuse `app/src/components/ui/*`; preserve `data-testid` attributes.
- **Accessibility**: `focus-visible` rings on interactive primitives, `role="status"`/`aria-live` where async, semantic headings, real links.
- **Verification**: From `app/`, `npm test`, `npm run typecheck`, `npm run lint`, `npm run build` and `npm run e2e` must pass.
- **Human gates**: Ask before changing database schema/migrations, authentication/authorization, secrets/env config, or dependencies. Phase 2 has none of these changes.
- **No external delivery**: Email/WhatsApp/SMS delivery, new connectors, new tables/migrations, and new runtime dependencies are out of scope for this milestone.

## Summary

Phase 2 adds a read-only, server-rendered weekly action list to each leader group card on `/leader`. It is a derived read model: no new tables, no migrations, no repo changes, no new packages, and no client component. The list is built from the leader's own group evidence projected through `visibleTimeline`/`projectForViewer`, plus the existing deterministic `analyzeCare` signals, framed by the Hong Kong Monday-to-Monday week helper `weekRange(now)` already in `app/src/lib/pilot/scorecard.ts`. The approved UI-SPEC pins the section as a `<section>` inside each group `Card` between the `care-snapshot` block and the seasons list.

**Primary recommendation:** Extend `getLeaderGroupSnapshots` in `app/src/lib/care/service.ts` to capture one `now` per group and return `{ groupId, analysis, digest }`, where `digest` is computed by a new pure builder `buildWeeklyDigest` in `app/src/lib/care/digest.ts` from already-loaded evidence (projected via `visibleTimeline` with the leader viewer), `analysis.signals`, and `weekRange(now)`. Render the safe view model with a new server-only `WeeklyActionList` component at `app/src/components/care/weekly-action-list.tsx` using the exact UI-SPEC markup, five new `leader.*` message keys in both catalogs, and the existing `getTranslator`/`getFormatter` server APIs. Freshness after leader/pastor mutations is already wired: `revalidateGroup` and `revalidateAll` both call `revalidatePath("/leader")`.

## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| Hong Kong Monday-week window | Domain/lib (`app/src/lib/pilot/scorecard.ts`) | Service read model | Existing pure `mondayStart`/`weekRange` helpers; no date library; same source as scorecard |
| Evidence visibility projection | Service/privacy layer (`app/src/lib/care/privacy.ts`) | — | Project invariant: `projectForViewer`/`visible*` is the only visibility gate; never in pages/components |
| Item selection, ordering, suppression | Domain/lib (new pure `digest.ts`) | Service read model | Deterministic transform over projected evidence + `CareAnalysis`; unit-testable without repo |
| Digest read model orchestration | API/Service layer (`getLeaderGroupSnapshots`) | Database/Storage (`CareRepo.listGroupEvidence`) | Service already loops leader-owned groups and runs `analyzeCare`; reuses the same evidence fetch |
| Per-group action list rendering | Frontend Server (RSC `/leader` + server-only `WeeklyActionList`) | — | Server-first; no client state/fetch; UI-SPEC approved markup; translations and `getFormatter` run server-side |
| Freshness after leader/pastor mutations | Backend server actions (`revalidatePath("/leader")`) | Next.js cache invalidation | Both `revalidateGroup` (leader) and `revalidateAll` (pastor) already revalidate `/leader` |
| Privacy redaction | Service/privacy layer | Component view-model shape | Component receives only safe fields; signals expose only code/level, never evidence ids |

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| DIGEST-01 | `/leader` shows a weekly action list for each of the leader's groups using the current Hong Kong Monday 00:00 → next Monday 00:00 window (aligned with `app/src/lib/pilot/scorecard.ts` helpers) | `weekRange(now)` exists at `scorecard.ts:31-35` and returns `{ weekStart, weekEnd }`; probe confirmed HK boundary behavior (`2026-12-20T16:00:00.000Z` → `2026-12-27T16:00:00.000Z`); builder returns `{ weekStart, weekEnd, items }`; display range formatted via `getFormatter().dateTime(..., { dateStyle: "medium" })` (`Dec 21, 2026 to Dec 27, 2026` en; `2026年12月21日 to 2026年12月27日` zh-Hant). `getLeaderGroupSnapshots` already iterates the leader's own groups (`service.ts:767-782`). |
| DIGEST-02 | Each group's digest lists the action items visible to that leader from projected evidence and analysis: open/contacted follow-ups that are due or overdue, open support requests, and active group warning signals; an empty state appears when nothing needs action | D-03..D-06 selection rules; `visibleTimeline` produces projected rows (`privacy.ts:116-121`); follow-ups `open|contacted` with valid `dueAt <= weekEnd`; open support requests; `analysis.signals` preserved in engine order, deduped by code, `overdue_follow_ups` suppressed when a listed follow-up is past due; empty `items: []` renders `weekly-empty-{groupId}`. |
| DIGEST-03 | Each digest item states what needs action (follow-up title/status/due date, support request, or localized signal) and links to `/leader/care/[groupId]`; redacted/anonymous member details never appear | Safe view-model union from UI-SPEC: `{kind:"follow_up",id,title,status,dueAt}` / `{kind:"support_request",id,body,occurredAt}` / `{kind:"signal",code,level}` (`02-UI-SPEC.md:165`). Never render `ProjectedEvidence.displayName` (for follow-ups this is the raw `subject`, `privacy.ts:85-86`). Signal labels use existing `care.signals.*` keys (`en.json:481-489`). Link href `/leader/care/${group.id}`; privacy unit tests + e2e absence assertions. |
| DIGEST-06 | Status changes or new action items from leader or pastor flows refresh the `/leader` digest on next render (route revalidation covers `/leader`) | `revalidateGroup` includes `revalidatePath("/leader")` (`leader/care/actions.ts:20-26`); `revalidateAll` includes `revalidatePath("/leader")` (`pastor/care/actions.ts:26-35`); `/leader` reads cookies through `requireRole` → request-time render (`leader/page.tsx:20`, `guards.ts:18-24`, `page-auth.ts:5-17`). E2E flow: create/mark a follow-up, navigate to `/leader`, assert item appears/disappears. |
</phase_requirements>

## Standard Stack

No new dependencies. Everything needed already exists in `app/package.json` (read this session; exact lines quoted below).

### Core

| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| `next` | `16.4.6` (`app/package.json:27` — `"next": "16.4.6",`) | App Router server component `/leader`, `next/link`, server actions | Existing app runtime; RSC + `revalidatePath` pattern already used across leader/pastor flows |
| `react` / `react-dom` | `19.3.0` / `19.3.0` (`app/package.json:31-32` — `"react": "19.3.0",` `"react-dom": "19.3.0",`) | Server-rendered markup, list/heading/link rendering | Existing UI runtime; no client island required |
| `next-intl` | `^4.15.1` (`app/package.json:28` — `"next-intl": "^4.15.1",`) | Server translations (`getTranslations`) and locale/timezone-aware dates (`getFormatter`) | Existing bilingual setup; request config sets `timeZone: "Asia/Hong_Kong"` (`app/src/i18n/request.ts:5-12`); key parity tests exist |
| `tailwindcss` / `@tailwindcss/turbopack` | `4.3.3` / `4.3.3` (`app/package.json:46` `"tailwindcss": "4.3.3",`, `app/package.json:38` `"@tailwindcss/turbopack": "4.3.3",`) | UI-SPEC utility classes + existing design tokens | Repo-local design system; no new CSS tokens or primitives |
| `tailwind-merge` / `clsx` | `^3.7.0` / `^2.1.1` (`app/package.json:33`, `:25`) | `cn()` helper if needed for conditional crisis text class | `app/src/lib/utils.ts:4-14` already extends merge groups for custom text sizes |
| `typescript` | `^5` (`app/package.json:48`) | Strict types for discriminated digest item union | Existing strict build (`npm run typecheck` = `tsc --noEmit`, `package.json:10`) |

### Supporting

| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| `vitest` | `^5.1.0` (`app/package.json:49`) | Unit tests for pure digest builder + privacy | `app/vitest.config.ts:4-12` (`environment: "node"`, clears OpenAI/Supabase env) |
| `@playwright/test` | `^1.65.1` (`app/package.json:37`) | Demo-mode e2e for rendered list, empty state, links, revalidation | `app/playwright.config.ts:15-61`; runs production build on port 3100 with throwaway `DEMO_DATA_FILE` and `MOCK_AI=1` |
| Existing UI primitives (`Card`, `Link`, `buttonVariants` if needed) | repo | Group card shell, link styling | The digest itself adds no card/badge/button/icon; UI-SPEC says links only (`02-UI-SPEC.md:43, 59, 159`) |
| `zod` | `^4.6.7` (`app/package.json:34`) | Existing boundary validation | Not needed for the digest (read-only, no new input) |
| `lucide-react` | `^1.73.0` (`app/package.json:26`) | Existing icon library | Do **not** use in the digest: `02-UI-SPEC.md:26` "Phase 2 adds no icons to the digest" |

### Alternatives Considered

| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| Existing `mondayStart`/`weekRange` (`scorecard.ts:25-35`) | `date-fns`/`dayjs` or custom UTC math | New dependency violates QUAL-05 (`REQUIREMENTS.md:44`) and duplicates the already-verified HK offset logic |
| Server `getFormatter().dateTime` (`next-intl/server`) | `toLocaleDateString()` / `.slice(0, 10)` / manual formatting | UI-SPEC requires `getFormatter()` in `Asia/Hong_Kong` (`02-UI-SPEC.md:192`); manual slicing loses locale/timezone and breaks `copy.test`/UI consistency |
| Server-only component + pure builder | Client component fetching digest data | Violates server-first pattern; adds loading/error states out of scope; existing `revalidatePath("/leader")` already gives next-render freshness |
| Extend `getLeaderGroupSnapshots` | Separate service call/per-group fetch for digest | Duplicate `listGroupEvidence` calls and a second `now`; extension reuses already-fetched evidence and keeps analysis + digest on the same timestamp |
| New digest table/cache | Persisted digest rows | Out of scope explicitly (`REQUIREMENTS.md:87`: no new tables/RLS/RPCs for digest/triage) |

**Installation:**
```bash
# None — no new packages; app/package.json and app/package-lock.json stay unchanged (QUAL-05).
```

**Version verification:** Versions above were read from `app/package.json` (lines 21–49) this session; no registry lookup is needed because Phase 2 installs nothing.

## Package Legitimacy Audit

No external packages are added or installed in Phase 2 (`REQUIREMENTS.md:44` — QUAL-05: "No new runtime dependencies"). All code uses existing repo dependencies already present in `app/package.json` / `app/package-lock.json`. The Package Legitimacy Gate is not applicable (no installs).

## Architecture Patterns

### System Architecture Diagram

```text
Browser: GET /leader (leader session cookie)
        │
        ▼
┌─────────────────────────────────────────────────────────────────┐
│ Next.js RSC: app/src/app/leader/page.tsx                        │
│   requireRole("leader", repo) ──► repo.getCurrentUser() (cookie) │
│        │                                                         │
│        ├─ repo.listGroups(user)  (leader_id === user.id)         │
│        │                                                         │
│        └─ getLeaderGroupSnapshots(user, repo)                   │
│               │ for each owned group                            │
│               ▼                                                 │
│         care.listGroupEvidence(group.id)                        │
│           (Supabase RPC/RLS or DemoRepo JSON)                   │
│               │                                                 │
│               ├─ now = nowIso()  (one timestamp per group)      │
│               ├─ analyzeCare(evidence, { now, scope: "leader" })│
│               │     └─ polishAnalysis (AI summary only, if on)  │
│               └─ buildWeeklyDigest({ projected, signals, now }) │
│                     ├─ visibleTimeline(viewer, evidence)        │
│                     ├─ weekRange(now) → weekStart, weekEnd      │
│                     ├─ select follow-ups (open/contacted, due<=)│
│                     ├─ select open support requests            │
│                     └─ order, dedupe signals, suppress overdue  │
│                     → safe WeeklyDigest { weekStart, weekEnd,   │
│                                          items[] }              │
│        │                                                         │
│        └─ renders per group card:                               │
│             snapshot (existing) → <WeeklyActionList/> → seasons │
└─────────────────────────────────────────────────────────────────┘
        │                                         ▲
        ▼                                         │ next GET /leader
  WeeklyActionList (server component)              │ (fresh / revalidated)
    getTranslations("leader" | "leaderHub" | "care")│
    getFormatter() → Asia/Hong_Kong medium dates    │
    <ul> items + one <Link href="/leader/care/{groupId}"> each
                                                    │
Mutations (leader/pastor actions) ──────────────────┘
  setFollowUpStatus / createFollowUp / resolveSupportRequest / requestSupport
    └─ revalidateGroup / revalidateAll → revalidatePath("/leader")
```

### Recommended Project Structure

```text
app/
├── src/
│   ├── app/leader/page.tsx                      # MOD: render <WeeklyActionList/> per group between snapshot and seasons
│   ├── components/care/weekly-action-list.tsx   # NEW: server-only component (UI-SPEC markup + testids)
│   └── lib/care/
│       ├── digest.ts                            # NEW: pure buildWeeklyDigest + WeeklyDigest/Item types
│       ├── service.ts                           # MOD: extend getLeaderGroupSnapshots to return digest
│       └── __tests__/digest.test.ts             # NEW: unit tests (selection, order, suppression, week window, privacy)
├── e2e/
│   └── weekly-digest.spec.ts                    # NEW: demo-mode Playwright coverage
├── messages/
│   ├── en.json                                  # MOD: +5 leader.* keys (en copy from UI-SPEC)
│   └── zh-Hant.json                             # MOD: +same 5 keys, English values mirrored
└── (unchanged: privacy.ts, engine.ts, types.ts, repos, migrations, package.json)
```

### Pattern 1: Pure digest builder behind the service read model

**What:** A pure function in `app/src/lib/care/digest.ts` transforms already-projected evidence + `CareAnalysis` signals + `now` into a small safe view model. The service (`getLeaderGroupSnapshots`) supplies the evidence it already loaded and projects it with a leader `CareViewer`, passing the exact same `now` used for `analyzeCare`.

**When to use:** Always for the `/leader` digest. The page/component never sees raw evidence or `ProjectedEvidence`.

**Key input/output contract (from approved UI-SPEC, `02-UI-SPEC.md:164-165`):**
- Inputs: the group's projected evidence (`visibleTimeline` / `visibleFollowUps` with `viewer = { role: "leader", userId: user.id, groupId }`), the existing `analyzeCare` `CareAnalysis`, the HK week window `weekRange(now)` from `app/src/lib/pilot/scorecard.ts`, and `now` (same timestamp used for the build).
- Component receives only safe view fields per item: `{ kind: "follow_up", id, title, status, dueAt }`, `{ kind: "support_request", id, body, occurredAt }`, `{ kind: "signal", code, level }`, plus `{ weekStart, weekEnd }`. No raw `Evidence`, no follow-up `subject`, no `evidenceIds`, no member names, notes, bodies or themes.

**Proposed shape (names per UI-SPEC contract and quoted types):**

```ts
// app/src/lib/care/digest.ts — proposed
import { visibleTimeline, type CareViewer, type ProjectedEvidence } from "./privacy";
import { weekRange } from "../pilot/scorecard";
import type { CareAnalysis, Evidence, FollowUpStatus, Signal } from "./types";

type FollowUpItemStatus = Extract<FollowUpStatus, "open" | "contacted">;

export type WeeklyDigestItem =
  | { kind: "follow_up"; id: string; title: string; status: FollowUpItemStatus; dueAt: string }
  | { kind: "support_request"; id: string; body: string | null; occurredAt: string }
  | { kind: "signal"; code: Signal["code"]; level: Signal["level"] };

export interface WeeklyDigest {
  weekStart: string;
  weekEnd: string;
  items: WeeklyDigestItem[];
}

export function buildWeeklyDigest(input: {
  viewer: CareViewer;
  evidence: readonly Evidence[];
  analysis: Pick<CareAnalysis, "signals">;
  now: string;
}): WeeklyDigest {
  const { weekStart, weekEnd } = weekRange(input.now);
  const nowMs = Date.parse(input.now);
  const weekEndMs = Date.parse(weekEnd);
  const projected: ProjectedEvidence[] = visibleTimeline(input.viewer, input.evidence);

  const followUps = projected
    .filter((p) => p.evidence.kind === "follow_up")
    .map((p) => p.evidence)
    .filter(
      (e): e is Extract<Evidence, { kind: "follow_up" }> =>
        e.kind === "follow_up" &&
        (e.status === "open" || e.status === "contacted") &&
        !Number.isNaN(Date.parse(e.dueAt)) &&
        Date.parse(e.dueAt) <= weekEndMs,
    )
    .sort(
      (a, b) =>
        Date.parse(a.dueAt) - Date.parse(b.dueAt) ||
        a.title.localeCompare(b.title) ||
        a.id.localeCompare(b.id),
    );

  const supportRequests = projected
    .filter((p) => p.evidence.kind === "support_request")
    .filter((p) => p.evidence.kind === "support_request" && p.evidence.status === "open")
    .sort(
      (a, b) =>
        a.evidence.occurredAt.localeCompare(b.evidence.occurredAt) ||
        a.evidence.id.localeCompare(b.evidence.id),
    );

  const hasOverdueItem = followUps.some((f) => Date.parse(f.dueAt) < nowMs);
  const seen = new Set<Signal["code"]>();
  const signals = input.analysis.signals.filter((s) => {
    if (s.code === "overdue_follow_ups" && hasOverdueItem) return false;
    if (seen.has(s.code)) return false;
    seen.add(s.code);
    return true;
  });

  return {
    weekStart,
    weekEnd,
    items: [
      ...followUps.map((f) => ({
        kind: "follow_up" as const,
        id: f.id,
        title: f.title,
        status: f.status as FollowUpItemStatus,
        dueAt: f.dueAt,
      })),
      ...supportRequests.map((p) => ({
        kind: "support_request" as const,
        id: p.evidence.id,
        body: p.body?.trim() || null,
        occurredAt: p.evidence.occurredAt,
      })),
      ...signals.map((s) => ({ kind: "signal" as const, code: s.code, level: s.level })),
    ],
  };
}
```

**Service extension (proposed, replaces current `getLeaderGroupSnapshots` body):**

```ts
// app/src/lib/care/service.ts — proposed extension (only /leader consumes this function)
export interface LeaderGroupSnapshot {
  groupId: string;
  analysis: CareAnalysis;
  digest: WeeklyDigest;
}

export async function getLeaderGroupSnapshots(
  user: AppUser,
  repo: Repo = getRepo(),
): Promise<LeaderGroupSnapshot[]> {
  if (!repo.care) return [];
  const care = repo.care;
  const groups = await repo.listGroups(user);
  const out: LeaderGroupSnapshot[] = [];
  for (const group of groups) {
    if (group.leader_id !== user.id) continue;
    const evidence = await care.listGroupEvidence(group.id);
    const now = nowIso(); // single timestamp for both analysis and digest
    const analysis = await polishAnalysis(analyzeCare(evidence, { now, scope: "leader" }));
    const viewer: CareViewer = { role: "leader", userId: user.id, groupId: group.id };
    const digest = buildWeeklyDigest({ viewer, evidence, analysis, now });
    out.push({ groupId: group.id, analysis, digest });
  }
  return out;
}
```

Note: existing `getLeaderGroupSnapshots` currently calls `nowIso()` *inside* the loop for `analyzeCare` (`service.ts:778`); capture one `now` per group and pass it to both calls so the overdue-suppression predicate (`Date.parse(dueAt) < now`) and the engine's overdue predicate (`Date.parse(e.dueAt) < nowMs`) cannot disagree. `/leader` is the only caller (`leader/page.tsx:31`), so extending the return shape is safe; keep `analysis` on the object for the existing `care-snapshot` rendering.

### Pattern 2: Server-only weekly action list component (approved markup)

**What:** A new async server component `app/src/components/care/weekly-action-list.tsx` with props `{ groupId: string; digest: WeeklyDigest }`. It uses `getTranslations("leader")` for the new keys, `getTranslations("leaderHub")` for `open`/`contacted`, `getTranslations("care")` for `kinds.support_request` and `signals.<code>`, and `getFormatter()` for dates. No `"use client"`, no state, no effects.

**When to use:** In `app/src/app/leader/page.tsx` inside `<CardContent className="flex flex-col gap-4">` immediately after the `{snapshot && ...}` block and before the seasons list, guarded by `digest && <WeeklyActionList groupId={group.id} digest={digest} />`.

**Approved markup contract (`02-UI-SPEC.md:149-159`, quoted):**
- Wrapper: `<section data-testid="weekly-digest-{groupId}" aria-labelledby="weekly-heading-{groupId}" className="flex flex-col gap-2">` — no border, no background, no badge, no icon.
- Heading row: `<div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">`
  - Heading: `<h3 id="weekly-heading-{groupId}" className="text-body font-medium">{t("weeklyTitle")}</h3>` (page `h1` → `CardTitle` `h2` → section `h3`).
  - Week range (only when items exist): `<p data-testid="weekly-range-{groupId}" className="text-compact text-muted-foreground">{t("weeklyRange", { start, end })}</p>`.
- Empty (`items.length === 0`): `<p data-testid="weekly-empty-{groupId}" className="text-body text-muted-foreground">{t("weeklyEmpty")}</p>`; the heading stays; the week range line and list are omitted.
- List (`items.length > 0`): `<ul data-testid="weekly-list-{groupId}" className="flex flex-col gap-2">`; each item is an `<li className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1">` with:
  - Content block: `<div className="flex min-w-0 flex-1 flex-col gap-1">`
    - Primary line: `<p className="text-body font-medium break-words">{primaryText}</p>` (crisis-level signal item adds `text-destructive`).
    - Meta line (when present): `<p className="text-compact text-muted-foreground">{meta}</p>`.
  - Link: `<Link href={`/leader/care/${group.id}`} className="inline-flex min-h-6 items-center text-body font-medium text-primary underline underline-offset-4">{t("weeklyOpen")}</Link>`.

**Per-item content (`02-UI-SPEC.md:175-186`):**
- Follow-up: primary = projected follow-up `title`; meta = `<span className="font-medium text-foreground">{statusLabel}</span> · <span>{t("weeklyDue", { date })}</span>` where `statusLabel` is `leaderHub.open` or `leaderHub.contacted` and `date` = `format.dateTime(new Date(dueAt), { dateStyle: "medium" })` in `Asia/Hong_Kong`. Never render `subject`/`ProjectedEvidence.displayName`.
- Support request: primary = projected `body` trimmed when non-empty, else `tCare("kinds.support_request")`; meta = `{tCare("kinds.support_request")} · {date}` with `occurredAt` formatted the same way. Never render `leaderName`, `leaderId`, or email.
- Signal: primary = `tCare(\`signals.${item.code}\`)`; add `text-destructive` when `item.level === "crisis"`; no meta line.
- Week range (`02-UI-SPEC.md:190-192`): `start = format.dateTime(new Date(weekStart), { dateStyle: "medium" })`; `end = format.dateTime(new Date(Date.parse(weekEnd) - 1), { dateStyle: "medium" })`; render `t("weeklyRange", { start, end })`. Do not hand-format or use `.slice(0, 10)`.

**Status label helper pattern (matches existing `leader/care/[groupId]/page.tsx:54-58` and keeps keys literally visible to `messages.test.ts`):**

```tsx
const tHub = await getTranslations("leaderHub");
const statusLabel = (status: "open" | "contacted") =>
  status === "contacted" ? tHub("contacted") : tHub("open");
```

**Approved `data-testid` additions (`02-UI-SPEC.md:212-218`):**

| `data-testid` | Element |
|---------------|---------|
| `weekly-digest-{groupId}` | The "This week" `<section>` inside each group card |
| `weekly-range-{groupId}` | Formatted week range `<p>` (present only when items exist) |
| `weekly-empty-{groupId}` | Muted one-line empty state `<p>` (present only when no items) |
| `weekly-list-{groupId}` | The `<ul>` of action items (present only when non-empty) |
| `weekly-item-follow-up-{followUpId}` | Follow-up item `<li>` |
| `weekly-item-support-{supportRequestId}` | Open support request item `<li>` |
| `weekly-item-signal-{signalCode}` | Warning signal item `<li>` (one per distinct code) |

Preserve existing `/leader` test ids: `group-card`, `care-snapshot`, `open-care-hub`, `severity-badge`, `pilot-survey-card`, `open-pilot-survey` (verified in `leader/page.tsx:49, 68, 95, 98`).

### Pattern 3: Privacy and deterministic selection unit tests

**What:** `app/src/lib/care/__tests__/digest.test.ts` uses the shared fixtures (`app/src/lib/care/__tests__/fixtures.ts`, `NOW = "2026-12-18T12:00:00.000Z"`) and fixed timestamps; never reads the real clock. Build projected evidence through the real `visibleTimeline` with `leader: CareViewer = { role: "leader", userId: "user-leader", groupId: "group-demo" }` (same pattern as `privacy.test.ts:6`).

**When to use:** For every selection/order/privacy rule; also add the deterministic week-boundary cases here or in `scorecard.test.ts`.

**Test matrix to pin (DIGEST-01/02/03):**
1. **Week window**: `weekRange` at HK Monday 00:00, HK Sunday 23:59:59.999, and one minute before Monday 00:00; follow-up due exactly `weekEnd` included; due 1 ms after `weekEnd` excluded; invalid `dueAt` excluded; `dueAt` absent/blank excluded; future due within week included.
2. **Follow-up selection/order**: `open` and `contacted` included, `done` excluded even if overdue; oldest due first, tie by `title.localeCompare` then `id`; no `subject`/`displayName` field in items.
3. **Support requests**: `open` included, `resolved` excluded; oldest `occurredAt` first; tie by `id`; blank message yields `body: null` (component falls back to `Support request`).
4. **Signals**: engine order preserved (`crisis` > `concern` > `watch`, then `SIGNAL_ORDER` per `engine.ts:36-45,203`); duplicate `attendance_drop` codes deduped (first wins) because the engine pushes one per `eventKind` (`engine.ts:139-181`); `overdue_follow_ups` suppressed when at least one listed follow-up has `Date.parse(dueAt) < Date.parse(now)`; `overdue_follow_ups` shown when active with no listed overdue follow-up item; `support_request` signal is **not** suppressed when a support item is listed (D-06).
5. **Ordering across types**: follow-ups → support requests → signals.
6. **Empty**: no relevant items → `{ weekStart, weekEnd, items: [] }`.
7. **Privacy**: evidence with an unshared anonymous crisis check-in and a `wantsContact` check-in plus secret note/name/themes; build via `visibleTimeline`; assert `JSON.stringify(digest)` does not contain the secret note/name/themes, items contain only `{kind, code, level}` for signals (no `evidenceIds`, counts, `oldestDays`), no follow-up `subject`, no support `leaderName`/`leaderId`.

### Anti-Patterns to Avoid

- **Filtering privacy in the page or component**: never read raw `Evidence` or filter visibility in `leader/page.tsx` / `weekly-action-list.tsx`; project with `visibleTimeline` in the service/builder.
- **Rendering follow-up `displayName`/`subject` or support `leaderName`**: `projectForViewer` stores the follow-up `subject` in `ProjectedEvidence.displayName` (`privacy.ts:85-86`) — use only `evidence.title`.
- **Copying raw `Signal` objects**: signal items must be `{ kind: "signal", code, level }` only; `evidenceIds`, `count`, `oldestDays`, `priorAvg` etc. must not leave the builder.
- **Re-sorting `analysis.signals` or re-running `analyzeCare` for the week**: D-07 keeps the 28-day engine analysis; preserve its signal order and only filter/dedupe.
- **Comparing two different `now` values**: create one `now` per group and use it for both `analyzeCare` and `buildWeeklyDigest`.
- **Hand-formatting dates or adding a date library**: use `weekRange` and `getFormatter()`.
- **Adding new UI chrome**: no card, border, background, badge, icon, or client component inside the digest (UI-SPEC calm-surface contract; `frontend-quality.spec.ts` counts borders).
- **Relying on `/leader/care/[groupId]` existing test ids or mutating `care-snapshot`**: leave snapshot/seasons/settings unchanged.
- **Fixed absolute dates or exact counts in e2e**: the shared demo store is mutated by other specs and seed dates are relative to server start.

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| HK Monday-week window | Custom `Date` offset math or a date library | `mondayStart(iso)` / `weekRange(anchorIso)` in `app/src/lib/pilot/scorecard.ts:25-35` | Already implements `HK_OFFSET_MS = 8 * 3600 * 1000` and Monday-start logic used by scorecard; no new deps |
| Evidence visibility/redaction | Page-level filtering or custom redaction | `projectForViewer`, `visibleTimeline`, `visibleFollowUps` in `app/src/lib/care/privacy.ts:53-129` | Single privacy truth with parity/unit tests; redacted rows must never leak |
| Warning signals / severity | New digest ranking thresholds or AI reasons | `analyzeCare` in `app/src/lib/care/engine.ts` (28-day window, thresholds lines 14-26) | Deterministic invariant; AI may only polish summary wording; digest consumes existing `analysis.signals` |
| Locale/timezone dates | `toLocaleDateString`, manual `.slice(0,10)`, string templates | `getFormatter().dateTime(date, { dateStyle: "medium" })` from `next-intl/server` | Request `timeZone: "Asia/Hong_Kong"` (`i18n/request.ts:11`) and locale-aware; already used in leader care trail (`leader/care/[groupId]/page.tsx:351`) |
| Translations | Inline English/Chinese strings in TSX | `next-intl` messages in both `en.json` + `zh-Hant.json` | `messages.test.ts` enforces identical key trees and used-key existence; `copy.test.ts` enforces copy hygiene |
| Revalidation | Polling, client fetch, or new cache invalidation | Existing `revalidatePath("/leader")` in `revalidateGroup` (`leader/care/actions.ts:20-26`) and `revalidateAll` (`pastor/care/actions.ts:26-35`) | Already covers leader and pastor flows; `/leader` reads cookies/request data each render |
| List styling | New primitives/custom CSS/badge components | Approved UI-SPEC classes and existing `Link`; Tailwind tokens in `globals.css` | Design-system tests forbid `text-xs`/`uppercase` in primitives; calm-surface e2e counts borders/badges |

**Key insight:** Phase 2 is a pure read-model composition problem over existing boundaries (`scorecard.ts` week helpers, `privacy.ts` projection, `engine.ts` analysis, `service.ts` read model, `next-intl` server formatting). Every helper it needs already exists and is tested; writing new selection logic in the page, new date math, or a new UI component shape would violate an existing invariant or guard.

## Common Pitfalls

### Pitfall 1: Follow-up `subject` / `displayName` leaks into the digest
**What goes wrong:** Rendering `p.displayName` for follow-ups shows the member's name stored in `subject` (which is not scrubbed; known debt).
**Why it happens:** For `follow_up`, `projectForViewer` returns `full(e, e.subject, null)` (`privacy.ts:85-86`), so `displayName` is the subject, not a safe display label.
**How to avoid:** Only map `evidence.title`, `status`, `dueAt` into the digest item; never read `displayName` for follow-ups. Component types do not include a name/subject field.
**Warning signs:** Any digest item type beyond the approved `{ kind, id, title, status, dueAt }` / `{ kind, id, body, occurredAt }` / `{ kind, code, level }` shape; e2e sees member names from `subject`.

### Pitfall 2: Raw evidence fields / `evidenceIds` leaking through signals or support rows
**What goes wrong:** Copying a `Signal` object into the view model exposes `evidenceIds` (ids of hidden anonymous crisis rows), `count`, `oldestDays`, or `eventKind`; copying support/evidence rows exposes `leaderId`/`leaderName`.
**Why it happens:** `analysis.signals` comes from raw group evidence (including unshared anonymous check-ins) and `evidenceIds` reference hidden rows (`engine.ts:90-103`; `types.ts:162-185`).
**How to avoid:** Map signals to `{ kind: "signal", code, level }` only; map support requests to `{ id, body: p.body?.trim() || null, occurredAt }` from `ProjectedEvidence`; never pass `ProjectedEvidence` or `Evidence` to the component. Add a privacy test asserting secret note/name/themes and `evidenceIds` are absent from the serialized digest.
**Warning signs:** Any `evidenceIds` or `displayName` in component props; privacy test failing after adding a field.

### Pitfall 3: `now` drift between `analyzeCare` and the digest builder
**What goes wrong:** `analyzeCare` uses one timestamp and `buildWeeklyDigest` another (or `weekRange` a third); a follow-up exactly at the overdue boundary, or a signal-driven suppression, can disagree with the rendered list.
**Why it happens:** Current `getLeaderGroupSnapshots` calls `nowIso()` inside the loop for each `analyzeCare` call (`service.ts:778`), and a naive extension would call `nowIso()` again for the digest.
**How to avoid:** Capture `const now = nowIso()` once per group and pass the same `now` to `analyzeCare`, `buildWeeklyDigest`, and (inside the builder) `weekRange(now)`/overdue comparisons. Use the engine's exact overdue predicate `Date.parse(e.dueAt) < nowMs` (`engine.ts:183-188`) for suppression.
**Warning signs:** Tests using mocked/edge times behaving differently when `now` shifts; overdue signal suppressed while no listed item is past due, or duplicate signal+row.

### Pitfall 4: Duplicate signal codes produce duplicate test ids / React keys
**What goes wrong:** `attendance_drop` can be emitted multiple times (once per `eventKind`; `engine.ts:139-181` loops kinds), producing two `weekly-item-signal-attendance_drop` elements and duplicate keys.
**Why it happens:** The engine pushes one signal per event kind; `analysis.signals` is sorted but not deduped (`engine.ts:203`).
**How to avoid:** Deduplicate by `code` after preserving engine order (first occurrence wins, as UI-SPEC requires) before mapping to items; test with two attendance event kinds.
**Warning signs:** React duplicate-key warning; Playwright strict-mode error locating `weekly-item-signal-attendance_drop`.

### Pitfall 5: Overdue suppression applied to the wrong scope or predicate
**What goes wrong:** Hiding the overdue signal even when no overdue follow-up item is listed, or suppressing `support_request` as well, or mutating `analysis` so severity/summary changes.
**Why it happens:** D-06 says suppress the `overdue_follow_ups` *signal item* only when at least one listed follow-up item is past due; the signal still drives severity/summary. Only overdue follow-ups (strict `< now`) count.
**How to avoid:** Compute `hasOverdueItem = listedFollowUps.some(f => Date.parse(f.dueAt) < nowMs)`; filter only `code === "overdue_follow_ups"` from the copied signal list; never remove it from `analysis.signals` itself. Add tests for both suppressed and shown cases and for `support_request` not being suppressed.
**Warning signs:** Overdue signal absent with only future-due follow-ups; support request signal disappears when a support item lists.

### Pitfall 6: Week-range display off-by-one / timezone error
**What goes wrong:** Showing next Monday as the range end, using UTC dates, or producing locale-inconsistent strings.
**Why it happens:** `weekEnd` is next Monday 00:00 HK (`2026-12-27T16:00:00.000Z` for the week of Dec 21–27 HK); displaying it directly shows the next Monday. `getFormatter()` relies on request `timeZone: "Asia/Hong_Kong"` and locale; manual slicing gives UTC dates.
**How to avoid:** Use `format.dateTime(new Date(weekStart), { dateStyle: "medium" })` and `format.dateTime(new Date(Date.parse(weekEnd) - 1), { dateStyle: "medium" })` (weekEnd minus 1 ms lands on Sunday 23:59:59.999 HK). Verified outputs: en `Dec 21, 2026` / `Dec 27, 2026`; zh-Hant `2026年12月21日` / `2026年12月27日`.
**Warning signs:** Range end equals next Monday; dates off by one day for HK events near midnight UTC.

### Pitfall 7: i18n guard failures and clobbering existing zh-Hant translations
**What goes wrong:** Adding keys only to `en.json`; passing dynamic expressions to translators in a way `messages.test.ts` cannot verify; overwriting existing `leaderHub.open`/`contacted` zh values.
**Why it happens:** `messages.test.ts` requires identical leaf keys in both files (`messages.test.ts:51-54`) and scans only `const t = ...getTranslations/useTranslations("ns")` calls with literal/template-literal keys (`messages.test.ts:26-45`). Existing `zh-Hant.json` has `"open": "待處理"` and `"contacted": "Contacted"` (`zh-Hant.json:641,644`) — Phase 1 decision kept `contacted` mirrored and `open` translated; do not change them.
**How to avoid:** Add exactly the 5 new `leader` keys from UI-SPEC to both files (zh-Hant values mirror English text per QUAL-01, e.g. `"weeklyTitle": "This week"`); use `const t = await getTranslations("leader")` / `const tHub = await getTranslations("leaderHub")` / `const tCare = await getTranslations("care")`; use literal calls (`t("weeklyTitle")`, `tHub("open")`, `tHub("contacted")`, `tCare(\`signals.${item.code}\`)`). Keep copy free of banned words/dashes per `copy.test.ts:25-37`.
**Warning signs:** `messages.test.ts` "has identical keys" or "defines every key used" fails; copy test flags text; diff touches existing zh-Hant values.

### Pitfall 8: Calm-surface / typography guard failures on `/leader`
**What goes wrong:** `frontend-quality.spec.ts` fails because the digest added a bordered `div`/`ul`/`li`/`section`, a rounded-full badge, or text below 13px.
**Why it happens:** The spec counts `[data-testid="group-card"] :is(div,ul,ol,li,form,section,article).border` and expects 0 (`frontend-quality.spec.ts:113-115`), and checks min visible text size ≥ 13 (`:112`); design-system test forbids `text-xs`/`uppercase` in primitives (`design-system.test.tsx:79-83`).
**How to avoid:** Follow the UI-SPEC: no border/background/badge/icon classes; use only `text-body` (14px) and `text-compact` (13px) utilities; use `break-words`/`min-w-0`/`flex-wrap` for long content; no `whitespace-nowrap` truncation.
**Warning signs:** `groupBorders` count becomes > 0; `minTextSizeInViewport` drops below 13; stray `border` utility on the new section/list.

### Pitfall 9: Flaky e2e due to shared mutable demo store and absolute dates
**What goes wrong:** Weekly digest e2e asserts exact item counts or fixed `2026-12-31` dates and fails depending on test order or run date.
**Why it happens:** Playwright runs one worker against one throwaway `DEMO_DATA_FILE` (`playwright.config.ts:7-9,19-20,52-59`); earlier specs (`care-hub.spec.ts`, `follow-up-lifecycle.spec.ts`) add follow-ups/support requests/check-ins to `group-demo`; seed due dates are relative to server start (`ago(8)` etc. in `demo.ts:404-417`), while `follow-up-lifecycle.spec.ts:20` uses the absolute due date `"2026-12-31"`.
**How to avoid:** Use unique titles/ids for records the test creates; assert by `data-testid` and scoped text rather than exact counts; for due-date fixtures use far-past (always overdue/included) or far-future (always excluded) dates, or compute the current HK Monday in the test; use `page.goto("/leader")`/reload to force a fresh render rather than relying on cached DOM. For an isolated ordering/empty-state check, create a new group (new group card has its own `weekly-digest-{groupId}`) so no prior spec data affects it.
**Warning signs:** Test passes alone but fails in full `npm run e2e`; hard-coded date strings in digest assertions; `toHaveCount` on a shared group list.

### Pitfall 10: Digest section missing or rendered twice / wrong placement
**What goes wrong:** Section renders outside the group card, after seasons, inside the snapshot well, or disappears for a group with no actions.
**Why it happens:** `/leader` renders `snapshot` only when snapshots exist; if the digest map is keyed differently or guarded on `items.length`, groups with zero actions lose the heading/empty state (D-02).
**How to avoid:** Render `digest && <WeeklyActionList ... />` immediately after the `{snapshot && (...)}` block and before `{seasons.length === 0 ? ...}`; always render the section and heading when digest data exists, including empty state. Keep digest map keyed by `group.id` from the same snapshot loop.
**Warning signs:** Empty groups lack `weekly-empty-{groupId}`; `weekly-digest-*` appears inside `care-snapshot` or outside `group-card`.

## Code Examples

Verified patterns from the current repo and official docs.

### HK Monday week helper (source of truth)

```ts
// [VERIFIED: app/src/lib/pilot/scorecard.ts:12,25-35]
const HK_OFFSET_MS = 8 * 3600 * 1000;
// ...
export function mondayStart(iso: string): string {
  const p = hkParts(iso);
  const diff = (p.dow + 6) % 7;
  return hkDateToIso(p.y, p.m, p.d - diff);
}

export function weekRange(anchorIso: string): { weekStart: string; weekEnd: string } {
  const weekStart = mondayStart(anchorIso);
  const weekEnd = new Date(Date.parse(weekStart) + 7 * DAY_MS).toISOString();
  return { weekStart, weekEnd };
}
```

In-session probe output `[VERIFIED: node/tsx probe 2026-12-21]`:
```text
2026-12-21T00:00:00.000+08:00 => mondayStart 2026-12-20T16:00:00.000Z weekRange {"weekStart":"2026-12-20T16:00:00.000Z","weekEnd":"2026-12-27T16:00:00.000Z"}
2026-12-27T23:59:59.999+08:00 => mondayStart 2026-12-20T16:00:00.000Z weekRange {"weekStart":"2026-12-20T16:00:00.000Z","weekEnd":"2026-12-27T16:00:00.000Z"}
2026-12-28T00:00:00.000+08:00 => mondayStart 2026-12-27T16:00:00.000Z weekRange {"weekStart":"2026-12-27T16:00:00.000Z","weekEnd":"2027-01-03T16:00:00.000Z"}
en start Dec 21, 2026 en end Dec 27, 2026
zh start 2026年12月21日 zh end 2026年12月27日
```

### Leader-scoped privacy projection

```ts
// [VERIFIED: app/src/lib/care/service.ts:718-720]
const viewer: CareViewer = { role: "leader", userId: user.id, groupId: group.id };
// [VERIFIED: app/src/lib/care/privacy.ts:116-121]
export function visibleTimeline(viewer: CareViewer, all: readonly Evidence[]): ProjectedEvidence[] {
  return all
    .map((e) => projectForViewer(viewer, e))
    .filter((p): p is ProjectedEvidence => p !== null)
    .sort((a, b) => b.evidence.occurredAt.localeCompare(a.evidence.occurredAt));
}
// [VERIFIED: app/src/lib/care/privacy.ts:85-86]
      case "follow_up":
        return full(e, e.subject, null);
```

### Server formatter usage and Hong Kong dates

```tsx
// [VERIFIED: app/src/app/leader/care/[groupId]/page.tsx:53-58]
  const format = await getFormatter();
  const statusLabel = (status: FollowUpStatus) => {
    if (status === "done") return t("done");
    if (status === "contacted") return t("contacted");
    return t("open");
  };
// [VERIFIED: app/src/app/leader/care/[groupId]/page.tsx:351]
  {format.dateTime(new Date(entry.at), { dateStyle: "medium", timeStyle: "short" })}
// [VERIFIED: app/src/i18n/request.ts:5-12]
export default getRequestConfig(async () => {
  const requested = await getLocale();
  const locale = hasLocale(LOCALES, requested) ? requested : "en";
  return {
    locale,
    messages: (await import(`../../messages/${locale}.json`)).default,
    timeZone: "Asia/Hong_Kong",
  };
});
```

`next-intl` `getFormatter` docs `[CITED: https://github.com/amannn/next-intl/blob/main/packages/next-intl/src/server/react-server/getFormatter.tsx]`: the server-component API resolves the request config and returns a cached formatter whose `dateTime(...)` formats dates with the configured locale/timeZone (delegating to native `Intl.DateTimeFormat`).

### Existing revalidation wiring

```ts
// [VERIFIED: app/src/app/leader/care/actions.ts:20-26]
function revalidateGroup(groupId: string) {
  revalidatePath(`/leader/care/${groupId}`);
  revalidatePath("/leader");
  revalidatePath("/pastor/care");
  revalidatePath(`/pastor/care/${groupId}`);
  revalidatePath("/pastor/hub");
}
// [VERIFIED: app/src/app/pastor/care/actions.ts:26-35]
function revalidateAll(groupId?: string) {
  revalidatePath("/pastor/hub");
  revalidatePath("/pastor/care");
  revalidatePath("/pastor");
  revalidatePath("/leader");
  if (groupId) {
    revalidatePath(`/pastor/care/${groupId}`);
    revalidatePath(`/leader/care/${groupId}`);
  }
}
```

Next.js docs `[CITED: https://github.com/vercel/next.js/blob/canary/docs/01-app/02-guides/server-actions.mdx]` and `[CITED: https://github.com/vercel/next.js/blob/canary/docs/01-app/02-guides/incremental-static-regeneration.mdx]`: `revalidatePath` invalidates a route's cached data; in a Server Action the current route is re-rendered server-side in the same response, and an invalidated route regenerates on next request.

### Current `/leader` insertion point and snapshot loop

```tsx
// [VERIFIED: app/src/app/leader/page.tsx:31-32]
  const snapshots = repo.care ? await getLeaderGroupSnapshots(user, repo) : [];
  const snapshotByGroup = new Map(snapshots.map((s) => [s.groupId, s.analysis]));
// [VERIFIED: app/src/app/leader/page.tsx:93-95]
            <CardContent className="flex flex-col gap-4">
              {snapshot && (
                <div className="flex flex-col gap-2 rounded-lg bg-muted/40 p-3" data-testid="care-snapshot">
// [VERIFIED: app/src/app/leader/page.tsx:116-118]
              {seasons.length === 0 ? (
                <p className="text-body text-muted-foreground">{t("noSeasons")}</p>
              ) : (
```

### Existing engine predicates and signal order

```ts
// [VERIFIED: app/src/lib/care/engine.ts:36-45]
const LEVEL_RANK: Record<Severity, number> = { ok: 0, watch: 1, concern: 2, crisis: 3 };
const SIGNAL_ORDER: Record<Signal["code"], number> = {
  crisis: 0,
  support_request: 1,
  contact_request: 2,
  low_trend: 3,
  leader_capacity: 4,
  attendance_drop: 5,
  overdue_follow_ups: 6,
};
// [VERIFIED: app/src/lib/care/engine.ts:183-188]
  const overdue = evidence.filter(
    (e) =>
      e.kind === "follow_up" &&
      (e.status === "open" || e.status === "contacted") &&
      Date.parse(e.dueAt) < nowMs,
  );
// [VERIFIED: app/src/lib/care/engine.ts:203]
  signals.sort((a, b) => LEVEL_RANK[b.level] - LEVEL_RANK[a.level] || SIGNAL_ORDER[a.code] - SIGNAL_ORDER[b.code]);
```

### Existing accessible link + middle-dot meta pattern

```tsx
// [VERIFIED: app/src/app/leader/page.tsx:128]
<Link className="inline-flex min-h-6 items-center text-body font-medium text-primary underline underline-offset-4" href={`/leader/seasons/${s.id}`}>
// [VERIFIED: app/src/app/leader/care/[groupId]/page.tsx:343-345]
  <span className="font-medium text-foreground">{statusLabel(entry.status)}</span>
  {" · "}
```

### Seeded demo state (expected `/leader` digest content at probe time)

In-session probe of `buildDemoDb()` + `analyzeCare(group-demo, { scope: "leader" })` `[VERIFIED: tsx probe 2026-12-21]` (times relative to run):
```text
group-demo Tuesday Night Care Group severity crisis signals [
  'crisis:crisis', 'support_request:concern', 'low_trend:concern', 'contact_request:watch',
  'leader_capacity:watch', 'attendance_drop:watch', 'overdue_follow_ups:watch'
]
  follow-up ev-followup-1 "Check in with Ben after two missed meetings" open due ~8 days ago
  follow-up ev-followup-2 "Send study guide to Grace" done due ~9 days ago
  support ev-support-1 open "I feel under-equipped to support a member walking through grief."
group-demo-2 Friday Women's Group severity ok signals []
```
Expected digest for seeded `group-demo`: one follow-up item (`ev-followup-1`), one support item (`ev-support-1`), six signal items (`crisis`, `support_request`, `low_trend`, `contact_request`, `leader_capacity`, `attendance_drop`) with `overdue_follow_ups` suppressed; `ev-followup-2` excluded (done). `user-leader` owns only `group-demo` (`demo.ts:102-119,539-541`); `group-demo-2` belongs to `user-leader-2`.

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| Leader `/leader` shows only care snapshot severity/stats + seasons | Phase 2 adds the per-group weekly action list (follow-ups due/overdue, open support requests, active warning signals) between snapshot and seasons | This phase | Leaders see concrete next actions on the landing page instead of only a summary |
| Ad hoc UTC date math | Existing HK Monday helpers `mondayStart`/`weekRange` (`scorecard.ts:25-35`) | Existing | Reuse for both displayed week range and follow-up due cutoff; no date library |
| Manual date strings / `.slice(0,10)` in legacy pages | `getFormatter().dateTime(..., { dateStyle: "medium" })` in server components | Existing pattern (Phase 1 trail) | Locale-aware (`en` / `zh-Hant`) and timezone-correct (`Asia/Hong_Kong`) |
| Client-fetched dashboards | Server-rendered read models revalidated via `revalidatePath` in server actions | Existing | No loading/error client states for `/leader`; freshness on next render |

**Deprecated/outdated:**
- Absolute/UTC date slicing for user-visible dates in new UI: use `getFormatter()`; `02-UI-SPEC.md:192` explicitly forbids `.slice(0, 10)` for the week range.
- Treating `subject` as a display name: `ProjectedEvidence.displayName` is the follow-up `subject`; never render it in the digest.

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | React escapes JSX text children, so follow-up titles and support request bodies rendered as text nodes cannot inject markup | Security Domain | Low: existing app renders untrusted text this way throughout; if wrong, stored XSS; mitigation is to render only as JSX text and never use `dangerouslySetInnerHTML` [ASSUMED] |
| A2 | `String.prototype.localeCompare` tie-break ordering is stable in the project's Node 26 / Vitest / Playwright runtimes for the ASCII titles used in tests | Architecture / Pitfalls | Low: could reorder equal-due-date items across ICU versions; unit tests should use fixed ASCII titles and exact id tie-breaks, matching `02-UI-SPEC.md:171` [ASSUMED] |

## Open Questions

1. **Should the component markup be unit-tested without Playwright?**
   - What we know: the current test stack has no React testing library; `renderToStaticMarkup` tests only synchronous components (`survey-help.test.tsx` wraps a client component with `NextIntlClientProvider`). `WeeklyActionList` is an async server component using `getTranslations`/`getFormatter`.
   - What's unclear: whether the planner wants to extract a synchronous presentational subcomponent solely for unit markup tests.
   - Recommendation: keep the builder pure and unit-tested; verify markup/testids/links in Playwright e2e (`weekly-digest.spec.ts`), matching the existing server-component pattern (`CareBriefCard` has no unit markup test). No extra abstraction needed.

2. **How deep should DIGEST-06 e2e cover cross-role revalidation?**
   - What we know: both `revalidateGroup` (leader) and `revalidateAll` (pastor) already call `revalidatePath("/leader")`.
   - What's unclear: whether to drive both a leader mutation and a pastor mutation through the browser, or cover leader flow in e2e + assert the pastor action wiring statically.
   - Recommendation: in `weekly-digest.spec.ts`, create a unique overdue follow-up from leader group care, see it on `/leader`, mark it done, and see it removed; add a pastor-created shared follow-up (or pastor status change) step if practical, using unique titles and fresh `page.goto("/leader")`. If e2e cost is a concern, at minimum assert the leader flow and keep the existing `revalidateAll` code unchanged (it includes `revalidatePath("/leader")`).

3. **Separate digest builder module vs. inline in service?**
   - What we know: discretion allows either; a pure builder under `app/src/lib/care/` is directly unit-testable and matches the eventual Phase 3 plain-text summary which needs the same selected items.
   - What's unclear: nothing blocking.
   - Recommendation: extract `app/src/lib/care/digest.ts` now; Phase 3 can consume `WeeklyDigest` items to build the copied summary without re-selecting.

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|-------------|-----------|---------|----------|
| Node.js | Next.js, Vitest, Playwright | ✓ (`node --version`) | v26.13.0 | — |
| npm | Scripts / local test/build | ✓ (`npm --version`) | 12.2.1 | — |
| Vitest | Unit tests | ✓ | 5.1.0 | — |
| Playwright | E2E tests | ✓ | 1.65.1 | — |
| Installed Google Chrome | Playwright default channel (`playwright.config.ts:33`) | ✓ (`/Applications/Google Chrome.app`) | present | `E2E_BROWSER_CHANNEL=""` with bundled Chromium after `npx playwright install chromium` |
| Supabase CLI / psql | Hosted migration/RLS | Not required (no schema change in Phase 2) | — | — |
| OpenAI key | Optional summary polish | Not required (`MOCK_AI=1`, `vitest.config.ts:10` clears env) | — | Deterministic mock (`app/src/lib/ai/mock.ts`) |

**Missing dependencies with no fallback:** None.

**Missing dependencies with fallback:** None.

## Validation Architecture

> `workflow.nyquist_validation` is `true` in `.planning/config.json`; this section applies.

### Test Framework
| Property | Value |
|----------|-------|
| Framework (unit) | Vitest 5.1.0 (`app/package.json:49`) |
| Config file | `app/vitest.config.ts` (`environment: "node"`, includes `src/**/*.test.{ts,tsx}`, excludes `e2e/**`, clears `OPENAI_API_KEY` and `NEXT_PUBLIC_SUPABASE_URL`) |
| Framework (e2e) | Playwright 1.65.1 (`app/playwright.config.ts`; production build on port 3100, demo/mock env, fresh `DEMO_DATA_FILE`) |
| Quick run command (unit) | `cd app && npx vitest run src/lib/care/__tests__/digest.test.ts src/__tests__/messages.test.ts src/__tests__/copy.test.ts` |
| Full suite command | `cd app && npm test` (unit); `cd app && npm run typecheck && npm run lint && npm run build` |
| E2E command | `cd app && npm run e2e -- e2e/weekly-digest.spec.ts` (builds prod server; ~longer than 30s) / full `cd app && npm run e2e` |

### Phase Requirements → Test Map
| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| DIGEST-01 | HK Monday 00:00 → next Monday 00:00 week window; follow-up due cutoff `<= weekEnd`; week range shown for non-empty groups; all groups get section | unit + e2e | `npx vitest run src/lib/care/__tests__/digest.test.ts -t "week"`; `npm run e2e -- e2e/weekly-digest.spec.ts` | ❌ Wave 0 (`digest.test.ts`, `weekly-digest.spec.ts`) |
| DIGEST-02 | Visible open/contacted follow-ups due/overdue, open support requests, active signals; exclusions (`done`, resolved, invalid/missing due, after weekEnd); empty state | unit + e2e | `npx vitest run src/lib/care/__tests__/digest.test.ts`; `npm run e2e -- e2e/weekly-digest.spec.ts` | ❌ Wave 0 |
| DIGEST-03 | Item content (title/status/due, support body/fallback, localized signal label), link `href="/leader/care/{groupId}"`, no redacted/anonymous details, no subject/displayName/evidenceIds | unit + e2e | `npx vitest run src/lib/care/__tests__/digest.test.ts -t "privacy"`; `npm run e2e -- e2e/weekly-digest.spec.ts` | ❌ Wave 0 |
| DIGEST-06 | Leader/pastor status changes or new items refresh `/leader` on next render (revalidation + request-time render) | e2e (+ static check of existing `revalidatePath("/leader")`) | `npm run e2e -- e2e/weekly-digest.spec.ts` | ❌ Wave 0 |

### Sampling Rate
- **Per task commit:** `cd app && npx vitest run src/lib/care/__tests__/digest.test.ts src/__tests__/messages.test.ts src/__tests__/copy.test.ts` (and `npm run typecheck` if types changed).
- **Per wave merge:** `cd app && npm test && npm run typecheck && npm run lint`.
- **Phase gate:** `cd app && npm test && npm run typecheck && npm run lint && npm run build && npm run e2e` (per AGENTS.md/SPEC).

### Wave 0 Gaps
- [ ] `app/src/lib/care/__tests__/digest.test.ts` — covers DIGEST-01/02/03 (week boundary, selection, ordering, suppression, empty, privacy).
- [ ] `app/e2e/weekly-digest.spec.ts` — covers DIGEST-01/02/03/06 in demo mode (section markup/testids, link hrefs, empty state, cross-role revalidation).
- [ ] `app/src/lib/care/digest.ts` and `app/src/components/care/weekly-action-list.tsx` are new implementation files with no test fixtures yet; reuse `app/src/lib/care/__tests__/fixtures.ts`.
- Framework install: none — Vitest and Playwright configs already include `src/**/*.test.{ts,tsx}` and `e2e/*.spec.ts`.

## Security Domain

`security_enforcement` is `true` (`security_asvs_level: 1`) in `.planning/config.json`.

### Applicable ASVS Categories

| ASVS Category | Applies | Standard Control |
|---------------|---------|-----------------|
| V2 Authentication | No | No new auth flow; `/leader` already calls `requireRole("leader", repo)` (`app/src/app/leader/page.tsx:20`), which delegates to `pageUser` → `repo.getCurrentUser()` (`guards.ts:18-24`, `page-auth.ts:5-17`) |
| V3 Session Management | No | Existing cookie session (demo `demo_user` cookie; Supabase cookies); no new session state or tokens |
| V4 Access Control | Yes | `requireRole("leader", repo)` on `/leader`; `getLeaderGroupSnapshots` skips any group with `group.leader_id !== user.id` (`service.ts:774-776`); `listGroups` filters leader rows to `leader_id === user.id` (`demo.ts:539-541`, `supabase.ts:361-366`); every item link goes to `/leader/care/[groupId]`, guarded by `requireRole` + `requireGroupAccess` (`leader/care/[groupId]/page.tsx:40-43`) |
| V5 Input Validation | Yes | Read-only server component; no new inputs or query params; React text rendering for follow-up titles/support bodies; link href is constructed only from the verified `group.id`; no raw HTML injection |
| V6 Cryptography | No | No secrets, tokens, encryption, or hashing added (`PILOT_CONSENT_VERSION`, auth, Supabase keys untouched) |
| Data protection / privacy | Yes | All evidence goes through `projectForViewer` / `visibleTimeline` (`privacy.ts:53-129`); view-model fields limited to UI-SPEC safe shape; signals expose only `code` + `level`; unshared anonymous crisis/contact rows surface only as generic localized signal labels |

### Known Threat Patterns for the stack

| Pattern | STRIDE | Standard Mitigation |
|---------|--------|---------------------|
| Redacted/anonymous crisis or contact details leak into the digest (note, name, themes, evidence IDs) | Information Disclosure | Build only from `visibleTimeline`/`projectForViewer` outputs + `analysis.signals` code/level; never render `ProjectedEvidence.displayName` (follow-up `subject`) or raw `Signal.evidenceIds`; privacy unit tests + e2e absence assertions for secret note/name strings |
| Cross-group IDOR via crafted `groupId` | Elevation of Privilege / Tampering | Groups come only from `repo.listGroups(user)` filtered by `leader_id === user.id` (`service.ts:774-776`); no `groupId` query param on `/leader`; `/leader/care/[groupId]` independently guards with `requireRole`/`requireGroupAccess` |
| Stored XSS via follow-up title or support request message | Tampering | Render values as JSX text children (React escaping `[ASSUMED]`; see Assumptions Log A1); never `dangerouslySetInnerHTML`; no `href` derived from content |
| Raw evidence or member data serialized into RSC payload / DOM | Information Disclosure | Component receives only `WeeklyDigest` safe fields (`02-UI-SPEC.md:165`); do not pass `evidence`/`ProjectedEvidence`/`signals` objects through props |
| AI influencing digest ordering/labels/reasons | Tampering | Digest selection/order is pure deterministic code over `analysis.signals`; labels are static `care.signals.*` translations; `polishAnalysis` affects only `analysis.summary` (not used by digest) |
| Logging/leaking member data in errors | Information Disclosure | No new logging; server component errors follow existing Next error handling; no raw free text logged |

## Sources

### Primary (HIGH confidence)

- Codebase files read this session (with line ranges):
  - `app/src/app/leader/page.tsx` (snapshot loop, `care-snapshot`, group card, seasons)
  - `app/src/app/leader/care/[groupId]/page.tsx` (status labels, `getFormatter` HK time, markup patterns)
  - `app/src/lib/care/service.ts` (`getLeaderGroupSnapshots`, `getLeaderGroupCare`, viewer creation)
  - `app/src/lib/care/privacy.ts` (`CareViewer`, `ProjectedEvidence`, `projectForViewer`, `visibleTimeline`, `visibleFollowUps`)
  - `app/src/lib/care/engine.ts` (thresholds, `SIGNAL_ORDER`, signals, overdue predicate, sort)
  - `app/src/lib/care/types.ts` (`FOLLOW_UP_STATUSES`, `FollowUpStatus`, `FollowUpEvidence`, `Signal`, `CareAnalysis`)
  - `app/src/lib/care/text.ts` (`signalLabelKey`, `localized`)
  - `app/src/lib/pilot/scorecard.ts` (`mondayStart`, `weekRange`)
  - `app/src/app/leader/care/actions.ts` (`revalidateGroup`), `app/src/app/pastor/care/actions.ts` (`revalidateAll`), `app/src/app/leader/actions.ts`
  - `app/src/lib/supabase/guards.ts`, `app/src/lib/page-auth.ts`
  - `app/src/lib/data/demo.ts`, `app/src/lib/data/supabase.ts`, `app/src/lib/data/types.ts`, `app/src/lib/data/index.ts`
  - `app/src/i18n/request.ts`
  - `app/messages/en.json` (lines 81-104, 466-590, 638-645), `app/messages/zh-Hant.json` (lines 81-104, 481-489, 640-647)
  - `app/src/__tests__/messages.test.ts`, `app/src/__tests__/copy.test.ts`, `app/src/components/ui/__tests__/design-system.test.tsx`
  - `app/src/lib/care/__tests__/fixtures.ts`, `privacy.test.ts`, `engine.test.ts`, `follow-up-status.test.ts`
  - `app/e2e/frontend-quality.spec.ts`, `app/e2e/follow-up-lifecycle.spec.ts`, `app/e2e/care-hub.spec.ts`
  - `app/playwright.config.ts`, `app/vitest.config.ts`, `app/package.json`
- Planning docs read this session: `.planning/phases/02-weekly-leader-action-list/02-CONTEXT.md`, `02-UI-SPEC.md`, `02-DISCUSSION-LOG.md`, `.planning/REQUIREMENTS.md`, `.planning/ROADMAP.md`, `.planning/PROJECT.md`, `.planning/SPEC.md`, `.planning/STATE.md`, `.planning/config.json`
- In-session probes (2026-12-21):
  - `tsx` probe of `mondayStart`/`weekRange` and `Intl.DateTimeFormat` (outputs quoted in Code Examples)
  - `tsx` probe of `buildDemoDb()` + `analyzeCare` for seeded groups (outputs quoted above)
  - shell probes: `node --version` → v26.13.0; `npm --version` → 12.2.1; Vitest 5.1.0; Playwright 1.65.1; Chrome present

### Secondary (MEDIUM confidence)

- Context7 `/amannn/next-intl` — `getFormatter` server API and request config `timeZone` (`https://github.com/amannn/next-intl/blob/main/packages/next-intl/src/server/react-server/getFormatter.tsx`, docs/blog pages)
- Context7 `/vercel/next.js` — Server Actions re-render + `revalidatePath` (`https://github.com/vercel/next.js/blob/canary/docs/01-app/02-guides/server-actions.mdx`, `.../incremental-static-regeneration.mdx`)

### Tertiary (LOW confidence)

- None.

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH — no new packages; versions read directly from `app/package.json`; all APIs already used in repo (external next-intl/Next semantics from Context7 carry MEDIUM per seam).
- Architecture: HIGH — insertion point, service loop, privacy viewer, week helpers, revalidation, and message/test guards all verified in current source; pure builder contract directly matches approved UI-SPEC data contract (`02-UI-SPEC.md:161-186`).
- Pitfalls: HIGH — each pitfall maps to a specific verified line in existing code/config/tests; two low-risk assumptions recorded in Assumptions Log.

**Research date:** 2026-12-21
**Valid until:** 2027-01-20 (30 days; repo patterns stable, no new dependencies)
