# Tasks

## 1. Approvals and connector/pure parser foundations

- [ ] 1.1 Obtain explicit product-owner approval for the `whatsapp_leader_bindings` migration with deny-default RLS and for new server-only env variable names (record approval reference in PR description); without approval stop before writing or applying any SQL or secrets. Verify `openspec validate whatsapp-leader-quick-notes --strict` from repo root.
- [ ] 1.2 Write pure deterministic command parser and group-code HMAC helper in `app/src/lib/care/whatsapp.ts` (`parseLeaderCommand`, `groupCodeForId`, `verifySignature256` using `node:crypto` timing-safe compare, command token constants for `NOTE`/`記錄` and `FLAG`/`關注`), with unit tests covering aliases, extra whitespace, missing code, oversized text and valid/invalid HMAC; run `npx vitest run src/lib/care/__tests__/whatsapp.test.ts` from `app/`.

## 2. Persistence, binding service and message ingest

- [ ] 2.1 Draft append-only migration `app/supabase/migrations/<approved_timestamp>_whatsapp_leader_bindings.sql` (never edit prior migrations) with `phone_e164` check, `user_id`/`church_id` references, `verified_at` and `revoked_at`, RLS enabled with no client policies, plus add version to `REQUIRED_MIGRATIONS` in `app/src/lib/pilot/preflight.ts` (do NOT apply to any hosted DB without human apply approval); verify SQL parse/constraint unit check or local Supabase validation where available.
- [ ] 2.2 Add binding lookup/upsert/revoke methods to `CareRepo` and implement in `DemoRepo` (with `DB_VERSION` bump and backward-compatible empty `whatsappBindings` normalization) and `SupabaseRepo` via service-role client; extend `supabase-repo-parity.test.ts` for binding lifecycle; run `npm run typecheck` and `npx vitest run src/lib/care/__tests__/supabase-repo-parity.test.ts` from `app/`.
- [ ] 2.3 Add `ingestWhatsAppLeaderMessage` and one-time link-code issue/verify helpers in `app/src/lib/care/service.ts` (ownership via `ownedGroup`, `scrubPII` before storage, `keywordCrisis` on original text, crisis escalation as open pastor-visible `support_request`, `dedupeKey: "whatsapp:<wamid>"`, never persist non-command text); write unit tests asserting 5x replay writes once, unbound sender writes 0, cross-owner group writes 0, `NOTE` creates scrubbed `care_note`, `FLAG` creates open `support_request`, crisis `NOTE` creates pastor-visible escalation, and `projectForViewer` projections hide private notes from unauthorized viewers with names, notes, bodies, themes, subjects and contact state never exposed on redacted rows; verify `npx vitest run src/lib/care`.

## 3. Webhook route and hub status card

- [ ] 3.1 Add all bot reply and hub labels to `app/messages/en.json` and `app/messages/zh-Hant.json` with identical key trees (English mirrored into `zh-Hant`, no em dashes or filler), store crisis reply helplines from shared helpline constant so support lines always precede confirmation text, and verify `npx vitest run src/__tests__/messages.test.ts src/__tests__/copy.test.ts` from `app/`.
- [ ] 3.2 Create `app/src/app/api/webhooks/whatsapp/route.ts` (`GET` challenge verify, `POST` raw-body HMAC verify before JSON.parse, ignore non-text/status callbacks, safe 503 when env unset, reply via mocked-in-test `fetch` with timeout, no raw text/token logging) and add route tests for signature pass/fail, env-unset health non-interference and link/note/flag/crisis flows with `MOCK_AI=1`; verify `npx vitest run` on route test and `curl /api/health` in dev smoke.
- [ ] 3.3 Update `app/src/lib/care/connectors.ts` (`WHATSAPP_INBOUND_CONNECTOR` separate from CSV list, remove `whatsapp` from `PLANNED_CONNECTORS` while keeping `google_sheets` and `church_management`), hub data in `service.ts` (`whatsappConfigured` boolean from env presence only), and hub UI card showing inbound capture status with zero CSV upload controls; update `connectors.test.ts` and hub tests to assert CSV all-or-nothing/dedupe rules unchanged and run `npx vitest run src/lib/care/__tests__/connectors.test.ts`.
- [ ] 3.4 Add leader-facing "Link WhatsApp" panel and per-group `groupCode` + `wa.me` pre-filled template link on leader group care page behind server action and `ownedGroup`, with new `data-testid="whatsapp-link-start"` and `data-testid="whatsapp-group-code"`, preserving existing testids and bilingual keys; verify `npm test` and `npm run typecheck` from `app/`.

## 4. Full verification and safety proof

- [ ] 4.1 Update `app/.env.example` with variable names and empty/placeholder values only (never real secrets); verify no `.env` or secret file is staged via `git diff --name-only`.
- [ ] 4.2 Add Playwright/API smoke in `app/e2e/` running with WhatsApp env unset to confirm `/api/health` stays healthy, hub shows unconfigured state, and `POST /api/webhooks/whatsapp` without signature returns 401; run `npm run build` and `npm run e2e` from `app/`.
- [ ] 4.3 Run full gates from `app/`: `npm test` (no deleted tests, parity green), `npm run typecheck`, `npm run lint`, `npm run build`, `npm run e2e`, and `node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON verify/pii-scrub.ts --baseline verify/pii-scrub-baseline.json` confirming zero new baseline leaks.
- [ ] 4.4 Use web-agent-testers on desktop and 390px phone to exercise the leader link panel and hub card states, review `web-agent-testers/REPORT.md` and screenshots, and replay its generated Playwright tests without a model.

## Workflow follow-up

- After separate human approval of migration application and secrets, run a controlled staging webhook verification and one real leader device test on WhatsApp before enabling production traffic; LLM free-text WhatsApp parsing stays disabled pending the CJK `scrubPII` 0/12 and baseline PII gates in G3.
