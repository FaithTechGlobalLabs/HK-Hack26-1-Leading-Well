# Phase 2: Weekly Leader Action List - Context

**Gathered:** 2026-12-20
**Status:** Ready for planning

<domain>
## Phase Boundary

A leader opening `/leader` sees a weekly action list for each of their groups covering the current Hong Kong Monday 00:00 → next Monday 00:00 week, built only from projected evidence (`projectForViewer` / `visible*`) and the deterministic `analyzeCare` analysis. Each group's list contains visible open/contacted follow-ups due or overdue, open support requests, and active group warning signals; every item states what needs action and links to `/leader/care/[groupId]`; redacted/anonymous member details never appear. Leader and pastor mutations refresh `/leader` on next render.

Out of scope: copyable plain-text digest summary (Phase 3), pastor ranked attention queue (Phase 4), actions directly on `/leader`, email/WhatsApp/SMS delivery, new tables/migrations, new runtime dependencies.

</domain>

<decisions>
## Implementation Decisions

### Digest placement
- **D-01:** Each group's weekly action list renders inside the existing `/leader` group `Card` as a "This week" section directly under the `care-snapshot` block and above the seasons list and group settings — no new top-level digest card and no expansion of the snapshot block itself.
- **D-02:** Every group card keeps the "This week" section; when a group has no action items the section renders a muted one-line empty state (e.g. "No actions this week", localized) rather than hiding.

### Item selection rules
- **D-03:** Follow-up items are visible open/contacted follow-ups (`status === "open" || status === "contacted"`) with a due date at or before next Monday 00:00 Hong Kong time (`dueAt <= weekEnd`) — this includes follow-ups overdue from earlier weeks and ones due this week. Follow-ups with no due date are excluded.
- **D-04:** Support request items are visible support requests with `status === "open"` only (matching the engine's `support_request` signal); resolved requests drop off the list.

### Ordering & overlap
- **D-05:** Items inside a group's list are ordered by type then urgency: follow-ups first (oldest overdue first, then due date ascending), then open support requests (oldest first), then active warning signals by severity (`crisis` > `concern` > `watch`).
- **D-06:** When one or more individual overdue follow-up items are listed for a group, suppress the `overdue_follow_ups` warning signal line for that group. The signal still drives `analyzeCare` severity/summary and appears as a signal item only when active with no overdue follow-up item listed.

### Week window & signals
- **D-07:** The Hong Kong Monday 00:00 → next Monday 00:00 window (reuse `mondayStart` / `weekRange` from `app/src/lib/pilot/scorecard.ts`) frames the displayed week range and sets the follow-up due cutoff (`weekEnd`). Active warning signals and stats come from the existing 28-day `analyzeCare` unchanged; engine thresholds and signal logic stay untouched.
- **D-08:** Signal items reuse the existing localized labels from `care.signals.<code>` (via `signalLabelKey`); add new message keys only for the digest heading, week range, empty state, and item labels/actions, in both `app/messages/en.json` and `app/messages/zh-Hant.json` (English text mirrored this milestone).

### the agent's Discretion
- Exact heading copy, week-range date formatting via next-intl in `Asia/Hong_Kong`, item icons/spacing, and whether to extract a small shared digest builder/component module under `app/src/lib/care/` and `app/src/components/care/`.
- Whether the digest data is computed by extending `getLeaderGroupSnapshots` or by a separate pure digest builder function called from `/leader`; keep privacy projection in the service/privacy layer, never in page code.
- Exact wording of due-date labels and how an item's link text is composed, within copy hygiene rules (no em dashes, no filler words).

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Project and plan
- `.planning/ROADMAP.md` § Phase 2 — goal, success criteria, requirements DIGEST-01/02/03/06
- `.planning/REQUIREMENTS.md` § Weekly Leader Digest — DIGEST-01, DIGEST-02, DIGEST-03, DIGEST-06, Acceptance Criteria AC-03, Definition of Done
- `.planning/PROJECT.md` — core value, constraints, key decisions
- `.planning/SPEC.md` §2 (no new runtime dependencies), §8 (Always / Ask first / Never boundaries), §9.2 (weekly leader action list), §10 Phase 2
- `.planning/phases/01-follow-up-status-lifecycle/01-CONTEXT.md` — prior-phase decisions D-01..D-03 and follow-up status lifecycle context
- `AGENTS.md` — privacy/PII/determinism/dual-runtime/i18n invariants and verification commands

### Existing code
- `app/src/app/leader/page.tsx` — `/leader` server page; group cards, `care-snapshot`, existing testids (`group-card`, `care-snapshot`, `open-care-hub`)
- `app/src/lib/care/service.ts` — `getLeaderGroupSnapshots` (per-group evidence + `analyzeCare`), `getLeaderGroupCare`, `nowIso`, `polishAnalysis`
- `app/src/lib/care/privacy.ts` — `projectForViewer`, `visibleTimeline`, `visibleFollowUps`, `visiblePrayerBoard` (single visibility gate)
- `app/src/lib/care/engine.ts` — deterministic `analyzeCare` signals (`crisis`, `support_request`, `contact_request`, `low_trend`, `leader_capacity`, `attendance_drop`, `overdue_follow_ups`) and stats
- `app/src/lib/care/types.ts` — `Evidence`, `FollowUpEvidence`, `Signal`, `CareAnalysis`, `CareStats`, `FollowUpStatus`
- `app/src/lib/care/text.ts` — `signalLabelKey`, `localized`
- `app/src/lib/pilot/scorecard.ts` — `mondayStart`, `weekRange` Hong Kong Monday-week helpers
- `app/src/components/ui/*` — `Card`, `Badge`, `buttonVariants`; `app/src/components/care/severity-badge.tsx` — `SeverityBadge`
- `app/src/app/leader/care/actions.ts` (`revalidateGroup`) and `app/src/app/pastor/care/actions.ts` (`revalidateAll`) — both already call `revalidatePath("/leader")`
- `app/messages/en.json`, `app/messages/zh-Hant.json` — `leader`, `care.signals`, `care.stats`, `common` namespaces; key parity tested
- `app/src/__tests__/messages.test.ts`, `app/src/__tests__/copy.test.ts` — i18n key parity and copy hygiene guards
- `app/src/lib/care/__tests__/fixtures.ts` — shared evidence test builders
- `app/e2e/care-hub.spec.ts`, `app/e2e/frontend-quality.spec.ts`, `app/playwright.config.ts` — demo-mode e2e lane, existing testids, calm-surface/typography guards

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- `getLeaderGroupSnapshots(user, repo)` in `app/src/lib/care/service.ts` already loads each owned group's evidence and returns `{ groupId, analysis }` (`analyzeCare(..., scope: "leader")`); `/leader` already builds `snapshotByGroup` from it.
- `visibleTimeline` / `visibleFollowUps` / `projectForViewer` in `app/src/lib/care/privacy.ts` — only sanctioned way to read visible follow-ups and support requests.
- `mondayStart` / `weekRange` in `app/src/lib/pilot/scorecard.ts` — HK Monday 00:00 helpers (no new date library).
- `signalLabelKey` and `localized` in `app/src/lib/care/text.ts`; `care.signals.*` labels already exist in both message catalogs.
- UI primitives `Card`/`CardHeader`/`CardContent`, `Badge`, `buttonVariants`, `SeverityBadge`; `cn()` helper.

### Established Patterns
- Server components by default; pages call service functions; privacy filtering happens only in `service.ts` / `privacy.ts`, never in page code.
- Deterministic `analyzeCare` owns severity/signals/thresholds; AI may only polish summary wording (and is not used for digest ranking/reasons).
- `next-intl` server translations via `const t = await getTranslations("...")` with string-literal keys; all new keys in both catalogs (English mirrored to zh-Hant this milestone).
- Tailwind type-scale utilities only (`text-compact`, `text-body`, ...); no `text-xs`/`uppercase`; copy hygiene enforced by `copy.test.ts`.
- Server actions call `revalidatePath` after mutations; `data-testid` attributes are preserved and extended for Playwright.

### Integration Points
- `/leader` group card content between the `care-snapshot` block and the seasons list (`app/src/app/leader/page.tsx`).
- Service read model for the digest: extend `getLeaderGroupSnapshots` or add a pure digest builder in `app/src/lib/care/` consuming projected evidence + `CareAnalysis` + week window.
- Messages under the `leader` namespace (plus reuse of `care.signals.*`).
- Tests: new unit tests under `app/src/lib/care/__tests__/`, e2e in `app/e2e/`; `revalidateGroup` / `revalidateAll` already revalidate `/leader` for DIGEST-06.

</code_context>

<specifics>
## Specific Ideas

- "This week" section inside each group card, under the care snapshot.
- Empty state: muted one-line message per group card when nothing needs action.
- Follow-up item shows title, status (`open`/`contacted`), and due date; support request shows its message/subject context; signal item shows the localized `care.signals` label. Every item links to `/leader/care/[groupId]`.
- Redacted/anonymous rows never contribute member names, notes, bodies, or themes; crisis/contact signals surface only as generic localized signal items.

</specifics>

<deferred>
## Deferred Ideas

None — discussion stayed within phase scope.

</deferred>

---

*Phase: 2-Weekly Leader Action List*
*Context gathered: 2026-12-20*
