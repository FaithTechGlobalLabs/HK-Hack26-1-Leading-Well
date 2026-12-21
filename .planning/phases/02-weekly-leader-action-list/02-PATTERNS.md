# Phase 2: Weekly Leader Action List - Pattern Map

**Mapped:** 2026-12-21
**Files analyzed:** 8 (6 new, 2 file-pairs modified: page + 2 message catalogs)
**Analogs found:** 8 / 8

## File Classification

| New/Modified File | Role | Data Flow | Closest Analog | Match Quality |
|-------------------|------|-----------|----------------|---------------|
| `app/src/lib/care/digest.ts` (new) | utility (domain/lib, pure builder) | transform | `app/src/lib/care/engine.ts` + `app/src/lib/pilot/scorecard.ts` + `app/src/lib/care/privacy.ts` | exact (pure deterministic domain lib) |
| `app/src/lib/care/service.ts` (mod) | service | request-response (read model) | itself — `getLeaderGroupSnapshots` (`service.ts:767-782`), viewer creation in `getLeaderGroupCare` (`service.ts:711-720`) | exact |
| `app/src/components/care/weekly-action-list.tsx` (new) | component (async server component) | request-response (RSC render) | `app/src/components/care/care-brief-card.tsx` + `app/src/components/care/severity-badge.tsx` | exact |
| `app/src/app/leader/page.tsx` (mod) | page (server component) | request-response (RSC render) | itself — snapshot loop (`:31-32`), card content (`:93-118`) | exact |
| `app/messages/en.json` (mod) | config (i18n catalog) | static data | existing `leader` namespace (`en.json:81-104`) + `care.signals` (`en.json:481-489`) | exact |
| `app/messages/zh-Hant.json` (mod) | config (i18n catalog) | static data | existing `leader` namespace (`zh-Hant.json:81-104`) | exact |
| `app/src/lib/care/__tests__/digest.test.ts` (new) | test (unit) | transform | `app/src/lib/care/__tests__/privacy.test.ts` + `app/src/lib/care/__tests__/fixtures.ts` + `app/src/lib/pilot/__tests__/scorecard.test.ts` | exact |
| `app/e2e/weekly-digest.spec.ts` (new) | test (e2e) | request-response | `app/e2e/follow-up-lifecycle.spec.ts` | exact |

**Deliberately unchanged (do not touch in this phase):** `app/src/lib/care/privacy.ts`, `engine.ts`, `types.ts`, `text.ts`, repos (`app/src/lib/data/*`, `app/src/lib/care/repo.ts`), migrations, `package.json`, `app/src/app/leader/care/actions.ts` (`revalidateGroup` already revalidates `/leader`), `app/src/app/pastor/care/actions.ts` (`revalidateAll` already revalidates `/leader`).

All analog paths above are git-tracked (`git ls-files` verified).

---

## Pattern Assignments

### `app/src/lib/care/digest.ts` (utility, transform)

**Analogs:** `app/src/lib/care/engine.ts`, `app/src/lib/care/privacy.ts`, `app/src/lib/pilot/scorecard.ts`

**Imports / module shape** (`app/src/lib/care/engine.ts:1-12`):
```typescript
import { buildCareSummary } from "./text";
import type {
  AttendanceEvidence,
  CareAnalysis,
  CheckinEvidence,
  Evidence,
  PulseAnswers,
  PulseWeek,
  Severity,
  Signal,
  SuggestionCode,
} from "./types";
```
- Relative imports within the domain folder (`./privacy`, `./types`, `../pilot/scorecard`); no `@/` inside `app/src/lib`.
- Named exports only, no default export, no React/no `next/*` imports (pure layer rule in AGENTS.md).

**Privacy input** (`app/src/lib/care/privacy.ts:3-13,116-121`):
```typescript
export type CareViewer =
  | { role: "leader"; userId: string; groupId: string }
  | { role: "pastor"; userId: string; groupId: string }
  | { role: "member"; groupId: string };

export interface ProjectedEvidence {
  evidence: Evidence;
  displayName: string | null;
  body: string | null;
  redacted: boolean;
}

export function visibleTimeline(viewer: CareViewer, all: readonly Evidence[]): ProjectedEvidence[] {
  return all
    .map((e) => projectForViewer(viewer, e))
    .filter((p): p is ProjectedEvidence => p !== null)
    .sort((a, b) => b.evidence.occurredAt.localeCompare(a.evidence.occurredAt));
}
```
- Follow-ups in projection: `displayName` is the raw `subject` (`privacy.ts:85-86` `return full(e, e.subject, null)`); **never** copy `displayName` — read `e.title`, `e.status`, `e.dueAt` from `p.evidence`.
- Support requests: `p.body` is the projected message (`privacy.ts:83-84`); map to `body: p.body?.trim() || null`; never `leaderName`/`leaderId`.

**HK Monday week helper** (`app/src/lib/pilot/scorecard.ts:25-35`):
```typescript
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
- Reuse as-is; no date library, no new date math.

**Signal ordering / overdue predicate** (`app/src/lib/care/engine.ts:36-45,183-188,203`):
```typescript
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
// overdue predicate:
const overdue = evidence.filter(
  (e) =>
    e.kind === "follow_up" &&
    (e.status === "open" || e.status === "contacted") &&
    Date.parse(e.dueAt) < nowMs,
);
// sort:
signals.sort((a, b) => LEVEL_RANK[b.level] - LEVEL_RANK[a.level] || SIGNAL_ORDER[a.code] - SIGNAL_ORDER[b.code]);
```
- Preserve the engine's `analysis.signals` order; only filter (`overdue_follow_ups` when any listed follow-up has `Date.parse(dueAt) < nowMs`) and dedupe by `code` (first occurrence wins — `attendance_drop` can repeat per `eventKind`, `engine.ts:138-181`). Do not re-sort.
- Output item union is safe-only per UI-SPEC: `{ kind: "follow_up", id, title, status, dueAt }`, `{ kind: "support_request", id, body, occurredAt }`, `{ kind: "signal", code, level }`; never carry `evidenceIds`, counts, `oldestDays`, `displayName`, `subject`.

**Type unions** (`app/src/lib/care/types.ts:8-9,159-185`):
```typescript
export const FOLLOW_UP_STATUSES = ["open", "contacted", "done"] as const;
export type FollowUpStatus = (typeof FOLLOW_UP_STATUSES)[number];
...
export type SignalLevel = Exclude<Severity, "ok">;
```
- Follow-up item status is `Extract<FollowUpStatus, "open" | "contacted">`.
- Sort tie-breaks: follow-ups `Date.parse(dueAt)` asc → `title.localeCompare` → `id`; support requests `occurredAt` asc → `id` (`02-UI-SPEC.md:171-173`).

---

### `app/src/lib/care/service.ts` (service, request-response read model)

**Analog:** itself — current `getLeaderGroupSnapshots` (`service.ts:767-782`) and `getLeaderGroupCare` viewer creation (`service.ts:711-720`).

**Existing code to extend** (`service.ts:767-782`):
```typescript
export async function getLeaderGroupSnapshots(
  user: AppUser,
  repo: Repo = getRepo(),
): Promise<{ groupId: string; analysis: CareAnalysis }[]> {
  if (!repo.care) return [];
  const care = repo.care;
  const groups = await repo.listGroups(user);
  const out: { groupId: string; analysis: CareAnalysis }[] = [];
  for (const group of groups) {
    if (group.leader_id !== user.id) continue;
    const evidence = await care.listGroupEvidence(group.id);
    const analysis = await polishAnalysis(analyzeCare(evidence, { now: nowIso(), scope: "leader" }));
    out.push({ groupId: group.id, analysis });
  }
  return out;
}
```

**Viewer + polish pattern** (`service.ts:711-720`, `service.ts:125`, `service.ts:256-262`):
```typescript
export async function getLeaderGroupCare(user: AppUser, groupId: string, repo: Repo = getRepo()): Promise<LeaderCareData> {
  const care = requireCareRepo(repo);
  const group = await repo.getGroup(groupId);
  if (!group || group.leader_id !== user.id) throw new AccessError("Group not found");
  const evidence = await care.listGroupEvidence(group.id);
  const now = nowIso();
  const analysis = await polishAnalysis(analyzeCare(evidence, { now, scope: "leader" }));
  const viewer: CareViewer = { role: "leader", userId: user.id, groupId: group.id };
  const timeline = visibleTimeline(viewer, evidence);
  ...
}
// helpers:
const nowIso = () => new Date().toISOString();
async function polishAnalysis(analysis: CareAnalysis): Promise<CareAnalysis> {
  const summary = await polishCareSummary(
    { severity: analysis.severity, signals: analysis.signals.map((s) => s.code), summary: analysis.summary },
    analysis.summary,
  );
  return { ...analysis, summary };
}
```

**Change:** capture `const now = nowIso()` once per group, pass the same `now` to `analyzeCare`, `polishAnalysis` result, and `buildWeeklyDigest({ viewer, evidence, analysis, now })`; return `{ groupId, analysis, digest }`. `/leader` is the sole caller (`leader/page.tsx:31`). Imports to add: `buildWeeklyDigest` from `./digest`, `CareViewer` is already imported (`service.ts:12`).

**Error handling:** service returns `[]` when `!repo.care` (existing); no new throws; skips `group.leader_id !== user.id` (existing ownership guard, `service.ts:776`).

---

### `app/src/components/care/weekly-action-list.tsx` (component, RSC render)

**Analogs:** `app/src/components/care/care-brief-card.tsx` (async server component with translations + signal labels), `app/src/components/care/severity-badge.tsx` (minimal async server component), `app/src/app/leader/care/[groupId]/page.tsx:52-59,343-352` (formatter + status label + middle dot meta).

**Imports / async server component** (`care-brief-card.tsx:1-17`, `severity-badge.tsx:1-12`):
```tsx
import { getLocale, getTranslations } from "next-intl/server";
import { SeverityBadge } from "@/components/care/severity-badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { localized } from "@/lib/care/text";
import type { CareAnalysis } from "@/lib/care/types";
import { tagLabel } from "@/lib/taxonomy";

export async function CareBriefCard({ analysis, title, compact }: { ... }) {
  const t = await getTranslations("care");
  ...
}
```
```tsx
export async function SeverityBadge({ severity, className }: { severity: Severity; className?: string }) {
  const t = await getTranslations("care");
  return (...);
}
```
- No `"use client"`; server component only. Props `{ groupId: string; digest: WeeklyDigest }`; import `Link` from `next/link`; import `getFormatter`/`getTranslations` from `next-intl/server`.

**Formatter + status label** (`app/src/app/leader/care/[groupId]/page.tsx:4,53-59,343-352`):
```tsx
import { getLocale, getFormatter, getTranslations } from "next-intl/server";
...
const format = await getFormatter();
const statusLabel = (status: FollowUpStatus) => {
  if (status === "done") return t("done");
  if (status === "contacted") return t("contacted");
  return t("open");
};
...
<span className="font-medium text-foreground">{statusLabel(entry.status)}</span>
{" · "}
{format.dateTime(new Date(entry.at), { dateStyle: "medium", timeStyle: "short" })}
```
- For the digest: `const t = await getTranslations("leader"); const tHub = await getTranslations("leaderHub"); const tCare = await getTranslations("care"); const format = await getFormatter();`
- Status label literal calls: `status === "contacted" ? tHub("contacted") : tHub("open")` (keeps keys visible to `messages.test.ts`, `messages.test.ts:26-45`).
- Signal label: `tCare(\`signals.${item.code}\`)` (existing keys `en.json:481-489`).
- Week range: `format.dateTime(new Date(digest.weekStart), { dateStyle: "medium" })` and `format.dateTime(new Date(Date.parse(digest.weekEnd) - 1), { dateStyle: "medium" })`, then `t("weeklyRange", { start, end })`; timezone comes from `app/src/i18n/request.ts:5-12` (`timeZone: "Asia/Hong_Kong"`). Never `.slice(0, 10)`.

**Crisis label emphasis** (`care-brief-card.tsx:47-51`):
```tsx
{analysis.signals.map((s) => (
  <li key={s.code} className={s.level === "crisis" ? "font-medium text-destructive" : undefined}>
    {t(`signals.${s.code}`)}
  </li>
))}
```
- Signal item primary line: `item.level === "crisis" ? "text-destructive" : undefined` (not `font-medium` since primary already has it).

**Approved markup contract** (`02-UI-SPEC.md:149-159, 213-219`):
- `<section data-testid={`weekly-digest-${groupId}`} aria-labelledby={`weekly-heading-${groupId}`} className="flex flex-col gap-2">` — no border/background/badge/icon.
- Heading `<h3 id={...} className="text-body font-medium">{t("weeklyTitle")}</h3>`; range `<p data-testid={`weekly-range-${groupId}`} className="text-compact text-muted-foreground">` only when items exist.
- Empty: `<p data-testid={`weekly-empty-${groupId}`} className="text-body text-muted-foreground">{t("weeklyEmpty")}</p>`.
- List: `<ul data-testid={`weekly-list-${groupId}`} className="flex flex-col gap-2">`; each `<li className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1" data-testid={...}>` with content block `flex min-w-0 flex-1 flex-col gap-1`, primary `text-body font-medium break-words`, meta `text-compact text-muted-foreground` (follow-up meta: `<span className="font-medium text-foreground">{statusLabel}</span> · {t("weeklyDue", { date })}`; support meta: `{tCare("kinds.support_request")} · {date}`), and link:
```tsx
<Link href={`/leader/care/${groupId}`} className="inline-flex min-h-6 items-center text-body font-medium text-primary underline underline-offset-4">
  {t("weeklyOpen")}
</Link>
```
- Item testids: `weekly-item-follow-up-${item.id}`, `weekly-item-support-${item.id}`, `weekly-item-signal-${item.code}`. Support primary: `item.body ?? tCare("kinds.support_request")` (body is already trimmed/`null` from builder).
- No `text-xs`, no `uppercase`, no `border`, no `Badge`, no icons.

---

### `app/src/app/leader/page.tsx` (page, RSC render)

**Analog:** itself — snapshot loop (`:31-32`), group card (`:65-68`), `CardContent` (`:93-118`), existing inline link (`:128`).

**Current snapshot wiring** (`leader/page.tsx:30-32`):
```tsx
const groups = await repo.listGroups(user);
const snapshots = repo.care ? await getLeaderGroupSnapshots(user, repo) : [];
const snapshotByGroup = new Map(snapshots.map((s) => [s.groupId, s.analysis]));
```

**Insertion point** (`leader/page.tsx:93-119`):
```tsx
<CardContent className="flex flex-col gap-4">
  {snapshot && (
    <div className="flex flex-col gap-2 rounded-lg bg-muted/40 p-3" data-testid="care-snapshot">
      ...
    </div>
  )}
  {seasons.length === 0 ? (
    <p className="text-body text-muted-foreground">{t("noSeasons")}</p>
  ) : (
```

**Existing inline link pattern** (`leader/page.tsx:128`):
```tsx
<Link className="inline-flex min-h-6 items-center text-body font-medium text-primary underline underline-offset-4" href={`/leader/seasons/${s.id}`}>
```

**Change:** build a map of full snapshots (e.g. `const snapshotByGroup = new Map(snapshots.map((s) => [s.groupId, s]))`); inside `data.map`, render `<WeeklyActionList groupId={group.id} digest={snapshot.digest} />` between the `{snapshot && (...)}` block and `{seasons.length === 0 ? ...}`, guarded on `snapshot`/`digest` existing (same condition as snapshot; no section when `repo.care` absent). Import `WeeklyActionList` from `@/components/care/weekly-action-list`. Preserve `data-testid="group-card"`, `"care-snapshot"`, `"open-care-hub"`, `"severity-badge"`.

**Error handling:** none added; page already returns `ConsentGate` before data (`:21-22`) and renders `care.unavailableShort` when `!repo.care` (`:63`).

---

### `app/messages/en.json` + `app/messages/zh-Hant.json` (config, i18n catalogs)

**Analog:** existing `leader` namespace (`en.json:81-104`, `zh-Hant.json:81-104`), `care.signals` (`en.json:481-489`), `leaderHub` (`en.json:602-...`; `open` at `:641`, `contacted` at `:644`), `care.kinds.support_request`.

**Add exactly the 5 keys from `02-UI-SPEC.md:121-127`** to the `leader` object in both files (English mirrored in `zh-Hant` per QUAL-01):
```json
"weeklyTitle": "This week",
"weeklyRange": "{start} to {end}",
"weeklyEmpty": "No actions this week.",
"weeklyDue": "Due {date}",
"weeklyOpen": "Open group care"
```
- Do not modify existing `leaderHub.open`/`leaderHub.contacted` (zh-Hant keeps `"open": "待處理"`, `"contacted": "Contacted"`).
- Trailing-comma-free JSON, 2-space indent, keys placed inside `"leader": { ... }` (e.g. after `"createGroup"`).
- Guards: `app/src/__tests__/messages.test.ts:51-61` (identical key trees + every literal translator key defined) and `app/src/__tests__/copy.test.ts:25-49` (no em dashes, spaced en dashes, filler words). `{start} to {end}` and `Due {date}` are safe.
- `care.signals.*` keys already exist (7 codes) and are reused via `tCare(\`signals.${item.code}\`)`; no new signal keys.

---

### `app/src/lib/care/__tests__/digest.test.ts` (test, unit)

**Analogs:** `app/src/lib/care/__tests__/privacy.test.ts`, `app/src/lib/care/__tests__/fixtures.ts`, `app/src/lib/pilot/__tests__/scorecard.test.ts`.

**Test file structure** (`privacy.test.ts:1-9`):
```typescript
import { describe, expect, it } from "vitest";
import { analyzeCare } from "../engine";
import { projectForViewer, visibleTimeline, type CareViewer } from "../privacy";
import { NOW, attendance, careNote, checkin, event, followUp, leaderCheckin, prayer, supportRequest } from "./fixtures";

const leader: CareViewer = { role: "leader", userId: "user-leader", groupId: "group-demo" };
const otherLeader: CareViewer = { role: "leader", userId: "user-other", groupId: "group-other" };
...
```

**Fixture builders** (`fixtures.ts:16-21,123-135,156-182`):
```typescript
export const NOW = "2026-12-18T12:00:00.000Z";
export const DAY = 86_400_000;
export function daysAgo(days: number): string {
  return new Date(Date.parse(NOW) - days * DAY).toISOString();
}
export function supportRequest(id: string, days: number, status: "open" | "resolved" = "open"): SupportRequestEvidence { ... }
export function followUp(id: string, days: number, opts: { status?: FollowUpStatus; dueDaysAgo?: number; ... } = {}): FollowUpEvidence { ... }
```
- Use `NOW` / `daysAgo` / `followUp(...)` / `supportRequest(...)` / `checkin(...)` with fixed timestamps; never read the real clock. Where custom `dueAt` values are needed (exact `weekEnd`, `weekEnd + 1ms`, blank/invalid), spread `{ ...followUp(...), dueAt: "..." }`.
- Build inputs through the real `visibleTimeline(leader, evidence)` (or call `buildWeeklyDigest` with `viewer`/`evidence`/`analysis`/`now`); run `analyzeCare(evidence, { now: NOW, scope: "leader" })` when testing signal suppression/dedupe.
- Privacy test pattern (`privacy.test.ts:30-46`): assert `JSON.stringify(digest)` excludes secret note/name/themes and `evidenceIds`/`subject`/`leaderName`; assert only `{kind, code, level}` for signal items.
- Week boundary cases: `weekRange` returns `{weekStart, weekEnd}` with HK Monday 00:00 → next Monday 00:00 UTC instants (e.g. `2026-12-20T16:00:00.000Z` → `2026-12-27T16:00:00.000Z`); `dueAt == weekEnd` included, `weekEnd + 1ms` excluded. `scorecard.test.ts:1-30` shows fixed-`T` time helpers if an anchor-based test is preferred.

---

### `app/e2e/weekly-digest.spec.ts` (test, e2e)

**Analog:** `app/e2e/follow-up-lifecycle.spec.ts`.

**Demo login + consent bootstrap** (`follow-up-lifecycle.spec.ts:1-15`):
```typescript
import { expect, test } from "@playwright/test";

test("...", async ({ page, context }) => {
  await context.addCookies([{ name: "locale", value: "en", url: "http://localhost" }]);
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/");
  await page.getByTestId("demo-leader").click();
  await page.waitForURL(/\/leader$/);
  if (await page.getByTestId("consent-accept").count()) {
    await page.getByTestId("consent-accept").click();
    await page.getByTestId("consent-gate").waitFor({ state: "detached" });
  }

  await page.goto("/leader/care/group-demo");
  await expect(page.getByTestId("care-brief")).toBeVisible();
```

**Selectors / assertions pattern** (`follow-up-lifecycle.spec.ts:17-34`):
- Unique titles with `Date.now()` (`const title = \`e2e digest follow-up ${Date.now()}\`;`); locate rows by `data-testid` scoped to title, never exact counts on shared groups.
- Follow-up form on `/leader/care/group-demo`: `page.getByTestId("leader-follow-up-form")`, inputs `title`, `due_at`, `share_with_pastor`, button `"Add"`; status buttons `follow-up-mark-contacted-${id}`, `follow-up-mark-done-${id}`, `follow-up-reopen-${id}`.
- After mutation, `await page.goto("/leader")` / `page.reload()` to force fresh render (DIGEST-06). Assert `weekly-digest-${groupId}`, `weekly-list-${groupId}`, `weekly-item-follow-up-${id}`, `weekly-item-support-${id}`, `weekly-item-signal-${code}`, `weekly-range-${groupId}`, `weekly-empty-${groupId}`; link via `getByRole("link")` inside item with `href="/leader/care/group-demo"`.
- Avoid absolute seed dates / exact counts (Pitfall 9): use far-past or far-future `due_at` or create an isolated group for ordering/empty-state assertions.
- Calm-surface guard (`e2e/frontend-quality.spec.ts:112-115`): no bordered element inside `group-card`, visible text ≥ 13px — keep digest markup border-free and `text-compact`+.

---

## Shared Patterns

### Privacy projection (evidence visibility)
**Source:** `app/src/lib/care/privacy.ts:53-129` (`projectForViewer`, `visibleTimeline`, `visibleFollowUps`)
**Apply to:** `digest.ts` (build input via `visibleTimeline`), `service.ts` (construct `viewer = { role: "leader", userId: user.id, groupId }`), never `leader/page.tsx` or `weekly-action-list.tsx`.
```typescript
const viewer: CareViewer = { role: "leader", userId: user.id, groupId: group.id };
const projected = visibleTimeline(viewer, evidence);
```
- Only safe fields leave `digest.ts`: follow-up `{ id, title, status, dueAt }` (never `subject`/`displayName`), support `{ id, body, occurredAt }` (never `leaderName`/`leaderId`), signal `{ code, level }` (never `evidenceIds`/counts/`eventKind`).

### i18n server translations + HK date formatting
**Source:** `app/src/app/leader/care/[groupId]/page.tsx:4,53-59,351`; `app/src/i18n/request.ts:5-12`
**Apply to:** `weekly-action-list.tsx`, both message catalogs, any page text.
- `const t = await getTranslations("leader")`, `tHub`, `tCare`; literal or template-literal calls only (`t("weeklyTitle")`, `tHub("open")`, `tCare(\`signals.${code}\`)`).
- `const format = await getFormatter(); format.dateTime(new Date(iso), { dateStyle: "medium" })` — request timezone is `Asia/Hong_Kong`.
- Every new key exists in both `en.json` and `zh-Hant.json` (`messages.test.ts:51-54`).

### Deterministic analysis (no AI, no new thresholds)
**Source:** `app/src/lib/care/engine.ts:65-203`; `app/src/lib/care/service.ts:256-262`
**Apply to:** `service.ts` snapshot loop and `digest.ts` signal selection.
- `analyzeCare(evidence, { now, scope: "leader" })` owns severity/signals/summary; `polishAnalysis` may only change summary text.
- Digest consumes `analysis.signals` as-is (order preserved), filters/dedupes only.

### Server action revalidation (already wired)
**Source:** `app/src/app/leader/care/actions.ts:20-26` (`revalidateGroup` calls `revalidatePath("/leader")`); `app/src/app/pastor/care/actions.ts:26-35` (`revalidateAll` calls `revalidatePath("/leader")`)
**Apply to:** Freshness of `/leader` (DIGEST-06) — no code change; e2e only.
```typescript
function revalidateGroup(groupId: string) {
  revalidatePath(`/leader/care/${groupId}`);
  revalidatePath("/leader");
  ...
}
```

### Copy hygiene & design-system constraints
**Source:** `app/src/__tests__/copy.test.ts:25-37`; `app/src/components/ui/__tests__/design-system.test.tsx` (no `text-xs`/`uppercase` in primitives); `02-UI-SPEC.md:89-90,141-159`
**Apply to:** all new TSX and message strings.
- No em dash, no spaced en dash, no filler words (`seamless`, `unlock`, `leverage`, ...); existing ` · ` middle dot separator.
- Type-scale utilities only: `text-body` (14px), `text-compact` (13px); no border/background/badge/icon on the digest.

### Test conventions
**Source:** `app/vitest.config.ts`; `app/playwright.config.ts`; `fixtures.ts`
**Apply to:** `digest.test.ts` (Vitest node env, `@` alias, fixed `NOW`) and `weekly-digest.spec.ts` (Playwright, `MOCK_AI=1`, throwaway `DEMO_DATA_FILE`, port 3100).
- Unit tests are pure and clock-free; e2e logs in via `demo-leader` button + handles `consent-accept`, uses unique titles and testids.

---

## No Analog Found

None. Every file maps to an existing tracked analog.

## Metadata

**Analog search scope:** `app/src/lib/care`, `app/src/lib/pilot`, `app/src/components/care`, `app/src/app/leader`, `app/messages`, `app/e2e`, `app/src/__tests__`
**Files scanned:** 25+
**Pattern extraction date:** 2026-12-21
