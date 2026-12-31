# M3 verification receipts: whatsapp-leader-quick-notes

Branch: `feat/m3-whatsapp-quick-notes` (branched from M2 archive commit `6958352`). Date: 2026-12-31. Mode: offline demo (`MOCK_AI=1`, bundled Chromium via `E2E_BROWSER_CHANNEL=""`), plus configured-UI tests with fake `WHATSAPP_*` literals and stubbed `fetch`.

## Automated gates (final tree, from `app/`)

- `npm test`: 41 files, **342 tests passed** (M3 entry baseline: 308 tests / 38 files; +34 tests, +3 files; none weakened or deleted). Covers deterministic parser (`NOTE`/`FLAG`/`記錄`/`關注`, `LINK`, `UNLINK`), HMAC-SHA256 signature and verify-token constant-time checks, WhatsApp-formatted PII scrubbing in notes/messages, `keywordCrisis` on original text overriding `NOTE` into open pastor-visible `support_request`, HK helplines before confirmation on both new and duplicate crisis replies, 5x Meta retry idempotency via `dedupeKey = "whatsapp:<messageId>"`, unbound and cross-owner refusals with 0 evidence writes, one-time 10-minute link-code expiry/reuse/revocation, old DB `DB_VERSION` 8 to 9 normalization (`whatsappBindings: []`), `SupabaseCareRepo` service-role-only binding parity with mocked clients, preflight migration listing, SQL RLS contract text check, and non-ICU-tag i18n string rendering in both locales.
- `npm run typecheck`, `npm run lint`, `npm run build`: exit 0.
- `E2E_BROWSER_CHANNEL="" npm run e2e`: **89 passed, 9 skipped, 0 failed** (baseline 87 passed / 9 skipped plus 2 new `e2e/whatsapp.spec.ts` tests covering unset-env `503 { ok: false, reason: "not_configured" }` on GET and POST with `/api/health` green, unconfigured hub card with no CSV upload, and 390px Link panel with 0 overflow and pending-code generation). `WHATSAPP_*` was never added to `playwright.config.ts`.
- PII scrub baseline checker: `Baseline holds: 30 known finding keys, 633/1493 cases leak (recorded 633). No new leaks.` (`verify/pii-scrub-baseline.json` and `pii.ts` untouched; no LLM on WhatsApp intake).
- `openspec validate whatsapp-leader-quick-notes --strict`: passes.
- Comment pass: `pstack:comment-sicko` removed 25 redundant comments and kept security/contract rationale.

## Persistence and human gates

- Migration `app/supabase/migrations/20261231000000_whatsapp_leader_bindings.sql` is append-only, unapplied, enables RLS with zero anon/authenticated/public policies and revokes table access from `anon` and `authenticated`. Added to `REQUIRED_MIGRATIONS` in `preflight.ts` per task 2.1; `pilot:preflight` was never run against any database.
- Prior migrations (including `20261228000000_prayer_board_journey.sql` and `20261220000000_care_hub_contacted_status.sql`), `.planning/`, `package.json`/lockfile, staff nav files, and RLS policies were never edited. No real secrets or `.env.local` created.

## Browser and persona verification (task 4.4)

- Personas: `nadia` desktop Chromium 1280px and `tom` iPhone 14 device profile on Chromium 390x664 touch (per task 4.4's 390px requirement), on four separate demo stores (unconfigured 3321/3322, fake-configured 3323/3324). Staff consent pre-accepted.
- Reviewed `web-agent-testers/REPORT.md` (full findings; report HTML generated with `wat report`) and inspected screenshots directly (`screenshots/` holds all cited evidence because `runs/` is gitignored).
- Result: **0 WhatsApp-feature bugs** in unconfigured or configured states. Target sizes all >= 24x24 (start button 222.8x44, copy 71.7x40, deep links 171.3x40 / 235.9x40). Hub status contrast 15.21:1.
- Orchestrator Playwright checks confirmed exact `wa.me` hrefs (`https://wa.me/85251234567?text=LINK%20...` etc., no `undefined`), and 0 horizontal overflow at both 390x844 and 320x568 on leader link panel and pastor hub card.
- Staff primary header nav unchanged (leader 1 link, pastor 3 links — <= 4).
- Pre-existing issues reported, not changed in M3: 200% zoom reflow on group care page (`Weekly tools` nav, care brief, chart labels — none in WhatsApp panel), leader group crisis banner missing helpline numbers (from M2), `secondary` button token `bg-accent text-primary` contrast on shared UI primitive. Minor copy note: `commandHint` says "from this number" while unconfigured.

## Model-free Playwright replay of generated tests

All 8 new `whatsapp-*` specs in `web-agent-testers/tests/` were replayed with `@playwright/test` Chromium (`BASE_URL` pointing at one fresh production server per spec with a fresh copy of the consented baseline store and matching fake `WHATSAPP_*` env for configured traces, `/api/health` readiness verified). Temporary `web-agent-testers/node_modules` symlink used during replay and removed afterward.

Result: **8 of 8 passed**.

Trace-only hygiene fixes (recompiled with `wat compile` on the explicit 8 trace paths):
1. Added `s2` URL checkpoint (`/leader` or `/pastor/care`) after demo sign-in click before `s3` `goto` on all 8 traces (same redirect-race class as M2; caused 7/8 initial replay failures).
2. Replaced auto-captured random 8-char link codes and exact clock-time assertions with deterministic `whatsapp-pending-code` / static label checks in `nadia-whatsapp-nadia-link-panel-unconfigured` and `tom-whatsapp-tom-link-panel-390-unconfigured`.
3. Removed one exploratory misclick on `"Who can see this?"` (Prayer board disclosure below the panel) from `nadia-whatsapp-nadia-link-panel-configured`.

One replay pass was invalidated by an unrelated local process (`magpie`) already listening on fixed port 3425; final 8/8 pass used OS-assigned free ports and `/api/health` verification. That unrelated process was not touched.

## Left for human operators (stop-and-ask gates)

- Applying `20261231000000_whatsapp_leader_bindings.sql` (and `20261220000000_care_hub_contacted_status.sql`) to any database.
- Creating Meta developer app/phone number ID, setting real `WHATSAPP_*` secrets on Vercel or `.env.local`, subscribing the public webhook `https://<host>/api/webhooks/whatsapp`, and testing on a real WhatsApp phone (Workflow follow-up in change).
