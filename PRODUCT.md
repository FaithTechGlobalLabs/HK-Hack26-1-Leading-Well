# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Derived from `app/README.md`, `PRD.md`, and `CLAUDE.md` (repository evidence, not a separate interview):

- **Care-group leaders** in Hong Kong churches: volunteer leaders who shepherd a small group through the week, check in weekly, follow up on absences, and plan studies and seasons. Bilingual English / Traditional Chinese; phone-first during the week, desktop for planning.
- **Care-group members**: no account; they open a capability link or QR code (usually on a phone) to share a prayer request or one-minute check-in and choose what their leader and pastor can see.
- **Pastors / church care staff**: triage early-warning signals across groups, answer leader support requests and shared prayers, and bring scattered care records (notes, events, attendance, follow-ups) into one hub. Mostly desktop.

## Product Purpose

Leading Well (Care Hub plus the original Care Group Planner) helps Hong Kong churches keep an ongoing pulse on group life: members share prayer requests and check-ins, leaders get a weekly care brief and follow-up list, pastors see deterministic early-warning signals across groups and one hub for care records, and leaders can still run the anonymous survey to needs to recommendations to session plan flow. Success means leaders follow up promptly, members feel safe to be candid, and pastors notice groups in trouble early.

## Positioning

Zero-knowledge pastoral care: anonymous-by-default, capability-link member access (no member accounts), PII-scrubbed free text before storage or LLM, deterministic early-warning severity (AI may polish wording only), viewer-specific privacy projection, and one connector-shaped hub for scattered church records.

## Operating Context

- Weekly rhythm: member check-ins and prayers through the week; leader weekly check-in, review of group pulse, follow-ups and prayer board; pastor triage of the attention queue and early-warning signals; season planning a few times a year.
- Devices: members on phones (390px wide, down to 320px); leaders phone-first, sometimes desktop; pastors desktop (1280px).
- Languages: English and Traditional Chinese (`zh-Hant`), locale from cookie, then `Accept-Language`.
- Offline demo mode (local JSON store, mock AI) is used for pilots and demos; hosted mode uses Supabase and OpenAI (Care hub is demo-only today; Supabase hosts survey and planning).

## Capabilities and Constraints

- Routes: `/care/[token]`, `/leader`, `/leader/care/[groupId]`, `/leader/seasons/[id]`, `/s/[token]`, `/pastor/care`, `/pastor/care/[groupId]`, `/pastor/hub`, `/pastor`, `/pastor/scorecard`, `/privacy`, `/ops/pilot`.
- Care evidence kinds: `checkin`, `prayer`, `care_note`, `support_request`, `event`, `attendance`, `follow_up`.
- Privacy tiers are enforced by `src/lib/care/privacy.ts#projectForViewer`; group aggregates hide breakdowns below 3 responses.
- CSV imports are all-or-nothing (max 512 KB / 1000 rows) and idempotent through dedupe keys.
- E2E suite (`app/e2e/`) asserts `data-testid` values, minimum 13px above-the-fold text, no prose dashes, calm-surface border and badge counts inside staff panels, a single `bg-primary` element in `main` on `/`, a one-row header at 320px, reduced-motion behavior, keyboard operability, and en / zh-Hant message-tree parity.
- Stack: Next.js 16 App Router, React 19, Tailwind CSS v4, next-intl, lucide-react icons. No UI kit, no animation library.

## Brand Commitments

- Product name: Leading Well (from the `nav` messages).
- Bilingual English / Traditional Chinese (`zh-Hant`) with identical key trees; Hong Kong support lines appear before thank-you copy when a crisis is detected.
- Copy voice: plain, calm, pastoral; no em dashes in rendered prose (enforced by e2e).

## Evidence on Hand

- Product docs: `app/README.md`, `PRD.md`, `PRD.zh-TW.md`, `CLAUDE.md`.
- Demo seed data (`app/src/lib/data/demo.ts`): Tuesday Night Care Group (crisis flag, declining pulse, leader support request, overdue follow-up, attendance drop) and Friday Women's Group (steady); care links `demo-care` / `demo-care-2`; survey token `demo`; season `season-demo`.
- Before screenshots: `app/verify/proofs/redesign-before/before/*.png`; earlier captures in `app/verify/screenshots/` and `app/docs/pilot/media/`.
- Tests: `app/e2e/*.spec.ts` and `app/src/**/__tests__`.

## Product Principles

- Privacy first: anonymity is the default; what each viewer sees comes from the privacy projection, never from filtering in components.
- Care over admin: the next caring action comes before settings and configuration.
- Deterministic safety: early-warning severity and signals come from the engine; AI only polishes wording.
- Calm surface: few badges, low visual noise, 13px minimum, plain actionable copy.
- One system tuned by role: members warm and mobile-first; leaders action-oriented; pastors dense triage; hub and planner a workbench.

## Accessibility & Inclusion

- Above-the-fold text at least 13px on landing, member care, survey, and staff views.
- Keyboard operability (radio scales, checkboxes, scrollable tables, attention-queue links), visible focus rings, and reduced-motion disabling transitions and animations.
- No horizontal scroll at 320px; crisis support and quick actions visible before scroll on the member page at 320x568.
- Bilingual `en` + `zh-Hant`.
