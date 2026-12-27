# Proposal

## Why

Leaders already see a weekly action list per group on `/leader`, but they cannot share it with a co-leader or use it in a meeting without retyping it. This phase adds one button that copies a privacy-safe English plain-text summary matching the on-screen digest.

## What Changes

- Add one copy control on `/leader` that copies the leader's weekly digest as an English plain-text summary covering all owned groups, the Hong Kong week range, and the same action items and order as the on-screen digest.
- Extend the shared copy button with a Clipboard API attempt, a fallback copy path, an accessible `aria-live` status confirmation, and a selectable text area when copying fails.
- Add a pure plain-text formatter over the existing privacy-projected weekly digest so the copied summary cannot introduce hidden member names, notes, prayer bodies, themes, subjects, or redacted details.
- Add new English-first message keys to both message catalogs with identical key trees.

## Capabilities

### New Capabilities

- `weekly-digest-copy`: One-button copy of the privacy-safe English plain-text weekly digest summary from `/leader`, with clipboard fallback, accessible status and locale-independent English text.

### Modified Capabilities

- None.

## Impact

- Application: `app/src/lib/care/digest.ts`, `app/src/components/copy-button.tsx`, a new server component for the copy control, `app/src/app/leader/page.tsx`, and the two existing copy button call sites.
- Messages: `app/messages/en.json` and `app/messages/zh-Hant.json` gain the same new keys.
- Tests: unit coverage for the plain-text formatter and Playwright coverage for successful copy, English output under a Traditional Chinese UI locale, privacy, and forced clipboard failure.
- No database schema change, migration, RLS/RPC change, dependency, or environment change. Demo and Supabase runtimes are affected only through the existing leader snapshot read model.
