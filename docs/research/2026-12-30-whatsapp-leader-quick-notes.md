# Research: Interactive WhatsApp leader quick notes and concern flags

- **Date:** 2026-12-30
- **Verdict:** adapt
- **Ask from:** Product owner feedback on P4 and P5 (2026-12-30): leaders can drop quick notes about group process and flag concerns interactively over WhatsApp, likely on their way home. Principles and goal IDs cite staged PRINCIPLES.md and GOALS.md (round-1 revision).

## Claim

Letting leaders send free-text or voice-transcribed WhatsApp messages after group (about group process and concerns) that are parsed into care-note and concern-flag records will reduce G3 care-entry clerical effort (0 required typed fields, notes captured in <=1 minute away from a desk) without breaking P1 member privacy or P2 crisis routing.

## Principles check

- P4 (revised) explicitly supports interactive WhatsApp capture of leader-authored group notes and concern flags over web forms — narrower and safer than pasting whole third-party chat threads (still rejected in `2026-12-30-llm-paste-in-whatsapp-intake.md`).
- P1 gate: notes mention members by name (`黃太`, `陳師奶`, `李生` all leaked past `scrubPII` in our 12-string corpus on 2026-12-30). Any LLM parsing step is blocked until CJK `scrubPII` reaches 0 of 12 red-team leaks (G3 hard gate). Before that gate is met, capture can run non-LLM: interactive WhatsApp quick-reply/list buttons plus `keywordCrisis` deterministic safety net and human review.
- P2 gate: a leader flagging a concern over WhatsApp does not make the leader solely responsible. `keywordCrisis` runs on original text and crisis hits route to pastors/church staff immediately under `projectForViewer`, with Hong Kong support lines surfaced where member-facing.
- P5 fit: WhatsApp message replaces multi-field web forms, but only if output is a tidy one-tap confirmation card (never a raw unreviewed paste saved into evidence).
- Transport finding (codebase evidence): `PLANNED_CONNECTORS` (`connectors.ts:421`) has `whatsapp` with `transport: "webhook"` and `status: "planned"`. Outbound `wa.me` click-to-chat links CANNOT receive leader replies back into Leading Well; interactive inbound capture requires WhatsApp Business Cloud API (or Twilio WhatsApp) webhook, Meta app/phone-number credentials, webhook signature verification, and retry dedupe keys.

## Goals check

- Goals served: G3 (0 required typed fields, >=95% correct group/intent mapping on 50-case leader-note fixture, 0/12 CJK leaks before LLM) and G2 (less time on care admin). Also supports P5 zero-clerical-tax intent.
- Baselines measured 2026-12-30: 0 WhatsApp messages ingested today; `careNoteSchema` requires `title` + `body`; `followUpSchema` requires `title` + `dueAt`; `scrubPII` CJK leaks 7/12 strings (4/4 CJK honorific/standalone names); 51/51 privacy/connectors/follow-up/digest/messages tests green.
- Guardrails: 0 duplicate rows on webhook retries, 0 unconfirmed raw strings persisted, 0 unscrubbed text to LLM, 0 crisis flags closed without pastor/staff visibility.

## Cheapest falsifying check

Rung 2 (docs and schema check — done: transport is webhook-only and outbound `wa.me` cannot receive) and Rung 3 scratch spike in `/tmp` (no repo code changes yet):
1. Build a 50-case labeled fixture of realistic Cantonese/English leader group notes (group-process note vs member concern vs crisis concern; multiple small groups). Pre-registered thresholds: >=95% correct intent+group mapping after 1 confirmation tap on the non-LLM structured-button flow, or on LLM extraction ONLY after `scrubPII` hits 0/12 CJK leaks and 0 phone/email/handle baseline failures.
2. Webhook dedupe test: replay the same WhatsApp `message_id` 5 times -> exactly 1 evidence draft created (mirrors existing `ingest.ts` dedupeKey invariant).
3. Adapt triggers already applied before build: (a) require human confirmation before writing care records; (b) split non-LLM structured capture (buildable now) from LLM free-text parsing (gated on 0/12 CJK `scrubPII` leaks); (c) budget WhatsApp Business webhook setup (Meta Cloud API or Twilio) as a real connector dependency rather than assuming `wa.me` suffices.

## Observation vs interpretation

Observation: `wa.me` links open a pre-filled chat on the leader's phone but return no data to our server; receiving messages needs an inbound webhook. `scrubPII` missed 4/4 tested Cantonese honorific/name patterns today. Existing `ingest.ts` already provides SHA-256/connector-external-id dedupe patterns and all-or-nothing validation we can reuse for webhook idempotency. Interpretation: interactive leader WhatsApp notes are viable and valuable, but the cheapest safe first slice is structured WhatsApp interactive replies + human confirmation, not free-form LLM summarization of messy Cantonese text on day one.

## Next steps (require human approval before implementation)

1. Product owner decision on WhatsApp transport: Meta WhatsApp Business Cloud API (official, template/webhook rules, per-conversation pricing to confirm for HK) vs Twilio WhatsApp. No migration or external account creation without approval.
2. Run `verify-pii-scrub` protocol to fix CJK honorific/name rules in `pii.ts` and add the 12-case corpus plus variants to regression tests.
