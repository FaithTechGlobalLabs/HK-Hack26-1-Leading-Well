# Phase 1: Follow-up Status Lifecycle - Pattern Map

**Mapped:** 2026-12-20
**Files analyzed:** 26 (3 new, 21 modified, 2 optional doc syncs)
**Analogs found:** 26 / 26 (all new files have a role/data-flow analog; the migration is a draft with a human approval gate)

**Approved UI contract (follow verbatim):** `.planning/phases/01-follow-up-status-lifecycle/01-UI-SPEC.md` (markup, classes, labels, button order, actor fallback, `data-testid`s). This map points to the code to copy from; it does not override the UI-SPEC.

## File Classification

| New/Modified File | Role | Data Flow | Closest Analog | Match Quality |
|-------------------|------|-----------|----------------|---------------|
| `app/src/lib/care/types.ts` (modify) | model | CRUD | itself (`FollowUpStatus`, `FollowUpEvidence`) | exact (in-place) |
| `app/src/lib/care/repo.ts` (modify) | repository contract | CRUD | itself (`CareRepo.updateFollowUp`) | exact (in-place) |
| `app/src/lib/care/service.ts` (modify) | service | request-response | itself (`setFollowUpStatus`, `createFollowUp`, `getHubPageData`) | exact (in-place) |
| `app/src/lib/care/engine.ts` (modify) | utility (deterministic engine) | batch | itself (overdue filter, `openFollowUps`) | exact (in-place) |
| `app/src/lib/care/connectors.ts` (modify) | connector/parser | transform | itself (`parseFollowUps`) | exact (in-place) |
| `app/src/lib/data/demo.ts` (modify) | repository | CRUD | itself (`DemoRepo.updateFollowUp`, seed `followUp`) | exact (in-place) |
| `app/src/lib/data/supabase.ts` (modify) | repository | CRUD | itself (`toEvidence`, `mutatePayload`, `updateFollowUp`) | exact (in-place) |
| `app/src/app/leader/care/actions.ts` (modify) | server action | request-response | itself (`setFollowUpStatusAction`, `setFollowUpStatusStateAction`) | exact (in-place) |
| `app/src/app/pastor/care/actions.ts` (modify) | server action | request-response | itself (`setHubFollowUpStatusAction`, `resolveSupportRequestAction` group revalidate) | exact (in-place) |
| `app/src/app/leader/care/[groupId]/page.tsx` (modify) | page (server component) | CRUD read/render | itself (`leader-care-timeline` rows) | exact (in-place) |
| `app/src/app/pastor/care/[groupId]/page.tsx` (modify) | page (server component) | CRUD read/render | itself (follow-ups card + read-only `pastor-timeline`) | exact (in-place) |
| `app/src/app/pastor/hub/page.tsx` (modify) | page (server component) | CRUD read/render | itself (`hub-timeline` rows) | exact (in-place) |
| `app/messages/en.json` (modify) | config (i18n catalog) | transform | existing `leaderHub` / `pastorCare` / `hub` keys | exact |
| `app/messages/zh-Hant.json` (modify) | config (i18n catalog) | transform | same keys in `en.json` (mirror English per QUAL-01) | exact |
| `app/src/lib/pilot/preflight.ts` (modify) | config (migration ledger) | batch | itself (`REQUIRED_MIGRATIONS`) | exact (in-place) |
| `app/src/lib/care/__tests__/fixtures.ts` (modify) | test fixture | CRUD | itself (`followUp` builder) | exact (in-place) |
| `app/src/lib/care/__tests__/engine.test.ts` (modify) | test | batch | itself (`overdue follow-ups` case) | exact (in-place) |
| `app/src/lib/care/__tests__/connectors.test.ts` (modify) | test | transform | itself (`validates follow-up status`) | exact (in-place) |
| `app/src/lib/care/__tests__/supabase-repo-parity.test.ts` (modify) | test | CRUD | itself (`mockClient`, `normalize`, parity cases) | exact (in-place) |
| `app/src/lib/care/__tests__/follow-up-status.test.ts` (new) | test | request-response | `app/src/lib/care/__tests__/privacy.test.ts` + parity test `beforeAll`/`DemoRepo` setup | role-match |
| `app/supabase/migrations/20261220000000_care_hub_contacted_status.sql` (new, **approval-gated draft**) | migration | schema DDL | `app/supabase/migrations/20261218010000_care_hub.sql:28` (inline check) + `20261218030000_harden_rls.sql` (`drop ... if exists`) | role-match |
| `app/supabase/tests/care_hub.sql` (modify, optional) | test (SQL assertions) | schema check | existing `do $$ ... assert` blocks | role-match |
| `app/e2e/follow-up-lifecycle.spec.ts` (new) | test (Playwright e2e) | request-response | `app/e2e/care-hub.spec.ts` | exact |
| `app/e2e/care-hub-hosted.spec.ts` (modify) | test (Playwright hosted ledger) | batch | itself (`REQUIRED_MIGRATIONS`, ledger test) | exact (in-place) |
| `app/docs/pilot/staging-verification.md` (modify, optional doc sync) | config (docs) | - | itself (migration ledger text) | exact (in-place) |
| `app/docs/pilot/onboarding.md` (modify, optional doc sync) | config (docs) | - | itself (migration apply step) | exact (in-place) |

---

## Step-0 Contracts (read before editing any file)

### C1. Single enum source (`FOLLOW_UP_STATUSES`)

`app/src/lib/care/types.ts:8` today:

```ts
export type FollowUpStatus = "open" | "done";
```

Derive `FOLLOW_UP_STATUSES = ["open", "contacted", "done"] as const` and `export type FollowUpStatus = (typeof FOLLOW_UP_STATUSES)[number]`. Reuse the tuple in Zod (`z.enum(FOLLOW_UP_STATUSES)` in `service.ts`) and CSV parsing (`FOLLOW_UP_STATUSES.includes(...)` in `connectors.ts`). Do not hand-code `"open" | "contacted" | "done"` in actions or pages.

### C2. `FollowUpEvidence` new required fields (`app/src/lib/care/types.ts:106-114`)

```ts
export interface FollowUpEvidence extends EvidenceBase, GroupScoped {
  kind: "follow_up";
  title: string;
  subject: string | null;
  dueAt: string;
  status: FollowUpStatus;
  completedAt: string | null;
  shareWithPastor: boolean;
}
```

Add `contactedAt: string | null;` and `statusHistory: FollowUpStatusChange[];` (required on the stored domain type). Add:

```ts
export interface FollowUpStatusChange {
  status: FollowUpStatus;
  byId: string;
  byName: string | null;
  byRole?: "leader" | "pastor"; // optional for legacy entries; service always writes it
  at: string;
}
```

`NewEvidence = DistributiveOmit<Evidence, "id" | "createdAt">` (`types.ts:125-126`) means every `NewEvidence` constructor must gain these fields: `service.ts#createFollowUp`, `connectors.ts#parseFollowUps`, `demo.ts` seed helper, `fixtures.ts#followUp`.

### C3. `CareRepo.updateFollowUp` object contract (`app/src/lib/care/repo.ts:16`)

Today:

```ts
updateFollowUp(id: string, status: FollowUpStatus, completedAt: string | null): Promise<void>;
```

Change to an object payload (grep confirmed only `service.ts:514` calls it; `demo.ts:745` and `supabase.ts:261` implement it):

```ts
export interface FollowUpStatusUpdate {
  status: FollowUpStatus;
  contactedAt: string | null;
  completedAt: string | null;
  statusHistory: FollowUpStatusChange[];
}
updateFollowUp(id: string, update: FollowUpStatusUpdate): Promise<void>;
```

### C4. Transition table (owned by `setFollowUpStatus` only)

- Allowed: `open → contacted`, `open → done`, `contacted → done`, `contacted → open`, `done → open`. Everything else rejected (including same-status no-ops and unknown strings).
- Timestamps (D-03): `contacted` sets `contactedAt = at`; `done` sets `completedAt = at` (preserve `contactedAt` from `contacted`, keep `contactedAt: null` after `open → done`); `open` (reopen) clears **both** `contactedAt` and `completedAt` to `null`.
- Trail append, oldest first: `[...(item.statusHistory ?? []), { status: next, byId: user.id, byName: user.display_name?.trim() || null, byRole: user.role, at }]`. Never rewrite/truncate prior entries. Never accept actor/timestamp fields from a client payload.
- Follow-up creation is not a trail entry: `createFollowUp` writes `contactedAt: null`, `statusHistory: []`.
- Return `{ groupId: string }` so the pastor action can revalidate the actual group routes.

### C5. Actor email leak trap

`app/src/lib/care/service.ts:123-127`:

```ts
const nowIso = () => new Date().toISOString();

function displayNameOf(user: AppUser): string {
  return user.display_name ?? user.email ?? "";
}
```

`displayNameOf` falls back to `user.email`. **Do not use it for `byName`.** Capture `user.display_name?.trim() || null`; never persist/render `user.email` or raw `user.id` in the trail. Role fallback labels live in `messages/*.json` (`care.staffRole.leader` / `care.staffRole.pastor`).

### C6. Access rules (`app/src/lib/care/service.ts:498-515` current)

```ts
export async function setFollowUpStatus(
  followUpId: string,
  status: "open" | "done",
  user: AppUser,
  repo: Repo = getRepo(),
): Promise<void> {
  const care = requireCareRepo(repo);
  const evidence = await care.listChurchEvidence(user.church_id);
  const item = evidence.find((e): e is FollowUpEvidence => e.kind === "follow_up" && e.id === followUpId);
  if (!item) throw new AccessError("Follow-up not found");
  if (user.role === "pastor") {
    if (item.churchId !== user.church_id || !item.shareWithPastor) throw new AccessError("Follow-up not found");
  } else {
    const group = await repo.getGroup(item.groupId);
    if (!group || group.leader_id !== user.id) throw new AccessError("Follow-up not found");
  }
  await care.updateFollowUp(followUpId, status, status === "done" ? nowIso() : null);
}
```

Required changes (FOLLOW-08): Zod-validate `status` against `FOLLOW_UP_STATUSES` first (`z.enum(...)`); keep the `listChurchEvidence` lookup and `AccessError("Follow-up not found")`; make the leader branch explicit `else if (user.role === "leader")` and reject any other role with `AccessError("Follow-up not found")`; validate the transition **after** access checks so unauthorized callers do not learn existence/state. `AppUser` is `{ id, email, role, church_id, display_name, locale }` (`app/src/lib/data/types.ts:12-19`).

Existing helper patterns for role checks: `ownedGroup` / `accessibleGroup` / `requirePastor` at `app/src/lib/care/service.ts:213-232`.

---

## Pattern Assignments

### `app/src/lib/care/types.ts` (model, CRUD)

**Analog:** itself. Extend in place as in C1-C2. Keep `Evidence` discriminated union and `NewEvidence` derivation intact. No other file defines a competing `FollowUpStatus`; all references were verified in `repo.ts`, `service.ts`, `engine.ts`, `connectors.ts`, `data/demo.ts`, `data/supabase.ts`, `leader/care/actions.ts`, `pastor/care/actions.ts`, `fixtures.ts`.

### `app/src/lib/care/repo.ts` (repository contract, CRUD)

**Analog:** itself, lines 1-22. Import `FollowUpStatusChange` alongside `FollowUpStatus` and export `FollowUpStatusUpdate`; change `updateFollowUp(id, update)` per C3. Do not change other `CareRepo` methods (`updatePrayerStatus`, `resolveSupportRequest`, etc.).

### `app/src/lib/care/service.ts` (service, request-response)

**Analog:** itself.

**Creation pattern to extend** (`createFollowUp`, lines 465-496):

```ts
const item: NewEvidence = {
  kind: "follow_up",
  dedupeKey: `follow_up:${id}`,
  churchId: group.church_id,
  groupId: group.id,
  occurredAt: nowIso(),
  source: { kind: "native", channel: "follow_up" },
  title: scrubPII(input.title).text,
  subject: input.subject.trim() || null,
  dueAt,
  status: "open",
  completedAt: null,
  shareWithPastor: role === "pastor" ? true : input.shareWithPastor,
};
```

Add `contactedAt: null, statusHistory: []`. Keep `scrubPII` on title and `ownedGroup`/`accessibleGroup` role split unchanged.

**Transition implementation** (RESEARCH.md Code Examples lines 414-458 is the grounded reference): Zod-parse status, access-check per C6, check `ALLOWED_NEXT`, compute timestamps, append trail, call `care.updateFollowUp(followUpId, { status: next, contactedAt, completedAt, statusHistory })`, return `{ groupId: item.groupId }`.

**Hub tile stat** (`getHubPageData`, line 839):

```ts
openFollowUps: evidence.filter((e) => e.kind === "follow_up" && e.status === "open").length,
```

Recommended (FOLLOW-06 consistency, RESEARCH Open Question 2): include `contacted` (`e.status === "open" || e.status === "contacted"`). Do not touch the rest of `getHubPageData` (lines 817-843), including its manual `projectForViewer` timeline build.

**Read models:** `getLeaderGroupCare` lines 679-733 and `getPastorGroupCare` lines 789-815 already return `timeline` and `followUps` as `ProjectedEvidence[]`; `projectForViewer`/`full()` in `privacy.ts` pass the evidence object through by reference, so `contactedAt`/`statusHistory` reach pages without editing `privacy.ts`. Do not filter privacy in pages/components.

**Zod boundary pattern** (existing examples lines 135-192): define schemas at module top; `safeParse` at function entry; return `{ ok: false, error: "invalid" }` for service result APIs, throw `AccessError` for access/transition failures as above. `nowIso` (line 123) stays the only timestamp source.

### `app/src/lib/care/engine.ts` (utility, batch)

**Analog:** itself. Two predicates only:

```ts
// lines 183-185 (overdue)
const overdue = evidence.filter(
  (e) => e.kind === "follow_up" && e.status === "open" && Date.parse(e.dueAt) < nowMs,
);
// line 219 (open count)
const openFollowUps = evidence.filter((e) => e.kind === "follow_up" && e.status === "open").length;
```

Replace `e.status === "open"` with explicit `(e.status === "open" || e.status === "contacted")` in both. Keep the `(f as { dueAt: string })` cast on line 187 and the level logic on line 188 untouched. **Do not change any threshold constant** (lines 14-26: `WINDOW_DAYS`, `HALF`, `MIN_COHORT`, `LOW_COMPOSITE`, `TREND_DROP`, `TREND_CEILING`, `CRISIS_DAYS`, `SUPPORT_DAYS`, `FOLLOWUP_WARN_DAYS = 7`, `FOLLOWUP_CONCERN_DAYS = 14`, `ATTENDANCE_*`).

### `app/src/lib/care/connectors.ts` (connector/parser, transform)

**Analog:** itself, `parseFollowUps` lines 271-327. Current status validation:

```ts
const status = values.status?.trim() || "open";
if (status !== "open" && status !== "done") {
  rowErrors.push({ row: row.row, column: "status", code: "invalid_enum" });
}
```

Use the shared tuple: keep default `"open"`, accept `open | contacted | done`, reject anything else with the existing `{ row, column: "status", code: "invalid_enum" }`. Item creation (lines 312-324) must add `contactedAt: null, statusHistory: []` and type `status` as `FollowUpStatus` (not `as "open" | "done"`); keep `completedAt: null` (no fabricated timestamps, D-03). Keep the normalized object shape/dedupe semantics (`values.status` already in `normalized` so `external_id` and row-hash dedupe are unchanged). `FOLLOW_UPS_COLUMNS` (lines 355-363) and sample (lines 408-412) can stay as-is; do not alter all-or-nothing behavior (`importConnectorCsv`, `service.ts:595-647`).

### `app/src/lib/data/demo.ts` (repository, CRUD)

**Analog:** itself.

**Seed helper** (lines 349-368):

```ts
const followUp = (
  id: string,
  groupId: string,
  days: number,
  title: string,
  subject: string | null,
  dueDays: number,
  status: "open" | "done",
  shareWithPastor: boolean,
): FollowUpEvidence => ({
  ...hubBase(id, groupId, days, { ...native, channel: "follow_up" }),
  groupId,
  kind: "follow_up",
  title,
  subject,
  dueAt: ago(dueDays),
  status,
  completedAt: status === "done" ? ago(dueDays - 1) : null,
  shareWithPastor,
});
```

Widen `status: FollowUpStatus`; add `contactedAt: null, statusHistory: []` (seeded rows are legacy-like: empty trail, no fabricated entries). Existing seed calls at lines 401-402, 414 stay as-is (`ev-followup-1` open shared, `ev-followup-2` done private, `ev-followup-g2-1` done shared). `DB_VERSION` is `5` at line 72; optionally bump to `6` so any local `.data/demo-db.json` re-seeds with explicit fields (`load()` re-seeds on version mismatch, lines 483-498). Legacy tolerance is still required in read/update code for Supabase rows and tests.

**Update method** (lines 745-751):

```ts
async updateFollowUp(id: string, status: FollowUpEvidence["status"], completedAt: string | null) {
  const item = load().evidence.find((e): e is FollowUpEvidence => e.kind === "follow_up" && e.id === id);
  if (!item) return;
  item.status = status;
  item.completedAt = completedAt;
  save();
}
```

Change signature to `(id: string, update: FollowUpStatusUpdate)`, assign `status`, `contactedAt`, `completedAt`, `statusHistory` (copy array, e.g. `[...update.statusHistory]`), then `save()`. No other method changes.

### `app/src/lib/data/supabase.ts` (repository, CRUD)

**Analog:** itself. Imports at lines 1-3 bring `FollowUpStatus` from `../care/types`; add `FollowUpStatusUpdate` from `../care/repo`.

**Row/payload split** (verified lines 59-89):
- `carePayload` strips base fields and keeps everything else as JSON payload (line 59-62), so new `FollowUpEvidence` fields automatically land in `payload` on insert.
- `toCareRow` lines 83-84 sets only `status` and `completed_at` for follow-ups. There is **no** `contacted_at` column and none may be added; row columns stay `status` and `completed_at`.

**Legacy normalization in `toEvidence`** (lines 91-118, follow-up block lines 109-112):

```ts
if (row.kind === "follow_up") {
  evidence.status = row.status ?? evidence.status ?? "open";
  evidence.completedAt = row.completed_at ?? evidence.completedAt ?? null;
}
```

Extend with `evidence.contactedAt = payload.contactedAt ?? null;` and `evidence.statusHistory = Array.isArray(payload.statusHistory) ? payload.statusHistory : [];` so legacy rows and missing payload fields normalize identically to `DemoRepo` (`[]` / `null`, never `undefined`).

**Update path** (`mutatePayload` lines 254-259 and `updateFollowUp` lines 261-263):

```ts
private async mutatePayload(id: string, patchRow: Record<string, unknown>, patchPayload: Record<string, unknown>) {
  const svc = createSupabaseServiceClient();
  const row = check(await svc.from("care_evidence").select("payload").eq("id", id).maybeSingle()) as any;
  if (!row) return;
  check(await svc.from("care_evidence").update({ ...patchRow, payload: { ...(row.payload ?? {}), ...patchPayload } }).eq("id", id));
}
...
async updateFollowUp(id: string, status: FollowUpStatus, completedAt: string | null): Promise<void> {
  await this.mutatePayload(id, { status, completed_at: completedAt }, { status, completedAt });
}
```

Change to `updateFollowUp(id: string, update: FollowUpStatusUpdate)` calling `this.mutatePayload(id, { status: update.status, completed_at: update.completedAt }, { status: update.status, contactedAt: update.contactedAt, completedAt: update.completedAt, statusHistory: update.statusHistory })`. Keep `mutatePayload` using `createSupabaseServiceClient()` (service-role); do not change `resolveSupportRequest`/`updatePrayerStatus`/`incrementPrayed`.

**Parity-test seam trap:** `mutatePayload` bypasses the constructor-injected `client()` and calls `createSupabaseServiceClient()` directly (`app/src/lib/supabase/admin.ts:7-11` throws when `NEXT_PUBLIC_SUPABASE_URL`/`SUPABASE_SERVICE_ROLE_KEY` are missing; `app/vitest.config.ts` clears `NEXT_PUBLIC_SUPABASE_URL`). Write-parity tests must `vi.mock("../../supabase/admin", ...)` (from the test file) with a stateful fake client, or the planner adds a mock seam. Do not weaken the env guard in `admin.ts`.

### `app/src/app/leader/care/actions.ts` (server action, request-response)

**Analog:** itself.

- `revalidateGroup(groupId)` lines 19-25 already revalidates `/leader/care/${groupId}`, `/leader`, `/pastor/care`, `/pastor/care/${groupId}`, `/pastor/hub`. Keep it.
- Widen status parameter types from `"open" | "done"` to `FollowUpStatus` in `setFollowUpStatusAction` (line 88), `setFollowUpStatusFormAction` (line 151), and `setFollowUpStatusStateAction` (line 227). Import the type from `@/lib/care/types`.
- `setFollowUpStatusStateAction` (lines 227-234) is the `ActionButton` adapter; it calls `setFollowUpStatusAction` inside try/catch and returns `{ ok: true }` or `{ ok: false, error: "invalid" }`:

```ts
export async function setFollowUpStatusStateAction(groupId: string, followUpId: string, status: "open" | "done", _prev: FormActionState, _form: FormData): Promise<FormActionState> {
  try {
    await setFollowUpStatusAction(groupId, followUpId, status);
    return { ok: true };
  } catch {
    return { ok: false, error: "invalid" };
  }
}
```

Keep `setFollowUpStatusAction` calling `setFollowUpStatus(followUpId, status, user, repo)` then `revalidateGroup(groupId)`. No other signature changes.

### `app/src/app/pastor/care/actions.ts` (server action, request-response)

**Analog:** itself.

- `revalidateAll(groupId?)` lines 26-35 only adds `/pastor/care/${groupId}` and `/leader/care/${groupId}` when `groupId` is passed.
- `setHubFollowUpStatusAction` lines 75-79 currently calls `revalidateAll()` with no argument. Change it to capture the server-derived group id and call `revalidateAll(result.groupId)`. Existing `resolveSupportRequestAction` (lines 85-89) shows the `revalidateAll(groupId)` pattern.
- Widen status param types to `FollowUpStatus` in `setHubFollowUpStatusAction` (line 75), `setHubFollowUpStatusFormAction` (line 81), and `setHubFollowUpStatusStateAction` (line 152). Keep the try/catch → `{ ok: false, error: "invalid" }` state wrapper contract.

### `app/src/app/leader/care/[groupId]/page.tsx` (page, read/render)

**Analog:** itself. Imports at lines 3-4 already bring `getLocale, getTranslations` from `next-intl/server`; add `getFormatter` there. Page binds `const t = await getTranslations("leaderHub")`, `const tc = await getTranslations("care")`, `const tCommon = await getTranslations("common")` (lines 48-50).

**Current follow-up markup** (lines 254, 264-293; card `data-testid="leader-care-timeline"`):

```tsx
{e.kind === "follow_up" && (
  <span className="text-compact font-medium">{e.status === "done" ? t("done") : t("open")}</span>
)}
...
{e.kind === "follow_up" && (
  <>
    <p className="font-medium">{e.title}</p>
    <p className="text-muted-foreground">{e.dueAt.slice(0, 10)}</p>
    <ActionButton
      action={setFollowUpStatusStateAction.bind(null, groupId, e.id, e.status === "open" ? "done" : "open")}
      label={e.status === "open" ? t("markDone") : t("reopen")}
      variant="outline"
      size="sm"
    />
  </>
)}
```

Extend per UI-SPEC: `<li data-testid={`follow-up-row-${e.id}`} ...>`; status label with `data-testid={`follow-up-status-${e.id}`}` mapping `open → t("open")`, `contacted → t("contacted")`, `done → t("done")`; contextual buttons inside `<div className="flex flex-wrap items-start gap-2" data-testid={`follow-up-actions-${e.id}`}>`; trail block only when `e.statusHistory.length > 0`. Keep `dueAt.slice(0, 10)` (existing date-only field) and all surrounding markup untouched. Do not add per-id testids anywhere else on the page (e.g. member card, prayer card).

### `app/src/app/pastor/care/[groupId]/page.tsx` (page, read/render)

**Analog:** itself. Uses `t = getTranslations("pastorCare")`, `tc = getTranslations("care")` (lines 34-35); add `getFormatter` alongside `getTranslations` import on line 3.

**Read-only shared timeline** (`pastor-timeline`, line 66; follow-up block lines 95-112): extend only the status label mapping at line 96:

```tsx
{e.kind === "follow_up" && (
  <span className="text-compact font-medium">{e.status === "done" ? t("done") : t("open")}</span>
)}
```

No buttons, no trail, no per-id testids inside `pastor-timeline` (UI-SPEC line 190: same follow-up appears twice on this route).

**Follow-ups card** (card at lines 161-165, currently no `data-testid`; rows lines 171-190, filtered by `followUps = data.timeline.filter((p) => p.evidence.kind === "follow_up" && !p.redacted)` at line 36):

```tsx
<Card>
  ...
  <ActionButton
    action={setHubFollowUpStatusStateAction.bind(null, e.id, e.status === "open" ? "done" : "open")}
    label={e.status === "open" ? t("markDone") : t("reopen")}
    variant="outline"
    size="sm"
  />
```

Add `data-testid="pastor-follow-ups"` to the card; add `follow-up-row-{id}` / `follow-up-status-{id}` / `follow-up-actions-{id}` / button ids per UI-SPEC (`follow-up-mark-contacted-{id}`, `follow-up-mark-done-{id}`, `follow-up-reopen-{id}`) / `follow-up-trail-{id}`. Keep the existing create form (`pastor-follow-up-form`, lines 193-212) and its `createHubFollowUpStateAction` wiring. `setHubFollowUpStatusStateAction` binds `(id, status)` then `(prev, formData)`.

### `app/src/app/pastor/hub/page.tsx` (page, read/render)

**Analog:** itself. Uses `t = getTranslations("hub")`, `tc = getTranslations("care")` (lines 25-26); add `getFormatter` to the line 2 import.

**Timeline card** (`data-testid="hub-timeline"` on `CardContent`, line 181; follow-up block lines 209-231):

```tsx
{e.kind === "follow_up" && (
  <span className="text-compact font-medium">{e.status === "done" ? t("done") : t("open")}</span>
)}
...
{e.kind === "follow_up" && (
  <>
    <p className="font-medium">{e.title}</p>
    <span className="text-muted-foreground">{e.dueAt.slice(0, 10)}</span>
    <ActionButton
      action={setHubFollowUpStatusStateAction.bind(null, e.id, e.status === "open" ? "done" : "open")}
      label={e.status === "open" ? t("markDone") : t("reopen")}
      variant="outline"
      size="sm"
    />
  </>
)}
```

Apply the same contextual buttons/trail/ids as the other surfaces. Keep `p.redacted` branch (lines 189-198), groups/import form/runs table and `hub-page` testid untouched.

### `app/messages/en.json` and `app/messages/zh-Hant.json` (config, i18n)

**Analog:** existing keys verified via node:

| Namespace | Existing keys (en / zh-Hant) |
|-----------|------------------------------|
| `leaderHub` (en line 598) | `open` = Open / 待處理, `done` = Done / 已完成, `markDone` = Mark done / 標記為完成, `reopen` = Reopen / 重新開啟 |
| `pastorCare` (en line 654) | same four keys/values |
| `hub` (en line 717) | same four keys/values |
| `care` (en line 466) | no `staffRole` namespace yet |

Add identical keys to both catalogs (new values are English mirrored into zh-Hant per QUAL-01; existing zh-Hant values stay):
- `leaderHub.contacted`, `pastorCare.contacted`, `hub.contacted` = `"Contacted"`
- `leaderHub.markContacted`, `pastorCare.markContacted`, `hub.markContacted` = `"Mark contacted"`
- `leaderHub.statusHistory`, `pastorCare.statusHistory`, `hub.statusHistory` = `"Status history"`
- `care.staffRole.leader` = `"Leader"`, `care.staffRole.pastor` = `"Pastor"`

Keep `common.formError` = `"That did not save. Please check the fields and try again."` and `common.formErrorUnavailable` = `"That service is unavailable right now. Please try again shortly."` unchanged (rendered by `ActionButton`). Copy rules: no em dash, no spaced en dash, no banned filler (`app/src/__tests__/copy.test.ts`). `app/src/__tests__/messages.test.ts` scans literal/template keys on `const t = await getTranslations("ns")` / `useTranslations`; use literal keys like `t("markContacted")`, `t("statusHistory")`, `t("contacted")`, and `tc("staffRole.leader")` so the scan resolves them.

### `app/src/lib/pilot/preflight.ts` (config, migration ledger)

**Analog:** itself lines 7-16:

```ts
export const REQUIRED_MIGRATIONS = [
  { version: "20261114000000", file: "20261114000000_init.sql" },
  ...
  { version: "20261218050000", file: "20261218050000_pilot_leader_surveys.sql" },
] as const;
```

Append `{ version: "20261220000000", file: "20261220000000_care_hub_contacted_status.sql" }`. `runPreflight` (lines 59-66) matches `version`, `file`, or prefix `${version}_`. `preflight.test.ts` derives from `REQUIRED_MIGRATIONS` and does not need edits (the missing-migration test uses `20261218050000` explicitly and still works).

### `app/src/lib/care/__tests__/fixtures.ts` (test fixture)

**Analog:** itself, `followUp` builder lines 154-171:

```ts
export function followUp(
  id: string,
  days: number,
  opts: { status?: "open" | "done"; dueDaysAgo?: number; shareWithPastor?: boolean; groupId?: string } = {},
): FollowUpEvidence {
  return {
    ...base(id, days),
    source: { kind: "native", channel: "follow_up" },
    kind: "follow_up",
    groupId: opts.groupId ?? "group-demo",
    title: "Check in with Ben",
    subject: "Ben",
    dueAt: daysAgo(opts.dueDaysAgo ?? 1),
    status: opts.status ?? "open",
    completedAt: opts.status === "done" ? daysAgo(0) : null,
    shareWithPastor: opts.shareWithPastor ?? false,
  };
}
```

Widen `status` to `FollowUpStatus` (import from `../types`), add default `contactedAt: opts.contactedAt ?? null`, `statusHistory: opts.statusHistory ?? []`, and optional overrides so tests can build legacy rows (e.g. `statusHistory` omitted) and contacted rows (`status: "contacted"`, `contactedAt`). Keep `completedAt` behavior for `done`.

### `app/src/lib/care/__tests__/engine.test.ts` (test)

**Analog:** itself lines 132-141:

```ts
it("flags overdue follow-ups by age and count, ignoring done items", () => {
  expect(analyzeCare([followUp("f1", 9, { dueDaysAgo: 8 })], opts()).severity).toBe("watch");
  expect(analyzeCare([followUp("f1", 9, { dueDaysAgo: 15 })], opts()).severity).toBe("concern");
  const two = analyzeCare(
    [followUp("f1", 9, { dueDaysAgo: 3 }), followUp("f2", 9, { dueDaysAgo: 4 })],
    opts(),
  );
  expect(two.signals.some((s) => s.code === "overdue_follow_ups" && s.level === "concern")).toBe(true);
  expect(analyzeCare([followUp("f3", 20, { dueDaysAgo: 20, status: "done" })], opts()).severity).toBe("ok");
});
```

Add contacted cases: not due vs past due (8 days → watch, 15 days → concern), `stats.openFollowUps` includes `open` + `contacted` (and excludes `done`), two contacted overdue → concern count, `stats.overdueFollowUps` counts contacted; leave all existing threshold assertions untouched.

### `app/src/lib/care/__tests__/connectors.test.ts` (test)

**Analog:** itself lines 94-109 (`validates follow-up status and dedupes by external_id`). Add: `contacted` accepted with `contactedAt: null`, `statusHistory: []`, `completedAt: null`, `status: "contacted"`, `dedupeKey: "follow_ups:fu-1"`; unknown status still yields `{ row: 2, column: "status", code: "invalid_enum" }`; default blank status still `"open"`. Keep sample-parsing test (`parses each sample with zero errors`) green.

### `app/src/lib/care/__tests__/supabase-repo-parity.test.ts` (test)

**Analog:** itself.
- `fixtures()` (lines 27-47) uses `followUp(...)`; new fields flow automatically once `fixtures.ts` is updated. `sqlRow` (lines 54-104) builds the DB row mock; since `statusHistory`/`contactedAt` live in `payload` (derived by `payload(e)` lines 49-52 stripping base fields), the mock row payload already contains them. Add a legacy-row case: SQL row payload with `statusHistory`/`contactedAt` removed → `toEvidence` normalizes to `statusHistory: []`, `contactedAt: null` and matches a legacy-shaped demo fixture.
- Add a write-parity case for `updateFollowUp` transitions using the stateful service-client mock (see trap in `supabase.ts` above); the existing `mockClient` (lines 129-154) is read-only (`rpc`/`from` with `select` chain). Assert row columns `{ status, completed_at }` and payload `{ status, contactedAt, completedAt, statusHistory }` match DemoRepo after the same transition sequence.
- `normalize` (lines 156-165) compares full projected evidence (`toEqual`), so missing normalization fields will surface as diffs.

### `app/src/lib/care/__tests__/follow-up-status.test.ts` (new test)

**Analog:** `app/src/lib/care/__tests__/privacy.test.ts` (pure imports from `../...` and `./fixtures`, viewer `const`s at top) plus `supabase-repo-parity.test.ts` lines 21-22 and 172-177 for demo-store isolation:

```ts
const tempFile = path.join(os.tmpdir(), `care-parity-${process.pid}.json`);
process.env.DEMO_DATA_FILE = tempFile;
...
beforeAll(async () => {
  resetDemoDb();
  const demo = new DemoRepo();
  await demo.appendEvidence(all as NewEvidence[]);
  ...
});
```

Tests needed (FOLLOW-01/02/03/08): full sequence `open → contacted → done → open` appends 3 trail entries oldest-first, clears both timestamps on reopen, preserves earlier entries; `open → done` leaves `contactedAt: null`; invalid transitions (`done → contacted`, same-status) rejected without mutating; invalid role (non-leader/non-pastor), other leader's group, unshared follow-up for pastor rejected with `AccessError`; actor fields from `AppUser` (id, trimmed `display_name` or `null`, role); null `display_name` never stores email; creation starts with `statusHistory: []`; legacy item with missing fields treated as empty trail.

### `app/supabase/migrations/20261220000000_care_hub_contacted_status.sql` (new draft migration, approval-gated)

**Analog:** constraint source `app/supabase/migrations/20261218010000_care_hub.sql:28` inside `create table care_evidence`:

```sql
  status text check (status in ('open', 'answered', 'done', 'resolved')),
```

Header/style analog `app/supabase/migrations/20261218030000_harden_rls.sql` (single-line `--` purpose comment, idempotent `drop ... if exists`).

Draft content (RESEARCH lines 517-527):

```sql
-- Widen care_evidence.status to allow follow_up 'contacted'. No row backfill.
alter table care_evidence
  drop constraint if exists care_evidence_status_check;

alter table care_evidence
  add constraint care_evidence_status_check
  check (status in ('open', 'contacted', 'answered', 'done', 'resolved'));
```

**Approval gate (FOLLOW-07):** draft the file only; do not run SQL/migrations. The inline check's actual name is assumed `care_evidence_status_check`; verify before applying on staging (`select conname, pg_get_constraintdef(oid) from pg_constraint where conrelid = 'care_evidence'::regclass and contype = 'c';`). No `contacted_at` column, no new table/RPC/RLS policy, no backfill of legacy rows.

### `app/supabase/tests/care_hub.sql` (optional SQL assertions)

**Analog:** existing `do $$ begin assert (...) ... end $$;` blocks (e.g. lines 36-44, 63-70). Optionally add a constraint assertion (e.g. insert/as service_role a `'contacted'` follow-up succeeds and an unknown status fails `check_violation`), inside the existing `begin; ... rollback;` transaction. Not runnable here (no staging credentials); static review only.

### `app/e2e/follow-up-lifecycle.spec.ts` (new Playwright spec)

**Analog:** `app/e2e/care-hub.spec.ts`. Copy setup idioms: `context.addCookies([{ name: "locale", value: "en", url: "http://localhost" }])` (line 9); demo sign-in via `page.goto("/")` → `page.getByTestId("demo-leader").click()` / `demo-pastor` (lines 43-45, 82-83); conditional consent gate `if (await page.getByTestId("consent-accept").count()) ...` (lines 46-48, 84-86); navigation to `/leader/care/group-demo`, `/pastor/care/group-demo`, `/pastor/hub`; EXISTING testids to preserve: `leader-care-timeline`, `leader-follow-up-form`, `pastor-group-care`, `pastor-timeline`, `pastor-follow-up-form`, `hub-timeline`, `hub-page`, `safety-flag`.

Shared-state trap: the demo lane uses one production server and one throwaway `DEMO_DATA_FILE` for the whole run (`app/playwright.config.ts`), workers 1, retries 2. Do not assume `ev-followup-1` starts `open` after another test/retry mutated it. Create a unique follow-up via `leader-follow-up-form` (with "share with pastor" checked) or drive assertions state-driven, scope locators with the new `follow-up-row-{id}` / row-text filters, and assert status labels/actor strings/ordered trail/ presence of a formatted time (e.g. regex with `:\d{2}`), not an exact ICU punctuation string.

### `app/e2e/care-hub-hosted.spec.ts` (modify)

**Analog:** itself lines 16-25 (`REQUIRED_MIGRATIONS` local array ends at `"20261218050000"`) and lines 85-90:

```ts
test("migration ledger includes all eight migrations", async () => {
  const { data, error } = await adminClient().schema("supabase_migrations").from("schema_migrations").select("version");
  ...
});
```

Append `"20261220000000"` to the local array and update the test name ("all nine migrations"). Hosted test is skipped without staging env (`test.skip(!hosted, ...)` line 48), but keep the list in sync with `preflight.ts`.

### `app/docs/pilot/staging-verification.md` and `app/docs/pilot/onboarding.md` (optional doc sync)

Both mention the eight-migration ledger: `staging-verification.md:26` ("through `20261218050000_pilot_leader_surveys.sql`") and `:68` ("all eight migrations ..."), `onboarding.md:8` (same apply step). Update wording/count when adding the migration, or leave and note the drift; these are docs, not runtime code.

---

## Shared Patterns

### Contextual status buttons (`ActionButton` contract)

**Source:** `app/src/components/care/action-form.tsx:67-102`

```tsx
export function ActionButton({
  action,
  label,
  pendingLabel,
  variant = "outline",
  size = "sm",
  testId,
  disabled,
  children,
}: {
  action: (prev: ActionState, formData: FormData) => Promise<ActionState>;
  label: React.ReactNode;
  pendingLabel?: React.ReactNode;
  variant?: ButtonProps["variant"];
  size?: ButtonProps["size"];
  testId?: string;
  disabled?: boolean;
  children?: React.ReactNode;
}) {
  const t = useTranslations("common");
  const [state, formAction, pending] = useActionState(action, {});
  return (
    <form action={formAction} className="flex flex-col gap-1">
      {children}
      <Button type="submit" variant={variant} size={size} disabled={pending || disabled} aria-busy={pending} data-testid={testId}>
        {pending ? (pendingLabel ?? label) : label}
      </Button>
      {state.error && (
        <p role="alert" className="text-compact text-destructive">
          {state.error === "unavailable" ? t("formErrorUnavailable") : t("formError")}
        </p>
      )}
    </form>
  );
}
```

**Apply to:** all three surfaces. Bind order is `(groupId, followUpId, nextStatus)` then `(prev, formData)` via `.bind(null, ...)`. Always pass `variant="outline" size="sm"` (defaults) and a `testId` per UI-SPEC. No new client component.

### Trail markup and Hong Kong time

**Source:** `app/src/i18n/request.ts:5-12` (timezone `Asia/Hong_Kong`) and `next-intl/server` `getFormatter` (not yet used anywhere in `src/`; grounded in RESEARCH/Context7).

```tsx
import { getFormatter, getTranslations } from "next-intl/server";
const format = await getFormatter();
// inside map, only when e.statusHistory.length > 0:
const time = format.dateTime(new Date(entry.at), { dateStyle: "medium", timeStyle: "short" });
```

Approved markup (`01-UI-SPEC.md:160-168`):

```tsx
<div data-testid={`follow-up-trail-${e.id}`} className="mt-1 rounded-md border bg-muted/30 px-4 py-2">
  <p className="text-compact font-medium">{t("statusHistory")}</p>
  <ol className="mt-1 flex flex-col gap-1 text-compact text-muted-foreground">
    {e.statusHistory.map((entry) => (
      <li key={`${entry.status}-${entry.at}`} className="break-words">
        <span className="font-medium text-foreground">{statusLabel(entry.status)}</span> · {actor} · {time}
      </li>
    ))}
  </ol>
</div>
```

Actor rules (UI-SPEC line 166): `{byName} ({role})`; empty/missing `byName` → role label alone (`tc("staffRole.leader")` / `tc("staffRole.pastor")`); missing `byRole` → name without suffix; neither → omit actor segment. Never email or raw id. Render no block at all when `statusHistory` is empty (legacy/CSV rows). Do not reuse `occurredAt.slice(0, 10)` for trail time.

### i18n key access

**Source:** `getTranslations` bindings in each page (`leaderHub`, `pastorCare`, `hub`, plus shared `care`) and `messages.test.ts` scan. Use literal keys; namespaces must stay exact per surface (`leaderHub` on leader page, `pastorCare` on pastor group page, `hub` on hub page). `care.staffRole.*` is shared across surfaces via `tc`.

### Error handling and actions

**Source:** `leader/care/actions.ts:227-234`, `pastor/care/actions.ts:152-159`. Server actions return `FormActionState` (`{ ok?, error?, values? }`); state wrappers catch all errors and return `{ ok: false, error: "invalid" }`; `ActionButton` renders `common.formError`. Non-state actions throw (`AccessError`/plain Error) and are only called from state wrappers or forms. Pages catch `AccessError` from read services and call `notFound()` (`leader/care/[groupId]/page.tsx:44-47`, `pastor/care/[groupId]/page.tsx:30-33`). Keep this structure; do not add toasts/optimistic updates.

### Privacy projection

**Source:** `app/src/lib/care/privacy.ts:53-114` (`projectForViewer`), `visibleTimeline` 116-121, `visibleFollowUps` 127-129. New follow-up fields ride on the same `Evidence` object; projection for follow-ups is unchanged (`leader`: `full(e, e.subject, null)` when `groupId` matches; `pastor`: `e.shareWithPastor ? full(...) : null`; `member`: `null`). Do not filter follow-ups/trail in components; pages already consume `data.timeline`/`data.hubRecords`/`followUps` built by services.

### Dual runtime parity

**Source:** `app/src/lib/data/demo.ts` (`DemoRepo`) and `app/src/lib/data/supabase.ts` (`SupabaseCareRepo`) both implement `CareRepo` (`app/src/lib/care/repo.ts`). Keep both runtimes behaviorally identical; tests in `app/src/lib/care/__tests__/supabase-repo-parity.test.ts` assert projected equality. `DemoRepo`'s module-level JSON cache persists to `DEMO_DATA_FILE`; tests set a temp file and call `resetDemoDb()`.

### Migration ledger sync

**Source:** `app/src/lib/pilot/preflight.ts:7-16` (`REQUIRED_MIGRATIONS`, 8 entries), `app/e2e/care-hub-hosted.spec.ts:16-25` (hosted ledger list + test title line 85), `docs/pilot/staging-verification.md:26,68`, `docs/pilot/onboarding.md:8`, `app/supabase/tests/care_hub.sql`. One new draft migration must be listed everywhere; never apply it in this phase.

---

## Traps Checklist for the Planner

1. **Status split-brain:** widen `FollowUpStatus` + `FOLLOW_UP_STATUSES` in `types.ts` and update every constructor (`createFollowUp`, `parseFollowUps`, demo seed, `fixtures.ts`) and every `"open" | "done"` annotation (`repo.ts`, `service.ts`, `data/demo.ts`, `data/supabase.ts`, `leader/care/actions.ts`, `pastor/care/actions.ts`, `fixtures.ts`). Typecheck catches most, not the SQL check constraint or CSV behavior.
2. **`updateFollowUp` object shape:** all three sites (`repo.ts`, `data/demo.ts`, `data/supabase.ts`) + caller (`service.ts:514`). No positional overloads left.
3. **No `contacted_at` column:** Supabase row update patch is `{ status, completed_at }` only; payload patch is `{ status, contactedAt, completedAt, statusHistory }`. `mutatePayload` merges payload immutably.
4. **Legacy normalization:** `toEvidence` defaults `contactedAt: null`, `statusHistory: []`; `DemoRepo.updateFollowUp` tolerates missing array; seeded follow-ups keep empty trail and no fabricated timestamps; CSV imports set `completedAt: null`, `contactedAt: null`, `statusHistory: []`.
5. **Service-role mock seam:** `mutatePayload` uses `createSupabaseServiceClient()` ignoring injected `client()`; Vitest clears Supabase env. Mock `../../supabase/admin` in parity tests; do not bypass or edit the env guard.
6. **Revalidation gap:** `setHubFollowUpStatusAction` calls `revalidateAll()` without groupId today; return `{ groupId }` from `setFollowUpStatus` and pass it. Leader action already `revalidateGroup(groupId)`.
7. **Actor source:** use `user.display_name?.trim() || null` (not `displayNameOf`), `byId: user.id`, `byRole: user.role`; render role fallback labels; assert no `@`/email in tests.
8. **Role branch:** current `setFollowUpStatus` `else` treats any non-pastor as leader; make leader explicit and reject other roles; validate target status via Zod and transition after access check.
9. **Engine predicates:** update both `engine.ts:184` and `engine.ts:219`, plus recommended hub tile `service.ts:839`. Do not touch threshold constants `engine.ts:14-26`; existing `engine.test.ts` done-ignore and threshold tests must stay green.
10. **CSV:** accept `contacted` only by extending the shared status set; keep all-or-nothing validation and dedupe (`external_id` → `follow_ups:<id>`, blank status default `"open"`); do not add timestamps.
11. **UI-SPEC exactness:** only valid next steps in order (Open: Mark contacted, Mark done; Contacted: Mark done, Reopen; Done: Reopen); wrapper `flex flex-wrap items-start gap-2`; trail classes/markup as above; no `text-xs`/`uppercase`; no badge/colour-only cue; no confirmation dialog; role labels `care.staffRole.*`; preserve every existing `data-testid`. Per-id testids only inside the actionable cards, not in read-only `pastor-timeline`.
12. **i18n key parity:** keys added to both `en.json` and `zh-Hant.json` (English mirrored); literal translator calls; copy hygiene bans dashes/filler words.
13. **Migration approval gate:** draft file only; constraint name is assumed (`care_evidence_status_check`), verify before apply; `drop constraint if exists` + `add constraint`; keep all existing allowed statuses; no row backfill; update `REQUIRED_MIGRATIONS` / hosted ledger / docs; optional SQL assertion in `care_hub.sql`.
14. **E2E shared state / ICU time:** single demo store per run with retries; create unique follow-ups or drive state; assert presence/order/actor/time regex, not exact locale punctuation; keep `care-hub.spec.ts` and hosted spec green.
15. **Out of scope (do not touch):** `privacy.ts` filtering rules, `engine.ts` thresholds, `pilot/scorecard.ts` `contactTime` (still `createdAt`/`completedAt`), `next.config.ts`, `package.json` (no new deps), auth/guards, RLS/RPC migrations, Phase 2-4 digest/triage features, `displayNameOf` elsewhere.

## No Analog Found

None. Every file has an in-repo analog; the only new-shape pieces are the `FollowUpStatusChange`/`FollowUpStatusUpdate` types (derived from existing `types.ts`/`repo.ts` patterns) and the draft constraint migration (derived from the existing inline check and idempotent SQL style).

## Metadata

**Analog search scope:** `app/src/lib/care/`, `app/src/lib/data/`, `app/src/lib/pilot/`, `app/src/app/{leader,pastor}/`, `app/src/components/care/`, `app/messages/`, `app/supabase/`, `app/e2e/`, `app/docs/pilot/`
**Files scanned:** 45+ source/test/config/migration files (grep for `FollowUpStatus`, `status === "open"`, `updateFollowUp`, `follow_up`, `getFormatter`, migration ledger mentions)
**Tracked-source check:** all named analogs verified with `git ls-files` (no `.gsd`/`capabilities` mirrors present; working tree clean at mapping time)
**Pattern extraction date:** 2026-12-20
