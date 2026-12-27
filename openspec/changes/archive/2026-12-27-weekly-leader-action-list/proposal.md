# Proposal: Weekly Leader Action List

## Why
Leaders currently see a care snapshot on `/leader` but no single weekly list of what needs action. To help them act on flagged needs within 48 hours, each owned group needs a focused Hong Kong Monday-to-Monday action list drawn only from privacy-projected care data and deterministic signals.

## What Changes
- Add a pure weekly digest builder and extend the leader snapshot read model to select visible follow-ups due by the week end, open support requests and active warning signals for the current Hong Kong week.
- Render a server-side "This week" section inside each `/leader` group card with safe item content, deterministic ordering, localized dates and signal labels, per-item links to group care and an explicit empty state.
- Reuse existing privacy projection, deterministic analysis, Hong Kong week helpers and `/leader` revalidation paths; add only the five digest copy keys to both message catalogs.
- Add unit coverage for selection, ordering, suppression, empty states and privacy, plus demo-mode end-to-end coverage for rendering and refresh after leader and pastor mutations.

## Capabilities
### New Capabilities
- `weekly-leader-digest`: Per-group weekly action list on `/leader` selecting visible follow-ups due by the week end, open support requests and active warning signals, with safe presentation and refresh after care mutations.

### Modified Capabilities
- None.

## Impact
- Application: `app/src/lib/care/digest.ts`, `app/src/lib/care/service.ts`, `app/src/components/care/weekly-action-list.tsx`, `app/src/app/leader/page.tsx`.
- Messages: `app/messages/en.json` and `app/messages/zh-Hant.json`.
- Tests: `app/src/lib/care/__tests__/digest.test.ts`, `app/e2e/weekly-digest.spec.ts`.
- No database migration, dependency, authentication policy, secret or environment change.
