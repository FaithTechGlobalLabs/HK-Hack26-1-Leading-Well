# Design

## Context

Existing helpers reused:
- `service.ts`: `ownedGroup(user, groupId)` (role/group ownership), `scrubPII` (mandatory before storage), `keywordCrisis` (safety net on original text), `createCareNote` and `requestSupport` patterns, `requireCareRepo(repo)`. `SupportRequestEvidence` stores `message` (not `body`) and is already surfaced to pastors as open support requests; `engine.ts` `crisis` severity signal intentionally comes only from member/prayer `crisis` flags, while `support_request` emits a pastor-relevant concern signal.
- `CareRepo.appendEvidence(items)` already returns `{ inserted, skipped }`, and `care_evidence` has `unique (church_id, dedupe_key)`. Native `EvidenceSource` is `{ kind: "native", channel: "care_note" | "support_request" }`, avoiding any change to `connector_id` SQL check constraints or `ImportConnectorId` unions.
- `PLANNED_CONNECTORS` in `connectors.ts` currently lists `whatsapp` with `transport: "webhook"` and `status: "planned"`.
- `node:crypto` HMAC-SHA256 and timing-safe comparison require zero new packages (`config.yaml` forbids new runtime dependencies this milestone).

## Decisions

1. **Command grammar instead of LLM extraction (Slice 1).**
   - Accepted after the sender signature check:
     - `NOTE <groupCode> <text>` (alias `記錄`): group-process `care_note`.
     - `FLAG <groupCode> <text>` (alias `關注`): pastor-visible open `support_request`.
   - `groupCode` is a short non-sequential code per group derived as uppercase base32 of HMAC(groupId, groupCodeSalt).slice(0,6) shown on the leader's group page with a one-tap copy/deep-link button (`https://wa.me/<botPhone>?text=...` pre-fills command template with groupCode so leader does not memorize codes). HMAC salt comes from server secret env; codes never reveal sequential group counts.
   - Keep text cap at 1000 chars (`requestSupport` already slices scrubbed `message` to 1000; care note body capped well below 2000 after scrub).
   - Freeform multi-line forwards without exact command token + known group code are rejected and never echoed back in replies (prevents leaking pasted third-party names back into notifications or logs).

2. **Verified phone-to-leader binding with one-time codes.**
   - Additive append-only migration for `whatsapp_leader_bindings` (`id uuid pk`, `user_id uuid`, `church_id uuid`, `phone_e164 text` with length/format check, `verified_at timestamptz`, `revoked_at timestamptz null`, unique active index on `(user_id, phone_e164)` or phone lookup key). **RLS: enable RLS with zero client policies (deny-default)** and access only through service-role server client (`createSupabaseServiceClient`) behind `service.ts` checks, mirroring existing server-only write boundaries. Note: adding a service-role table is an explicit **human migration + RLS approval gate**.
   - Link flow: logged-in consented leader clicks "Link WhatsApp" on group care page -> server action generates a 6-character alphanumeric one-time code bound to `userId` (stored in `whatsapp_leader_bindings` as `pending_code` + expiry 10 minutes, or HMAC-signed code verified statelessly). Prefer stateless HMAC code `base64url(userId|exp).sig` (8-12 chars, 10 min expiry) so issuing a link code needs **no table write**, and the table row is inserted only when the inbound `LINK <code>` message arrives from the WhatsApp phone and HMAC validates. This also proves the sender controls that WhatsApp number.
   - `UNLINK` or web "Unlink" revokes binding (`revoked_at` set).

3. **Webhook route and signature verification.**
   - `GET /api/webhooks/whatsapp`: compares `hub.mode === "subscribe"` and `hub.verify_token` with env `WHATSAPP_VERIFY_TOKEN` (timing-safe string compare) -> returns raw challenge text `200`, else `403`.
   - `POST /api/webhooks/whatsapp`: read raw body via `await req.text()`, compute `sha256=` HMAC with `WHATSAPP_APP_SECRET`, compare timing-safe with `X-Hub-Signature-256` before `JSON.parse`. Invalid -> `401` with empty body.
   - Parse only `entry[].changes[].value.messages[]` of `type === "text"` (ignore status callbacks `statuses`, media or reactions). Send reply via Meta Cloud API `POST https://graph.facebook.com/v21.0/{phone_number_id}/messages` using platform `fetch` with short timeout and never log raw text or tokens. Unit tests mock `fetch` and never hit network. When env is absent, route returns `503` JSON `{ ok: false, reason: "not_configured" }` and never blocks `next build`.

4. **Message ingest flow in `service.ts` (`ingestWhatsAppLeaderMessage`).**
   - Step 1: lookup active binding by sender phone (E.164 normalized). Not found -> generic reply ("Link your WhatsApp from your leader care page first") with 0 DB writes. Return `accepted: false` (webhook still returns HTTP 200 to Meta once signature valid so Meta does not retry storms).
   - Step 2: parse command deterministically (`NOTE`/`記錄` or `FLAG`/`關注` + groupCode + non-empty text). Unknown/blank -> reply with format hint, 0 writes.
   - Step 3: load user and verify `ownedGroup(user, group.id)` and active group. Build lookup of leader's owned groups to map `groupCode` (pure HMAC code comparison over owned group IDs — constant-time compare).
   - Step 4: run `keywordCrisis(originalText)` on unscrubbed text.
     - If crisis: create `support_request` (open, `leaderId`/`leaderName`, scrubbed `message`, `dedupeKey: "whatsapp:<wamid>"`, native source) so pastors/staff immediately see it as open support concern, and return reply template `whatsapp.crisisReply` rendering Hong Kong helplines (`HELPLINES` data or shared constant) BEFORE confirmation sentence, plus guidance to contact emergency/pastoral help now. Engine `crisis` signal rules remain unchanged (explicitly documented: member `crisis` signal stays member check-in/prayer-derived; leader escalation uses open `support_request`).
     - If non-crisis `FLAG`: create `support_request` via `requestSupport`-equivalent builder with `dedupeKey: "whatsapp:<wamid>"`.
     - If non-crisis `NOTE`: create `care_note` with `authorId`/`authorName` of leader, scrubbed `body` (`scrubPII`), deterministic localized `title` (`care.noteDefaultTitle` by HK date), `subject: null`, `shareWithPastor: false` (leader keeps default private-to-leaders note; `projectForViewer` controls who sees it). Never store raw unscrubbed text in logs, replies or payloads.
   - Step 5: call `care.appendEvidence([item])` (or optional `dedupeKey` parameter on `createCareNote`/`requestSupport`). If `skipped === 1`, reply `whatsapp.alreadyRecorded` (with support lines first if `keywordCrisis` still matches original). If `inserted === 1`, reply `whatsapp.saved` + path link to leader group page (`siteOrigin()`).

5. **Hub connector representation without CSV contamination.**
   - Keep `IMPORT_CONNECTORS` (4 CSV specs) unchanged. Move `whatsapp` out of `PLANNED_CONNECTORS` into a small separate exported descriptor `WHATSAPP_INBOUND_CONNECTOR` (or status field `"inbound_webhook"` separate from CSV list) and render its card in `hub` UI with status derived from server boolean `whatsappConfigured` (env present booleans only, never secret values). Keep `google_sheets` and `church_management` in `PLANNED_CONNECTORS`. Update `connectors.test.ts` accordingly (tests updated to new contract, all-or-nothing CSV tests unchanged).

## Privacy, determinism and runtime parity

- All visibility of saved notes/support requests is through `projectForViewer` and existing RPC/RLS boundaries; WhatsApp code never filters evidence for rendering pages. Redacted or anonymous rows never reveal names, notes, prayer bodies, themes, subjects or contact state.
- No LLM call occurs anywhere in webhook intake, parsing or crisis detection (`keywordCrisis` + deterministic templates only; `MOCK_AI` irrelevant).
- Both `DemoRepo` and `SupabaseRepo` support binding lookup/insert/revoke through `CareRepo` methods and dedupe via `appendEvidence` `dedupeKey`. Bump `DemoRepo` `DB_VERSION` so old JSON seed files reload cleanly with `whatsappBindings: []`.

## Human approval gates, rollback and migration steps

- **Gate 1 (migration + RLS):** apply new `whatsapp_leader_bindings` migration only after explicit product-owner approval; verify `pg_policies` shows no public/anon/authenticated client access (service-role only).
- **Gate 2 (secrets & env):** owner supplies Meta app secret, verify token, access token and phone number ID in environment settings; `.env.example` documents variable names with placeholder values only.
- **Gate 3 (Meta webhook subscription):** owner configures callback URL `https://<host>/api/webhooks/whatsapp` in Meta developer console. Local and CI tests run against signed synthetic payloads only; no live credentials needed in repo or tests.
- **Rollback:** unset webhook env vars (or disable subscription in Meta console) to immediately stop intake without affecting CSV hub, care pages or `DemoRepo` reads. Tables can remain unused (append-only policy respected; no drop migration in rollback).

## Open questions

- Meta per-conversation service pricing for HK numbers and whether the church already owns a Meta Business portfolio are ops decisions for the owner before Gate 3; they do not change offline specs, tasks or the code architecture.
