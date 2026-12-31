# M0 Care Loop Foundation: Production Execution Plan

## Context

M0 is the first milestone of the **48-Hour Care Closure Loop** defined in `Plan/foundation-renewal-2026-12-30.md` (lines 252-257, 588), governed by `PRINCIPLES.md` (P1, P2, P3, P5, P6, P7) and `GOALS.md` (G1, G2, G3, G4).

M0 does four things and nothing beyond them.

1. Fixes the 48-hour measurement ledger so scorecards credit only person-bound `outreachConfirmedAt` timestamps on reachable member flags, runs the legacy and new rates side by side for at least one full Hong Kong Monday 00:00 to next Monday 00:00 cycle, and tracks leader-to-pastor `support_request` response separately.
2. Gives leaders 1-tap inline outreach confirmation on completable weekly follow-ups and on non-redacted member check-in and follow-up rows in group care, plus pre-drafted deterministic outreach scripts, with 0 required typed fields on in-app care-note and follow-up creation.
3. Makes the copied weekly digest use active viewer-locale labels and omit raw free-text follow-up titles, support bodies, and item evidence IDs.
4. Removes `/assistant` from primary staff navigation and locks care KPI strips free of prayer emoji/seen counters.

The OpenSpec change `openspec/changes/care-closure-loop/` already exists (untracked, 12 tasks, passes `openspec validate care-closure-loop --strict`). Codebase audits on 2026-12-30 found real gaps and contradictions in that draft. This plan resolves them, locks data shapes before logic, and splits the work into five verifiable PRs with unit, live, and perf checks per PR.

Confirmed product-owner decisions (2026-12-30):

- **Prayer-board boundary: nav and KPI only.** M0 does not remove shipped emoji reactions, seen counts, `PrayerViewTracker`, or the 400-day `lw_care_ref` cookie. Those are owned by the separately re-scoped `prayer-board-journey` change. M0 leaves `prayer-board-journey.spec.ts`, `actor-ref.ts`, `pray-button.tsx`, and `20261228000000_prayer_board_journey.sql` untouched.
- **Redaction invariant kept.** `wantsContact` stays `false` on redacted leader placeholders (`privacy.ts` and `evidence_for_leader` SQL unchanged, `openspec/config.yaml` invariant untouched). Only member check-ins with `shareWithLeader === true` and `crisis || wantsContact`, plus named `follow_up` rows (`subject` non-blank), enter the G1 reachable person denominator. Unshared member crisis/contact check-ins increment an aggregate `openInvitationCount` only.
- **Payload-only confirmation and honest G2 split.** Confirmation writes `outreachConfirmedAt` in JSONB `payload` only and never patches the top-level `status` SQL column. It is idempotent and first timestamp wins. Weekly `follow_up` items get 1-tap inline confirmation. Group `signal` and leader-to-pastor `support_request` weekly items get deterministic scripts and a 1-tap pre-filled follow-up creation action, never outreach credit. G2 is amended (with a changelog entry in `GOALS.md` and matching `weekly-leader-digest` spec) to report person-item inline completion separately from guided-action coverage. Group-timeline confirm buttons on non-redacted member `checkin` rows ensure reachable `wantsContact` and crisis flags can actually receive confirmations (weekly digest has no `checkin` item rows).

## Verified code traps this plan closes

All line references verified on branch `openui` (4 commits ahead of `main`) on 2026-12-30.

| Trap | Evidence | Resolution in this plan |
| --- | --- | --- |
| Current scorecard cross-credits and mislabels | `scorecard.ts:174-199` matches any same-group `care_note`/`follow_up` (`createdAt`, `contactedAt`, `completedAt`, `statusHistory`). `flagsHint` in `en.json` says "First logged follow-up or care note closes the 48-hour clock." | Keep legacy formula verbatim inside legacy summary for parallel comparison. Compute new `outreach` summary only from `outreachConfirmedAt` on each reachable flag's own row. Update `scorecard.flagsHint`, `ops` labels, and both CSV exports so labels match reality. |
| Leader-authored check-ins counted as member flags | `scorecard.ts:177` filters `kind === "checkin" && e.crisis` without `author.role === "member"`. | Reachable member flags require `e.author.role === "member"`. |
| Scorecard inputs and writers disagree on persistence | `buildPilotScorecard` callers all pass raw evidence (`supabase.ts:729-750`, `demo.ts:936-947`, `operator.ts:204,225`). `supabase.ts` deserializers `toEvidence` and `rowToEvidence` map explicit payload fields. | Add `outreachConfirmedAt` to `types.ts` evidence types AND to `supabase.ts` row-to-evidence mappers so hosted scorecard reads back written confirmations. Assert in parity tests. |
| Non-atomic JSONB merge and non-idempotent transitions | `SupabaseCareRepo.mutatePayload` (`supabase.ts:271-275`) is read-then-update. `setFollowUpStatus` (`service.ts:563-600`) throws on repeat transition and `setFollowUpStatusAction` has no try/catch. | `updateOutreachConfirmation` in repo reads fresh payload, keeps existing `outreachConfirmedAt` if set, and issues one payload update only when unset. It never touches top-level `status`, so unapplied `20261220000000_care_hub_contacted_status.sql` is not a runtime dependency of M0 code. Service action catches errors. |
| `WeeklyDigestItem` shapes lack evidence IDs on signals | `digest.ts:6-9,89` drops `Signal.evidenceIds` (which include redacted check-in IDs from `privacy.ts`). | Never pass `signal.evidenceIds` to a client component. Weekly `follow_up` items carry `id` and `outreachConfirmedAt` and render confirm buttons. `signal` and `support_request` items render script + guided follow-up create buttons only. Person check-in confirmation lives on the group timeline where `projectForViewer` already returned `redacted === false`. |
| Overlay `<Link>` intercepts row button clicks | `weekly-action-list.tsx:93-98` uses an `absolute inset-0` full-row link. | Replace overlay with a normal link on the row text to `/leader/care/${groupId}`. Keep exactly one `<a>` per row so `weekly-digest.spec.ts:117-118` still passes. Keep on-screen `primaryText` titles/bodies so `hasText` locators at `weekly-digest.spec.ts:196-236` still pass. |
| Internal contradiction on blank titles | `tasks.md` 2.1 says reject blank titles; `leader-care` spec says blank titles get defaults; `frontend-quality.spec.ts:239-245` expects `"   "` to fail with `role="alert"`. | Omitted or `""` title derives a deterministic localized non-member title. Non-empty whitespace-only string (`"   "`) is rejected. Omitted or `""` `dueAt` defaults to `now + 48h` exact ISO. Explicit unparseable `dueAt` still rejected. `frontend-quality.spec.ts:239` stays green unchanged. |
| Schema changes affect pastor callers and CSV must stay strict | `createCareNote`/`createFollowUp` also serve pastor care forms, pastor hub `createManualHubRecord` (`service.ts:1122,1125`, where blank body currently fails silently), and `createPrayerReachOut` (`service.ts:707`). CSV uses `connectors.ts`. | Relax only `careNoteSchema`/`followUpSchema` and service defaults. Leave `connectors.ts` CSV schemas untouched. Remove HTML `required` on `title` and `due_at` (default value `now + 48h` date) in leader and pastor care forms and pastor hub `manual-title`, drop `required` on care-note `body`, and give `reach-out.tsx` `due_at` a `+48h` default. Guard empty care-note body render at `leader/care/[groupId]/page.tsx:397` and `group-journey.tsx:186`. Preserve every field `name` and `data-testid`. |
| English-only and raw-text E2E assertions conflict with approved spec deltas | `weekly-digest.spec.ts:359-360` expects raw title/body in clipboard and `:376` expects English labels under `zh-Hant`. Baseline `DIGEST-05` mandated English. `digest.test.ts:406,470-471` asserts raw text. | Spec delta `weekly-digest-copy` already marks English `DIGEST-05` REMOVED. Update ONLY those clipboard/label assertions and those three unit tests to the new spec. Record these explicit assertion changes in PR-04's body. All other assertions in those files stay unchanged. |
| Operator link and operator aggregate | `site-header.tsx:32` appends `/ops/pilot` for operators. `ops/pilot/page.tsx:119,128` renders `contactRate48h` and aggregate. | Removing `/assistant` leaves pastor base at 3 links (`/pastor/care`, `/pastor/hub`, `/pastor`), or 4 for operators including `/ops/pilot`, so `navigation.spec.ts:80` ("Operations" link) stays green. Aggregate new rate sums `met48hCount` and `reachableCount` across churches, never averaging church rates. |
| Revalidation leaves scorecards stale | `revalidateGroup` in `leader/care/actions.ts:22-28` revalidates leader paths only. | Confirmation and guided follow-up actions also revalidate `/pastor/scorecard` and `/ops/pilot`. |

## Data shapes and core contracts (defined before logic)

Put these shapes in place first. Avoid parallel boolean flags that can disagree with stored timestamps.

### 1. Evidence and repository (`types.ts`, `repo.ts`, `demo.ts`, `supabase.ts`)

```ts
// Added to CheckinEvidence and FollowUpEvidence in app/src/lib/care/types.ts
outreachConfirmedAt?: string | null;

// Added to CareRepo in app/src/lib/care/repo.ts
// First-write-wins idempotent: if outreachConfirmedAt is already a string, return it without writing.
// Otherwise merges only { outreachConfirmedAt } into JSONB payload and returns it.
// Never patches top-level status. Return value is always the stored timestamp.
updateOutreachConfirmation(id: string, outreachConfirmedAt: string): Promise<string>;
```

- `SupabaseCareRepo` implements it through a single fresh `select("payload")` then conditional single `update` merge (same service-role path as `mutatePayload`, factored or called directly without widening `mutatePayload` callers). Must also map `outreachConfirmedAt` out of `payload` in `toEvidence` and `rowToEvidence` for `checkin` and `follow_up`.
- `DemoRepo` care implementation checks `typeof item.outreachConfirmedAt === "string"` synchronously before setting and saving JSON, so in-process repeat calls are atomic and converge to the first timestamp.
- Residual limitation (documented in PR body, no RPC change in M0): two truly concurrent first-time writes in separate Supabase requests can still race inside PostgREST read-then-update because RPC changes are a human gate. UI disables the button on first click and both writers write timestamps within milliseconds of each other; first-persisted value is never overwritten by later clicks.

### 2. Scorecard parallel reporting (`scorecard.ts`)

```ts
export type FlagKind = "crisis_checkin" | "support_request"; // legacy flags unchanged

export interface LegacyContactSummary {
  flagCount: number;
  flagsMet48h: number;
  contactRate48h: number | null;
  openFlags: number;
}

export type ReachableFlagKind = "crisis_checkin" | "contact_request" | "member_follow_up";

export interface OutreachFlagOutcome {
  flagId: string;
  kind: ReachableFlagKind;
  groupId: string;
  createdAt: string; // window selection uses createdAt, same as legacy
  outreachConfirmedAt: string | null; // valid stored confirmation >= createdAt, else null
  hoursToConfirmation: number | null; // null when outreachConfirmedAt is null, else hours rounded to 4 dp
  met48h: boolean; // outreachConfirmedAt present and hoursToConfirmation <= 48
}

export interface LeaderOutreachSummary {
  metricLabel: "leader-confirmed"; // explicit self-report label in JSON and CSV
  reachableCount: number;
  met48hCount: number;
  unconfirmedCount: number; // reachable flags where outreachConfirmedAt === null (late confirmations have a timestamp so are not counted here, and stay met48h=false)
  contactRate48h: number | null; // met48hCount / reachableCount, rounded to 4 dp, null when reachableCount is 0
  openInvitationCount: number; // aggregate count only, NO per-item rows for these
  legacyOnlyMetCount: number; // legacy met flags that are NOT in new met48h flag set (observable divergence, not ground-truth claim)
  flags: OutreachFlagOutcome[]; // reachable flags only, sorted by createdAt then flagId
}

export interface SupportResponseSummary {
  count: number;
  resolvedWithin48h: number; // status === "resolved" and resolvedAt within [createdAt, createdAt + 48h]
  rate48h: number | null; // resolvedWithin48h / count, null when count is 0
  medianHoursToResolve: number | null; // over resolved rows with valid resolvedAt >= createdAt
}

export interface PilotScorecard {
  // existing churchId, periodStart, periodEnd, flags, openFlags, flagsMet48h, contactRate48h, weeks, survey retained
  // top-level flags/contactRate48h remain the LEGACY values during the parallel cycle (documented in code comment)
  legacy: LegacyContactSummary;
  outreach: LeaderOutreachSummary;
  supportResponse: SupportResponseSummary;
}
```

Pure classification rules inside `buildPilotScorecard` on `input.evidence` (already raw authorized church evidence at all three call sites):

- Window filter: `inRange(e.createdAt, startMs, endMs)` (same window rule as legacy so parallel rates differ only by credit model).
- Reachable member flags:
  - `kind === "checkin" && author.role === "member" && author.shareWithLeader === true && (crisis || wantsContact)` -> `kind` is `"crisis_checkin"` when `crisis` else `"contact_request"`.
  - `kind === "follow_up" && typeof subject === "string" && subject.trim() !== ""` -> `"member_follow_up"`. Include regardless of current `status` (so completed follow-ups are never dropped from the denominator).
- `openInvitationCount`: count of member `checkin` rows with `(crisis || wantsContact)` and `author.shareWithLeader !== true` in the period. Never put these rows in `outreach.flags` and never count any of their `outreachConfirmedAt` values. (Redacted members have no person-confirm UI anyway.)
- `supportResponse`: `kind === "support_request"` rows in the period. Uses `resolvedAt` only; never `createdAt` of a note or task.
- Confirmation timestamp validity: parse `outreachConfirmedAt`; accept only finite timestamps `>= Date.parse(createdAt)`. Pre-flag timestamps are treated as invalid (not backdating credit). Credit never reads `contactedAt`, `completedAt`, `statusHistory`, `care_note`, `follow_up.createdAt`, or groupId matching.
- Performance rule: compute in one pass with an index/map by flag id, not the legacy nested `O(flags x contactEvidence)` loop.
- Pure legacy math stays in a private `buildLegacyContact(input, startMs, endMs)` helper (the existing code moved verbatim) that populates `legacy`, `flags`, `openFlags`, `flagsMet48h`, and `contactRate48h`.

CSV and export shape:

- `toScorecardCsv` (`scorecard.ts:296-329`) summary row headers become explicit: `legacyContactRate48h`, `legacyFlagsMet48h`, `legacyFlagCount`, `leaderConfirmedContactRate48h`, `leaderConfirmedMet48h`, `reachableFlagCount`, `openInvitationCount`, `legacyOnlyMetCount`, `supportResolvedRate48h`, `metricBasis` (`leader-confirmed`). Existing `flags` per-flag legacy rows stay unchanged for legacy audit continuity. Weekly `weeks` rows stay aggregate only.
- `toOperatorCsv` (`operator.ts:241-252`) per-church and aggregate rows expose both `legacyContactRate48h` and `leaderConfirmedContactRate48h` plus `reachableFlagCount` and `openInvitationCount` with explicit `leader-confirmed` label column. Aggregate `leaderConfirmedContactRate48h` is `sum(met48hCount) / sum(reachableCount)` (null when sum is 0).
- `/api/ops/pilot/export/route.ts` and `/api/pastor/scorecard/export/route.ts` keep their routes, auth/consent checks, and filenames. They inherit the new serializer columns.

### 3. Service and confirmation action (`service.ts`, `text.ts`, `leader/care/actions.ts`)

Exact existing signatures (verified `service.ts:497-561`): `createCareNote(groupId, user, raw, role, repo = getRepo())` and `createFollowUp(groupId, user, raw, role, repo = getRepo())` take `raw: unknown` parsed by Zod and return `Promise<{ ok: boolean; error?: "invalid" }>`. `NewEvidence` omits `createdAt`; `appendEvidence` stamps `createdAt`.

- Schema boundary (`service.ts:204-216`, in-app only):
  - `careNoteSchema`: `title` becomes `z.string().max(120).optional()`, `body` becomes `z.string().max(2000).optional().default("")`. Refine so `title !== undefined && title !== "" && title.trim() === ""` fails (whitespace-only rejection).
  - `followUpSchema`: `title` same rule as care note; `dueAt` becomes `z.string().max(64).optional()`. `subject` stays optional and `input.subject ?? ""` is normalized before `.trim()` (today code calls `input.subject.trim()`, so giving `subject` a `.default("")` in Zod prevents a crash when omitted; check current `subject` default and preserve `.default("")`).
  - Zod schemas stay synchronous and locale-free. Never pass `locale` or `dedupeKey` inside `raw` (Zod strips unknown keys). Default derivation happens in `createCareNote`/`createFollowUp` from a new optional 6th parameter `opts` after `repo` so all five-argument positional callers keep working.
- Signature extension (both service functions):
  `opts: { defaultTitle?: string; defaultDueAt?: string; dedupeKey?: string } = {}` added as the 6th parameter after `repo`.
  - Server actions (`leader/care/actions.ts` and `pastor/care/actions.ts` form wrappers) resolve localized default titles via existing `getTranslations` (the same pattern `createPrayerReachOut` already uses with `reachOutTitle`) and pass `opts.defaultTitle`. For callers that omit `opts.defaultTitle` (direct service unit tests, hub manual path), fall back to pure `defaultCareRecordTitle(kind, locale, now)` with default `locale = "en"`.
- Deterministic default title helper in `care/text.ts`:
  - `export function defaultCareRecordTitle(kind: "care_note" | "follow_up", locale: CareLocale, nowIso: string): string`
  - Returns `careNoteDefaultTitle` / `followUpDefaultTitle` template text via existing `localized(...)` (`text.ts:11`) with Hong Kong date (`Intl.DateTimeFormat` with `timeZone: "Asia/Hong_Kong"`, `dateStyle: "medium"`). No member names or free text, length 1-120.
- `createCareNote` / `createFollowUp` behavior:
  - Treat omitted or `""` title as absent and substitute `opts.defaultTitle ?? defaultCareRecordTitle(kind, "en", now)` (never substitute a whitespace-only string because Zod refine rejects it first). Still run `scrubPII` on the final title and non-empty body. Store `body: ""` when omitted on care notes.
  - Compute `const now = nowIso()` once. Omitted or `""` `dueAt` -> `opts.defaultDueAt ?? new Date(Date.parse(now) + 48 * 3600 * 1000).toISOString()` (this is also why `opts.defaultDueAt` overrides via `parseDate`, keeping one code path). Explicit non-empty `dueAt` -> existing `parseDate` (`YYYY-MM-DD` -> midnight UTC) with invalid rejection. Always `status: "open"`, `contactedAt: null`, `completedAt: null`, `statusHistory: []` on new follow-ups.
  - `dedupeKey` defaults to `follow_up:${id}` / `care_note:${id}` using the existing `randomUUID()` id when `opts.dedupeKey` is not passed. Guided weekly creation passes `opts.dedupeKey` = `weekly-guided-follow-up:${groupId}:${itemKey}:${weekStart}` (where `itemKey` is `signal:${code}` or `support:${id}`).
  - Duplicate handling: `createFollowUp` inspects `const res = await care.appendEvidence([item])`. If `appendEvidence` already skips duplicates (`res.skipped > 0` with `res.inserted === 0`), return `{ ok: true }` (row already exists, goal state reached). If `SupabaseCareRepo.appendEvidence` throws on `unique (church_id, dedupe_key)` (`23505`, migration `20261218010000_care_hub.sql:33`), catch ONLY `23505` and return `{ ok: true }` for deterministic-key guided calls (and current random-key behavior for all other calls stays unchanged). Unit-test and parity-test the exact path that the real repos execute; do not swallow validation or permission errors.
- `confirmOutreachForFlag(user: AppUser, evidenceId: string, repo: Repo = getRepo()): Promise<{ outreachConfirmedAt: string }>` in `service.ts`:
  1. Requires `repo.care`, `user.role === "leader"`, and `user.church_id`.
  2. Loads fresh church evidence via `care.listChurchEvidence(user.church_id)` and finds the exact `id`. Missing -> throw `AccessError` (no existence leak across churches).
  3. Checks `ownedGroup(user, row.groupId)` server-side. Calls `projectForViewer({ role: "leader", userId: user.id, groupId: row.groupId }, row)`. Requires result non-null, `result.redacted === false`, and either (`result.evidence.kind === "checkin"` and `result.evidence.author.role === "member"`) or `result.evidence.kind === "follow_up"`. Never re-implements `shareWithLeader` checks by hand.
  4. Calls `const stored = await care.updateOutreachConfirmation(row.id, nowIso())` and returns `{ outreachConfirmedAt: stored }`. Because the repo returns the existing timestamp when already set, idempotent repeat calls return the original first timestamp without a second church-evidence scan.
  5. Never modifies `crisis`, `status`, `completedAt`, `shareWithPastor`, `shareWithLeader`, `wantsContact`, or any other row.
- Server actions in `src/app/leader/care/actions.ts` (keep `revalidateGroup` extended to `/pastor/scorecard` and `/ops/pilot`):
  - `confirmOutreachAction(evidenceId: string)` wrapped in try/catch returning `{ ok: boolean; outreachConfirmedAt?: string; error?: "unauthorized" | "forbidden" | "not_confirmable" | "failed" }` (codes, not raw error strings, so client localizes messages).
  - `createWeeklyGuidedFollowUpAction(input: { groupId: string; itemKey: string; kind: "signal" | "support_request"; code?: string })` validates Zod enum inputs, checks `ownedGroup`, calls `createFollowUp` with omitted title/dueAt (server defaults) and deterministic `dedupeKey` scoped to `weekRange(now).weekStart`, returns `{ ok: boolean; created: boolean }` (or outcome string) with no PII in payload.

### 4. Weekly item shape and script selector (`digest.ts`, `weekly-action-list.tsx`)

```ts
// WeeklyDigestItem in digest.ts
| { kind: "follow_up"; id: string; title: string; status: "open" | "contacted"; dueAt: string; outreachConfirmedAt: string | null }
| { kind: "support_request"; id: string; body: string; occurredAt: string }
| { kind: "signal"; code: Signal["code"]; level: Signal["level"] }
```

- `buildWeeklyDigest` sets `outreachConfirmedAt: evidence.outreachConfirmedAt ?? null` on `follow_up` items. Item ordering, dedupe of `overdue_follow_ups`, and status filter (`open`/`contacted`) unchanged.
- Script copy keys in `en.json` and `zh-Hant.json` (English mirrored to `zh-Hant` for brand-new keys per `openspec/config.yaml` milestone convention):
  - Exhaustive pure selector `outreachScriptKey(target: { kind: "follow_up" } | { kind: "support_request" } | { kind: "signal"; code: Signal["code"] }): string` in `care/text.ts` returning a literal `leader.outreachScript.*` key from an explicit `Record<Signal["code"], ...>` map plus the two item-kind keys. TypeScript compile check plus a unit test over all `Signal["code"]` values guarantee 100% non-empty script coverage. No AI call.
  - Scripts use second-person member outreach wording for follow-ups (never quoting `item.title` or `subject`), general group-invitation wording for non-crisis signals (never implying which member flagged), group-open-invitation wording for anonymous/unconfirmable items, and leader-to-pastor handling wording for `support_request`. Crisis signal rows also surface existing HK support line / pastor routing copy where already rendered; scripts never replace helplines or pastor routing.
- Client island `WeeklyItemActions` (`app/src/components/care/weekly-item-actions.tsx`, `"use client"`, small and single-purpose) rendered inside each `<li>` of `weekly-action-list.tsx` below the text link (not covered by an absolute link). Layout is flex column inside the existing row container with approved Tailwind type-scale classes only (`text-compact`, `text-body`, etc.; no `text-xs` or `uppercase`):
  - `follow_up` without `outreachConfirmedAt`: primary `<Button size="sm" data-testid="weekly-confirm-{id}">` triggers `useTransition` calling `confirmOutreachAction(id)`; button disabled immediately on click while pending. With `outreachConfirmedAt`: renders non-interactive confirmed status text with `data-testid="weekly-outreach-confirmed-{id}"`.
  - Script disclosure: native `<details data-testid="weekly-script-{key}">` with `<summary>` toggle plus existing `CopyButton` (`testId="weekly-script-copy-{key}"`, `value` = resolved script string) so script view and copy each take at most 2 clicks with 0 typing. `CopyButton` renders a `<button>` and no `<a>`, so row link count stays 1.
  - `signal` and `support_request` items: primary `<Button size="sm" data-testid="weekly-guided-create-{key}">` triggers `createWeeklyGuidedFollowUpAction` (disabled immediately on click while pending, shows created state from server response / revalidated list). Label explicitly says create follow-up (never "confirm outreach").
- Group timeline confirm control on `app/src/app/leader/care/[groupId]/page.tsx`:
  - New tiny client island `OutreachConfirmButton` (`app/src/components/care/outreach-confirm-button.tsx`, `data-testid="outreach-confirm-{id}"`, confirmed testid `outreach-confirmed-{id}`) reusing `confirmOutreachAction`.
  - Server page renders it only when `p.redacted === false && !isAggregate` and `p.evidence.kind === "follow_up"` or (`p.evidence.kind === "checkin" && p.evidence.author.role === "member"`). Server checks `p.redacted`, not ad-hoc field inspection. Never render on redacted placeholders. Never render `outreachConfirmedAt` to pastors or members (leader page is leader-only).
  - On crisis check-ins that are non-redacted (`shareWithLeader === true`), button label states "Log outreach" and adjacent existing crisis badge/support info stays unchanged; confirming never sets `status` or removes crisis markers.

### 5. Digest formatter contract (`digest.ts`, `weekly-digest-copy.tsx`, `leader/page.tsx`)

- Keep `formatWeeklyDigestText` and `formatDigestItem` pure (no `next-intl` or `cookies` imports in `digest.ts`).
- `WeeklyDigestTextLabels` fields after change: `summaryTitle`, `range`, `empty`, `due`, `status`, `signal` (kept as today), plus new `categories: { follow_up: string; support_request: string }` (localized from `care.kinds.follow_up` / `care.kinds.support_request`). Drop `supportFallback` (unused once raw `body` is omitted) and `WeeklyDigestTextGroup` gains required `groupId: string`. Update both callers (`weekly-digest-copy.tsx` and `digest.test.ts`) in the same PR.
- `formatWeeklyDigestText` signature: `formatWeeklyDigestText(groups, formatDate, labels, formatGroupLink)` with required fourth parameter `formatGroupLink: (groupId: string) => string`. Inside the loop, call `formatDigestItem(item, groupId, formatDate, labels, formatGroupLink)` so every link uses the enclosing group's `groupId`.
- `formatDigestItem` exact output (single line, no raw free text; `link = formatGroupLink(groupId)`):
  - `follow_up`: `${labels.categories.follow_up} (${labels.status[item.status]}, ${labels.due(formatDate(item.dueAt))}): ${link}`
  - `support_request`: `${labels.categories.support_request} (${formatDate(item.occurredAt)}): ${link}`
  - `signal`: `${labels.signal(item.code)}` (matches on-screen generic signal label, no item IDs)
  - `link` is `${origin}/leader/care/${groupId}` only. Group names in the summary header come from owned group names (existing `groupName` header line retained per `DIGEST-05` spec scenario). Raw item `title`, `body`, `subject`, and item `id`s never appear.
- `weekly-digest-copy.tsx`: delete `tEn`, `tCareEn`, `tHubEn`, `formatEn`. Use active `getTranslations("leader")`, `getTranslations("care")`, `getTranslations("leaderHub")`, active `getFormatter()` (dates follow viewer locale too), and `await siteOrigin()` from `@/lib/page-auth`.
- `app/src/app/leader/page.tsx:66-69`: map `digestGroups` to `{ groupId: group.groupId, groupName, digest }` (source objects already have `groupId` from `getLeaderGroupSnapshots`, `service.ts:927`).

### 6. Header nav helper (`site-header.tsx`)

- Export a pure helper from `site-header.tsx` (or colocated `staff-nav-links.ts` imported by `site-header.tsx`, pure and unit-testable without rendering async server components):
  `staffBaseLinks(role: "pastor" | "leader" | null, isOperator: boolean, labels: { careOverview: string; hub: string; catalog: string; groups: string; operations: string })` returning `{ href: string; label: string }[]`.
  - Pastor base: `/pastor/care`, `/pastor/hub`, `/pastor`. Leader base: `/leader`. Operator appends `/ops/pilot`. Never includes `/assistant`. Max lengths: pastor 4 (operator), pastor 3 (non-operator), leader 2 (operator), leader 1.
  - `SiteHeader` calls it with `t(...)` from existing `nav` namespace (all labels already exist in both catalogs; zero new message keys needed). `MobileNav` and `NavLink` receive the same `navLinks` array unchanged. Standalone `/assistant` route remains reachable by direct URL (not deleted or redirected in M0).
  - `openspec/changes/leader-resource-library/` can later add `/leader/resources` within the 4-link budget; M0 adds no link to non-existent routes.

## Scope and non-goals for M0

In scope: everything in PR-01 through PR-05 below plus milestone verification and one HK-week parallel observation.

Explicit non-goals (hard exclusions):

- No SQL migrations, RLS edits, RPC changes, or applying `20261220000000_care_hub_contacted_status.sql` or `20261228000000_prayer_board_journey.sql` anywhere. M0 code never requires the `contacted` SQL check-constraint value.
- No changes to `privacy.ts` projection rules, `openspec/config.yaml` invariants, `evidence_for_leader` redaction of `wantsContact`, `actor-ref.ts`, `PrayerViewTracker`, `PrayButton` emoji/seen props, or `prayer-board-journey.spec.ts`.
- No changes to `engine.ts` thresholds, `SIGNAL_ORDER`, severity levels, or `participation_gap` suggestions. No AI calls for outreach confirmation, scorecard math, digest formatting, or scripts. `/assistant` stays functional at its URL when opened directly; only its header link is removed.
- No open-door phone/handle consent column or storage. No WhatsApp Business webhook or Meta credentials. No changes to `pii.ts` or `verify/pii-scrub-baseline.json`.
- No new runtime dependencies (`package.json` and `package-lock.json` unchanged).
- `.planning/` is read-only historical input and never edited. `.claude/worktrees/*` submodules are never staged, cleaned, or committed.
- Retiring the legacy rate display is post-M0 and needs a separate owner decision after parallel-run review.

## Branch strategy and dependency graph

Base is `openui` (current branch, 4 commits ahead of `main`). Open M0 PRs with base `openui` (or stacked branches rebased and retargeted to `openui` after each prerequisite merges).

Dirty working tree rules before any execution agent touches files:

- Current working tree has unrelated edits (`site-header.tsx` brand `<span>` classes at line 49, OpenUI files, `prayer-board-journey/*` spec rewrites) and untracked planning/foundation docs. Do not run `git stash`, `git checkout --`, `git reset`, or `git add -A` / `git add .`.
- Stage M0 commits by explicit file path only (`git add -- <file>...`) and verify `git diff --cached --stat` before every commit. For `site-header.tsx`, stage only the nav hunk (`git add -p` non-interactive patch or apply hunk cleanly) so the pre-existing brand span edit at line 49 stays uncommitted unless the owner asks to include it. Never commit `prayer-board-journey/*` modifications inside M0 PRs.
- Record the exact base commit SHA (`git rev-parse HEAD`) and baseline test/typecheck results before PR-01 edits begin.

Dependency graph (sequential chain where files overlap; PR-05 is file-independent):

```text
base (openui HEAD)
  |
  v
PR-01  Scorecard measurement model, parallel CSV/UI reporting, OpenSpec contract sync, benchmark script
  |    (touches types.ts, scorecard.ts, operator.ts, scorecard UI, messages/*, care-closure-loop/*, GOALS.md)
  v
PR-02  Flag-bound outreach persistence, service action, group-timeline confirm button, repo/service parity
  |    (touches repo.ts, supabase.ts, demo.ts, service.ts confirm method, leader/care/actions.ts, timeline page)
  v
PR-03  Zero-typed-field schema defaults, deterministic scripts, weekly inline actions and guided create
  |    (touches service.ts schemas/create*, digest.ts item field, text.ts, messages/*, weekly-action-list.tsx,
  |     new weekly-item-actions.tsx, care forms, reach-out.tsx, pastor forms, leader/care/actions.ts)
  v
PR-04  Localized redacted copied digest (formatter, component, groupId plumbing, targeted spec/E2E updates)
       (touches digest.ts formatter only, weekly-digest-copy.tsx, leader/page.tsx, digest.test.ts,
        weekly-digest.spec.ts clipboard tests only, messages/*)

PR-05  Focused staff header nav and KPI-strip lock
       Branches from base (or latest openui) independently. Touches ONLY site-header.tsx nav array hunk
       (preserving uncommitted line-49 class edit), optional new staff-nav-links.ts, and new unit test file.
       Can merge any time after PR-01 or land first to clear the dirty site-header overlap early.
```

Why PR-01 -> PR-02 -> PR-03 -> PR-04 is serialized:

- PR-01 adds `outreachConfirmedAt` to `types.ts` and `scorecard.ts`, which PR-02's persistence and service action write and PR-03's weekly item reads.
- PR-02 and PR-03 both edit `service.ts` and `leader/care/actions.ts` and `messages/*.json`.
- PR-03 and PR-04 both edit `digest.ts`, `messages/*.json`, and `app/e2e/weekly-digest.spec.ts`.
- Serializing these avoids JSON merge corruption in monolithic catalogs and stale-line merge errors. Only PR-05 is parallel-safe by file set.

Review-gated set: every PR (PR-01 through PR-05) changes reporting labels or user interactions, so every PR waits for operator review and approval before merge. Subagents never merge their own PRs.

Universal PR and worker contract for execution:

- Every PR is opened ready for review (never draft). Title format `type(scope): subject`.
- PR body is 40 lines or fewer, `##` headings in this exact order with empty ones omitted: `Why`, `What changed`, `Scope`, `Tradeoffs`, `Blast Radius`, `Verification`. First line of `## Why` states the M0 goal. Long logs go in a linked committed evidence file under `docs/verification/m0/`, linked from `Verification`.
- If delegating implementation to subagents, spawn `subagent_type: "pstack:poteto-agent"` with `model: "opus"`, `effort: "xhigh"` (per `~/.claude/rules/pstack-models.md` `feature, refactoring` line), and put this first line in every kickoff:
  `Read /Users/yellow-ai-powerhouse/.claude/plugins/cache/cursor-plugins/pstack/0.15.51/skills/poteto-mode/worker.md before anything else.`
  Also give the kickoff the absolute path of this plan and the absolute poteto-mode `SKILL.md` path (`.../skills/poteto-mode/SKILL.md`), explicit allowed file list, and instruction not to touch unrelated dirty files. Verification-only subagents use `model: "opus"`, `effort: "high"` (`swarm workers` line).
- Before any commit, run `/deslop` review pass if available in session (cursor-team-kit plugin; skip with one logged line if unavailable in Claude Code) and **no-comments** review check per poteto rules. Never leave explanatory comments restating code.
- Before running Playwright on this macOS machine, use `E2E_BROWSER_CHANNEL=""` so Playwright uses bundled Chromium (per `Plan/remediation-review-findings.md` and `playwright.config.ts`).
- Run all `npm`/`npx vitest` commands from `app/`.

Benchmark and perf protocol (applies to every PR's perf box):

- Commit the rerunnable probe as `app/verify/m0-perf.ts` (PR-01 creates it; PR-02..PR-04 extend it; `app/verify/` is excluded from `tsconfig.json` and run via `app/node_modules/.bin/tsx verify/m0-perf.ts` from `app/`).
- Each probe prints JSON with `{ claim, datasetRows, workCount, errors, iterations, warmup, medianMs, minMs, maxMs, baselineMedianMs }`.
- Measure on macOS with `uptime` and `sysctl -n hw.ncpu` recorded in output. Do at least 3 warmups then 7 measured runs, interleaving baseline and candidate (A, B, A, B...) when comparing. Report median and range. Never report a single warm run.
- Guard against fake passes: every timed iteration must assert the expected `workCount` and `errors === 0` and consume its result (for example, assert `scorecard.outreach.reachableCount > 0` inside the loop and verify persisted rows read back on write probes). Record what limits the measurement in one sentence from an actual profile/counter check (not a guess).

---

## PR-01: Scorecard measurement model and parallel reporting

- Branch: `m0/pr-01-scorecard-ledger` from recorded `openui` base SHA. Base target on merge: `openui`.
- PR title: `feat(pilot): flag-bound leader-confirmed 48h scorecard with legacy parallel reporting`
- Goal / `## Why` opener: Make M0's 48-hour outreach measurement credit only explicit person-bound outreach confirmations on reachable member flags while publishing legacy and leader-confirmed rates side by side for one parallel cycle.

### Dependencies

- [ ] Base SHA recorded and baseline `npm test`, `npm run typecheck` outputs saved (`GOALS.md` baseline is 243/243 tests on 2026-12-30; verify actual current count on `openui` since `prayer-board-journey` and OpenUI work landed and re-baseline the count in `GOALS.md` G4 only if owner confirms it reflects shipped tests, otherwise report exact current count without editing G4 baseline silently).

### Files it may edit

- `app/src/lib/care/types.ts` (add `outreachConfirmedAt?: string | null` to `CheckinEvidence` and `FollowUpEvidence` only)
- `app/src/lib/pilot/scorecard.ts`
- `app/src/lib/pilot/operator.ts` (aggregate sums and `toOperatorCsv` around lines 225-252)
- `app/src/components/pilot/scorecard.tsx`
- `app/src/app/ops/pilot/page.tsx` (scorecard table headers/cells around lines 110-130)
- `app/messages/en.json` and `app/messages/zh-Hant.json` (`scorecard` and `ops` namespaces only; English mirrored for new keys)
- `app/src/lib/pilot/__tests__/scorecard.test.ts`
- `app/verify/m0-perf.ts` (new)
- `docs/verification/m0/pr-01-baseline-and-perf.json` (new evidence artifact)
- `GOALS.md` (G2 metric/target split clarification plus dated note in file documenting 2026-12-30 owner approval; do not alter other goals)
- `openspec/changes/care-closure-loop/proposal.md`, `design.md`, `tasks.md`, `README.md`, and `specs/**/spec.md` (sync all deltas once to the exact contracts and PR task numbering in this plan, including rewriting `tasks.md` into sections `1. PR-01` through `5. PR-05` with checkboxes matching this file so OpenSpec apply and this plan cannot drift)

### The one change it builds and the result you see

- One change: pure flag-bound scorecard math plus side-by-side legacy/new aggregate reporting on scorecard pages and CSV exports. No write UI in this PR.
- Result you see: on `/pastor/scorecard` and `/ops/pilot`, the leader-confirmed 48h card/rate is labeled as leader-confirmed self-report beside the legacy 48h rate and open-invitation count; both CSV exports carry explicit `legacyContactRate48h` and `leaderConfirmedContactRate48h` columns and `leader-confirmed` basis label. `flagsHint` no longer claims care notes or task creation close the 48-hour clock.

### Checkboxes

- [ ] Sync `care-closure-loop` OpenSpec artifacts to this plan's contracts:
  - `pilot-consent-and-scorecard/spec.md`: reachable denominator rule (`author.role === "member"`, `shareWithLeader === true` for check-ins, non-blank `subject` for follow-ups, all statuses kept in denominator), `openInvitationCount` aggregate-only rule, `supportResponse` rule using `resolvedAt`, `outreachConfirmedAt` validity window `>= createdAt` and `<= createdAt + 48h`, parallel legacy export with explicit column names, `legacyOnlyMetCount` (observable divergence) instead of claiming live ground-truth cross-credit counts, and update scenario field names (`outreachConfirmedAt`, `hoursToConfirmation`) to match the interface above.
  - `leader-care/spec.md`: explicit title rule (omitted or `""` -> default title, whitespace-only `"   "` -> rejected), `outreachConfirmedAt` never mutates status/crisis, and timeline/group projection visibility via `projectForViewer` `redacted === false`. Clarify `weekly-leader-digest` person-item vs guided-action metric split. Add `outreachConfirmedAt` read-back parity requirement to `dual-runtime-repositories/spec.md`.
- [ ] Write failing unit tests first in `scorecard.test.ts` before editing `scorecard.ts` (confirm red on new tests):
  - Two flags + 1 unrelated same-group care note 2h later -> new `met48h` count 0 on both flags, while `legacy.flagsMet48h` is 2 (proves parallel divergence on legacy bug).
  - `follow_up.createdAt` after flag with no `outreachConfirmedAt` -> 0 new credit even if same `subject` name appears in title (no name matching).
  - Flag A confirmed at +10h -> only A `met48h` true, `hoursToConfirmation` 10; flag B in same group unconfirmed -> false and counted in `unconfirmedCount`. Confirm A at +50h instead -> `met48h` false, `hoursToConfirmation` 50, `outreachConfirmedAt` non-null (not counted in `unconfirmedCount`), `met48hCount` 0.
  - Confirmation followed by later completion still uses `outreachConfirmedAt`. Pre-flag `outreachConfirmedAt` (negative hours) treated as invalid -> no credit.
  - Leader-authored crisis check-in (`author.role === "leader"`) excluded from reachable and open-invitation counts.
  - Non-`shareWithLeader` member crisis check-in and non-`shareWithLeader` `wantsContact` check-in increment `openInvitationCount` only (even if fixture payload carries `outreachConfirmedAt`), and produce zero entries in `outreach.flags`.
  - `wantsContact` non-crisis check-in with `shareWithLeader: true` is in reachable flags as `"contact_request"`. Named `follow_up` with `subject: "  "` excluded; `subject: "Member X"` included even when `status === "done"` (no survivorship drop). Neither `subject` string nor any name appears in `toScorecardCsv` output.
  - `support_request` flags excluded from `outreach` and `legacy` untouched for them; `supportResponse` uses `resolvedAt` (10h resolve -> `resolvedWithin48h: 1`, 60h resolve -> not within 48h).
  - `outreach.metricLabel` is `"leader-confirmed"`; `toScorecardCsv` and `toOperatorCsv` contain both `legacyContactRate48h` and `leaderConfirmedContactRate48h` headers. Empty reachable set gives `contactRate48h === null` (not NaN or 0).
  - Update only existing `scorecard.test.ts` assertions that pinned the old single-rate meaning where `flags`/`contactRate48h` legacy top-level fields were expected to change; keep top-level legacy fields unchanged so most legacy tests pass unedited.
- [ ] Implement `types.ts` field and `scorecard.ts` single-pass math + `legacy`/`outreach`/`supportResponse` summaries + serializers. Run `npx vitest run src/lib/pilot` green.
- [ ] Update `operator.ts` aggregate math, `scorecard.tsx` (two labeled rate blocks + open-invitation and support-response summary lines, no em dashes, no banned filler), and `ops/pilot/page.tsx` (two explicit rate columns, aggregate computed from summed counts). Update `scorecard` and `ops` keys in both catalogs (mirror English into `zh-Hant` for new keys). Run `npx vitest run src/__tests__/messages.test.ts src/__tests__/copy.test.ts`.
- [ ] Run `openspec validate care-closure-loop --strict` from repo root (must exit 0). Run `npm run typecheck` and `npm run lint` from `app/`.

### Verification

Unit:
- [ ] From `app/`: `npx vitest run src/lib/pilot src/__tests__/messages.test.ts src/__tests__/copy.test.ts` exits 0.
- [ ] `npm run typecheck` and `npm run lint` exit 0.

Live (real UI and export endpoints in offline demo):
- [ ] Build and start production server in demo mode (`MOCK_AI=1`, empty Supabase/OpenAI env, throwaway `DEMO_DATA_FILE`), or run targeted Playwright spec via `E2E_BROWSER_CHANNEL="" npx playwright test e2e/...`. Drive signed-in pastor `/pastor/scorecard` and operator `/ops/pilot`:
  - Pass predicate: page renders both legacy rate and leader-confirmed rate labels, `summaryContact` label includes `leader-confirmed` (via `scorecard.summaryContact` copy update), no page errors, and no `Contacted within 48h` unlabelled rate shown as the only 48h rate.
- [ ] Fetch `/api/pastor/scorecard/export` (authenticated pastor session with consent) and `/api/ops/pilot/export` (operator session):
  - Pass predicate: CSV bodies contain `legacyContactRate48h`, `leaderConfirmedContactRate48h`, and `leader-confirmed`; contain no member free-text names from seed notes; response HTTP 200.

Perf:
- [ ] Build `app/verify/m0-perf.ts` benchmark case `scorecard`: deterministic seeded generator builds a realistic 50,000-row `Evidence[]` church dataset (including member shared/unshared check-ins, support requests, follow-ups, notes) and period with at least 200 reachable flags. Measure legacy `buildLegacyContact` (or pre-edit `buildPilotScorecard` captured on base commit before edits and saved to `pr-01-baseline-and-perf.json`) vs new `buildPilotScorecard` on the same fixture, 3 warmups + 7 interleaved runs, `workCount` asserted per run and output consumed.
- [ ] Fail predicate (measure baseline first on base commit and record in evidence JSON): new median total `buildPilotScorecard` runtime > 1.5x measured base-commit baseline median on the 50,000-row fixture, OR new median > 100 ms on 50,000 rows, OR `reachableCount`/`flagsMet48h` differ from the independently computed expected probe counts (work-correctness check). Record limiter from a run profile/counter (expected limiter is per-flag hash-map pass vs legacy nested scan).

### Merge gate

- [ ] Operator reviews and approves PR-01 before merge. Merge into `openui`. Tick corresponding PR-01 checkboxes in `openspec/changes/care-closure-loop/tasks.md`.

---

## PR-02: Flag-bound outreach persistence and authorized confirmation

- Branch: `m0/pr-02-outreach-confirm` from updated `openui` after PR-01 merges.
- PR title: `feat(care): persist flag-bound outreach confirmations with projection-gated service action`
- Goal / `## Why` opener: Let leaders record an idempotent `outreachConfirmedAt` on a specific non-redacted check-in or follow-up row so M0's new G1 numerator can be produced by real user actions in both runtimes without relaxing privacy or closing crises.

### Dependencies

- [ ] PR-01 merged into `openui` (`types.ts` carries `outreachConfirmedAt`, OpenSpec tasks sections exist).

### Files it may edit

- `app/src/lib/care/repo.ts`
- `app/src/lib/data/supabase.ts` (`SupabaseCareRepo` method + `toEvidence`/`rowToEvidence` field mapping only)
- `app/src/lib/data/demo.ts` (care repo `updateOutreachConfirmation` only)
- `app/src/lib/care/service.ts` (add `confirmOutreachForFlag` and input schema; do not touch `careNoteSchema`/`followUpSchema` yet)
- `app/src/app/leader/care/actions.ts` (add `confirmOutreachAction`, extend `revalidateGroup` revalidations)
- `app/src/components/care/outreach-confirm-button.tsx` (new small client island)
- `app/src/app/leader/care/[groupId]/page.tsx` (render button on non-redacted member check-in/follow-up timeline rows; no other timeline changes)
- `app/messages/en.json` and `app/messages/zh-Hant.json` (`leader` / `care` confirm labels, English mirrored to `zh-Hant` for new keys)
- Tests:
  - `app/src/lib/care/__tests__/supabase-repo-parity.test.ts` (extend; keep all existing cases)
  - `app/src/lib/care/__tests__/privacy.test.ts` or new `app/src/lib/care/__tests__/outreach-confirmation.test.ts` (prefer new focused test file so `privacy.test.ts` assertions stay untouched)
  - `app/e2e/outreach-confirmation.spec.ts` (new focused Playwright file rather than editing existing specs)

### The one change it builds and the result you see

- One change: write path and server-authorized control for `outreachConfirmedAt` on individual non-redacted member check-in and follow-up rows.
- Result you see: on `/leader/care/<groupId>`, a non-redacted member check-in (including shared `wantsContact` and shared crisis check-ins) or follow-up shows a Log/Confirm outreach button. One click turns it into a confirmed state. Redacted anonymous placeholders have no button. Confirming a crisis check-in leaves its crisis badge and pastor visibility intact.

### Checkboxes

- [ ] Write failing tests first:
  - `supabase-repo-parity.test.ts`: `updateOutreachConfirmation` writes `outreachConfirmedAt` into `payload` merge without patching top-level `status`; calling twice with `t1` then `t2` (`t2 > t1`) results in `outreachConfirmedAt === t1` and zero second row patch; deserializers read back `outreachConfirmedAt` through `listGroupEvidence` / RPC row mapping; `DemoRepo` and mocked `SupabaseCareRepo` produce identical projected `outreachConfirmedAt` values for identical sequences.
  - `outreach-confirmation.test.ts` driving `confirmOutreachForFlag` and service views against a seeded test repo (`DemoRepo` test instance or injected test `Repo`):
    - Owned-group leader confirming a shared member check-in (`wantsContact: true, shareWithLeader: true`) sets only that row's `outreachConfirmedAt`. A second flag in the same group remains `outreachConfirmedAt` null/undefined.
    - Cross-group leader (not owner) and pastor role rejected (no write). Missing or other-church `evidenceId` rejected with no write.
    - Unshared anonymous `wantsContact` check-in and unshared crisis check-in project `redacted: true` -> rejected, row unchanged, and error response contains none of note/name/themes/contact state.
    - Non-redacted crisis check-in confirmed -> `outreachConfirmedAt` set, `crisis` still true, `projectForViewer` for pastor still returns non-null for that row, `status`/follow-up fields untouched.
    - Leader-authored check-in (`author.role === "leader"`) rejected even if owned group.
- [ ] Implement `CareRepo.updateOutreachConfirmation`, both repo implementations, and Supabase deserializer mapping. Run parity tests green before service wiring.
- [ ] Implement `confirmOutreachForFlag` in `service.ts` using `projectForViewer` result (`p !== null && p.redacted === false`), never hand-coded `shareWithLeader` branching. Wrap with input validation (`z.string().min(1).max(128)`).
- [ ] Implement `confirmOutreachAction` with try/catch returning typed result codes and `revalidatePath` for `/leader`, `/leader/care/${groupId}` (via `revalidateGroup`), `/pastor/scorecard`, `/ops/pilot`. Never import or call AI from this path.
- [ ] Build `OutreachConfirmButton` client component using `useTransition` (disable immediately on first click while pending, localized error text on failure via `role="alert"` with `data-testid="outreach-confirm-error-{id}"`). Render in leader timeline only where `p.redacted === false` and kind is member `checkin` or `follow_up` and `outreachConfirmedAt` not set; show `outreach-confirmed-{id}` state text once set. Ensure confirmed state survives page reload (server-rendered from `p.evidence.outreachConfirmedAt`).
- [ ] Add all new strings to both catalogs (English mirrored into `zh-Hant` for new keys). Keep `copy.test.ts` clean (no em/en dashes, no marketing filler). Run `messages.test.ts` and `copy.test.ts`.

### Verification

Unit:
- [ ] From `app/`: `npx vitest run src/lib/care/__tests__/supabase-repo-parity.test.ts src/lib/care/__tests__/outreach-confirmation.test.ts src/lib/care/__tests__/privacy.test.ts src/lib/pilot src/__tests__/messages.test.ts src/__tests__/copy.test.ts` exits 0.
- [ ] `npm run typecheck` and `npm run lint` exit 0. `npm test` full suite exits 0 (no regressions).

Live:
- [ ] Add `app/e2e/outreach-confirmation.spec.ts` running in offline demo mode (`E2E_BROWSER_CHANNEL="" npx playwright test e2e/outreach-confirmation.spec.ts` from `app/`). Scenario:
  1. Sign in as demo leader, accept pilot consent if gate appears, open owned group care page.
  2. Click first `outreach-confirm-*` button -> assert `outreach-confirmed-*` appears for that evidence id and sibling unconfirmed row's testid is unchanged. Reload page -> confirmed state persists (proves real store write, not optimistic UI).
  3. Assert redacted anonymous placeholder row(s) (if seeded; otherwise seed via fixture/prepare step in demo data file setup) contain zero `outreach-confirm-*` buttons.
  4. On a non-redacted crisis row, click confirm -> assert crisis marker still present; sign in as pastor and open pastor group care view -> assert that crisis evidence still appears under existing pastor crisis/flag projection.
  5. Assert zero uncaught page errors throughout.
- [ ] Pass predicate: all Playwright assertions pass in `E2E_BROWSER_CHANNEL=""` production-mode Playwright run.

Perf:
- [ ] Extend `app/verify/m0-perf.ts` case `confirm-service`: seed isolated throwaway `DEMO_DATA_FILE` store (never touch repo `.data/demo-db.json`) with 1,000 evidence rows and >=50 unconfirmed reachable flags. Measure end-to-end `confirmOutreachForFlag` service calls over 50 distinct flags (each must persist and read back non-null `outreachConfirmedAt`), compared against baseline `setFollowUpStatus` calls on equivalent rows measured first (baseline measured before implementing or on base commit via helper, recorded in `docs/verification/m0/pr-02-perf.json`), 3 warmups + 7 alternating batches.
- [ ] Fail predicate: median `confirmOutreachForFlag` latency > 1.5x baseline `setFollowUpStatus` median, OR batch p95 single call > 200 ms on local demo store, OR any timed iteration fails to persist the row (`workCount` check fails), OR repeat confirmation writes a second update (`patches.length` unchanged on mock second call assertion).

### Merge gate

- [ ] Operator reviews and approves PR-02 (interaction change) before merge. Merge into `openui`. Tick PR-02 checkboxes in OpenSpec `tasks.md`.

---

## PR-03: Zero required typed fields and inline weekly actions

- Branch: `m0/pr-03-weekly-inline-actions` from updated `openui` after PR-02 merges.
- PR title: `feat(leader): inline weekly outreach confirmation, scripts, and zero-typing care defaults`
- Goal / `## Why` opener: Let leaders complete person outreach items from `/leader` in one click with zero required typing and deterministic next-step scripts while keeping signal/support guided actions and crisis routing honest.

### Dependencies

- [ ] PR-02 merged into `openui` (`confirmOutreachAction` and `confirmOutreachForFlag` exist and are tested).

### Files it may edit

- `app/src/lib/care/service.ts` (`careNoteSchema`, `followUpSchema`, `createCareNote`, `createFollowUp` optional 6th `opts` param `{ defaultTitle?, defaultDueAt?, dedupeKey? }`, deterministic default wiring)
- `app/src/lib/care/text.ts` (`defaultCareRecordTitle` and exhaustive `outreachScriptKey` selector)
- `app/src/lib/care/digest.ts` (add `outreachConfirmedAt` to `follow_up` `WeeklyDigestItem` and populate it in `buildWeeklyDigest` ONLY; leave `formatDigestItem` untouched until PR-04)
- `app/messages/en.json` and `app/messages/zh-Hant.json` (`care` default-title keys, `leader.outreachScript` keys and button/status labels; English mirrored for new keys)
- `app/src/components/care/weekly-action-list.tsx` (replace overlay link with normal text link; render `WeeklyItemActions` inside `<li>`; keep existing `<li>` `data-testid`s and `weekly-empty-*`/`weekly-range-*` testids and on-screen `primaryText`)
- `app/src/components/care/weekly-item-actions.tsx` (new small client island)
- `app/src/app/leader/care/actions.ts` (`createWeeklyGuidedFollowUpAction` plus default-title locale pass-through in existing care actions if desired)
- `app/src/app/leader/care/[groupId]/page.tsx` (drop `required` on follow-up `title`, set `due_at` `defaultValue` to `+48h` HK date and drop its `required`, drop `required` on care-note `title` and `body`; guard empty `p.body` `<p>` render)
- `app/src/components/care/group-journey.tsx` (guard empty `milestone.body` paragraph at line 186)
- `app/src/components/care/reach-out.tsx` (`due_at` default to `+48h` HK date string, drop `required`)
- `app/src/app/pastor/care/[groupId]/page.tsx` (drop `required` on `title` and `due_at` HTML inputs or default `due_at` to `+48h` so HTML never blocks empty form submit; preserve field `name`s and `testId`s)
- `app/src/app/pastor/hub/page.tsx` (drop HTML `required` on `manual-title`; leave `name` attributes and `hub-manual-form` testid unchanged so blank body now succeeds via server default instead of failing schema)
- Tests:
  - New `app/src/lib/care/__tests__/care-defaults.test.ts` (schema/service default behavior through `createCareNote`/`createFollowUp` public service functions)
  - `app/src/lib/care/__tests__/digest.test.ts` (only add/adjust `outreachConfirmedAt` field on expected `follow_up` item objects if `toEqual` fails; do NOT change format-text tests in PR-03)
  - New `app/e2e/weekly-inline-actions.spec.ts` (do NOT edit `weekly-digest.spec.ts` or `frontend-quality.spec.ts` in PR-03)
  - `app/src/lib/care/__tests__/supabase-repo-parity.test.ts` (add guided `dedupeKey` duplicate-create parity case only)

### The one change it builds and the result you see

- One change: zero-typing in-app care defaults plus inline person confirmation and guided script/follow-up actions on weekly digest items.
- Result you see: on `/leader`, each open follow-up row has a 1-click Confirm outreach button that flips to confirmed inline without navigation. Each weekly row has an expandable pre-drafted script with copy. Signal and support rows also have a 1-click Create follow-up button (pre-filled title and 48h due date, 0 typing) that never marks any outreach flag confirmed. Care-note and follow-up forms save with empty optional title/body/due fields using defaults. Copied digest still behaves as before in this PR (PR-04 changes it).

### Checkboxes

- [ ] Write failing unit tests first in `care-defaults.test.ts` and script/digest tests:
  - `createFollowUp(group.id, leaderUser, { subject: "Member X" }, "leader", repo)` with omitted `title` and `dueAt` returns `{ ok: true }` and stored row read back via `repo.care.listGroupEvidence(group.id)` has non-empty title of length 1-120 containing no member name, `dueAt` equal to `createdAt + 48h` (within 2s tolerance of `appendEvidence` timestamp or exact when `opts.defaultDueAt` passed), `status: "open"`, `contactedAt: null`, `statusHistory: []`. Also verify omitted `subject` does not throw (`subject` defaults `""` -> stored `null`).
  - Explicit `""` title and `""` dueAt get same defaults; `"   "` title returns `{ ok: false, error: "invalid" }` with 0 rows stored; explicit `"not-a-date"` `dueAt` returns `ok: false` with 0 rows stored.
  - `createCareNote(group.id, leaderUser, { body: "Call back re 9123 4567" }, "leader", repo)` stores default title and scrubbed body (assert phone digits absent per `scrubPII` behavior); omitted `body` stores `""`. Whitespace-only title `"   "` rejected. CSV `parseConnectorCsv` validation tests (`connectors.test.ts`) still pass unchanged.
  - Guided creation with same `dedupeKey` twice yields exactly 1 stored follow-up row in `DemoRepo` and in mocked `SupabaseCareRepo` parity path (verify whether `appendEvidence` skips duplicate key or unique-violation catch path handles it, test the actual code path).
  - `defaultCareRecordTitle` returns non-empty 1-120 char strings for both locales (`"en"`, `"zh-Hant"`) and both kinds, and `outreachScriptKey` returns a message key present in both catalogs for every `Signal["code"]` (iterate all 9 codes from `SIGNAL_ORDER` or typed list) and for `follow_up` and `support_request`. Scripts contain no `item.title`, `subject`, or AI call.
  - `buildWeeklyDigest` sets `follow_up.outreachConfirmedAt` from evidence and still excludes `done` items.
- [ ] Implement schema relaxation, service defaults, `text.ts` helpers, `digest.ts` `follow_up` field, and catalog keys. Run `npx vitest run src/lib/care src/__tests__/messages.test.ts src/__tests__/copy.test.ts` green.
- [ ] Implement `createWeeklyGuidedFollowUpAction` in `leader/care/actions.ts` with Zod validation of `{ groupId, itemKey, kind, code? }`, `ownedGroup` check via `createFollowUp` (`"leader"` role), localized `defaultTitle` resolved with `getTranslations` (not interpolated with member names) and scoped `opts.dedupeKey` = `weekly-guided-follow-up:${groupId}:${itemKey}:${weekRange(nowIso()).weekStart}` passed as 6th arg to `createFollowUp(groupId, user, {}, "leader", repo, { defaultTitle, dedupeKey })` (omitted `dueAt` defaults 48h inside `createFollowUp`). Call `revalidateGroup` (including scorecard/ops revalidation from PR-02) and wrap in try/catch returning `{ ok: boolean }`.
- [ ] Update `weekly-action-list.tsx` and `weekly-item-actions.tsx`:
  - Replace `absolute inset-0` `<Link>` with a normal `<Link href={`/leader/care/${groupId}`}>` wrapping the text block (title + meta). Keep `primaryText` and `metaText` rendering unchanged, keep all existing `<li>` `data-testid` values (`weekly-item-follow-up-{id}`, `weekly-item-support-{id}`, `weekly-item-signal-{code}`) and section/range/list/empty testids.
  - Render `WeeklyItemActions` below text link with `mt-2 flex flex-wrap items-center gap-2` (or layout-consistent classes using approved type-scale utilities). Buttons are `<button type="button">` via `Button` primitive, never `<Link>` or `<a>`, so each `<li>` still has exactly 1 `<a>` (`href="/leader/care/group-demo"`).
  - Pass only resolved script string and needed IDs into the client island (never `signal.evidenceIds` or raw unprojected evidence). Disable mutating buttons synchronously on first click using local `pending` state set before `startTransition` so rapid double-clicks cannot fire twice from one pointer. Show `role="status"` inline feedback on completion/error.
- [ ] Update forms (`leader/care/[groupId]/page.tsx`, `reach-out.tsx`, `pastor/care/[groupId]/page.tsx`, `pastor/hub/page.tsx`) to remove HTML `required` on fields now defaulted by server and set `due_at` input default to local HK `YYYY-MM-DD` of `now + 48h` (compute from shared helper or existing date formatter consistent with existing date input format; `due_at` explicit date string still flows through `parseDate`). Guard empty body `<p>` renders.
- [ ] Run full unit tests, typecheck, lint, and existing E2E `weekly-digest.spec.ts`, `follow-up-lifecycle.spec.ts`, `frontend-quality.spec.ts` to prove `weekly-digest.spec.ts:117` (1 link per row), `:196-236` (title/body on-screen locators), and `frontend-quality.spec.ts:239` (`"   "` rejected) still pass UNCHANGED.

### Verification

Unit:
- [ ] From `app/`: `npm test` (100% pass, test count grows from baseline and none deleted), `npm run typecheck`, `npm run lint` all exit 0.
- [ ] Targeted proof: `npx vitest run src/lib/care/__tests__/care-defaults.test.ts src/lib/care/__tests__/digest.test.ts src/lib/care/__tests__/connectors.test.ts src/lib/care/__tests__/supabase-repo-parity.test.ts src/__tests__/messages.test.ts src/__tests__/copy.test.ts` exits 0.

Live:
- [ ] New `app/e2e/weekly-inline-actions.spec.ts` at 390x844 mobile viewport and desktop in offline demo mode, run with `E2E_BROWSER_CHANNEL="" npx playwright test e2e/weekly-inline-actions.spec.ts e2e/weekly-digest.spec.ts e2e/frontend-quality.spec.ts e2e/follow-up-lifecycle.spec.ts`:
  - Follow-up inline confirm: locate a visible `weekly-item-follow-up-*` row, click `weekly-confirm-*` once with zero `fill()` calls -> `weekly-outreach-confirmed-*` visible. Measure click count = 1 (<=2) and assert 0 required text inputs inside that `<li>` and no navigation away from `/leader` (`page.url()` pathname unchanged).
  - Guided follow-up creation from a `signal` or `support` row: click `weekly-guided-create-*` once (at most 2 clicks total including any expander if applicable, target 1 click for button itself) with 0 typed inputs -> button enters completed/disabled feedback state; reload page and assert no duplicate guided rows beyond the group page's expected count for a second click attempt (double-click test clicks twice rapidly -> at most 1 new follow-up for that item key in group view or deterministic dedupeKey verified via DB/store read).
  - Script access: open `<details data-testid="weekly-script-*">` summary (click 1) -> non-empty script text visible and `CopyButton` button visible (copy at click 2, grant `clipboard-read`/`clipboard-write` in Playwright context and assert `navigator.clipboard.readText()` returns non-empty script and contains no member name from a known fixture follow-up title).
  - Crisis signal row: contains no `weekly-confirm-*` button and after guided follow-up creation its crisis level styling/signal row is still present.
  - Zero page errors and `document.documentElement.scrollWidth <= document.documentElement.clientWidth` at 390px (G4 gate).
  - Existing `weekly-digest.spec.ts`, `follow-up-lifecycle.spec.ts`, and `frontend-quality.spec.ts` all pass WITHOUT editing them.

Perf:
- [ ] Extend `app/verify/m0-perf.ts` with end-to-end interaction probe `weekly-inline` measured against a production build (`npm run build` + `npm run start` on port 3100 with `MOCK_AI=1`, throwaway `DEMO_DATA_FILE`) via Playwright API in the script:
  - Baseline measured first (pre-change on base commit before PR-03 merge, or scripted equivalent path on current UI before applying UI edit): complete one seeded open follow-up via today's link-only flow (`/leader` row link -> `/leader/care/[id]` -> click `follow-up-mark-contacted-{id}`) and record click count, navigation count, and wall time over 7 runs.
  - Candidate: inline `weekly-confirm-*` completion from `/leader` over 7 runs, verifying stored `outreachConfirmedAt` via group-page confirmed marker or service read-back inside the script (so we never time an optimistic-only or failed action). Record both medians and ranges in `docs/verification/m0/pr-03-perf.json`.
- [ ] Fail predicate: inline median wall time is slower than baseline link-only flow, OR inline flow takes >1 click to confirm a follow-up (guided follow-up creation >2 clicks), OR any timed run fails to persist state, OR inline p95 post-click DOM update exceeds 2,000 ms on local production build. State limiter (expected: server action round trip + revalidation vs multi-page navigation on baseline).

### Merge gate

- [ ] Operator reviews and approves PR-03 (interaction change) before merge. Merge into `openui`. Tick PR-03 checkboxes in OpenSpec `tasks.md`.

---

## PR-04: Localized, redacted copied weekly digest

- Branch: `m0/pr-04-redacted-digest-copy` from updated `openui` after PR-03 merges.
- PR title: `fix(leader): localize copied weekly digest and drop raw titles and support bodies`
- Goal / `## Why` opener: Ensure leaders copy a weekly summary in their active UI locale that never leaks member names in follow-up titles, support-request bodies, or raw item evidence IDs into pasted chats.

### Dependencies

- [ ] PR-03 merged into `openui` (`WeeklyDigestItem` shape settled; `weekly-action-list.tsx` and on-screen locators already passing tests).

### Files it may edit

- `app/src/lib/care/digest.ts` (labels interface, `WeeklyDigestTextGroup.groupId`, `formatDigestItem` / `formatWeeklyDigestText` signature only)
- `app/src/components/care/weekly-digest-copy.tsx`
- `app/src/app/leader/page.tsx` (lines 66-69 `digestGroups` mapping gains `groupId`)
- `app/messages/en.json` and `app/messages/zh-Hant.json` (only if a category label key is missing; prefer existing `care.kinds.follow_up` and `care.kinds.support_request` and existing `leader` weekly keys which already have zh-Hant translations. Verify keys exist before adding any.)
- `app/src/lib/care/__tests__/digest.test.ts` (update the 3 format tests pinning old raw-text/English strings and add leak/locale tests; `buildWeeklyDigest` tests untouched)
- `app/e2e/weekly-digest.spec.ts` (edit ONLY clipboard-content assertions around lines 359-360 and the English-only-under-`zh-Hant` test around line 376. Do not touch link-count or on-screen locator assertions.)

### The one change it builds and the result you see

- One change: copied plain-text digest formatting and labels. On-screen weekly list markup and order stay identical to PR-03.
- Result you see: with UI locale `zh-Hant`, clicking Copy weekly digest puts a summary using `zh-Hant` catalog labels (for existing translated keys) and active-locale date formatting on the clipboard. Each line shows localized category/status/due or signal label plus `https://<origin>/leader/care/<groupId>` and never includes follow-up titles, support bodies, or item UUIDs. Under `en`, labels and dates are English and raw text is likewise omitted.

### Checkboxes

- [ ] Write failing unit tests in `digest.test.ts` before editing `digest.ts`:
  - Fixture with follow-up `title` containing a distinctive member name (e.g. `"Call Mrs. Cheung re loan"`) and `subject` `"Cheung"`, plus support `body` containing a private detail (`"Dad in ICU phone 91234567"`), and item `id` strings (`"follow-up-secret-id-1"`, `"support-secret-id-1"`). Assert copied output contains NONE of those substrings, and contains `categories.follow_up` label, `categories.support_request` label, status label, due text, and `.../leader/care/<groupId>` link.
  - Assert `zh-Hant` labels object produces Chinese labels (pass real `zh-Hant` catalog strings in test fixture labels, not hardcoded English masquerading as zh-Hant) and item lines appear in exact same group/item order as input `groups` (matching on-screen order), plus group name headers and week range and localized `empty` line for empty groups. Assert `groups.length === 0` returns `""`.
  - Update the exact-string expectations in existing format tests (lines ~406, ~470-471) to the new deterministic format (`${label} (${status}, ${due}): ${link}` and `${category} (${date}): ${link}`).
- [ ] Update `digest.ts` types and formatter (pure, no framework imports). Keep `singleLine` helper only if group names or labels still use it; delete unused private helpers orphans created by this change (CLAUDE.md surgical rule: remove orphans your change creates).
- [ ] Update `weekly-digest-copy.tsx` to use active `getTranslations` (`leader`, `care`, `leaderHub`), active `getFormatter()`, `siteOrigin()` from `@/lib/page-auth`, and `formatGroupLink` callback `${origin}/leader/care/${groupId}` with the required fourth argument to `formatWeeklyDigestText`. Use `supportFallback` only if needed for signal fallback, never for interpolating `body`.
- [ ] Update `leader/page.tsx` `digestGroups` mapping to include `groupId`.
- [ ] Update ONLY the clipboard assertions in `weekly-digest.spec.ts`:
  - Clipboard test asserts text contains localized category label, group link `/leader/care/group-demo`, and does NOT contain raw seeded follow-up title or raw support body substrings.
  - Replace "stays English under zh-Hant" test with test switching UI language via existing locale toggle mechanism to `zh-Hant`, copying digest, and asserting clipboard text uses `zh-Hant` catalog values for `leader.weeklySummaryTitle`, `leader.weeklyRange` (label portion), and `care.kinds` labels and contains no raw title/body. Grant clipboard permissions in test context.

### Verification

Unit:
- [ ] From `app/`: `npx vitest run src/lib/care/__tests__/digest.test.ts src/lib/care/__tests__/privacy.test.ts src/__tests__/messages.test.ts src/__tests__/copy.test.ts` exits 0.
- [ ] `npm test`, `npm run typecheck`, `npm run lint` all exit 0.

Live:
- [ ] Run `E2E_BROWSER_CHANNEL="" npx playwright test e2e/weekly-digest.spec.ts` from `app/` in production-mode offline demo. Pass predicate: 100% tests pass, including new `zh-Hant` clipboard test and raw-text-free clipboard assertions, with 0 skipped tests newly introduced.
- [ ] Also run `E2E_BROWSER_CHANNEL="" npx playwright test e2e/weekly-inline-actions.spec.ts` to confirm `copy-weekly-digest` button placement/testid changes did not disturb weekly item interactions.

Perf:
- [ ] Extend `app/verify/m0-perf.ts` case `digest-format`: build 20 groups x 50 items = 1,000 items mixed across `follow_up`, `support_request`, `signal`, with a realistic long group name and origin URL. Measure pure `formatWeeklyDigestText` over 10,000 calls per iteration after 1,000 warmup calls, 7 runs. Verify `output.length > 1000` and 0 raw titles in output on each iteration (work check).
- [ ] Fail predicate: median per-call time > 25 ms (i.e. 10,000 calls > 250 ms) on this machine OR > 1.5x pre-edit `formatWeeklyDigestText` median measured on the same input before editing `digest.ts` (record pre-edit number in `docs/verification/m0/pr-04-perf.json`). Record limiter from a quick profile/counter (expected string join/concatenation and `singleLine` regex if used; note removing `singleLine` on interpolated raw fields removes two regex passes per item).

### Merge gate

- [ ] Operator reviews and approves PR-04 (explicit diff of the two intentional E2E assertion updates vs untouched tests in PR body). Merge into `openui`. Tick PR-04 checkboxes in OpenSpec `tasks.md`.

---

## PR-05: Focused staff header navigation and KPI-strip lock

- Branch: `m0/pr-05-staff-nav` from base `openui` (can run in parallel with PR-02..PR-04 because it touches no shared files; must preserve uncommitted brand span edit).
- PR title: `feat(nav): remove standalone assistant from primary staff header and lock care KPI budget`
- Goal / `## Why` opener: Keep primary staff navigation within four links per role with weekly care and catalog/group paths obvious and free of standalone AI chat and prayer engagement counters (G4, P6).

### Dependencies

- [ ] Only base `openui` SHA recorded. Must not edit `messages/*.json` unless a truly missing key is found (all used labels already exist). Coordinate merge order so it lands after PR-01 (or first, before PR-01, since PR-01 does not touch `site-header.tsx`).

### Files it may edit

- `app/src/components/site-header.tsx` (nav array construction only; leave uncommitted brand `<span>` classes at line 49 untouched and uncommitted)
- Optional `app/src/components/staff-nav-links.ts` (pure exported helper if cleaner for unit import without Next server context; pick ONE location and delete duplicate logic)
- New `app/src/__tests__/staff-navigation.test.ts`
- New small pure KPI list export test if needed: inspect `care-brief-card.tsx` and `pastor/care/page.tsx` stat arrays first; if items are inline JSX/arrays with labels from `t(...)`, add unit assertion on pure items builder (tiny extraction in `care-brief-card.tsx` ONLY if 5-line pure move, otherwise assert via server-render or Playwright KPI DOM test inside `staff-navigation.test.ts`/E2E). Prefer Playwright KPI strip DOM assertion in existing/new E2E without refactoring `care-brief-card.tsx` at all.

### The one change it builds and the result you see

- One change: primary header link arrays and regression assertions for link budget, `/assistant` absence, and clean KPI strips.
- Result you see: pastor header shows Care, Hub, Catalog (plus Operations for operator). Leader header shows Groups (plus Operations for operator). No `/assistant` link in desktop `<nav>` or mobile menu panel (`mobile-nav-panel`). Opening `/assistant` directly by URL still renders the assistant page.

### Checkboxes

- [ ] Write failing unit tests first in `staff-navigation.test.ts` for pure `staffBaseLinks`:
  - For each role (`pastor`, `leader`) x `isOperator` (`false`, `true`), `links.length <= 4`, `links.some(l => l.href === "/assistant") === false`, `links` contains expected paths (`/pastor/care`, `/pastor/hub`, `/pastor` for pastor; `/leader` for leader; `/ops/pilot` iff operator), and every `label` is a non-empty string. Also assert uniqueness of `href` values.
  - Source invariant test (lightweight AST or exported pure function assertion): test exported pure builder, not regex over source strings. Do not pin implementation detail like variable name `baseLinks`; assert return values and href sets.
- [ ] Implement pure helper and wire `SiteHeader` to use it. Pass `navLinks` to both desktop `<nav>` and `<MobileNav links={navLinks}>` so mobile menu also drops `/assistant`. Keep `aria-label={t("primaryNav")}` and `mobile-nav-panel` testid in `MobileNav` untouched. Leave `nav` translation keys alone (`nav.assistant` remains unused or used by other pages; unused keys allowed by `messages.test.ts`).
- [ ] Run `navigation.spec.ts` via Playwright to verify 320px single-row fit (`:54-71`), `Operations` link for operator (`:80`), and `nav a` count (`:93-97`) still pass unedited.

### Verification

Unit:
- [ ] From `app/`: `npx vitest run src/__tests__/staff-navigation.test.ts src/__tests__/messages.test.ts src/__tests__/copy.test.ts` exits 0. `npm run typecheck` and `npm run lint` exit 0.

Live:
- [ ] Run `E2E_BROWSER_CHANNEL="" npx playwright test e2e/navigation.spec.ts e2e/smoke.spec.ts` unedited (must pass). Add a focused E2E check in a new small `e2e/staff-navigation.spec.ts` (not editing `prayer-board-journey.spec.ts`):
  - Signed-in leader and pastor on desktop (1280px) and phone (390px): count `header nav[aria-label] a` and open mobile menu to count links -> all visible nav links excluding brand have `length <= 4` and `0` links with `href` ending `/assistant`. Assert pastor KPI `StatStrip` on `/pastor/care` and leader care KPI strips contain no text or testid matching `prayer-seen-count` or reaction/seen counts (assert `page.locator('[data-testid="prayer-seen-count"]')` inside KPI strip containers has count 0).
  - Direct navigation to `/assistant` returns HTTP 200 (or expected page render, no redirect to `/` for signed-in staff).
  - 0 page errors and `scrollWidth <= clientWidth` at 390px and 320px.

Perf:
- [ ] UI navigation perf box: measure header navigation click-to-route commit (leader clicking primary care/home link) at 390px on local production build over 7 runs, plus DOM header link count at 320px. Baseline measured on pre-PR-05 `openui` (current header) in `docs/verification/m0/pr-05-perf.json`.
- [ ] Fail predicate: horizontal overflow (`document.documentElement.scrollWidth > clientWidth`) at 320px or 390px in any tested role state, OR median route navigation time regresses by > 20% vs pre-PR-05 baseline beyond run-to-run range (verdict `inconclusive` rather than pass if spread overlaps and exceeds threshold). Header DOM link count is <=4 by unit and E2E assertion.

### Merge gate

- [ ] Operator reviews and approves PR-05 (interaction/navigation change) before merge. Merge into `openui`. Tick PR-05 checkboxes in OpenSpec `tasks.md`.

---

## Milestone M0 exit verification (runs after PR-01..PR-05 are all merged)

Tests alone are not sufficient. Run every gate below on the merged `openui` head with `E2E_BROWSER_CHANNEL=""` and save outputs to `docs/verification/m0/final-gate.md` (and raw JSON logs beside it).

### 1. Static, unit, build, and PII regression gates

- [ ] From `app/`:
  - `npm test` -> 100% pass. Record file count and test count vs baseline (never delete coverage to pass).
  - `npm run typecheck` -> exit 0.
  - `npm run lint` -> exit 0 (or no new errors; target exit 0).
  - `npm run build` -> exit 0.
  - `E2E_BROWSER_CHANNEL="" npm run e2e` -> full Playwright production-mode suite runs on port 3100. Note `prayer-board-journey.spec.ts` is untouched by M0 and still asserts current shipped emoji/seen behavior, which is still shipped in code. Therefore full E2E must pass WITH `prayer-board-journey.spec.ts` green because M0 deliberately did not remove those features. If any pre-existing test fails on base SHA, prove it on the recorded base SHA and report it as a pre-existing failure separately rather than weakening its assertion. `care-hub.spec.ts`, `weekly-digest.spec.ts`, `follow-up-lifecycle.spec.ts`, `frontend-quality.spec.ts`, `navigation.spec.ts`, `smoke.spec.ts`, and all new M0 specs must be 100% green.
  - `node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON verify/pii-scrub.ts --baseline verify/pii-scrub-baseline.json` from `app/`. Record exit code and finding counts by leak class. Do not edit `verify/pii-scrub-baseline.json`. Requirement for M0: zero NEW leaks compared to recorded base-SHA run on identical corpus. Note openly that `GOALS.md` G1/G3 longer-term PII goals also call for reducing baseline phone/email/handle/CJK leaks; M0 does not touch `pii.ts`, so those baseline leaks remain a documented pre-M1 gate (never claim G3 scrub gate is met).
- [ ] From repo root: `openspec validate care-closure-loop --strict` exits 0, and `git status --short` on M0 branches shows no accidental commits of `.planning/`, `.claude/worktrees/*`, `package-lock.json`, `prayer-board-journey/*`, or unrelated OpenUI files.

### 2. Real browser UX proof (not only test assertions)

- [ ] Run the project `verify-leading-well` skill against the production build to drive real browser flows across member care link, leader weekly completion, group timeline outreach confirm, and pastor scorecard views at desktop and 390px. Capture screenshots and console/page-error logs into `verify/screenshots/` or `docs/verification/m0/screenshots/`. Pass predicate: all driven flows complete with 0 console errors, 0 page errors, 0 horizontal overflow at 390px, crisis member screens show Hong Kong support lines before thank-you/error copy, redacted rows never show names/notes/contact state, and inline completion works in <=2 clicks with 0 typed characters.
- [ ] Run `web-agent-testers` (one persona per independent run, per skill contract) on desktop and 390px phone profiles covering leader weekly completion, digest copy, group timeline confirm, and pastor scorecard/header navigation. Review its `REPORT.md` and screenshots, then replay its generated Playwright tests with NO model in the loop. Fix verified user-facing blockers on an M0 fix branch with their own regression tests before declaring M0 verified (or record operator-accepted non-blocking notes explicitly).

### 3. One parallel measurement cycle (M0 definition)

- [ ] Run both legacy and flag-bound scorecards side by side for at least one complete Hong Kong Monday 00:00 to next Monday 00:00 week (`weekRange` boundaries from `scorecard.ts`, timezone `Asia/Hong_Kong`).
  - In an environment with real pilot data (hosted staging/production Supabase pilot, chosen by operator): verify `/api/health` storage mode and preflight status first. M0 code needs no new migration, but existing preflight (`preflight.ts` `REQUIRED_MIGRATIONS`) already lists `20261220000000` and `20261228000000`. Report preflight output to operator; do NOT apply any SQL migration without separate explicit owner approval. Export `/api/ops/pilot/export` and `/api/pastor/scorecard/export` CSVs at start and at end of the HK week and save them under an access-controlled location (not committed to public repo if flag IDs/timestamps from a real church could be sensitive; commit only an aggregate summary table of counts/rates to `docs/verification/m0/parallel-cycle-report.md`).
  - Offline demo verification (always runnable here): run a seeded scenario over a synthetic HK week window where leaders confirm a subset of reachable flags and leave others open, plus group notes and uncontacted follow-ups created. Record `legacy.contactRate48h` vs `outreach.contactRate48h`, `openInvitationCount`, `supportResponse.rate48h`, and `legacyOnlyMetCount`, proving legacy inflation (or divergence) is visible side by side in the real export endpoints.
- [ ] Record interpretation guardrails in the report: label leader-confirmed rate explicitly as self-report; state `openInvitationCount` has zero person-closure credit; state non-opt-in anonymous crisis flags still route to pastors under existing `projectForViewer` rules and are never closed by leader taps. Retiring legacy columns/rates requires separate owner sign-off after reviewing the parallel delta (track at least 2 weeks of parallel operation per OpenSpec workflow follow-up before proposing removal).

### 4. OpenSpec close-out for M0 scope

- [ ] All tasks under PR-01..PR-05 in `openspec/changes/care-closure-loop/tasks.md` checked. Workflow follow-up items (legacy retirement after parallel observation) explicitly moved to a follow-up note or left unchecked with reason rather than silently ticking.
- [ ] Once code, E2E, and parallel-cycle code/export gates pass, archive `care-closure-loop` using the project `openspec-archive-change` skill (or `openspec` archive CLI) after owner approval so delta specs sync into `openspec/specs/`. If the legacy retirement follow-up is kept as an unchecked task inside this change, keep the change active and archive only after owner confirms the scope split; state which path was taken in `docs/verification/m0/final-gate.md`.

## What stays unproven or outside M0 (report honestly at handoff)

- Field 80% leader-confirmed outreach in real HK pilot churches (G1 target) is a pilot outcome hypothesis, not proven by code or demo runs. M0 proves measurement correctness and instrumented flow only.
- Physical phone stopwatch time on real HK hardware and Cantonese WhatsApp copy-paste behavior need a physical device pass. Playwright 390px verifies viewport and click/typing counts, not human motor speed or Meta WhatsApp app behavior.
- Whether redacted placeholders with timestamps (`createdAt` of an unshared flag) let members be guessed in tiny 3-5 person groups remains an open P1 risk flagged in the foundation report. M0 neither adds new per-item data to redacted rows nor exposes contact state on them; it does not redesign placeholder timestamps.
- Single-person silent withdrawal among non-responding anonymous members (Case C), engine `steady` survivorship/collapse bias, `participation_gap` prompts, and CJK `scrubPII` baseline leaks are deliberately untouched by M0 and remain open gates for later milestones.
- True concurrent first-write atomicity in hosted Supabase `payload` merge is bounded without a new RPC; later concurrent taps never overwrite the first stored timestamp, and repeat single-client taps do no second write. An atomic SQL `COALESCE`/`jsonb_set` RPC remains a future migration-gated hardening option if pilot telemetry ever shows concurrent first-write conflicts.
