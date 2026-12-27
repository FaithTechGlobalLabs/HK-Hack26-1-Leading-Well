# Design: Review Remediation

## Context

The existing layers stay unchanged: `service.ts` owns read models and calls `privacy.ts` projection helpers, `engine.ts` owns deterministic severity/signals/stats, `scorecard.ts` owns the 48-hour metric, `CopyButton` owns clipboard behavior and the follow-up pages own rendering. The review findings are localized around how these layers are wired rather than missing infrastructure.

Current gaps:

- `getPastorCareOverview`, `getPastorGroupCare`, `getHubPageData`, `getLeaderGroupCare` and `getLeaderGroupSnapshots` call `analyzeCare` or `weeklyPulse` with raw evidence before or beside `visibleTimeline`. Supabase `evidence_for_pastor` and `evidence_for_leader` already filter unshared rows, so demo and hosted runtimes can disagree.
- `CopyButton` reads `navigator.clipboard` outside its `try`, removes the fallback textarea outside `finally`, and leaves focus on whatever element was focused before or on a removed button.
- `contactTime` counts only follow-up creation and completion, not `contactedAt` or legacy `statusHistory` contact entries.
- Each follow-up status button is an independent `ActionButton`; when revalidation replaces it, the clicked button unmounts and focus falls to `body`.
- `messages.test.ts` binds only `getTranslations("ns")`/`useTranslations("ns")`, missing object-form bindings such as `getTranslations({ locale, namespace })`.
- Two `openspec/config.yaml` rule scalars contain `: ` unquoted and are read as mappings.
- A root `npm init playwright` scaffold conflicts with `app/package-lock.json` and leaves duplicate tooling outside `app/`.

## Goals / Non-Goals

**Goals:**

- Make every deterministic analysis, trend, queue, digest and hub count in the service use privacy-projected evidence, matching Supabase RLS predicates in both runtimes.
- Make clipboard fallback leak-free and keyboard focus deterministic for success and failure paths.
- Count contacted time and legacy status-history contact entries in the 48-hour scorecard without moving boundaries.
- Keep keyboard focus and announce follow-up status changes with actor context on leader group care, pastor group care and the pastor hub.
- Guard object-form translator bindings in the messages test.
- Keep OpenSpec config valid and remove duplicate root Playwright tooling without touching `app/` or web-agent-testers artifacts.
- Leave all existing thresholds, privacy rules, test ids, message trees and dependency manifests intact.

**Non-Goals:**

- New database schema, migrations, RLS policies or RPCs, or applying `20261220000000_care_hub_contacted_status.sql`.
- Changing `engine.ts` thresholds, signals or severity logic.
- Adding runtime dependencies or changing `app/package.json` / `app/package-lock.json`.
- Full Traditional Chinese translations.
- Editing `.planning/` historical input.

## Decisions

### D-01 Project before analysis in every service read path

In `getPastorCareOverview`, build each group's `CareViewer` and call `visibleTimeline(viewer, rawEvidence)` first. Pass `timeline.map((p) => p.evidence)` to `analyzeCare` and `deriveLeaderName`; derive `prayers`, `supportRequests`, `followUps` and `hub.linkedRecords` from the same projected timeline. In `getPastorGroupCare`, project first and pass projected evidence to `analyzeCare`, `weeklyPulse` and `deriveLeaderName`. In `getHubPageData`, count `openFollowUps` from projected timeline rows of kind `follow_up` with status `open` or `contacted`. Apply the same projected-input rule to `getLeaderGroupCare` and `getLeaderGroupSnapshots`.

Why: Supabase's `evidence_for_pastor` and `evidence_for_leader` predicates filter hidden rows before the service sees them, while demo `listChurchEvidence`/`listGroupEvidence` return all rows and rely on `projectForViewer`. Projecting before analysis makes the runtime contract independent of repository behavior and keeps `privacy.ts` as the single visibility source. Alternatives rejected: filtering in each page/component (violates the privacy invariant), adding repository-side filters to demo only (does not cover future repos and duplicates privacy rules), or filtering by `shareWithPastor` in `service.ts` (would bypass `projectForViewer` redaction rules).

Projected redacted crisis rows still enter analysis (they retain crisis flags/signals without names or notes), matching `evidence_for_pastor` which returns redacted placeholders. Unshared non-crisis rows are omitted.

### D-02 CopyButton failure safety, cleanup and focus

`copyText` reads `navigator.clipboard` and `writeText` inside one `try`; any getter or promise failure falls through to `copyWithTextarea`. `copyWithTextarea` creates a readonly, `aria-hidden`, `tabIndex=-1` textarea, appends it, focuses/selects, calls `document.execCommand("copy")`, removes it in `finally`, and restores focus to the copy button if the temporary textarea took focus. The React-rendered fallback textarea uses a ref; when `state === "failed"`, an effect focuses and selects it after render. The button keeps its `role="status"`/`aria-live="polite"` region and all existing labels/test ids. Repeated failures keep exactly one fallback textarea because it is rendered declaratively and temporary elements are always removed.

Why: DOM exceptions from a throwing getter or `execCommand` must not reject the click handler or leave hidden nodes behind; keyboard users must land either back on the copy button after fallback success or on the selectable fallback text after failure. Alternatives rejected: `navigator.clipboard` feature detection outside `try` (still throws), retaining the temporary textarea on failure (duplicates the declarative fallback).

### D-03 48-hour scorecard contact timestamps

`contactTime` collects valid timestamps at or after `flagTime` from follow-up `createdAt`, `contactedAt`, `completedAt`, and `statusHistory` entries with status `"contacted"` or `"done"`; invalid/null values are ignored and the minimum wins. `open` remains `first == null` and `met48h` remains `first <= flagTime + 48h`. A contacted-only row now closes the flag at contact time; contacted-then-done credit goes to the earlier contact time; a contact before the flag followed by completion after it uses completion.

Why: matches the approved product decision and legacy/imported rows with null dedicated timestamps. Alternatives rejected: trusting only `contactedAt` (misses history) or `completedAt` (delays credit).

### D-04 Shared follow-up status control with stable focus and live announcement

Add a client component `follow-up-status-controls.tsx` used in the three pages. It renders the existing action buttons with identical `data-testid` values and action labels, receives the current status and localized labels plus bound server actions, and stays mounted across status prop changes by keying on the follow-up id outside the component (parent row key is stable). After a successful action-state response (`ok`), it moves focus to the row's stable status/row element (the parent row gets `tabIndex={-1}` and a ref/id target passed to the control) instead of the button that unmounted. It renders a sibling `role="status"` / `aria-live="polite"` element (`data-testid="follow-up-announce-{id}"`) that announces the new localized status and the actor/trail context when supplied. Errors continue through the existing `role="alert"` path.

Why: revalidation replaces the clicked button, so only a component outside the replaced button tree can observe success and restore focus; the row target survives revalidation and keeps keyboard users in context. The visible status span keeps its exact text for existing e2e assertions. Alternatives rejected: moving focus from a `ActionButton`'s `useEffect` (component unmounts), using `aria-live` on the status span directly (may not re-announce if node identity changes and changes the asserted text).

### D-05 Object-form translator detection

Factor message source scanning into an exported helper in `messages.test.ts` (or a test-local module) that records both `const t = getTranslations("ns")` / `useTranslations("ns")` and `getTranslations({ ... namespace: "ns" ... })` / `useTranslations({ ... })` bindings, including `await` and arbitrary property order. Literal keys called through either binding join the missing-key assertion. Tests exercise a synthetic object-form binding and a missing key through it.

Why: `weekly-digest-copy.tsx` binds English translators through object form, so literal keys there were unprotected. Alternative rejected: adding a second regex only for known variable names (brittle).

### D-06 OpenSpec config, scaffold cleanup and web-agent-testers

Quote the two YAML rule scalars containing `: ` in `openspec/config.yaml`. Delete the untracked root `package.json`, `package-lock.json`, `playwright.config.ts`, `tests/`, `.github/` and root `.gitignore`; keep `app/` manifests, `app/playwright.config.ts`, `app/.gitignore` and `web-agent-testers/`. Before removing root `node_modules`, verify the web-agent-testers replay command resolves `@playwright/test` from `app/node_modules` (for example via `NODE_PATH` or running from `app/` with `-c ../web-agent-testers/playwright.config.ts`) and update `web-agent-testers/REPORT.md`. Run the production demo server on port 3218 with a throwaway `DEMO_DATA_FILE`, `MOCK_AI=1` and empty Supabase/OpenAI env, then exercise Phase 1 and Phase 2 UI with nadia and tom and replay generated tests.

Why: removes the duplicate lockfile/workspace-root warning and makes the documented replay command valid without root tooling. No human approval gate applies; no dependency manifest or migration changes.

## Risks / Trade-offs

- **Leader test expectations**: projecting before analysis can remove overdue follow-ups or hidden check-ins from demo leader signals if any existing test relied on raw rows. Tests are updated only where projected behavior is the correct privacy behavior; projection rules and engine thresholds are untouched.
- **`hub.linkedRecords` definition**: becomes the size of the projected timeline rather than raw church evidence length. This matches the Supabase `evidence_for_pastor` rows and makes demo/hosted counts identical; existing seeded tests assert the projected count.
- **Live-region noise**: the polite status node updates only after a successful transition; initial render has empty text so no announcement fires on load.
- **Row focus outline**: focusing the row programmatically (`tabIndex=-1`) must not show an unwanted visible ring that breaks visual quality tests; use focus-visible styling only if needed and keep the row's existing test ids.
- **Root `node_modules` removal**: only remove it after proving web-agent-testers replay works from `app/`; if any tool still needs it, leave it but keep it untracked/ignored.

## Migration and Rollback

No schema, migration, RLS, RPC, auth, secret, environment or dependency changes. Rollback is a code/catalog revert plus restoring removed untracked scaffold files if ever needed.
