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
