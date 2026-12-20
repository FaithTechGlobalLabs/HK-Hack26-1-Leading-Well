# Stack Research

**Domain:** Hong Kong church care hub (Leading Well) — subsequent feature additions
**Researched:** 2026-12-20
**Confidence:** HIGH (versions read from `app/package.json`; APIs verified in existing code) / MEDIUM (clipboard fallback behavior)

## Recommended Stack

No new libraries. The existing stack covers all three features (follow-up lifecycle, weekly leader digest, ranked pastor triage). Adding a dependency here would be scope, not progress.

### Core Technologies

| Layer | Choice | Version (verified) | Why it fits |
|-------|--------|--------------------|-------------|
| Framework | Next.js App Router (RSC + server actions) | `16.4.6` | Pages are server components calling `src/lib/care/service.ts`; mutations are server actions that call `revalidatePath` (already used in `app/src/app/leader/care/actions.ts`, `app/src/app/pastor/care/actions.ts`). Digest and triage are read models computed on request — no cron or queue needed. |
| UI runtime | React | `19.3.0` | Only the copy-summary button needs a client island (`"use client"`), matching `app/src/components/care/action-form.tsx` and `pray-button.tsx`. |
| Language | TypeScript (strict) | `5.x` | `FollowUpStatus`, `FollowUpEvidence`, `CareRepo` and `ProjectedEvidence` are typed in `app/src/lib/care/types.ts`, `repo.ts`, `privacy.ts`. |
| Styling | Tailwind CSS v4 via `@tailwindcss/turbopack` | `4.3.3` | Existing tokens/utilities in `app/src/app/globals.css`; reuse `Card`, `Button`, `SeverityBadge`, `ActionForm`. |
| i18n | `next-intl` | `^4.15.1` | Cookie-based locale (`en` / `zh-Hant`), messages in `app/messages/{en,zh-Hant}.json`; parity test `app/src/__tests__/messages.test.ts`. |
| Hosted data | Supabase Postgres (RLS + SECURITY DEFINER RPCs) | `@supabase/supabase-js ^2.119.0`, `@supabase/ssr ^0.12.7` | Care hub has no direct authenticated table policies; reads go through `evidence_for_leader` / `evidence_for_pastor`, writes through service-role `appendEvidence` / `mutatePayload` (`app/src/lib/data/supabase.ts`). |
| Demo data | `DemoRepo` JSON store | in-repo | Must keep feature parity with Supabase (`app/src/lib/care/__tests__/supabase-repo-parity.test.ts`). |
| Validation | `zod` | `^4.6.7` | Existing request schemas in `app/src/lib/care/service.ts` (e.g. `followUpSchema`). Extend for any new status input. |
| Tests | Vitest | `^5.1.0` | Pure engine/privacy/connectors tests in `app/src/lib/care/__tests__/`. New pure builders (`digest.ts`, `triage.ts`) test here. |
| E2E | Playwright | `^1.65.1` | `app/e2e/care-hub.spec.ts` relies on `data-testid`s; preserve them and add new ones. |

### Supporting Libraries (platform only — not npm packages)

- **Clipboard:** `navigator.clipboard.writeText()` for the copyable digest summary, with a hidden `<textarea>` + `document.execCommand("copy")` fallback because the Clipboard API requires a secure context (HTTPS or localhost) and a user gesture. No clipboard package needed.
- **Dates / Hong Kong week:** native `Date` + `Intl.DateTimeFormat`. The fixed UTC+8 Monday-start week helpers already exist in `app/src/lib/pilot/scorecard.ts` (`mondayStart`, `weekRange`, `dateInputValue`); reuse or lift the tiny helper rather than adding `date-fns`/`dayjs`.
- **Shareable text:** plain template strings assembled server-side from localized labels; no markdown/formatting library.

### Development Tools

- Existing only: `npm test` (Vitest), `npm run typecheck`, `npm run lint`, `npm run build`, `npm run e2e` (from `app/`).
- SQL assertions live in `app/supabase/tests/care_hub.sql`; hosted RLS lane needs staging credentials and stays manual this milestone.

## Installation

```bash
# None. No new dependencies for this milestone.
```

If a migration is approved (adding `contacted` to the `care_evidence.status` check), it is a new SQL file under `app/supabase/migrations/` — a database schema change and therefore a human gate per `CLAUDE.md` / `PROJECT.md`.

## Alternatives Considered

| Need | Considered | Why not |
|------|-----------|---------|
| Weekly digest scheduling | Vercel Cron / Inngest / QStash / `pg_cron` | Digest is an **in-app page view + copyable text**; computing on request from current evidence avoids new infra, jobs, delivery state, and retries. User explicitly chose in-app + copy link. |
| Digest/reminder delivery | Resend / SendGrid / WhatsApp Business API / Twilio | Out of scope (`PROJECT.md` Out of Scope); no notification infrastructure exists and email/WhatsApp delivery was declined. |
| Triage ranking | OpenAI call to rank/summarize | Violates the invariant that AI cannot change early-warning severity/signals, adds latency and cost to the pastor overview, and breaks offline demo determinism. Rank deterministically from `CareAnalysis`. |
| Digest persistence | New `digests` table | Adds schema/RLS/migration surface for a derived read model. Compute from evidence; no snapshot table until there is a real need to freeze a week. |
| Date handling | `date-fns`, `dayjs`, `luxon` | Tiny HK-week logic already exists in `scorecard.ts`; adding a date library for one helper is unnecessary. |
| Client state | Redux / Zustand / SWR | Server components + server actions + `revalidatePath` already cover state flow; copy button only needs `useState`/`useTransition`. |

## What NOT to Use

- **Job queue / cron / background workers** — no reminders or scheduled delivery in v1.
- **Notification SDKs** (email, SMS, WhatsApp Business API) — out of scope.
- **Email/WhatsApp automation** — the user asked for a copyable summary staff can paste themselves.
- **LLM-generated triage order or one-line reasons** — reasons come from existing deterministic signals (`crisis`, `support_request`, `overdue_follow_ups`, `low_trend`, `attendance_drop`, `leader_capacity`, `contact_request`); AI stays limited to existing wording polish.
- **Charts / drag-and-drop / Kanban libs** — ranked list and existing `<SeverityBadge>` / pulse trend components are enough.
- **New Supabase tables or RLS policies** for digest/triage — read models only. The only likely schema change is widening the follow-up status check constraint (requires approval).
- **Re-researching or replacing the existing stack** — this is a subsequent milestone on a working app.

## Stack Patterns by Variant

- **Demo mode (`DemoRepo`, no Supabase env):** all reads/writes go through `CareRepo`; `DemoRepo.updateFollowUp` must persist status + actor/timestamp history to `.data/demo-db.json` (or `DEMO_DATA_FILE`). Copyable digest works without network; clipboard fallback matters for non-HTTPS local previews.
- **Hosted mode (`SupabaseRepo`):** `updateFollowUp` uses service-role `mutatePayload` to patch both row columns (`status`, `completed_at`) and payload (`statusHistory`, `contactedAt`); RPC reads return the payload unchanged. Verify via parity tests; hosted migration is gated on approval.
- **Pastor triage read path:** reuse the single `care.listChurchEvidence(churchId)` call instead of per-group `listGroupEvidence` (currently `getPastorCareOverview` loads church evidence once *and* calls `listGroupEvidence` per group, which for a pastor re-runs `evidence_for_pastor` for the whole church each time — O(groups × rows)).
- **Group below cohort threshold (`MIN_COHORT = 3`):** digest/triage must not reveal suppressed aggregates; reason templates should use signal-level facts only (crisis flag, open support request, overdue follow-up count) consistent with privacy rules.

## Version Compatibility

- Next `16.4.6` + React `19.3.0` already installed and building.
- `next-intl ^4.15.1` server APIs (`getTranslations`, `getLocale`) are the pattern in every care page.
- No version changes proposed → no compatibility or lockfile risk.

## Sources

- `app/package.json` — installed dependency versions (read directly).
- `app/README.md`, `CLAUDE.md` — stack, commands, invariants, dual runtime.
- `app/src/lib/care/service.ts`, `privacy.ts`, `types.ts`, `repo.ts` — existing care service and projections.
- `app/src/lib/data/supabase.ts`, `demo.ts` — CareRepo implementations and RPC usage.
- `app/src/lib/pilot/scorecard.ts` — existing HK Monday-week helpers and 48h contact metric.
- `.planning/codebase/STACK.md`, `CONCERNS.md` — codebase map (2026-12-20).
- MDN Clipboard API (`navigator.clipboard.writeText`, secure-context requirement) — standard platform reference.
