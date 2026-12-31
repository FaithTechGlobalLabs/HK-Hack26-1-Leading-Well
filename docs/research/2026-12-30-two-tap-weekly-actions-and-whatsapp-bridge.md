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
