---
name: verify-pii-scrub
description: Verify that survey free-text PII scrubbing removes every generated contact identifier (email, HK/international phone, HKID, messenger handle). Use when changing app/src/lib/engine/pii.ts, the survey submission path, or anything that claims respondent anonymity.
---

# Verify PII scrubbing

**Property:** for every survey answer that contains one contact identifier, the text that is stored and sent to the LLM carries no copy of that identifier.

**Harm:** a respondent's phone number, email, HKID or messenger handle would be persisted and sent to an LLM despite the app's anonymity promise, so a leader or the model could link an intimate answer to a named person.

This check runs the real `scrubPII` function from `app/src/lib/engine/pii.ts` over a finite, exhaustive grammar of identifiers. It is not a model of the function.

## Covered code

| File / function | Lines | Why it is covered |
| --- | --- | --- |
| `app/src/lib/engine/pii.ts` — `scrubPII` | 34–65 | The scrubber itself; every generated case calls it. |
| `app/src/lib/engine/pii.ts` — pattern constants | 6–27 | The patterns that decide what is removed. |
| `app/src/lib/services.ts` — `submitSurvey` | 81 | Real path: scrub before `analyseFreeText` (LLM) and `repo.submitResponse` (storage). |
| `app/src/lib/data/demo.ts` — demo fixture submission | 85 | Demo path: scrub before storing fixture responses. |

**Sync commit:** `cdba98559849005887259c197c43e03231bff3ed` (checked 2026-12-02). Move this hash forward only after you confirm the verification still describes the covered code at the new commit; bump it in this skill and nowhere else.

## Run it

From `app/`:

```bash
# Full run: every case, every failing key, one counterexample per key.
node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON verify/pii-scrub.ts

# Regression gate: compare against the reviewed finding set.
node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON verify/pii-scrub.ts --baseline verify/pii-scrub-baseline.json
```

No dependency install is needed: Node 26 runs the TypeScript directly, and the script imports only `node:fs` and `pii.ts`. The run takes well under a second over 1,493 cases.

Exit codes: `0` = no leak (full run) or no new leak (baseline); `1` = leak or regression; `2` = bad usage or unreadable baseline.

## Read the result

- `FAIL <key> x/y cases leak` plus `"input" -> "output"` — the real scrubber left the identifier in its output. This is a finding in the code, not a modeling error, because the input goes straight into `scrubPII`.
- Baseline mode prints `REGRESSION: N finding key(s) leak more than the recorded baseline` and exits `1` when a change makes a previously clean format leak, or makes a known format leak more often. Fix the change or, if the new coverage is intended, record it first.
- `Baseline holds … No new leaks` exits `0`. `Improved since the baseline: …` exits `0`; confirm the improvement, then update the baseline with `--write-baseline`.
- `STALE baseline` (exit `1`) means the generator's case count changed. Review the added or removed coverage, then rerun with `--write-baseline verify/pii-scrub-baseline.json`.

## Scope and bounds

Verified: email addresses; Hong Kong 8-digit numbers starting 2–9; international numbers of 8+ digits; HKIDs; and `wa.me`, `t.me`, `instagram.com`, `facebook.com`, `m.me` handles. Each is enumerated across the formats, prefixes and contexts in `buildCases()` (about 1,493 cases):

- phone separators: none, space, dash, dot, slash, `(9123) 4567`, `(9123)4567`, full-width digits, ideographic space;
- phone prefixes: none, `+852 `, `+852-`, `+852`, `852 `, `(852) `;
- HKID: `A123456(7)`, bare check digit, space after the letter, dashes, lowercase, spaces inside the parentheses, full-width;
- contexts: bare, English (`call`, `Tel:`, `email`, `Email:`, `contact`, `message me at`, `WhatsApp`, `IG:`, `HKID`, `ID:`) and Chinese (`電話：`, `打`, `身份證：`, `電郵：`);
- width and case are folded before comparison, so full-width and uppercase input are in scope.

Assumptions: exactly one identifier per generated answer; the identifier's full digit sequence must not survive as a contiguous run (a partial fragment shorter than a whole identifier is not counted as survival).

Not covered, and this check does not claim it: personal names (open-ended, so no pattern enumerator can prove their removal); physical addresses; spelled-out or obfuscated numbers (`nine one two three…`, `9I23…`); unicode digits other than full-width; arbitrary natural prose around an identifier; images or attachments.

## Known findings at the sync commit

`verify/pii-scrub-baseline.json` records 30 finding keys, 633 of 1,493 cases. They are real leaks in `scrubPII`, not accepted behaviour:

- HK phones written with `.` or `/`, wrapped as `(9123) 4567`, or typed in full-width digits (with or without the ideographic space), whenever no `+852` prefix lets the international pattern catch them.
- HKIDs with a space after the letter (`A 123456(7)`), dashes (`A-123456-7`), or full-width digits.
- Emails whose local part uses full-width digits.
- `m.me/…` Messenger handles (the `URL_WITH_HANDLE` pattern omits them).

Also found, but outside this check's property: mixed-language introductions (`My name is 陳大文`) and Chinese names with neither an honorific nor an introduction (`我朋友陳大文`) are not scrubbed. If the product must cover names, add a separate check with its own stated scope; do not fold names into this property.

Do not weaken the property, the generator, or the baseline to make these pass. Report them; change product code only when the user asks.

## When a change is intended

- **New identifier format the product should scrub:** add it to the generator grammar in `app/verify/pii-scrub.ts`, run the full check, review the new failures, then `--write-baseline verify/pii-scrub-baseline.json`, update the scope list above, and move the sync commit.
- **Fix a known leak:** run the baseline check; the key appears under `Improved since the baseline`. Confirm the fix, then update the baseline with `--write-baseline` and move the sync commit.
- **Change `scrubPII` without changing coverage:** the baseline check must print `Baseline holds … No new leaks`; otherwise you added a regression.
- **Change covered code:** if the change is intended and the verification still describes the new code, update the sync commit above. If the code moved, update the covered-code table.
