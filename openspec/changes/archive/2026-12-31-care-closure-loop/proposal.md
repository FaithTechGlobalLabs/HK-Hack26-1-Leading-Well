# Proposal: 48-hour care closure loop and focused staff navigation

## Why

Leader follow-through is breaking between the signal and the conversation. Today the 48-hour pilot scorecard credits any same-group care note or follow-up creation after a flag, leaving member wantsContact check-ins out of the flag set, so reports can hit 100% with zero person-bound outreach. Leaders also get link-only weekly rows, required typing on care notes and follow-ups, English-only copied labels that leak raw titles and support messages, and a standalone assistant chat tab taking up to half of leader navigation. This change closes that measurement and last-20-meters gap without touching privacy projection rules or engine thresholds.

## What Changes

- **Flag-bound leader-confirmed outreach ledger**: scorecard 48-hour metrics credit only an explicit outreach confirmation stored on the specific reachable flag (`outreachConfirmedAt` in the evidence payload), never group care notes or task creation timestamps. Reachable denominator covers member-authored crisis check-ins shared with the leader, shared member contact-request check-ins, and follow-ups with a non-blank subject in any status; non-opt-in unshared flags move to a separate `openInvitationCount` with zero person-closure credit, and leader-to-pastor `support_request` tickets report response timing from `resolvedAt` separately. Metric label states `leader-confirmed` self-report, `unconfirmedCount` and `legacyOnlyMetCount` (observable divergence) explain the gap, and legacy plus new rates export side by side with explicit CSV columns during the parallel cycle while top-level legacy fields stay unchanged.
- **Explicit outreach confirmation action**: add a `CareRepo` method to record `outreachConfirmedAt` on a specific flag, exposed only for non-redacted flags visible to the leader in an owned group through `projectForViewer`. Leader confirmation never closes or resolves a crisis item that must remain with pastors and church staff.
- **Two-tap weekly completion and zero required typed fields**: weekly action items complete inline or in a modal within 2 clicks and 0 required typed inputs, carrying a pre-drafted deterministic outreach script (P7). In-app care note and follow-up schemas accept omitted title (server-derived deterministic title), optional note body, and omitted `dueAt` (default now plus 48 hours).
- **Safe localized copied digest**: copied weekly digest uses active-locale labels instead of hardcoded English `tEn`, and stops copying raw free-text follow-up titles and support-request bodies (uses localized category labels and deep links instead). Redacted or anonymous rows never reveal names, notes, bodies, themes, subjects, contact state or raw identifiers.
- **Focused staff navigation**: primary header links stay at 4 or fewer per role, `/assistant` standalone chat is removed from primary header, and prayer emoji or seen counters are kept off primary care KPI strips. Curated leader resources get a clear home within the link budget when `leader-resource-library` lands.
- **i18n and tests**: new keys exist in both `en.json` and `zh-Hant.json` with identical trees (English mirrored into `zh-Hant` per milestone rule), copy hygiene and privacy tests extended, repo parity tests updated.

## Capabilities

### New Capabilities

- `staff-navigation`: primary header link budget and placement for each staff role, exclusion of standalone assistant chat from primary navigation, and exclusion of prayer engagement counters from primary care KPI strips.

### Modified Capabilities

- `pilot-consent-and-scorecard`: 48-hour contact metrics switch from same-group proxy timestamps to flag-bound leader-confirmed outreach confirmations with explicit denominators and parallel legacy reporting.
- `leader-care`: care note and follow-up creation gains server-derived defaults for title, body and due time, and leaders gain flag-bound outreach confirmation on owned, non-redacted flags with crisis routing preserved.
- `weekly-leader-digest`: weekly action items gain inline or modal completion within two clicks with zero required typing and concrete deterministic outreach wording.
- `weekly-digest-copy`: copied summary uses the active locale's labels and omits raw free-text follow-up titles and support-request bodies in favor of category labels and links.
- `dual-runtime-repositories`: `CareRepo` outreach confirmation method and default-filled care records behave identically in `DemoRepo` and `SupabaseRepo`.

## Impact

- **Principles and goals**: serves `PRINCIPLES.md` P1, P2, P3, P5, P6, P7 and `GOALS.md` G1, G2, G3, G4.
- **Requirement trace**: extends `.planning/REQUIREMENTS.md` FOLLOW-01, FOLLOW-03, FOLLOW-04, FOLLOW-08 and DIGEST-01..DIGEST-06, and pulls v2 deferred FOLLOW-11 (one-step log contact) forward for leader weekly completion (human scope decision 2026-12-30). Follows `.planning/ROADMAP.md` Phases 1, 2, 3 and 5; scorecard changes extend the existing pilot scorecard (`.planning/` itself is not edited).
- **Layers touched**: `app/src/lib/care/types.ts`, `app/src/lib/pilot/scorecard.ts`, `app/src/lib/pilot/operator.ts`, `app/src/components/pilot/scorecard.tsx`, `app/src/app/ops/pilot/page.tsx`, `app/src/lib/care/service.ts` (schemas and new confirmation service method), `app/src/lib/care/repo.ts` and `app/src/lib/data/demo.ts` plus `supabase.ts` (`SupabaseCareRepo`), `app/src/lib/care/privacy.ts` (kept behaviorally unchanged, `projectForViewer` remains sole filter), `app/src/lib/care/text.ts`, `app/src/lib/care/digest.ts`, `app/src/components/care/weekly-action-list.tsx`, `weekly-item-actions.tsx`, `outreach-confirm-button.tsx`, `weekly-digest-copy.tsx`, `reach-out.tsx`, `group-journey.tsx`, leader and pastor care pages and actions, `app/src/components/staff-nav-links.ts`, `app/src/components/site-header.tsx`, `/api/ops/pilot/export`, message catalogs, tests and verification probes.
- **Demo and Supabase impact**: both runtimes use the existing `care_evidence.payload` JSONB for `outreachConfirmedAt`, `title` and `body`, so no new database table or column is needed. `updateOutreachConfirmation` merges only `outreachConfirmedAt` into payload, keeps the first stored timestamp on repeat, never patches the top-level `status` column, and `outreachConfirmedAt` is mapped back in both deserializers (`toEvidence` and `rowToEvidence`) for check-in and follow-up rows. Supabase writes reuse the service-role client with a fresh `select("payload")` then conditional single `update` (same boundary as `mutatePayload`); RLS policies are unchanged. `outreachConfirmedAt` renders only as a leader confirmation label on leader views and never as member or pastor contact-state disclosure.
- **Branch stack**: five stacked PRs (`m0/pr-01-scorecard-ledger`, `m0/pr-02-outreach-confirm`, `m0/pr-03-weekly-inline-actions`, `m0/pr-04-redacted-digest-copy`, plus `m0/pr-05-staff-nav` from base in a separate worktree); agents commit locally with explicit paths only and never push or merge.
- **Human approval gates before implementation**:
  - Applying the already-approved-but-unapplied `20261220000000_care_hub_contacted_status.sql` migration to any hosted environment still requires explicit owner go-ahead before running `npm run e2e` hosted or pilot cutover on `contacted` status.
  - Removing `/assistant` from primary header or changing nav labels must preserve existing `data-testid` attributes.
  - Explicitly NOT in this proposal (require separate human gates): preserving `wantsContact` on redacted placeholders (would relax the privacy projection invariant in `openspec/config.yaml`), changing `analyzeCare` thresholds or adding `participation_gap` suggestions (engine gate), member open-door phone opt-in storage (migration and consent gate), and single-person anonymous silent withdrawal (Case C product-owner decision). The 80% field outreach target in G1 is a pilot verification target, not guaranteed by code changes alone.
- **i18n copy impact**: all new labels, buttons and status text are added to `en.json` and `zh-Hant.json` with identical key trees; English text is mirrored into `zh-Hant.json` per the milestone convention, and copy hygiene rules (no em dashes or marketing filler) are enforced by `app/src/__tests__/copy.test.ts`.
- **Dependencies**: no new runtime dependencies and no package.json changes.
