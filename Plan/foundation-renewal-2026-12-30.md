# Leading Well Foundation Renewal — Exploration Report (2026-12-30)

Status: **Exploration only, no application code changed.** `PRINCIPLES.md`, `GOALS.md`, and the 6 research notes were approved by the product owner on 2026-12-30 and promoted to repo root (`PRINCIPLES.md`, `GOALS.md`, `docs/research/`). Root `elemental.py check . --strict` and `audit` both exit 0 (7 principles, 7 goals, 6 research notes).

---

## 0. Human feedback round 1 (2026-12-30) — applied to staged drafts

Product owner reviewed P1–P7 and gave targeted amendments (staged files in `/tmp/lw-foundation-stage/` updated and re-verified with `check --strict` and `audit`: **7 principles, 7 goals [4 project + 3 subsystem], 6 research notes — OK, exit 0**):

- **P2 revised (leader scope vs crisis):** Leader equipping covers **biblical knowledge, spiritual growth, and group-leading skills** plus everyday care. **Crisis always routes to pastors and/or church staff** (HK support lines first for members), never closed by a leader's tap alone. Consolidating useful resources into the platform for leaders to choose group content is endorsed and now has a subsystem goal (`Consolidated group resource library for leaders`) and research note (adopt).
- **P4 & P5 revised (interactive WhatsApp input):** Leaders can drop **quick notes on group process and flag concerns via WhatsApp** (e.g., on the way home), alongside a low-friction web UI. Drafts specify human one-tap confirmation, `projectForViewer` privacy, and the unchanged project invariant `scrubPII` before storage/LLM. LLM parsing of WhatsApp text stays gated on **0 of 12 CJK red-team leaks**; non-LLM interactive WhatsApp buttons/replies can proceed earlier. Receiving inbound WhatsApp needs a real Business webhook (currently `planned`), not outbound-only `wa.me`. New research note: `2026-12-30-whatsapp-leader-quick-notes.md` (**adapt**).
- **P6 revised (expansion welcome, quality & UX gated):** Expansion (resource library consolidation, WhatsApp capture) is wanted — my earlier anti-expansion stance was too strict. Replaced with: expansion only where product quality, UX polish, and core-flow reliability hold or rise. G4 rewritten accordingly (<=4 clear header links per role, 390px Playwright UX gate on new/changed flows, `npm test` and existing E2E pass). G4 no longer demotes planner/resources.
- **P7 kept ("good point to begin with")** and lightly extended so AI may structure WhatsApp drafts only after scrub gates pass, with deterministic rules and human confirmation still owning flags/severity.

**Approved by the product owner 2026-12-30 and promoted to repo root** (`PRINCIPLES.md`, `GOALS.md`, `docs/research/`); no app code changed.

## 1. Empirical verdicts (original 4 + 2 from round-1 feedback) (from `empirical-research`, Stage 5)

1. **Reject** — *Ship `prayer-board-journey` scope (emoji reactions, seen counts via 400-day `lw_care_ref` cookie, watch/concern prayer tiers) and keep `/assistant` OpenUI chat primary now.*
   - Killing facts: violates P1 (400-day cookie for engagement counters contradicts PRD §1.4.1 zero-cookie rule), serves 0 of G1–G3 baselines (P6), and assistant tool payloads send unredacted `displayName`/`subject`/`leaderName` fields to chat completions when OpenAI mode is enabled (`assistant.ts:65–105,143,154,155`, `route.ts:196`). Note: `docs/research/2026-12-30-prayer-board-journey-and-assistant-scope.md`.
2. **Adopt** — *Flag-bound leader-confirmed outreach ledger + preserve `wantsContact: true` boolean on redacted leader placeholders + reachable-only G1 denominator.*
   - Evidence: 48h false credits drop from 1,753 to **0** on 5,000 unseen holdout runs; reported rate matches ground truth exactly (34.56% vs 47.77% under legacy); anonymous `wantsContact` regains `contact_request` signal on the projected leader view while name and note stay null. Live TS judge **4/4 passed** (`tsx /tmp/depth-judge-live.ts`). Field 80% outreach is still a hypothesis to verify in pilot. Note: `docs/research/2026-12-30-flag-bound-outreach-and-contact-signal.md`.
3. **Adapt** — *WhatsApp bridge + 2-click zero-typed-field weekly completion + localized redacted digest copy.*
   - Evidence forced three modifications: (a) inline completion required (bare `#anchor` deep links do not satisfy G2); (b) `wa.me` pre-filled links only for consented/shared phone numbers (anonymous items get open invitations, never phone guesses); (c) copied digest drops raw `item.title` and `support_request` bodies (`digest.ts` currently copies them verbatim — a leak vector) and uses active-locale labels instead of hardcoded `tEn`. Note: `docs/research/2026-12-30-two-tap-weekly-actions-and-whatsapp-bridge.md`.
4. **Reject** — *LLM paste-in extraction of WhatsApp chat threads to solve scattered care data.*
   - Killing fact: measured `scrubPII` on 12 realistic HK Cantonese/WhatsApp strings on 2026-12-30 left identifiers in **7 of 12** (8 of 12 counting retained surname `Leung`), including **4 of 4** CJK honorific/standalone-name samples (`黃太`, `陳師奶`, `李生`, `陳大文`). Mandatory `scrubPII`-before-LLM gate fails, and baseline PII findings (`verify/pii-scrub-baseline.json`) are real leaks per `CLAUDE.md`. Fix CJK scrubbing under `verify-pii-scrub` first; use structured non-LLM capture meanwhile. Note: `docs/research/2026-12-30-llm-paste-in-whatsapp-intake.md`.

5. **Adapt** *(round 1)* — *Interactive WhatsApp leader quick notes and concern flags.*
   - Supporting facts & limits: fits P4/P5 leader mobile reality, but (a) needs WhatsApp Business inbound webhook (`whatsapp` connector is `status: "planned"`, `wa.me` cannot receive), (b) `scrubPII` CJK leaks block LLM parsing until 0/12 (non-LLM interactive buttons + human confirmation can start sooner), (c) `keywordCrisis` + pastor/staff routing on crisis (P2), (d) webhook dedupe keys for retries. Note: `docs/research/2026-12-30-whatsapp-leader-quick-notes.md`.
6. **Adopt** *(round 1)* — *Consolidated leader resource library for biblical, spiritual, and group-leading growth.*
   - Supporting facts: catalog seeds (`bibleproject.json`, `rightnow-sample.csv`), `seed:catalog`, and `recommend.ts` already exist in repo; today only wired to pastor catalog/planner. Ship one clean leader chooser with deterministic tag matching and 0 fabricated resources, never displacing HK helplines/pastoral crisis routing. HK language/translation seed coverage still to audit. Note: `docs/research/2026-12-30-consolidated-group-resource-library.md`.

Structural verification: `elemental.py check /tmp/lw-foundation-stage --strict` -> **OK (exit 0, 7 principles, 7 goals [incl. 3 subsystem], 6 research notes after round 1, 0 errors, 0 warnings)**; `elemental.py audit` -> **OK**.

---

## 2. Evidence base and population honesty

### Published research (fetched and read in full text)
- **Lifeway Research, "17 Ministry Struggles Pastors Face" (2022-05-23):** 77% say developing leaders/volunteers is a challenge, 76% fostering connections with unchurched people, **75% people's apathy or lack of commitment**, 68% training current leaders/volunteers. Individual single-top issues are diffuse (~7–10% pick one as THE top issue).
- **Lifeway, "Stress Tops Mental Challenges Pastors Face" (2022-04-26):** 63% stress, 48% discouragement, 48% distraction, 28% loneliness.
- **Lifeway, "5 Challenges of Pastoral Ministry" (2026-02-25):** **67% feel they must be on-call 24 hours a day**, 57% say the role is frequently overwhelming; regular sharing with spouse/close friends declining over a decade.
- **Lifeway, "The State of Groups" (2025-01-14):** only **44%** of worship attendees participate in small groups at the average church; **89%** of group participants have been in the same group >=2 years (stable, insular groups); only 34% started new groups in H1 2024; **36% of churches give NO training for small group leaders**.
- **Lifeway, "How to Choose Training Topics for Small Group Leaders" (2025-06-18):** leader training topics offered are dominated by encouragement (69%), leader spiritual development (61%), using curriculum (52%), and how to teach (49%). Pastoral follow-up and spotting withdrawal are **not among the top listed topics**.
- *Population caveat:* all Lifeway percentages above are **U.S. Protestant samples**, used as directional structural evidence for leader/pastor dynamics, NOT as measured prevalence rates in Hong Kong. (`WebSearch` was out of API credits, so sources were fetched directly via `curl` / WordPress REST APIs and vendor help centers.)

### Hong Kong context (headline-verified; full bodies not fetched)
Google News RSS (HK Chinese feeds) verified these published headlines from named HK Christian outlets:
- 《時代論壇》Christian Times (2025-04-03): "2024香港教會普查出爐 青年群體斷層嚴重 過半教牧10年後退休"
- 《基督日報》Gospel Herald (2025-03-27): "2024香港教會普查：會眾人數減、老齡化、教牧流失"
- 《基督教週報》Christian Weekly (2025-04-05/06): "2024香港教會普查發布 反映堂會信徒流失現象"

Limitation: Christian Times search POST looped to its home page and Capterra blocked (HTTP 403); we therefore claim only headline-level HK census findings (falling membership, aging, youth cohort gap, clergy loss, >50% of pastors retiring within ~10 years), never unverified percentages from those articles.

### Competitor primary evidence (Planning Center Help — fetched directly)
- **Group chat & prayer requests** live in **Church Center app** group hubs/chat; confidential groups disable member chat and contact info (`help.planningcenter.com/en/140966-connect-with-your-group.html`).
- **People SMS texting** goes via Twilio from lists and **"Replies are not received"**; station texting is US/Canada-only (`help.planningcenter.com/en/144875-texting-in-planning-center.html`). Follow-up cannot rely on native two-way SMS in PCO — HK WhatsApp fills that vacuum.
- **Follow-up = People Workflows**: linear multi-step cards, **one assignee per step**, admin queues ("Unmanaged view" for org admins, workload columns) (`139203-workflow-overview.html`). Designed for office staff pipelines, not a volunteer leader's 2-tap phone action.
- **Group leader contact visibility** is setting-dependent (`CC*` in permissions matrix, `136859-permissions-in-groups.html`); attendance via Church Center or 1-hour-before event email link (`140957`).

### Codebase measurements (all on 2026-12-30, branch `openui`)
- **48h scorecard lies by construction:** `app/src/lib/pilot/scorecard.ts` `contactTime` matches any `care_note`/`follow_up` with `c.groupId === flag.groupId` after the flag and credits `follow_up.createdAt`. Vitest probe: 2 flags + 1 unrelated group note -> `contactRate48h = 1` (2/2 met).
- **`FlagKind` blind spot:** scorecard flags are only `crisis_checkin` and `support_request`. `support_request` has `leaderName` (leader-to-pastor support); member `wantsContact` check-ins are **0% of scorecard flags**.
- **Anonymous `wantsContact` is erased before leader analysis:** `privacy.ts:117` calls `redacted(e)` for `e.wantsContact` when `!shareWithLeader`, and `redacted()` sets `wantsContact: false` (`privacy.ts:24`), `displayName: null`, `note: null`. `service.ts:860-861` and `937-938` feed projected evidence into `analyzeCare` for leader group view and weekly digest. Real-function run confirmed `signals: []` on projected data (would have been `contact_request` on raw).
- **Explicit request outranked:** non-anonymous `wantsContact` emits `contact_request` at `watch`, sorted after `prayer_concern` (`concern`) (`engine.ts`).
- **Survivorship & collapse "steady" bug (`analyzeCare` real runs):**
  - Case A (strugglers 1.5 go silent, happy 4.2 remain): `severity: "ok"`, `signals: []`, `suggestions: ["steady"]`.
  - Case B (6 check-ins collapse to 2): `suppressed: true` yet `severity: "ok"`, `suggestions: ["steady"]`.
  - Case C (1 of 12 attendance drop 12->11): `signals: []`, `suggestions: ["steady"]` (attendance is headcount-only; 25% warn threshold).
- **Leader UI friction:** `weekly-action-list.tsx` 0 of 3 item types inline-completable; all link to `/leader/care/[groupId]` (`groupId` interpolation in source; 537-line file, 9 top-level testid sections). `reach-out.tsx` requires manual `due_at` initialized `""`. `followUpSchema` requires `title`+`dueAt`; `careNoteSchema` requires `title`+`body` (`service.ts:204-214`). `weekly-digest-copy.tsx` hardcodes `locale: "en"` labels.
- **CSV friction & dead connectors:** `care_notes` 4 required columns (`occurred_at, group, title, body`, `subject` optional); `follow_ups` CSV makes user type `title, group, due_at`; exact group name match; all-or-nothing per file; 512KB/1000 row cap. `google_sheets`, `whatsapp`, `church_management` are all `status: "planned"` (0 live non-CSV connectors).
- **Scope sprawl & privacy drift:** **17** `page.tsx` routes; `/assistant` 25% of pastor / 50% of leader header links; `lw_care_ref` 400-day cookie (`actor-ref.ts`) vs PRD §1.4.1 zero-cookie promise; PRD §1.4.3 rejected member chatbots while `/assistant` is now primary nav; `CLAUDE.md` is stale saying `SupabaseRepo` lacks care (code has `SupabaseCareRepo` in `src/lib/data/supabase.ts`).
- **Green baselines today:** `npm test` **243/243** across 34 files; targeted privacy/connectors/follow-up/digest/messages suite **51/51**; `npm run typecheck` exit 0. (All green despite the domain/metric flaws above — proving unit coverage tests rules as coded, not real-world care outcomes.)

---

## 3. Missed pains surfaced (why current product misses churches and pastors)

| ID | Missed pain | Evidence anchor | What we were building instead |
|---|---|---|---|
| MP1 | **Leader confidence & skill gap**, not data shortage: untrained volunteers don't know what to say or how to follow up without overstepping. | 36% churches give zero group-leader training; training focuses on curriculum/teaching; Lifeway 77% developing volunteers. | Severity tiers, scores, summary dashboards, generic suggestions — no concrete outreach wording or low-risk first step. |
| MP2 | **Silent withdrawal & non-response bias**: people in trouble stop answering links rather than checking "sad". | Engine Case A/B/C runs; 75% apathy/lack of commitment; unlinked anonymity prevents tracing silent individuals. | Pulse averages & `low_trend` computed on surviving respondents; response collapse labeled `steady`. |
| MP3 | **Pastor overload / 24/7 on-call & alert fatigue**: another queue of red badges taxes the scarcest person. | 67% pastors on-call 24h, 57% overwhelmed; PCO workflows add admin queue management. | More alerts (concern prayer tiers, pastor alert routing) rather than equipping leader ownership first (P2). |
| MP4 | **HK demographic squeeze**: fewer volunteers and retiring clergy; software must not consume volunteer time as admin. | 2024 HK census headlines (aging, membership drop, youth cohort gap, clergy retirements). | CSV re-keying with required prose fields and exact group-name matching. |
| MP5 | **Channel reality (WhatsApp vs Church Center)**: replies live in WhatsApp threads; second inboxes die. | HK WhatsApp dominance (`digest.ts`/`.planning/research` notes); PCO SMS no replies, chat requires Church Center app. | In-app boards, OpenUI `/assistant` chat, copy-text digests that leak raw titles and default to English labels. |
| MP6 | **Candor vs personal-follow-up paradox**: anonymous flags can't be individually reached without violating anonymity, so metrics cheat with group notes. | `privacy.ts:117` redaction vs `scorecard.ts` group-note credit; anonymous `wantsContact` stripped. | Pretending unlinked data can support person-level 48h outreach, or adding 400-day cookies for counters. |

---

## 4. Proposed `PRINCIPLES.md` (staged after human feedback round 1, pending final sign-off)

Stress-test summary — each principle names a plausible proposal it rejects:
- P1 rejects: persistent browser IDs for longitudinal tracking or guessing redacted authors from timestamps.
- P2 rejects: leaving a crisis check-in solely on a volunteer's to-do list — and, conversely, routing every non-crisis `concern` prayer tier into the pastor's queue.
- P3 rejects: counting prayer emojis, group notes, or creating an unconfirmed follow-up task toward 48h contact.
- P4 rejects: forcing leaders onto an in-app form for group notes when WhatsApp quick capture works — and rejects saving/sending raw unconfirmed WhatsApp text without scrub gates.
- P5 rejects: mandatory typed `title`+`body`+`due_at` for logging outreach in the web UI or messy raw WhatsApp dumps into care records.
- P6 rejects: launching an unpolished new module or tab that breaks weekly care E2E or clutters navigation — while explicitly supporting resource-library and WhatsApp expansion behind UX gates.
- P7 rejects: LLM urgency scores, unreviewed AI flag extraction, or chat answers ranking who is "most at risk".

```markdown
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
- 2026-12-30 — Human feedback round 1 amendments (still pending final sign-off before promotion to repo root): P2 narrowed leader equipping to biblical/spiritual/group-leading skills and everyday care while routing crisis to pastors/staff and incorporating resource consolidation; P4 expanded from outbound-only bridge to interactive WhatsApp quick notes and concern flags with confirmation/scrub gates; P5 tied zero clerical tax to web UI usability and mobile WhatsApp capture; P6 replaced anti-expansion stance with expansion gated on product quality and UX; P7 extended deterministic rule to WhatsApp note extraction.

```

---

## 5. Proposed `GOALS.md` (staged after human feedback round 1, pending final sign-off)

```markdown
# Project Goals

How success is measured, overall and per subsystem. Every goal has a metric,
a baseline, a target, and a guardrail. Ordering = priority when goals conflict.

## Project goals

### G1 — Leader-confirmed outreach within 48 hours on reachable member care items

- **Metric:** Share of reachable member care flags (crisis check-ins, shared-identity or explicitly open-door-consented member contact requests, and named member follow-ups needing outreach — excluding leader-to-pastor `support_request` tickets and non-opt-in anonymous flags) with an explicit outreach confirmation event bound to that flag/person (`contactedAt` or explicit outreach-confirm record, never `follow_up.createdAt` or unlinked `care_note`) within 48 hours; plus cross-flag misattribution count. Non-opt-in anonymous flags are reported on a separate open-invitation count with 0 person-closure credit. A parallel metric tracks leader `support_request` response time separately.
- **Baseline:** Measured 2026-12-30 via Vitest probe and live TS counterfactual on `app/src/lib/pilot/scorecard.ts` (`buildPilotScorecard`): 2 unrelated `support_request` flags plus 1 unrelated group care note returned `contactRate48h` = 1.0 (2/2 met); `contactTime` also credits `follow_up.createdAt` and `care_note.createdAt`; `wantsContact` member check-ins are 0% included in `FlagKind` (only `crisis_checkin` and leader `support_request`). On 5,000 holdout Monte Carlo runs, reported mean was 47.77% vs 34.56% true with 1,753 cross-flag false credits. True person-bound baseline is 0% instrumented today.
- **Target:** Cross-flag misattribution and task-creation-only credits both drop to 0 by 2027-01-31 (flag-bound model reached 0 cross-credits and matched ground-truth 34.56% on 5,000 holdout runs in simulation), and leader-confirmed `contactRate48h` on reachable flags reaches at least 80% in the 3-church pilot export by 2027-04-30 (pilot week-1 baseline measured in parallel with legacy scorecard before 2027-02-02; legacy and new rates reported side-by-side).
- **Guardrail:** Member weekly check-in response rate does not fall more than 10 percentage points below pilot week-1 baseline (guards against hollow confirmation taps), `projectForViewer` privacy tests keep 0 failures, crisis flags closed by a leader tap alone without pastor/staff routing = 0 (P2), and PII leak classes in phone/email/handle checks must be 0 baseline failures (down from existing baseline entries, never merely no-new-failures).
- **Method:** From `app/`: `npx vitest run src/lib/pilot src/lib/care/__tests__/privacy.test.ts` (add two-flag one-note and create-only-follow-up probes asserting 0 credit), `GET /api/ops/pilot/export` (flag ID joined explicitly to outreach confirmation with non-null `contactedAt`), and `node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON verify/pii-scrub.ts --baseline verify/pii-scrub-baseline.json`.

### G2 — Leaders complete outreach from their weekly list in two taps with concrete next-step guidance

- **Metric:** Percentage of weekly care items on `/leader` that can be completed (outreach confirmation or status advanced to `contacted`) inline or in a modal on that item within 2 clicks and 0 required typed fields — a bare deep link does NOT count — plus pre-drafted next-step wording coverage and pilot 7-day `done` closure rate.
- **Baseline:** Measured 2026-12-30: 0% of the 3 item types in `app/src/components/care/weekly-action-list.tsx` support inline completion (100% link to bare `/leader/care/${groupId}`, a 537-line file with 9 top-level `data-testid` sections). `followUpSchema` (`service.ts:211`) requires typed `title` and `dueAt`; `careNoteSchema` (`service.ts:204`) requires typed `title` and `body`; `reach-out.tsx` initializes required `due_at` to empty string. Seeded `buildDemoDb()` has 2/3 follow-ups `done` (fixture, not field baseline).
- **Target:** At least 95% of weekly items support completion in 2 clicks or fewer with 0 required typed fields (due default 48h, pre-drafted outreach message present on 100% of non-signal items and items generated from rules by 2027-01-31); pilot 7-day `done` closure target >=60% measured from 2027-02-02 pilot start.
- **Guardrail:** Crisis or overdue items auto-closed without human confirmation = 0, and pilot leader-reported weekly care admin minutes (leader survey) must not exceed week-1 baseline on 2027-02-02.
- **Method:** From `app/`: Playwright (`npm run e2e`) asserting completion within 2 clicks on `weekly-item-*` testids without filling any text input, and Vitest tests on `followUpSchema`/action defaults and `digest` item generation verifying pre-filled `dueAt` and non-empty guidance string.

### G3 — Care entry avoids clerical re-typing and WhatsApp leader notes land safely

- **Metric:** (a) Number of required typed text fields in the in-app care-note / outreach schema; (b) percentage of fixed labels in the copied weekly digest matching the active locale and count of raw free-text titles/support bodies copied; (c) count of surviving identifiers on the 12-sample HK CJK `scrubPII` red-team corpus plus `verify/pii-scrub.ts` baseline leak classes; (d) for interactive WhatsApp leader notes, percentage of leader-authored note/concern-flag drafts mapped to the correct group and intent with 0 unscrubbed or unconfirmed writes. Bulk third-party member chat-thread extraction is excluded (rejected in research notes).
- **Baseline:** Measured 2026-12-30: `careNoteSchema` requires 2 non-empty typed text fields (`title`, `body`); `followUpSchema` requires 1 typed title plus `dueAt`; `weekly-digest-copy.tsx` hardcodes `locale: "en"` labels (0% zh-Hant fixed labels on zh-Hant UI) and `formatDigestItem` embeds raw `item.title` and `support_request` `body` verbatim; `scrubPII` left 7 of 12 HK test strings with explicit identifiers (8 of 12 counting retained surname in `[name] Leung`), missing `黃太`, `陳師奶`, `李生`, initial `陳大文`, `阿欣`; interactive WhatsApp inbound capture is 0 messages ingested today (`PLANNED_CONNECTORS` lists `whatsapp` webhook as `status: "planned"`, and `wa.me` links are outbound-only).
- **Target:** (a) Care-note/follow-up creation in UI drops from 2 required typed text fields to 0 required by 2027-01-31 (optional note body only, group/person from context, due default 48h); (b) copied digest reaches 100% viewer-locale fixed labels and 0 raw free-text titles/support bodies copied by 2027-01-31; (c) HK CJK `scrubPII` red-team leaks reach 0 of 12 and phone/email/handle baseline failures reach 0 before ANY WhatsApp free text is sent to an LLM (hard gate, also blocks bulk thread extraction); (d) non-LLM or post-gate interactive WhatsApp quick-note pilot reaches >=95% correct group/intent draft mapping on a 50-case labeled leader-note fixture set and ships behind one-tap human confirmation by 2027-03-15.
- **Guardrail:** Duplicate evidence rows created on connector re-import or WhatsApp webhook retry = 0 and partial writes on invalid CSV files = 0 (all-or-nothing import tests keep 100% pass rate); 0 raw pasted strings persisted without human confirmation; 0 unscrubbed WhatsApp strings sent to an LLM; 0 crisis keyword hits from WhatsApp notes closed without pastor/staff visibility.
- **Method:** From `app/`: `npx vitest run src/lib/care/__tests__/connectors.test.ts src/lib/care/__tests__/digest.test.ts src/lib/care/__tests__/ingest.test.ts src/lib/engine/__tests__` (add `zh-Hant` digest label test, redacted-title-only digest test, CJK honorific scrub tests, WhatsApp webhook signature/idempotency tests, and 50-case leader-note intent/group mapping eval), plus `node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON verify/pii-scrub.ts --baseline verify/pii-scrub-baseline.json`.

### G4 — Expand scope and channels while holding navigation clarity, UX quality, and test health

- **Metric:** Number of primary header links per role, presence of `/assistant` standalone generative chat in primary navigation, presence of prayer emoji/seen counters in primary care KPI strips, UX quality gate pass rate on new or changed user-facing routes (Playwright at 390px mobile viewport completing the primary task flow with 0 page errors and 0 horizontal overflow), and share of non-maintenance OpenSpec change proposals citing G1, G2, G3, or G4.
- **Baseline:** Measured 2026-12-30: 17 `page.tsx` routes under `app/src/app/`; pastor header has 4 links (`/pastor/care`, `/assistant`, `/pastor/hub`, `/pastor`) and leader header has 2 (`/leader`, `/assistant`) so `/assistant` is 25% of pastor and 50% of leader top-level nav while leader nav has 0 links to a group resource library; in-flight change `prayer-board-journey` (0/24 tasks complete) centers on emoji reactions, seen counts (via 400-day `lw_care_ref` cookie), and watch/concern prayer tiers; 0 canonical project goals existed. Mobile horizontal-overflow and task-flow baseline for new surfaces not yet instrumented.
- **Target:** Primary header links at most 4 per role with a clear label for care and resources, `/assistant` standalone chat removed from primary header (fold assistance into context or drop), and prayer emoji/seen counters off primary care KPI strips by 2027-01-31; `prayer-board-journey` re-scoped or closed without the 400-day tracking cookie by 2027-01-15; 100% of non-maintenance OpenSpec proposals created after 2027-01-31 cite G1–G4 and 100% of new or changed primary flows pass the Playwright 390px UX gate before merge.
- **Guardrail:** Full unit test suite (`npm test`) passes 100% — baseline 243 of 243 tests across 34 files on 2026-12-30 (coverage updated, never deleted to pass) — `npm run typecheck` exits 0 (baseline exit 0 on 2026-12-30), and existing core care E2E flows (`e2e/care-hub.spec.ts`) keep 100% pass rate when new modules or channels ship.
- **Method:** From `app/`: unit assertion on `src/components/site-header.tsx` nav arrays, Playwright (`npm run e2e`) mobile 390px task-flow assertions on touched routes plus existing `care-hub.spec.ts`, `npm run typecheck`, `npm test`, and `openspec list --json` review of active changes.

## Subsystem goals

### Weekly leader digest and outreach guidance → serves G2

- **Metric:** Percentage of weekly digest items carrying an inline completion control (not link-only), a default due timestamp, and a concrete next-step script/label.
- **Baseline:** 0% of 3 item types in `weekly-action-list.tsx` on 2026-12-30; `ReachOut` required manual date input on the same date.
- **Target:** 100% of digest item types render inline status advance with pre-filled 48h due default and concrete action guidance by 2027-01-31.
- **Guardrail:** Copied digest contains 0 free-text follow-up titles or support-request bodies by default (deep links only), verified by unit test with titles containing member names.
- **Method:** From `app/`: `npx vitest run src/lib/care/__tests__/digest.test.ts src/lib/care/__tests__/privacy.test.ts` and Playwright click-count test on `data-testid^="weekly-item-"` action buttons.

### Pilot scorecard and care engine coverage → serves G1

- **Metric:** False-positive 48h credit count from unrelated group notes or uncontacted task creation on the fixed probe set, and share of group-response-collapse scenarios that avoid a `steady` suggestion.
- **Baseline:** 2 of 2 unrelated flags falsely credited on 2026-12-30 probe; `analyzeCare` returned `suggestions: ["steady"]` on 100% (2,530 of 2,530 holdout runs) of synthetic withdrawal scenarios and on `suppressed: true` collapse cases.
- **Target:** 0 false-positive credits on probe set and <=5% `steady` on group withdrawal scenarios via non-severity `participation_gap` prompt by 2027-01-31. Explicitly OUT of scope for this target: single-person silent withdrawal among non-responding anonymous members (Case C, 1 of 12), which headcount attendance cannot detect without a separate product-owner decision on consented per-person attendance or contact opt-in.
- **Guardrail:** `analyzeCare` deterministic thresholds and severity levels remain unchanged (0 new `concern` or `crisis` escalations from the participation prompt; `engine.test.ts` 0 failures).
- **Method:** From `app/`: `npx vitest run src/lib/pilot src/lib/care/__tests__/engine.test.ts` with two-flag, create-only-follow-up, survivorship, and response-collapse fixtures.

### Consolidated group resource library for leaders → serves G2 and P2 equipping

- **Metric:** Percentage of non-crisis group-care guidance categories with at least 3 curated biblical / spiritual-growth / group-leading resource choices matched by deterministic tags, and click distance from leader home to the resource chooser.
- **Baseline:** Measured 2026-12-30: 0% of weekly action items carry a curated group-resource choice; 0 links to a resource library in leader primary header (`site-header.tsx` leader links are `/leader` and `/assistant`); existing catalog seeds (`data/bibleproject.json`, `data/rightnow-sample.csv`) and tag-overlap recommender (`src/lib/engine/recommend.ts`) are used by pastor study catalog (`/pastor`) and season planner, not surfaced to leaders as a consolidated group-content chooser.
- **Target:** Leader-facing consolidated resource chooser reachable in at most 1 tap from leader home and group page, with 100% of non-crisis group-formation themes mapped to at least 3 real catalog resources with a stated tag reason by 2027-02-28.
- **Guardrail:** Fabricated resource titles or URLs = 0 (only supplied catalog items referenced, per project AI/catalog invariant); crisis surfaces showing generic curriculum or resources in place of Hong Kong support lines and pastor/staff routing = 0; deterministic tag-based filtering and ranking for group-content choices (P7).
- **Method:** From `app/`: Vitest unit test on resource mapping returning 0 hallucinated IDs against the catalog store and Playwright click-distance assertion from leader home.

## Met goals

<!-- Move achieved goals here with the date and final number. Don't delete
     them; they are the evidence the system works. -->
```

---

## 6. Altitude (Stage 3)

- Fit check: outcome-driven (human care between Sundays), proceed.
- Ultimate outcome confirmed from user answers: fewer people drift unnoticed in HK small groups between Sundays, and stretched leaders/pastors spend less time on care admin and more on actual completed outreach.

### Rung 1 — Raw-signal diagnosis
The product is a *care-record database + content generator* (capture -> score -> dashboards/boards/plans/chat) trying to solve a *last-20-meters human mobilization* problem. Our own proxies (48h contact metric, pulse averages, prayer-board counters) can all rise while a specific person who asked for help is never contacted.

### Rung 2 — Three urgent decisions (with for/against)
1. **Unit of value:** closed care conversation vs group plans/board engagement.
   - Recommend closed care conversation. For: matches G1/G2, Lifeway 75% apathy, leader development. Against: narrows the "all-in-one church tool" story and demotes planner/OpenUI.
2. **Anonymity paradox:** member-controlled **"open door" contact consent** vs forced unmasking vs status quo fake group credit.
   - Recommend explicit opt-in contact channel (optional phone/handle field stored separately for leader-only access, never inside free-text notes, never for non-opt-ins) + open-invitation path for non-opt-ins. For: reconciles P1 with P2 honestly. Against: only some members opt in; schema/consent migration and privacy review required (cannot ship unapproved DB migration). And G1 only measures reachable flags.
3. **Channel:** WhatsApp bridge (`wa.me` on consented phones + 1-tap return) vs native in-app chat / AI chat.
   - Recommend bridge. For: P4/P5, zero Meta Business API setup. Against: return tap is still manual self-report (label metric leader-confirmed); `wa.me` needs phone numbers.

### Rung 3 — Durable system (locked): the **48-Hour Care Closure Loop**
- States: `flagged -> owned (leader default) -> outreach_drafted (deterministic rule + optional PII-safe wording polish) -> outreach_confirmed (explicit timestamp bound to flagId/person) -> done`.
- Deterministic rules only (P7); pastor sees `support_request` (their leader-support responsibility) plus overdue/crisis items per `projectForViewer`, not every leader item (P2).
- Cadence: batched HK-Monday weekly rhythm + overdue reminders, no 24/7 push storm (protects pastors' 67% on-call load).
- First milestone (M0): fix the measurement ledger + run old and new scorecards in parallel for one cycle + land G2 two-tap inline completion & redacted localized digest; **no new AI surfaces in M0**.
- Cut / demote / expand list (aligned to round-1 feedback): `prayer-board-journey` halted or stripped of emoji/seen/400-day cookie scope; `/assistant` standalone tab removed from primary nav (G4); prayer emoji/seen counters removed from care KPI strips; CSV hub stays a pastor utility (not weekly leader entry); **expand** consolidated group resource library to leaders and interactive WhatsApp capture, both gated on UX quality and P1/P2/P7 guardrails (P6 revised). Crisis routes to pastors/staff (P2 revised).

### Unblock the System checklist (what is needed from human owner)
- **Raw data & history:** anonymized export of real pilot `checkin`/`prayer`/`follow_up`/`care_note` timestamps (not 40-item demo seed); 2–3 real pastor/leader accounts of how WhatsApp follow-up actually breaks (interview notes); real calendar of HK church holidays (to test participation-drop false positives).
- **Tools & connectors:** access to a Supabase staging project for testing schema changes (flag-bound outreach link; `contactedAt` requirement; optional leader-only contact opt-in column — each migration needs explicit product-owner approval per project rules); `wa.me` tested on physical HK iOS/Android WhatsApp clients.
- **Verification environment:** real Chrome Playwright at 390px (`npm run e2e` / `verify-leading-well` skill) on phones; CI run of `verify/pii-scrub.ts` with CJK red-team cases after `verify-pii-scrub` protocol.
- **Human decision gates:** (a) sign-off on `PRINCIPLES.md` and `GOALS.md`; (b) decision to halt/re-scope `prayer-board-journey` and demote `/assistant`; (c) consent UX & DB migration approval for open-door contact opt-in and flag-bound outreach; (d) decision on single-person silent withdrawal among non-responding anonymous members (Case C — explicitly unresolved, needs either per-person consented attendance or acceptance that only group-level signals exist for them).

---

## 7. Depth (Stage 4)

### Phase 1 — Coaching diagnostics and escalated target
1. *Top expert difference:* pastor shepherds leaders (span 5–12), leaders shepherd members; measure Monday ownership and completed conversations, not dashboard richness.
2. *Rawest material:* real timestamped functions (`analyzeCare`, `projectForViewer`, `buildPilotScorecard`, `scrubPII`) run against controlled longitudinal histories — because no live pilot DB was reachable.
3. *Belief treated as fact and tested:* "leaders fail because they lack visibility into who struggles." Findings partially **refute** visibility-only framing: members' explicit contact signals are suppressed by redaction AND survivorship hides struggling respondents, while UI/schema friction and false metrics break the last 20 meters even when signals exist (demo seed already has flags yet open follow-ups).
4. *Outside proof:* runnable live TS judge + holdout simulations + fresh-context independent critic.

**Escalated stretch target:** signal -> pre-filled WhatsApp draft in <=10s and <=2 taps on 390px phone with 0 required text fields; 0 cross-person misattributions across 10,000 simulated histories; eliminate false `steady` on group response withdrawal without raising `concern`/`crisis` severity.

### Phase 2 — Five techniques summary
1. **Expert instruments (run, not role-played):** direct `tsx` execution of real production functions (`engine.ts`, `privacy.ts`, `scorecard.ts`, `pii.ts`), deterministic and seeded Monte Carlo simulations, live judge scripts with exit codes, `elemental.py --strict` checker, and an independent subagent critic with tool access to spot-check the repo.
2. **Unreasonable goal:** solved 0 cross-credit misattribution (0 on 10,000 total holdout runs across seeds) and 0 `concern`/`crisis` escalations on the non-severity prototype. Physical <=10s phone completion remains unproven until a real-device Playwright test runs on built UI.
3. **Adversarial assumption check:** falsified our own metric, falsified `steady` reliability, falsified CJK `scrubPII` sufficiency, falsified claim that "add an LLM chat/paste parser" helps P1/P5. Also bounded P2: leader-first fails for leader-perpetrated harm or vacant leadership -> confidential pastor-only channel must remain.
4. **New knowledge / blind spots:**
   - Survivorship + `suppressed` both output `suggestions: ["steady"]` — struggling members disappearing improves apparent cohort stability.
   - Anonymity redaction flips `wantsContact` to `false` before `analyzeCare` runs on leader views (`service.ts:861,938`), erasing the signal.
   - Pilot's 48h denominator tracks leader-to-pastor `support_request` and `crisis_checkin`, not member `wantsContact`.
   - **Honest boundary on Case C:** our `participation_gap_prompt` prototype fixes group-volume collapse (Case A/B `steady` dropped 100% -> 0% on holdout with 0 extra concern/crisis escalations and 0% false prompts on our uniform healthy generator), **but it does NOT catch Case C single-person drift (1 of 12)**. Headcount attendance cannot identify an individual. Healthy-generator holiday false positives are also untested.
5. **Outside judge (no self-grading):**
   - Objective judge: `/tmp/depth-judge.py` (11/11 checks on recorded function outputs) plus **live in-process TS judge** `/tmp/depth-judge-live.ts` (4/4 PASS, exit 0, calling real TS functions on fresh seed 777 and asserting privacy fields directly).
   - Subjective fallback: 100-point rubric (4 x 25 dimensions) + **fresh-context independent critic agent** run:
     - Critic score: **77/100 (PASS vs 75 bar)** — dimensions: Principles 21/25, Goals 15/25, Evidence 22/25, Coherence 19/25.
     - Critic verified codebase citations to line numbers and caught **5 material flaws in my first draft**: route count 17 (not 18), G1 still gameable via `follow_up.createdAt` and self-taps and `support_request` mixing, P1/P3 collision on non-opt-in anonymous flags in the 80% denominator, PII baseline findings treated as acceptable baseline, G2 satisfiable by `#anchor` links alone, G3 subsystem metric/baseline unit mismatch, and Case C claimed as covered when prototype only handled volume drops.
     - **Method iteration completed after critic:** rewrote P1/P3 wording, G1–G4 metrics/targets/guardrails (reachable denominator, explicit confirmation only, no task-creation credit, inline completion not bare deep links, CJK paste block gate, 17 routes), narrowed MP2/Case C claim explicitly to a product-owner decision gate, and replaced static-JSON judge with live in-process TS judge. Re-ran all checks green. (Note: iteration applied the critic's substantive fixes; the critic was not re-run to award a new numeric score, avoiding self-celebration on edited text.)
   - Self-contained Independent Critic Prompt for future re-runs (fresh session):
     > You are an independent critic with no prior involvement. Read PRINCIPLES.md, GOALS.md, and the current OpenSpec changes in the Leading Well repo. Spot-check at least 3 codebase claims directly in app/src/. Score against this rubric (25 pts each, total 100): (1) Principles decide real tradeoffs and reject plausible proposals without priority collisions; (2) Goals cannot be gamed by deep links alone, task creation timestamps, self-confirmation inflation, or proxy group notes, and guardrails protect P1 anonymity and PII baseline leaks; (3) Evidence separates U.S. Lifeway stats, HK headline-only sources, deterministic code probes, and synthetic Monte Carlo assumptions; (4) Recommended cuts/loops (G1 reachable denominator, non-opt-in open invitation path, inline completion, localized redacted digest) trace coherently to P1–P7 and G1–G4 without claiming to solve single-person anonymous silent withdrawal. Return scores /25, total /100, top 5 gaps with file/section and concrete fix. Do not edit files.

### Verified vs unverified handoff
- **Verified by execution:** cross-credit inflation, `follow_up.createdAt` credit, `wantsContact` erasure in leader projection & scorecard omission, `steady` on survivorship/collapse, raw-title clipboard leakage and English-only digest labels, CJK `scrubPII` misses, assistant tool payload name fields, 17 routes & header proportions, all green test baselines.
- **Unverified hypotheses (not established):** true HK field prevalence of Lifeway pains; >=80% pilot 48h outreach; <=10s physical phone action time; open-door member opt-in uptake rate; holiday false-positive rate of the 40% participation-gap rule; whether `wantsContact` boolean on redacted items with timestamps leaks identity in tiny (3–5 person) groups.

---

## 8. Full research notes (6 after round-1 feedback)

# Research: Consolidated leader resource library for biblical, spiritual, and group-leading growth

- **Date:** 2026-12-30
- **Verdict:** adopt
- **Ask from:** Product owner feedback on P2 (2026-12-30): equipping leaders in biblical knowledge, spiritual growth, and group-leading skills is important, and one core product idea is consolidating useful resources into the platform so leaders can choose what their group goes through together.

## Claim

Consolidating curated biblical, spiritual-formation, and group-leading resources into a leader-facing library inside Leading Well — with deterministic tag-based matching from group-care themes — will equip leaders with concrete group content choices and advance leader equipping (P2) without adding clerical burden (P5) or diluting care-loop quality (P6).

## Principles check

- P2 (revised) names biblical knowledge, spiritual growth, and group-leading skills as the leader's equipping domain (distinct from crisis handling, which belongs to pastors/staff). A consolidated resource library is direct P2 infrastructure.
- P6 (revised) allows and welcomes scope expansion when quality and UX bar are met — so this must ship as one clean, mobile-first chooser, not another disconnected dashboard tab.
- P5 / P7: recommendations must be filterable and explainable by tags/theme (deterministic matching first), only referencing real catalog items, never fabricating studies or pushing generic curriculum onto crisis situations.
- Existing assets (codebase evidence): `app/data/bibleproject.json` and `app/data/rightnow-sample.csv` seed global resources (`npm run seed:catalog`); `src/lib/engine/recommend.ts` already implements filter -> tag overlap + vector merge -> MMR selection, and `src/lib/catalog/` loads seeds. Today's catalog UI (`/pastor` study catalog and `/leader/seasons/[id]` planner) serves planning workflows rather than a quick leader "what can our group go through together?" chooser (leader header has only `/leader` and `/assistant`).

## Goals check

- Goals served: G2 (concrete next-step guidance includes group-content choices) and G4 (expansion gated on UX quality and navigation clarity). Backed by subsystem goal `Consolidated group resource library for leaders`.
- Baselines measured 2026-12-30: 0% of weekly action items carry a resource choice; 0 leader primary-nav links to resources; pastor header has `/pastor` catalog link; unit suite 243/243 green and typecheck exit 0.
- Guardrails: 0 fabricated resource IDs/URLs, 0 crisis items offered curriculum in place of HK support lines + pastor/staff routing, existing E2E and unit suites stay 100% green.

## Cheapest falsifying check

Rungs 1–3: (1) Audit existing catalog seeds (`data/bibleproject.json`, `data/rightnow-sample.csv`) and `TEACHING_RESOURCES` in `connectors.ts` for tag coverage across group-care themes — if fewer than 3 real resources match a theme, surface an honest "no matching resource yet" state rather than padding; (2) timeboxed 3-day scratch prototype of a single `/leader` resource chooser (theme filter -> up to 6 cards with duration/language/format tags -> 1-tap "use with group" link); (3) Playwright 390px test asserting <=1 tap from leader home to chooser, <=2 taps to a resource detail/link, 0 page errors, 0 horizontal overflow. Pre-registered thresholds: adopt after build if >=90% of target formation themes return >=3 real catalog matches OR honest tagged gaps are listed for content sourcing; adapt taxonomy (not UI) if tag overlap misses common Cantonese group needs; reject only if leader task completion on weekly care actions regresses in E2E.

## Observation vs interpretation

Observation: catalog data and matching code already exist in the repo; they are wired to pastor/planner views, not a leader chooser. Lifeway reports 36% of churches give no group-leader training and top training topics are encouragement/spiritual growth/curriculum/teaching — aligning with resource equipping (U.S. Protestant sample caveat applies). Interpretation: reusing existing catalog/recommendation code into a clean leader chooser is cheaper and lower-risk than building a new content system, provided seed coverage gaps (especially Cantonese/translated video content for HK groups) are measured before promising breadth.

## Next steps (require human approval before implementation)

1. Audit HK-relevant language/translation coverage in existing catalog seeds and decide which external catalogs (RightNow Media, BibleProject Chinese, local HK church resources) are licensed to link or embed.
2. Open an OpenSpec proposal for the leader resource chooser citing G2, G4 and this note, reusing `recommend.ts` and existing catalog storage rather than duplicating resource tables.


---

# Research: Flag-bound leader-confirmed outreach ledger and non-identifying wantsContact signal

- **Date:** 2026-12-30
- **Verdict:** adopt
- **Ask from:** Foundation renewal Depth pass (to repair G1's false-positive scorecard and invisible member contact requests). Principles and goal IDs cited below come from staged PRINCIPLES.md and GOALS.md created earlier in this run.

## Claim

Binding 48-hour credit to explicit outreach confirmations (`confirmedAt`/`contactedAt` joined by `flagId`), excluding task creation (`follow_up.createdAt`) and unlinked notes, restricting G1's denominator to reachable flags while excluding leader `support_request` tickets, and preserving `wantsContact: true` (boolean only) on redacted leader check-in placeholders will reduce cross-flag 48h misattribution from 1,753 to 0 on 5,000 holdout runs and restore anonymous contact-request signals without breaking P1 anonymity or raising severity.

## Principles check

- P1 compliant: placeholder keeps `author.displayName = null`, `note = null`, neutral answers; non-opt-in anonymous items are excluded from G1's person-outreach denominator so nobody is pressured to deanonymize or count a group note as person contact. Residual risk (documented): exact timestamps on redacted items can hint identity in tiny groups; mitigations or UI timestamp coarsening remain a pilot review item.
- P2 supported: members' explicit contact requests become visible to the leader as signals.
- P3 supported: metric named leader-confirmed outreach; credits only explicit outreach confirmations, never task creation or group notes.
- P7 supported: rules deterministic, no AI severity change.

## Goals check

- Goal served: G1 (target cross-credit 0 and >=80% reachable leader-confirmed 48h rate by 2027-04-30); also supports G2 guidance items.
- Baseline (measured 2026-12-30): `scorecard.ts` `contactTime` credits any same-group `care_note` or `follow_up` created after flag; `FlagKind` includes only `crisis_checkin` and `support_request` (0% `wantsContact`). Baseline reported rate on 5,000 holdout runs was 47.77% vs true 34.56%.
- Guardrails: privacy projection tests (0 failures baseline), PII phone/email baseline leaks reduced to 0 (not merely no-new), and member check-in response rate guardrail on hollow confirmation taps.

## Cheapest falsifying check

Rung 2 (measure what exists on real TS functions) and Rung 4 (offline eval on fixed + Monte Carlo fixtures, comparing baseline vs reference model with pre-registered thresholds before running holdout seeds). Pre-registered adopt thresholds: cross-credit count = 0 on 5,000 unseen holdout schedules; model reported rate equals ground-truth rate; anonymous `wantsContact` placeholder produces `contact_request` via real `analyzeCare` while `displayName` and `note` stay null; non-opt-in anonymous items never enter G1's denominator. Reject if any cross-credit or identity leak occurs.

## Evidence

Method: `tsx` scripts `/tmp/depth-probes-v2.ts`, `/tmp/depth-cf2.ts`, and `/tmp/depth-judge-live.ts` run from `app/` on 2026-12-30 (commit `caff1b8` plus uncommitted working tree; production files unmodified).

Observations:
- Baseline Vitest probe: 2 support flags in group g1 (01:00, 02:00) + 1 unrelated group care note (05:00) -> `buildPilotScorecard` returned `contactRate48h` = 1 (2/2 flags met, hours 4 and 3).
- Monte Carlo N=10,000 (seed 42): mean reported 57.33% vs mean true 30.08% (+27.25pp); among 4,918 runs with zero true 48h outreach, 2,937 reported >0% and 738 reported 100%.
- Holdout 5,000 (seeds 5001..10000): old reported mean 47.77% vs true 34.56% with 1,753 cross-credits; flag-bound reference reported 34.56% (exact match) with 0 cross-credits.
- Live judge (`tsx /tmp/depth-judge-live.ts`, exit 0): L1 passed (baseline `projectForViewer` gave `signals: []` on anonymous `wantsContact` via `service.ts:860-861` chain; boolean-preserving placeholder gave `contact_request` with `displayName`/`note` null); L2 passed (unconfirmed task creation gave 0 credit); L3 passed on fresh seed 777 over 5,000 runs (`crossCredits: 0`, `exactRateMatches: 5000`, `leaks: 0`); overall 4/4 checks passed.
- Guardrail baseline: 51/51 privacy, connectors, follow-up, digest, messages tests pass; `npm test` 243/243 pass; `npm run typecheck` exit 0.

Interpretation (separated from observation): Simulation proves the *accounting rule* eliminates false credit and preserves redaction on synthetic schedules; it does NOT prove pastors/leaders in HK will actually confirm outreach at 80% (that is self-reported behavior to test in field). Threshold for including reachable open-door opt-ins depends on member opt-in UX uptake, not yet measured.

## Verdict and next step

Adopt the measurement and signal-preservation mechanism (not a claim that field outreach is already fixed). Expected metric movement: false 48h credit drops to 0 on the probe and holdout fixtures, reported pilot `contactRate48h` converges to the flag-bound count (expected to read lower than legacy where unrelated notes existed, with a target of >=80% true reachable outreach by 2027-04-30). Post-ship verification: run legacy and new scorecards side-by-side in `/api/ops/pilot/export` for one 4-week parallel window in the 3-church pilot, plus run the unit probes in CI (`npx vitest run src/lib/pilot`) and the privacy tests. Also include `wantsContact` in reachable member flags when identity/contact is shared, keep `support_request` in a separate leader-support response metric, and test `wantsContact` redaction change with the `verify-pii-scrub`/privacy review before editing `privacy.ts`.


---

# Research: LLM extraction of pasted WhatsApp chat logs for scattered care records

- **Date:** 2026-12-30
- **Verdict:** reject
- **Ask from:** Altitude Rung 3 idea (D3 paste-in messy text to draft records) for the user's chosen pain "scattered care data and admin burden". Principles and goal IDs come from staged PRINCIPLES.md and GOALS.md created earlier in this run.

## Claim

Pasting raw WhatsApp chat threads into an LLM extraction flow (with `scrubPII` run first) can safely reduce care data admin entry into stored records without leaking member identities to OpenAI or creating hallucinated care notes, serving G3.

Scope note (2026-12-30 human feedback round 1): This rejection covers LLM extraction of pasted third-party WhatsApp chat threads and raw unconfirmed paste-in. Leader-authored group quick notes and concern flags sent interactively by the leader over WhatsApp are a different ask, assessed separately in `2026-12-30-whatsapp-leader-quick-notes.md` (which still enforces the same `scrubPII`-before-LLM gate on G3).

## Principles check

- P1 violation on current scrubber behavior: P1 protects candor boundaries; project invariant (`CLAUDE.md`, `openspec/config.yaml`) requires free text scrubbed with `scrubPII` before storage and before any LLM call. WhatsApp logs contain *third-party* names and honorifics of people who never consented to the member link.
- P7 / P3 caution: LLM extraction of care summaries from messy chat can invent concerns or misattribute who said what unless human-confirmed before storage; raw pasted chat text must not be persisted.
- P5 tension: if extracted drafts need heavy correction or fail privacy, the admin tax increases instead of dropping.

## Goals check

- Goal addressed: G3 (care data entry without clerical re-typing). G3 explicitly gates WhatsApp paste-in behind 0 of 12 HK CJK red-team leaks and 0 baseline failures in phone/email/handle classes.
- Baseline measured 2026-12-30: `scrubPII` left explicit identifiers in 7 of 12 HK test strings (8 of 12 counting surname `Leung` retained in `[name] Leung`); 4 of 4 CJK honorific/common-name samples passed through completely unredacted. Existing `app/verify/pii-scrub-baseline.json` already contains real baseline leaks (`CLAUDE.md` states baseline findings are real leaks, not accepted behavior).
- Guardrails at risk: P1 anonymity, G1/G3 PII guardrails, invariant `scrubPII` before LLM and before storage.

## Cheapest falsifying check

Rung 2 (measure what exists — run current `scrubPII` directly on a fixed 12-sample HK Cantonese/WhatsApp corpus before any LLM is called). No LLM call made. Pre-registered thresholds: proceed to a timeboxed spike only if 0 of 12 samples retain any target name/nickname/honorific substring and existing phone/email/handle baseline classes show 0 failures. Reject if >=1 of 12 leaks, because external LLM egress would carry third-party identities.

## Evidence

Method: `tsx /tmp/scrub-eval.ts` executed from `app/` on 2026-12-30 calling `scrubPII` from `src/lib/engine/pii.ts` (full results saved in `/tmp/scrub-eval-results.json`). Inspected `pii.ts` patterns (line 37 `ZH_HONORIFIC` includes `太太` but omits `太`, `師奶`, `生`).

Observations (raw -> scrubbed, exact outputs):
- `黃太話佢最近手術後好辛苦` -> unchanged (`黃太` leaked).
- `陳師奶說她最近睡不好` -> unchanged (`陳師奶` leaked).
- `李生今日冇嚟聚會` -> unchanged (`李生` leaked).
- `陳大文今日心情好低落` -> unchanged (`陳大文` leaked).
- `陳大文 (852) 9123-4567 想約牧師見面` -> `陳大文 (852) [phone] 想約牧師見面` (phone redacted, name leaked).
- `阿欣最近同屋企人拗緊` -> unchanged (`阿欣` leaked; whereas `阿強話佢...` in an earlier probe became `[姓名]話佢...`).
- `I met Kelvin yesterday and he looked exhausted` -> unchanged (`Kelvin` leaked).
- `Wing Sze Leung needs prayer...` -> `[name] Leung needs prayer...` (surname retained).
- Redacted correctly: `昨晚陪陳美玲傾偈...` -> `陪[姓名]...`, `阿強` (with `話`), `9123 4567`, `98765432`, emails, HKID. Clean generic control unchanged.
- Guardrail test baseline remains green (existing unit tests do not cover these CJK cases): 51/51 guardrail tests pass.

Interpretation (separated from observation): Under this probe set, current deterministic scrubbing does not provide a reliable PII gate for Cantonese pastoral chat. Sending such pasted threads to an external LLM would transmit unconsented third-party identifiers (honorific names like 黃太 are how HK church members address each other daily). Also, LLM paste-in is not needed to fix most admin burden — measured G3 friction in leaders' own records comes from `careNoteSchema` and `followUpSchema` requiring typed titles and `digest` formatting, not from lack of LLM parsing.

## Verdict and next step

Reject LLM paste-in extraction of WhatsApp threads as a solution now. The killing fact is measured: 4 of 4 CJK honorific/standalone-name samples and 7 of 12 total corpus strings leaked personal identifiers past `scrubPII` on 2026-12-30, so the mandatory pre-LLM scrub gate fails before any admin-time benefit is tested. For LLM egress specifically, the invariant cannot be satisfied by `scrubPII` today. Next steps:
1. Fix HK CJK name/honorific coverage in `pii.ts` (`太`, `師奶`, `生`, standalone surname+given name patterns, `阿` nicknames) under the `verify-pii-scrub` protocol and reduce existing baseline phone/email/handle leaks toward 0, adding these 12 cases as regression tests; re-run this same corpus and require 0 leaks.
2. For scattered care admin now, use non-LLM structured capture: in-app 1-tap outreach logging (`subject` from person context, note optional) and keep CSV connectors for bulk pastor imports only, with `subject` required when a note refers to a person and group chosen from a picker rather than typed exact-match strings.


---

# Research: Ship prayer-board engagement scope and keep /assistant primary before fixing care loop

- **Date:** 2026-12-30
- **Verdict:** reject
- **Ask from:** In-flight OpenSpec change `prayer-board-journey` (0 of 24 tasks complete) and branch `openui` product trajectory. Principles and goal IDs cited below come from the proposed staged PRINCIPLES.md and GOALS.md created earlier in this renewal run (pending human sign-off).

## Claim

Building emoji prayer reactions, member seen counts with a 400-day browser cookie, watch/concern prayer tiers, and keeping OpenUI chat `/assistant` in primary staff navigation now will improve pastor/leader care outcomes toward G1 and G2 without violating P1 or P6.

## Principles check

- P1 violation: `prayer-board-journey/proposal.md` explicitly proposes unique member seen counts from an anonymous httpOnly browser reference; `app/src/lib/care/actor-ref.ts:5` sets `lw_care_ref` maxAge to `60 * 60 * 24 * 400` (400 days). PRD §1.4.1 (`PRD.md`) specifies zero persistent member cookies for unlinked intake.
- P6 violation: expands engagement surfaces while the core follow-through loop fails G1 and G2 baselines; P4 and P6 also conflict with promoting `/assistant` chat into primary care navigation.
- P3 conflict: proposal frames a "blind counter" of prayers as an engagement blind spot to fix — optimizes proxy counters rather than outreach.

## Goals check

- Goal served: none of G1, G2, G3 directly. G4 target explicitly calls for `/assistant` out of primary header and vanity counters off primary KPI strips.
- Baseline (measured 2026-12-30): `/assistant` is 1 of 4 pastor header links (25%) and 1 of 2 leader header links (50%) in `site-header.tsx`. Reachable member `wantsContact` check-ins account for 0% of `FlagKind` flags in G1's scorecard.
- Guardrails at risk: G1 privacy and PII guardrails; `projectForViewer` anonymous boundaries.

## Cheapest falsifying check

Rung 1 (look it up — code and spec inspection) plus Rung 2 (measure what exists — static link counts and line-level reads). Pre-registered thresholds: reject if the proposal requires persistent cross-session member tracking for counters (P1) or serves 0 of G1–G3 while adding primary surfaces (P6); adapt only if re-scoped without cookies/seen counts. No experiment needed once P1 violation was confirmed on read.

## Evidence

Observations:
- `openspec/changes/prayer-board-journey/proposal.md` proposes prayer-emoji reactions, unique member seen counts, and `watch`/`concern`/`crisis` tiers; `openspec list --json` on 2026-12-30 showed `completedTasks: 0, totalTasks: 24`.
- `actor-ref.ts:6` `MEMBER_REF_MAX_AGE = 60 * 60 * 24 * 400`.
- `service.ts:519,551` stores `subject` unscrubbed as a name string; `assistant.ts:65–105` (`evidenceForModel`) passes `displayName`, `subject`, and `leaderName` into tool data (`assistant.ts:143,154,155`), and `api/assistant/route.ts:196` serializes tool results into `role: "tool"` messages for chat completions (line 129), while only user prompt text is scrubbed at `route.ts:126`. In mock/demo mode (`aiEnabled()` false) OpenAI is not called; when OpenAI is enabled, those name fields reach the gateway.

Interpretation: Seen-count tracking is unnecessary to close a care loop and cuts against candor promises; assistant tool payloads widen named-member exposure to external LLMs.

## Verdict and next step

Reject the ask as scoped and sequenced. The killing facts are the 400-day tracking cookie for seen counts (P1 violation and PRD §1.4.1 contradiction) and zero movement on G1–G3 baselines (P6). Next step: close or re-scope `prayer-board-journey` to drop emoji reactions, seen counts, and `lw_care_ref` tracking before any code is written; remove `/assistant` from primary staff header (G4) and review `evidenceForModel` name fields if assistant code remains. PRD §1.4.1 and `CLAUDE.md` are unaffected; no principle amendment proposed (P1 already covers this).


---

# Research: WhatsApp bridge with two-tap zero-typed-field weekly completion and localized redacted digest

- **Date:** 2026-12-30
- **Verdict:** adapt
- **Ask from:** User pain-point steer (leader follow-through gaps, scattered care admin burden) and Altitude Rung 3 proposal. Principles and goal IDs come from staged PRINCIPLES.md and GOALS.md created earlier in this run.

## Claim

Adding 1-tap inline completion (pre-filled 48h due default, 0 required typed fields) on `/leader` weekly items, a `wa.me` pre-filled WhatsApp outreach bridge, and viewer-localized copied digests will move G2 completion-in-2-clicks from 0% to at least 95% and G3 zh-Hant fixed label parity from 0% to 100%, without leaking member names/free text into copied text (P1 guardrail) or violating P4/P5.

## Principles check

- P4 supports bridging into WhatsApp instead of building a second chat inbox.
- P5 supports pre-filled defaults (`dueAt` = now + 48h, template title generated deterministically) removing manual `title`/`dueAt` entry.
- P1 tension found during check: `digest.ts` `formatDigestItem` copies raw `item.title` (follow-up titles containing member names) and raw `support_request` `body` (leader's private message to pastor) into clipboard text. Copying that into a WhatsApp group violates candor/privacy expectations unless raw text is removed.
- P3 tension: `wa.me` deep link can pre-fill a message, but cannot confirm the message was actually sent or answered — leader's return tap is self-report and must be labeled leader-confirmed.
- Reachability constraint: `wa.me/<phone>` requires a phone number. Anonymous flags without contact opt-in have no phone — they cannot use `wa.me` under P1.

## Goals check

- Goals served: G2 (target >=95% weekly items completable in <=2 clicks with 0 required typed fields by 2027-01-31) and G3 (100% viewer-locale fixed labels; 0 raw free-text titles/support bodies in copied digest).
- Baselines measured 2026-12-30: 0 of 3 item types inline-completable in `weekly-action-list.tsx`; `careNoteSchema` (`service.ts:204`) requires `title` and `body`; `followUpSchema` (`service.ts:211`) requires `title` and `dueAt`; `reach-out.tsx` `due_at` initialized `""`; `weekly-digest-copy.tsx` hardcodes `locale: "en"` fixed labels (`tEn`, `tCareEn`, `tHubEn`).
- Guardrails: 0 auto-closed crisis items; leader weekly admin minutes must not exceed week-1 pilot baseline; 0 raw free-text titles copied by default.

## Cheapest falsifying check

Rung 2 (measure current UI/schema/digest behavior via code inspection and running `formatWeeklyDigestText`) plus planned Rung 3 timeboxed spike (3 working days, scratch branch only) and Rung 5 pilot check (2-week slice in pilot churches before any full rollout). Pre-registered thresholds:
- Adopt after spike if >=95% of weekly item types complete status advance to `contacted` in <=2 clicks with 0 typed characters in a Playwright 390px Chrome test AND copied zh-Hant digest test shows 100% Chinese fixed labels and 0 raw test-name substrings.
- Adapt if links alone or `wa.me` fails anonymous cases (already triggered by reachability and clipboard findings — hence modification before building).
- Reject if leader median admin time rises or privacy tests fail.

## Evidence

Method: inspected `weekly-action-list.tsx`, `reach-out.tsx`, `weekly-digest-copy.tsx`, `digest.ts`, and `service.ts` schemas; read full `formatDigestItem` and `formatWeeklyDigestText` source in `src/lib/care/digest.ts`.

Observations:
- `formatDigestItem` returns `${singleLine(item.title)} (...)` for `follow_up` and `${body} (...)` for `support_request` — verbatim free text. `connectors.ts:359` sample follow-up title is `"Check in with Ka Yan about work"` (contains a member's name).
- `WeeklyDigestCopy` passes `tEn("weeklySummaryTitle")`, `tCareEn(...)`, `tHubEn(...)` into `formatWeeklyDigestText` regardless of viewer locale.
- `wa.me` link format requires a target phone number for pre-addressed chat (`https://wa.me/<number>?text=...`); no phone number exists on non-opt-in anonymous check-ins.

Interpretation: The loop direction is sound, but three details in the naive proposal fail evidence: bare deep links would game G2, raw titles leak names into group pastes, and `wa.me` cannot address anonymous members. Also unverified: real leader conversion on return taps (physical device/pilot test still required — not proven by simulation).

## Verdict and next step

Adapt into this modified form before building:
1. Inline 1-tap `contacted` control on `/leader` weekly items with `dueAt` defaulted to now + 48h and a deterministic template title (no typed fields), deep link only as secondary detail view.
2. `wa.me` pre-filled outreach button ONLY for items with a shared/consented phone contact; non-opt-in anonymous items get a non-identifying open-invitation suggestion and never count toward G1 closure.
3. Replace raw free-text titles and support bodies in `formatWeeklyDigestText` with localized category labels and counts (and localized `t` bound to active locale, not `tEn`), keeping private detail behind the leader-authenticated link.

Next step: timebox a 3-day spike in a scratch branch (not production merge) behind the P1 guardrail unit test on `formatWeeklyDigestText` with member-name titles, then run Playwright at 390px to measure click count (must be <=2, 0 typed fields) before proposing an OpenSpec change. Also amend `careNoteSchema` / `followUpSchema` defaults (`service.ts:204–214`) so pre-filled titles pass Zod without typing.


---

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


---

## 9. Proposed next steps (nothing executed yet — awaiting your decisions)

1. **Final sign-off or further edits** on staged `PRINCIPLES.md` (section 4) and `GOALS.md` (section 5). Once approved, promote them plus the six notes to repo root (`PRINCIPLES.md`, `GOALS.md`, `docs/research/*.md`) and run `python3 ~/.claude/skills/design-principles/scripts/elemental.py check . --strict` at repo root.
2. **OpenSpec action** (only on your approval):
   - Close or rewrite `prayer-board-journey` (0/24 done) to remove emoji/seen/400-day cookie scope, and remove `/assistant` from primary header (G4).
   - Open an OpenSpec proposal for the **M0 Care Loop Foundation** (flag-bound outreach confirmation ledger + `wantsContact` visibility on redacted leader placeholders + crisis routing guardrail to pastors/staff per P2 + G2 inline 2-click completion + localized/redacted digest).
   - Open separate OpenSpec proposals for round-1 expansions: **leader consolidated resource library** (reusing `recommend.ts` and existing catalog seeds) and **interactive WhatsApp leader quick notes** (non-LLM structured/button slice first; LLM parsing gated on CJK `scrubPII` 0/12 leaks). Any DB column changes require explicit migration approval per project rules; WhatsApp Business account/webhook setup requires owner approval.
3. **PII gate before any `pii.ts` change or WhatsApp LLM parsing:** run the local `verify-pii-scrub` skill protocol, add the 12 HK CJK samples plus honorific variants to regression tests, and reduce baseline phone/email/handle leaks.

### Sources (published & competitor URLs used)
- https://research.lifeway.com/2022/05/23/17-ministry-struggles-pastors-face/
- https://research.lifeway.com/2022/05/10/apathy-in-churches-looms-large-for-pastors/
- https://research.lifeway.com/2022/04/26/stress-tops-mental-challenges-pastors-face/
- https://research.lifeway.com/2026/02/25/5-challenges-of-pastoral-ministry-the-difference-between-struggling-and-thriving/
- https://research.lifeway.com/2025/01/14/the-state-of-groups-trends-and-best-practices-for-groups-ministry/
- https://research.lifeway.com/2025/06/18/how-to-choose-training-topics-for-small-group-leaders/
- https://research.lifeway.com/2022/01/11/u-s-pastors-identify-their-greatest-needs/
- https://help.planningcenter.com/en/140966-connect-with-your-group.html
- https://help.planningcenter.com/en/144875-texting-in-planning-center.html
- https://help.planningcenter.com/en/139203-workflow-overview.html
- https://help.planningcenter.com/en/136859-permissions-in-groups.html
- https://help.planningcenter.com/en/140957-take-or-update-attendance.html
- HK 2024 Church Census headlines via Google News RSS from 《時代論壇》 (https://www.christiantimes.org.hk/), 《基督日報》 (https://www.gospelherald.com/), 《基督教週報》 (https://www.christianweekly.net/).
