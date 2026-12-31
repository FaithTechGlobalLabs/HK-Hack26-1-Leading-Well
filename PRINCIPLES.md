# Design Principles

The durable decision rules for this project, in priority order. When two
principles conflict, the earlier one wins. Agents: load this file before
proposing options on any tradeoff. Humans approve changes to this file.

## P1 — Protect candor boundaries before follow-up convenience or metrics

**Rule:** When deeper tracking, identity inference (including timestamp-based guessing of redacted items), or engagement scoring conflicts with a member's explicit anonymity or sharing choice, we choose the member's boundary.
**Because:** Members self-censor when they suspect profiling or linkage; without candor the early-warning signal itself degrades. A persistent browser identifier added for prayer-board seen counts already traded the unlinked-intake promise for a vanity counter.
**Example:** Rejects using a 400-day cookie to track member reactions or longitudinal pulse; on an unshared anonymous signal, never try to infer who wrote it — offer an open invitation or a voluntary member-initiated contact link.

## P2 — Equip leaders for group care; route crisis to pastors and staff

**Rule:** When a care need is everyday group life, member follow-through, or group formation within a volunteer leader's remit, we choose equipping the leader (concrete next step plus biblical, spiritual, and group-leading resources) over routing it to a pastor queue; when a signal is crisis or beyond a volunteer's remit, we choose routing to pastors and church staff over leaving it with the leader alone.
**Because:** Leaders can grow in biblical knowledge, spiritual depth, and group-leading skill (36% of churches give leaders no training), and pastors already report 24/7 on-call pressure (67%) and overwhelm (57%). But volunteers must never carry a crisis alone — crisis mishandled or delayed endangers a person and breaks church trust.
**Example:** Non-crisis prayer or care concerns get a leader next action and curated group-study choices, not another pastor-queue badge. A crisis check-in routes immediately to pastors/church staff per `projectForViewer` privacy rules and shows Hong Kong support lines to the member first; it is never closed by a leader's tap alone. Conflict with P1 resolves in P1's favor: routing to pastors uses the existing privacy projection and never forces deanonymization.

## P3 — Credit only person-bound outreach confirmations, never proxies or task creation

**Rule:** When measuring 48-hour care response, we credit an explicit outreach confirmation bound to that flag over group-scoped notes, engagement counters, or follow-up task creation, and we label the metric leader-confirmed rather than verified conversation.
**Because:** Reactions, notes, and task creation can all rise while the person in trouble is never called; today one group note credits every group flag, and `follow_up.createdAt` lets creating a reminder count as contacting someone. Leader self-confirmation is still self-report, so denominators and limits must be explicit.
**Example:** Rejects using prayer emoji reactions, seen counts, `care_note.createdAt`, or `follow_up.createdAt` toward 48-hour contact rates, and excludes non-reachable anonymous flags from person-outreach targets rather than pressuring leaders to guess who wrote them.

## P4 — Capture and bridge care through WhatsApp instead of a second inbox

**Rule:** When choosing how leaders log group-process notes, flag concerns, or reach out between Sundays, we choose interactive WhatsApp capture and outreach bridges over requiring an in-app form or building a standalone chat inbox, provided human confirmation, PII scrubbing, and privacy tiers still apply.
**Because:** Leaders process group life on the way home inside WhatsApp, not inside another app; competitor SMS tools get no replies and competitor group chat requires a separate app. A second inbox decays into an unchecked graveyard between Sundays, while notes that skip scrubbing or confirmation leak private names or create false records.
**Example:** Supports a leader sending a WhatsApp message or voice note after group ("group tired tonight, Ka Yan's mum in hospital, flag for follow-up") that becomes a pre-drafted note and concern flag for one-tap confirmation, rather than opening a multi-field web form. Rejects native member-to-member chat as the primary care surface, and rejects saving or sending raw WhatsApp text to an LLM without `scrubPII` and human review. Receiving inbound WhatsApp messages requires a real WhatsApp Business webhook, not an outbound-only `wa.me` link.

## P5 — Remove clerical tax on both friendly web UI and mobile channels

**Rule:** When capturing more structured fields or richer admin records conflicts with a low-friction, easy-to-use interface or a one-message mobile capture, we choose minimal effort (pre-filled defaults, clear hierarchy, context carried automatically, optional notes over required typing).
**Because:** Hong Kong churches face membership decline, aging congregations, and retiring clergy, leaving fewer volunteers with less time. A cluttered web form fails at a desk and fails twice as badly on a phone on the way home.
**Example:** Rejects requiring a typed title, body, and due date to log a care note or open a follow-up in the web UI (default due time 48h, person/group from context, optional body note) and rejects dumping unconfirmed raw WhatsApp text straight into care records — WhatsApp input arrives as a tidy draft card the leader taps once to confirm.

## P6 — Expand scope only where quality and UX of the care experience hold or rise

**Rule:** When expanding scope or adding capabilities (consolidated group resource library, interactive WhatsApp capture, care tools) trades off against product quality, UX polish, or reliability of core care flows, we choose raising or holding the quality and UX bar over shipping another half-finished surface.
**Because:** The product owner explicitly wants expansion — consolidating useful biblical and group resources into one platform and extending channels — yet the app today has 17 page routes where parallel, unpolished tools already hurt perceived quality. Expansion that outruns UX quality widens the very quality gap we are trying to close.
**Example:** Supports building a consolidated, easy-to-browse leader resource library and WhatsApp quick-note capture, each gated on mobile task-completion and privacy tests before release. Rejects launching a new module that breaks existing weekly outreach flows, duplicates care records, or adds navigation clutter without a clear role-based home.

## P7 — Deterministic reasons; AI may only phrase human words

**Rule:** When an opaque model score, AI triage ranking, or unreviewed model extraction over an explicit rule-based reason and human judgment is proposed, we choose deterministic rules and human judgment.
**Because:** A black-box escalation, a missed crisis, or an AI-invented care record breaks pastoral trust permanently, and AI cannot bear pastoral responsibility for a person.
**Example:** Rejects LLM urgency scores or chat answers claiming to know who is most at risk; engine thresholds and `keywordCrisis` safety-net rules stay fixed and show concrete triggers. AI (only after `scrubPII` passes its gates) may structure a leader's dictated note into a draft or polish outreach wording that the leader confirms — never auto-set crisis severity or auto-save without review.

## Changelog

- 2026-12-30 — Proposed initial set from Lifeway Research (U.S. Protestant samples, directional for HK), Planning Center help docs, 2024 HK Church Census headlines, and codebase probes; amended same day after independent critic review (P1 timestamp-inference ban, P3 explicit confirmation-only rule).
- 2026-12-30 — Human feedback round 1 amendments, approved and promoted to repo root: P2 narrowed leader equipping to biblical/spiritual/group-leading skills and everyday care while routing crisis to pastors/staff and incorporating resource consolidation; P4 expanded from outbound-only bridge to interactive WhatsApp quick notes and concern flags with confirmation/scrub gates; P5 tied zero clerical tax to web UI usability and mobile WhatsApp capture; P6 replaced anti-expansion stance with expansion gated on product quality and UX; P7 extended deterministic rule to WhatsApp note extraction.
