# whatsapp-leader-capture Specification

## Purpose

Authorized leaders can log scrubbed group-process notes and pastor-visible concern flags from WhatsApp without web forms, while unverified senders, forged webhooks, duplicate deliveries, unstructured chat logs and LLM auto-extraction never write care evidence.

## Requirements

### Requirement: Webhook verifies subscription and payload signatures

The WhatsApp webhook endpoint SHALL validate `GET` subscription challenges against the configured verify token and MUST reject `POST` requests with missing or invalid `X-Hub-Signature-256` HMAC-SHA256 signatures with HTTP 401 before reading content or writing data. When WhatsApp configuration is absent, the endpoint SHALL refuse processing safely without affecting app boot or health reporting.

#### Scenario: Invalid signature is rejected with zero writes

- **WHEN** a `POST` arrives with a body and wrong HMAC signature
- **THEN** response status is 401 and no care evidence or binding row is written

#### Scenario: Correct signature on verify challenge returns hub challenge

- **WHEN** `GET` arrives with the configured verify token and challenge value
- **THEN** the endpoint returns the challenge value with HTTP 200

#### Scenario: Unconfigured demo environment stays healthy

- **WHEN** WhatsApp environment variables are unset in demo mode
- **THEN** webhook processing is disabled safely and `/api/health` still reports normal application health

### Requirement: Only bound leaders write into owned groups

An inbound command SHALL write care records only when the sender WhatsApp number matches an active verified binding for a leader and the target group is owned by that leader and still active. Unbound senders or non-owned group codes MUST create zero care records and receive only a generic non-authorizing reply that leaks no group or member information.

#### Scenario: Unbound phone gets zero writes

- **WHEN** an unbound sender sends a valid-format `NOTE` command naming a real group code
- **THEN** zero evidence rows are written and the reply reveals neither member names nor group care contents

#### Scenario: Binding to another leader's group is rejected

- **WHEN** a bound leader sends a command for a group owned by someone else
- **THEN** `ownedGroup` check fails server-side and no evidence row is written

### Requirement: Deterministic NOTE and FLAG commands map to existing care evidence

With valid leader authorization and signature, `NOTE` SHALL create a `care_note` with deterministic non-empty title and scrubbed body in the owned group, and `FLAG` SHALL create an open `support_request` visible to pastors and church staff. Parsing MUST use fixed command tokens and group codes without LLM calls and record creation MUST honor consent and projection rules.

#### Scenario: NOTE creates scrubbed care note

- **WHEN** a bound leader sends `NOTE` with an owned group code followed by group observations containing a phone number
- **THEN** one `care_note` exists in that group with deterministic title and phone number removed and no LLM was called

#### Scenario: FLAG creates pastor-visible support request

- **WHEN** a bound leader sends `FLAG` with an owned group code followed by a concern description
- **THEN** one open `support_request` linked to that group and leader is created for pastors and church staff and body text is scrubbed

#### Scenario: Redacted rows stay hidden from every role

- **WHEN** projection runs over evidence touched by WhatsApp capture
- **THEN** redacted or anonymous rows never reveal names, notes, prayer bodies, themes, subjects or contact state and visibility comes from projection

### Requirement: Crisis keyword matches escalate to pastors and show support lines first

When `keywordCrisis` matches the original unscrubbed command text on `NOTE` or `FLAG`, the system MUST create or route an open pastor-visible `support_request` escalation rather than a leader-private note, and the reply MUST display Hong Kong support lines before any confirmation copy. Engine thresholds and `analyzeCare` severity rules MUST remain unchanged.

#### Scenario: Crisis wording inside NOTE escalates to pastors

- **WHEN** a bound leader sends `NOTE` text that triggers `keywordCrisis`
- **THEN** an open pastor-visible `support_request` escalation is recorded, no private-only care note hides it, and reply places Hong Kong support lines before confirmation text

### Requirement: Webhook retries dedupe by WhatsApp message ID

Each accepted message SHALL use dedupe key `whatsapp:<messageId>` under the existing church dedupe uniqueness boundary so repeated delivery of the same message identifier inserts at most one evidence row and returns an already-recorded notice on repeats.

#### Scenario: Same message delivered five times writes once

- **WHEN** a signed valid payload with one `messageId` is delivered five times
- **THEN** exactly one care record exists and four responses report it as already recorded

### Requirement: Unstructured logs and LLM parsing never persist

Text outside the supported command grammar and third-party chat thread forwards MUST be rejected without persistence. Sending WhatsApp text to an LLM is forbidden in this change and remains blocked until a separate approved change after CJK `scrubPII` and baseline PII leak gates reach zero.

#### Scenario: Freeform pasted chat without command is dropped

- **WHEN** a bound leader forwards multi-line member chat text with no `NOTE` or `FLAG` command token
- **THEN** zero care records are created and the reply prompts for the supported command format without echoing the pasted names

### Requirement: Reply and hub copy exists in both message catalogs

All new bot reply templates and hub connector status labels SHALL exist in both `en.json` and `zh-Hant.json` with identical key trees, English mirrored into `zh-Hant` for this milestone, and copy hygiene rules MUST pass.

#### Scenario: Catalog and copy checks pass

- **WHEN** messages key parity and copy hygiene tests run
- **THEN** all new WhatsApp keys exist in both files with identical trees and pass copy checks
