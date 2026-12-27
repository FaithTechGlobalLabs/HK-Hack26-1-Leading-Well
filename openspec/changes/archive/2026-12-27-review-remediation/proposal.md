# Proposal: Review Remediation

## Why

The adversarial review of branch `dec26-new` confirmed eight behavioral, accessibility and verification gaps despite green baseline gates: pastor and leader read paths feed raw evidence into deterministic analysis so unshared rows can change severity, trends, queue rank and hub counts; the copy control can reject on a throwing clipboard getter, leak its temporary textarea or drop keyboard focus; the 48-hour scorecard ignores `contacted` contact time and status-history timestamps; follow-up status buttons unmount without preserving focus or announcing the change; the messages test misses object-form translator bindings; two OpenSpec config rules are parsed as mappings; and the Phase 1 and Phase 2 UI lack web-agent-testers evidence. These fixes close the gaps for FOLLOW-01 to FOLLOW-03, DIGEST-01 to DIGEST-04, TRIAGE-01 to TRIAGE-05 and QUAL-01 to QUAL-06 without weakening existing invariants.

## What Changes

- Derive pastor and leader deterministic analyses, trends, leader names, queue inputs, digest inputs and hub counts from privacy-projected evidence so demo and Supabase read paths behave identically.
- Make `CopyButton` read the clipboard inside its `try`, clean up its temporary textarea in `finally`, restore focus after a successful fallback and focus/select the single persistent fallback textarea on failure.
- Count follow-up `contactedAt` and `statusHistory` contacted or done timestamps in the 48-hour first-contact calculation alongside creation and completion.
- Replace the per-button follow-up status controls with one client component that preserves keyboard focus on a stable row target after revalidation and announces the new status and actor through a polite live region on all three follow-up surfaces.
- Extend the i18n messages test to detect object-form translator bindings and guard literal keys passed through them.
- Quote the two `openspec/config.yaml` rules containing `: ` and remove the stray root Playwright scaffold while keeping `app/` and `web-agent-testers/`.
- Add regression unit and end-to-end tests plus dated web-agent-testers coverage for the Phase 1 follow-up lifecycle and Phase 2 weekly action list.

## Capabilities

### New Capabilities

- None.

### Modified Capabilities

- `pastor-care`: pastor overview, group care and hub analyses, trends, open-follow-up counts and linked-record counts derive only from pastor-projected evidence.
- `pastor-attention-queue`: queue group and follow-up entries use projected analyses and evidence, so unshared follow-ups never affect severity, reason, rank or hub stats.
- `pilot-consent-and-scorecard`: first contact includes follow-up contacted time and status-history contact entries, choosing the earliest valid timestamp at or after the flag.
- `weekly-digest-copy`: clipboard access getter throws fall through to fallback or failure UI, and fallback cleanup and keyboard focus behavior are specified.
- `follow-up-lifecycle`: a new accessibility requirement preserves keyboard focus and announces status changes with actor context on all three follow-up surfaces while keeping existing test identifiers.

## Impact

- Application: `app/src/lib/care/service.ts`, `app/src/components/copy-button.tsx`, `app/src/lib/pilot/scorecard.ts`, a new `app/src/components/care/follow-up-status-controls.tsx`, `app/src/app/leader/care/[groupId]/page.tsx`, `app/src/app/pastor/care/[groupId]/page.tsx` and `app/src/app/pastor/hub/page.tsx`.
- Tests: `app/src/lib/care/__tests__/pastor-projection.test.ts`, `app/src/lib/pilot/__tests__/scorecard.test.ts`, `app/src/__tests__/messages.test.ts`, `app/e2e/weekly-digest.spec.ts`, `app/e2e/follow-up-lifecycle.spec.ts` and dated `web-agent-testers` artifacts.
- Runtime: demo mode (`DemoRepo` + mock AI) and Supabase mode remain in parity. No database schema, migration, RLS, RPC, authentication, secret, environment or dependency change; no human approval gate applies. The drafted contacted-status migration stays unapplied.
- i18n: new or reused status and announcement wording must resolve in both `app/messages/en.json` and `app/messages/zh-Hant.json` with identical key trees, English mirrored into `zh-Hant.json` for this milestone; no full Traditional Chinese translation work.
- Tooling: `openspec/config.yaml` quoting fix and removal of the stray root Playwright scaffold; `app/package.json`, `app/package-lock.json` and `web-agent-testers/` dependencies stay unchanged.
