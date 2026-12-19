# Product and flow critic report (FIX-05)

**Role:** Product and flow critic (one of the four FIX-05 independent critics)
**Worktree:** `/private/tmp/lw-wt/remediation` — branch `fix/remediation-2026-12-19`, HEAD `86f2088`
**Date:** 2026-12-19
**Scope:** Sign-in/onboarding clarity, member prayer and check-in flow (including consent and crisis help), leader care and before/after survey, pastor scorecard, operator `/ops/pilot`, empty/loading/error states, navigation labels, visual hierarchy and consistency, and bilingual en/zh-Hant copy quality, benchmarked against Planning Center.

## Method and evidence

- Read the FIX-05 section of `Plan/continue-transient-babbage.md`, all `app/docs/pilot/*.md` docs, the pages/components under `app/src/app` and `app/src/components`, and `app/messages/en.json` / `app/messages/zh-Hant.json` (637 keys each; no key divergence).
- Ran a transient demo server on port 3302 (`DEMO_DATA_FILE=/tmp/product-critic.json MOCK_AI=1`, empty Supabase/OpenAI env) and rendered `/`, `/care/demo-care`, `/s/demo`, `/leader`, `/leader/care/group-demo`, `/leader/pilot-survey`, `/pastor/care`, `/pastor/care/group-demo`, `/pastor/scorecard`, `/ops/pilot` in `en` and `zh-Hant`, including authenticated leader/pastor/operator views (demo consent seeded). The server was stopped before finishing.
- Checked `/tmp/remediation-e2e.log`: 7 passed, 8 hosted skipped (`care-hub-hosted.spec.ts` skipped without staging env).
- Inspected supplied screenshots in `/Users/yellow-fever/Project Folders/Christian Explore and Development /HK-Hack26-1-Leading-Well/app/docs/pilot/media/` (`fix-01-*.png`, `fix-02-*.png`, `pr-01..04-*.png`). Note: this worktree's `app/docs/pilot/media/` is empty.
- `cd app && npm test`: 18 files, 114 tests passed. `npm run typecheck`: clean.
- Hosted-only behaviour (RLS/real Supabase sessions, real magic links) was assessed from code and demo parity; hosted specs were not run (no staging credentials, and `npm run e2e`/build were out of scope).

## Severity summary

| Severity | Count |
|---|---:|
| Critical | 0 |
| High | 5 |
| Medium | 11 |
| Low | 9 |
| **Total** | **25** |

**Bottom line.** The member-facing mobile flow (crisis lines first, forms before board, one language toggle, 24px checkboxes), the visual design system, and the pastor/operator scorecard structure are close to Planning Center quality. Five high-severity flow defects remain: members cannot see the privacy notice they consent to; the check-in 1–5 scale has no anchors (and rating groups lack accessible names); survey submission errors dead-end and lose all answers; the operator view has no viable sign-in path; and the member survey promises name-sharing with the leader that the leader never sees. The scorecard also omits its own pass thresholds, shows raw group IDs, and labels open flags as "Missed" before 48 hours.

---

## Planning Center dimension scorecard

Scores are 1–5 against what Planning Center does well for comparable church workflows (clear role-based navigation, step-based forms with explicit labels/validation, mobile check-in, consistent design system, recoverable errors, snappy perceived performance). Evidence is from HEAD `86f2088` and the rendered demo server.

| Dimension | Score | Evidence (what is good) | Remaining gap vs Planning Center | Linked findings |
|---|---:|---|---|---|
| Navigation | 3.0 / 5 | Role-scoped header (`app/src/components/site-header.tsx:20-38`): leader sees "My groups"; pastor sees "Care overview / Hub / Catalog"; back links on sub-pages; scorecard button on Care overview; share link + QR on leader care page. | Header label "Hub" vs "Care hub"/"關顧中心" elsewhere; no active-page (`aria-current`) state; scorecard and pilot survey not in nav (only cards); operator `/ops/pilot` has no entry/sign-in path; signed-in 404s are default English Next pages. | L-05, H-04, M-08 |
| Onboarding | 3.0 / 5 | Magic-link login (`landing` sign-in card + `LoginForm`), two-card pastor/leader onboarding with pilot-church prefill and invite code (`app/src/app/onboarding/page.tsx`, `onboarding-forms.tsx`), staff consent gate, provisioned leaders/pastors get profiles and skip onboarding. | Members cannot read the privacy notice they tick (`H-01`); auth errors are silent or raw Supabase text (`M-09`); operator is forced through church onboarding (`H-04`); pastor hint talks about curating the study catalog rather than pilot first steps (`L-09`); onboarding language `<Select>` has no visible label. | H-01, H-04, M-09, L-09 |
| Accessibility (flow-related) | 3.0 / 5 | 24×24 checkboxes (`ui/checkbox.tsx`), labelled inputs, `aria-pressed` on choices, `role="alert"` on safety/crisis, focus-visible rings (`ui/button.tsx:6`), pending button text, language toggle `aria-pressed`. E2E `checkbox-targets.spec.ts` passes. | Rating button groups in member/leader check-in and leader survey are not in `<fieldset>`/named groups and have no per-item accessible name (`H-02`); pulse scale has no endpoint labels; `/ops/pilot` tabs are links in `role="tablist"` without `role="tab"`; language toggle `aria-label="Language"` is always English. | H-02, L-05 |
| Mobile first viewport | 4.0 / 5 | E2E `member-care-mobile.spec.ts` passes at 390×844 and 320×568: support lines visible before scroll, prayer/check-in forms before board, no horizontal scroll, one EN/繁中 pair; screenshots `fix-01-after-390.png`, `fix-01-after-320.png` show single control and crisis card in first viewport; 24px checkboxes on member/survey/staff forms. | Signed-in pastor header at 320 px (care/hub/catalog + language + sign out) is not covered by the mobile tests; long scorecard tables rely on horizontal scroll containers. | — (minor) |
| Visual consistency | 3.5 / 5 | Shared tokens in `globals.css`; consistent `Card`/`Button`/`Badge`/`Input` primitives; coherent page shells (`max-w-6xl mx-auto px-4 py-8`); severity badges and care brief hierarchy read clearly; scorecard summary tiles are easy to scan. | Raw `group-demo`/UUID in scorecard and ops; hardcoded English headers in ops weekly table (`M-04`); raw UTC timestamps with English `h`; stale/untranslated error strings in catalog import; `fix-02-member-checkboxes.png` shows a duplicate language toggle that HEAD no longer renders. | M-02, M-04, M-07, L-07, L-08 |
| Recovery / error handling | 2.0 / 5 | Crisis/resources shown first on survey thanks, crisis, closed, invalid, and error paths (`crisis-resources.tsx:59-82`); closed/not-found/locked member/link states translated; inline errors on prayer/pulse/leader survey/hub import; pending states on submit buttons; empty states exist across leader/pastor/scorecard lists. | Survey error dead-ends with no retry and loses answers (`H-03`); plain server-action care forms silently swallow failures (`M-06`); no route `loading.tsx`/`error.tsx`/`not-found.tsx` (`M-08`); magic-link callback error is dropped (`M-09`); empty prayer yields "Something went wrong / check link" (`L-01`); ops period apply drops selected church (`M-05`). | H-03, M-05, M-06, M-08, M-09, L-01 |
| Performance | 4.0 / 5 | Demo server TTFB 10–27 ms and 57–75 KB HTML for `/care/demo-care`, `/leader`, `/pastor/scorecard`, `/ops/pilot`; server components; parallel queries in operator loader (4 parallel queries per church, bounded to 3 pilot churches); no client-side data waterfalls beyond form actions. | No route-level loading UI (`M-08`), so hosted navigation latency (Supabase/Vercel) shows no pending state between pages; hosted latency itself not measured here. | M-08 |
| **Overall** | **3.2 / 5** | Strong mobile member flow, coherent design system, deterministic care briefs, solid role scoping. | Consent visibility, form/scale clarity, error recovery, operator access, scorecard threshold guidance and bilingual completeness are the gaps to close before pilot. | |

**Where Leading Well already matches or beats Planning Center:** zero-login member capability link + QR (no account friction), crisis support lines pinned at the top of the member page and before thank-you copy, 24px touch targets, single language toggle, deterministic early-warning signals with redacted safety flags, and aggregate-only leader survey results.

---

## Findings

Each finding lists severity, affected screen, evidence, and owner/fix. Severities: **Critical** = privacy/security breach or total flow blocker; **High** = breaks or materially misleads a required pilot flow; **Medium** = visible defect with a workaround or limited blast radius; **Low** = polish/copy/evidence issue.

### Critical

None in product/flow scope (privacy/RLS boundary is covered by the privacy and security critic).

### High

#### H-01 — Member consent references a privacy notice the member cannot see
- **Severity:** High
- **Affected screen:** `/care/[token]` — prayer consent block and check-in consent block (en + zh-Hant)
- **Evidence:** Rendered `/care/demo-care` contains only the checkbox sentence “I have read the pilot privacy notice and consent to this prayer or check-in being stored and shared under the rules above.” and “Required before posting a prayer or check-in.”; no notice text appears anywhere on the page. The full notice copy (`title`, `intro`, `data`, `visibility`, `scorecard` in `app/src/lib/pilot/consent.ts:16-37`) is rendered only by `ConsentGate` (`app/src/components/pilot/consent-gate.tsx:20-40`), which is used only on staff pages (`/leader`, `/leader/care/*`, `/leader/pilot-survey`, `/pastor/*`). Member forms render only `copyFor(locale).member` (`app/src/components/care/prayer-form.tsx:126-138`, `app/src/components/care/pulse-form.tsx:170-182`); the member page renders only the short prayer-card note (`app/src/app/care/[token]/page.tsx:44-62`). `docs/pilot/onboarding.md:14` explicitly says “Members read the in-app consent copy and tick the box on their first prayer or check-in.”
- **Impact:** Consent is not informed; members cannot see what is collected, who sees it, or that the scorecard uses totals. The pilot’s “Consent is in-app only” statement and operator gate are not met.
- **Owner / fix:** PR-08 + FIX-01 (member care UI). Render the full `copyFor(locale)` notice on `/care/[token]` (a `<details>`/card immediately above the forms showing title, data, visibility and scorecard paragraphs, in both locales), and make the checkbox refer to that visible notice; keep the consent version posted on submit.

#### H-02 — Check-in 1–5 scales have no anchors, and rating groups have no accessible names
- **Severity:** High
- **Affected screen:** `/care/[token]` one-minute check-in; `/leader/care/[groupId]` leader check-in; `/leader/pilot-survey` six-item survey
- **Evidence:** `PulseForm` renders each dimension label and buttons 1–5 with no low/high meaning (`app/src/components/care/pulse-form.tsx:89-109`); the `care.pulse` message namespace has no anchor strings (`messages/en.json` lines ~475-490, `messages/zh-Hant.json` equivalents). By contrast the member survey shows `Not confident`/`Very confident` (`app/src/components/survey/survey-form.tsx:146-160`, `messages/en.json:270-271`) and the leader survey shows “1 = strongly disagree, 5 = strongly agree.” (`app/src/components/pilot/leader-survey-form.tsx:55`, `messages/en.json:324`). Rating buttons carry `aria-pressed` but are not inside a named `fieldset`/`radiogroup` and have no `aria-label`/`aria-labelledby` (`pulse-form.tsx:93-107`, `leader-survey-form.tsx:58-79`); all ratings default to 3 and the form can be submitted untouched (`pulse-form.tsx:50-56,185`).
- **Impact:** Members must guess whether 5 means “thriving” or “really struggling”; the four pulse dimensions feed the early-warning engine and 48-hour/contact signals, so misread scales corrupt pilot data. Screen-reader users hear “1, 2, 3, 4, 5 toggle button” without knowing the dimension or item. Leader survey items have the same unlabeled-group problem.
- **Owner / fix:** FIX-01 / PR-06 / PR-10. Add visible anchor labels for every pulse dimension (e.g. 1 = “Struggling”, 5 = “Thriving”, plus a short legend; zh equivalents), wrap each scale in `<fieldset><legend>` (or `role="radiogroup"` with `aria-labelledby`), and consider not pre-selecting 3 or marking defaults so untouched submissions are explicit.

#### H-03 — Survey submission error is a dead end that loses all answers
- **Severity:** High
- **Affected screen:** `/s/[token]` final step and error outcome
- **Evidence:** `SurveyForm.submit()` sets `result` on failure and the component returns `<SurveyOutcome …>` whenever `result` is set (`app/src/components/survey/survey-form.tsx:218-242`). The error branch of `SurveyOutcome` renders only crisis resources and an error line, with no Retry/Back/Edit control (`app/src/components/survey/crisis-resources.tsx:59-82`). `submitSurveyAction` catches every exception and maps it to `{ ok: false, crisis: false, error: "invalid" }` (`app/src/app/s/[token]/actions.ts:5-12`); a network error on the client is caught and mapped to `reason: "error"` (`survey-form.tsx:230-232`). Reloading resets the form to `emptyAnswers` at the intro (`survey-form.tsx:55`, `questions.ts:255-257`).
- **Impact:** Any transient DB/network error or validation rejection after a 6–8 minute survey forces the member to restart from scratch; high abandonment risk on phones.
- **Owner / fix:** PR-01 / survey UI. Keep the form mounted on error and show an inline `role="alert"` message with a Retry button (and a Back button to review answers); preserve `answers`/`freeText` state; keep crisis resources first on the error path.

#### H-04 — Operator `/ops/pilot` has no workable sign-in/entry path
- **Severity:** High
- **Affected screen:** `/ops/pilot`, `/api/ops/pilot/export`, `/onboarding`, `/auth/callback`
- **Evidence:** `requireOperator` calls `getOperatorSession`, which in hosted mode requires `repo.getCurrentUser()` on the allowlist and otherwise calls `notFound()` (`app/src/lib/pilot/operator.ts:33-48`). `SupabaseRepo.getCurrentUser()` returns `null` when the auth user has no `profiles` row (`app/src/lib/data/supabase.ts:316-322`). `/auth/callback` sends a signed-in user without a profile to `/onboarding` (`app/src/app/auth/callback/route.ts:11-13`), where onboarding only offers “I'm a pastor / I'm a care group leader” (`app/src/components/onboarding-forms.tsx:45-78`, `app/src/app/onboarding/page.tsx:8-13`). Provisioning creates profiles only for the pastor and leader emails (`app/scripts/provision-church.ts:129-152`); no operator account/provision path exists. Docs tell the operator to simply open `/ops/pilot` (`docs/pilot/runbook.md:9`) using `PILOT_OPERATOR_EMAILS` (`README.md:165`). The hosted E2E only checks that signed-out `/ops/pilot` is 404 (`app/e2e/care-hub-hosted.spec.ts`, “signed-out staff and operator routes are denied”); there is no positive hosted operator test.
- **Impact:** A signed-out operator gets a bare 404; an allowlisted operator who signs in via the landing magic link is pushed into church onboarding and must create or join a church to obtain a profile before `/ops/pilot` opens (creating a stray non-pilot church as a side effect).
- **Owner / fix:** PR-12 / PR-09 / FIX-04. Add an explicit operator auth path (e.g. allowlisted magic-link email creates/uses an operator session without requiring a church profile, or document and provision an operator profile), redirect/explain sign-in on `/ops/pilot` instead of a silent 404, document the path in `runbook.md`/`onboarding.md`, and add a hosted positive operator test.

#### H-05 — Member survey promises name-sharing with the leader that the leader never sees
- **Severity:** High
- **Affected screen:** `/s/[token]` step F; `/leader/seasons/[id]`
- **Evidence:** Step F offers “Share my name with my leader (optional)” with a name field (`app/src/components/survey/survey-form.tsx:280-293`, `messages/en.json:303`), and the server stores `share_with_leader` and `display_name` (`app/src/lib/services.ts:85-94`). But after PR-02, `projectSeasonResults` deliberately returns only counts, aggregate needs and recommendations (`app/src/lib/engine/results.ts:10-24`), and the leader season page renders no member names or free text. The survey intro simultaneously states “Anonymous by default. Your leader only sees group totals.” (`messages/en.json:263`).
- **Impact:** Members are invited to share a name that is never displayed, contradicting the intro copy and collecting personal data with no use; breaks trust in the pilot’s privacy messaging.
- **Owner / fix:** PR-01 / PR-02 / PR-04 survey. Remove the share-name prompt and stop storing `display_name` (or define and show a privacy-safe leader view if sharing is actually wanted), and make the final-step and intro copy consistent.

### Medium

#### M-01 — Scorecard pass thresholds are defined but never shown or exported
- **Severity:** Medium
- **Affected screen:** `/pastor/scorecard`, `/ops/pilot`, scorecard CSV exports (`/api/pastor/scorecard/export`, `/api/ops/pilot/export`)
- **Evidence:** `SCORECARD_THRESHOLDS` is defined once at `app/src/lib/pilot/scorecard.ts:5-10` and is not referenced anywhere else in `src/` (grep returns only the definition). The scorecard tiles render raw values only (`app/src/components/pilot/scorecard.tsx:19-46`), and `toScorecardCsv`/`toOperatorCsv` emit no thresholds or pass/fail columns (`app/src/lib/pilot/scorecard.ts:290-331`, `app/src/lib/pilot/operator.ts:232-266`). `docs/pilot/scorecard.md:3` says thresholds live in `SCORECARD_THRESHOLDS` “so the screen, export and this document agree”, and `docs/pilot/runbook.md:19` tells the operator to compare manually against `scorecard.md`.
- **Impact:** Pastor and operator must memorize 100%/80%/80%/80% thresholds; the Monday review cannot immediately see pass/fail or missed thresholds as the runbook requires.
- **Owner / fix:** PR-11 / PR-12. Import `SCORECARD_THRESHOLDS` into `Scorecard` and show “threshold X / met|below” chips on the 48h contact rate, weekly check-in rate, prayer activity and matched-survey tiles; include threshold and pass columns in both CSVs; keep docs in sync.

#### M-02 — Scorecard and operator flags show internal group IDs instead of group names
- **Severity:** Medium
- **Affected screen:** `/pastor/scorecard` flags table and open-flags list; `/ops/pilot` open-flags list
- **Evidence:** `FlagOutcome` stores only `groupId` (`app/src/lib/pilot/scorecard.ts:79-88,186`); the scorecard renders `{f.groupId}` in the Group column and open list (`app/src/components/pilot/scorecard.tsx:69,95`); ops renders `{f.groupId}` (`app/src/app/ops/pilot/page.tsx:121`). Rendered demo shows `group-demo` in both places; hosted groups use UUIDs. `docs/pilot/runbook.md:10` says “Each row names the group and flag kind only”.
- **Impact:** Pastor/operator cannot map a flag to a real care group in hosted mode without looking up a UUID; slows 48-hour response.
- **Owner / fix:** PR-11 / PR-12. Pass a `groupId → group name` map into `Scorecard`/ops (both already have group lists in `loadOperatorData`/repo), show the group name (fallback to ID), and keep IDs in CSV only if needed for joins.

#### M-03 — Open flags are labelled “Missed” before 48 hours have elapsed, and docs contradict each other
- **Severity:** Medium
- **Affected screen:** `/pastor/scorecard`, `/ops/pilot` summary/flag tables
- **Evidence:** `met48h` is `first != null && first <= ft + 48h` and `open` is `first == null` (`app/src/lib/pilot/scorecard.ts:190-191`), but the UI badge only tests `met48h` and renders `missed48h`/“未達標” for every open flag (`app/src/components/pilot/scorecard.tsx:74-76`). The 48h rate denominator includes open flags (`scorecard.ts:279`). On the demo server at 2026-12-19 09:33 UTC, flags created 2026-12-18 09:32 UTC (24 hours old) render as “Missed” with “Contacted within 48h 0%”. `docs/pilot/scorecard.md:10` says a flag with no contact “stays open and counts as unmet and missed”, while `docs/pilot/runbook.md:5` says only “stays open and counts as unmet” and `runbook.md:13` says “If it reaches 48 hours, record it as missed”.
- **Impact:** A fresh flag is reported as a 48-hour breach at 24 hours, causing false alarms and contradicting the operator runbook’s escalation timing.
- **Owner / fix:** PR-11 (+ PR-13 docs). Introduce a three-state display (Met / Open – within 48h / Missed) or only label missed after 48h while keeping `open` visible, and reconcile `scorecard.md` and `runbook.md` definitions and CSV labels.

#### M-04 — Operator weekly aggregate table is hardcoded in English under zh-Hant
- **Severity:** Medium
- **Affected screen:** `/ops/pilot` “Weekly trend (all churches)” table
- **Evidence:** `app/src/app/ops/pilot/page.tsx:143-149` hardcodes `<th>Week</th>`, `Leaders`, `Check-in rate`, `Member prayers`, `Prayed taps` instead of message keys. Rendering `/ops/pilot` with `locale=zh-Hant` shows the translated heading “每週趨勢（所有教會）” above English column headers. The per-church `Scorecard` table on the same page is fully translated.
- **Impact:** Bilingual operator view is inconsistent and harder to read; fails the bilingual copy benchmark.
- **Owner / fix:** PR-12. Replace with `t("...")` keys in both `messages/en.json` and `messages/zh-Hant.json` (reuse `scorecard.colWeek`/`colCheckinRate` etc.), keeping `messages.test.ts` green.

#### M-05 — Operator period “Apply” resets the selected church tab
- **Severity:** Medium
- **Affected screen:** `/ops/pilot`
- **Evidence:** The selected church comes from `?church=` (`app/src/app/ops/pilot/page.tsx:23`) and tab links preserve `start`, `end` and `church` (lines 58-69), but the period form (`method="get"`, lines 44-56) has only `start` and `end` inputs and no hidden `church`. Submitting Apply drops `church`, so `selected` falls back to `data.churches[0]`.
- **Impact:** Operator reviewing church 2 or 3 changes the week and silently ends up viewing church 1’s scorecard below the aggregate.
- **Owner / fix:** PR-12. Add `<input type="hidden" name="church" value={selected?.churchId ?? ""} />` to the period form (and consider preserving the tab in the export link context).

#### M-06 — Plain server-action care forms swallow failures with no user feedback
- **Severity:** Medium
- **Affected screen:** `/leader/care/[groupId]` (Ask for support, Add follow-up, Add care note, Mark resolved, Mark answered, Mark done); `/pastor/care/[groupId]` and `/pastor/hub` follow-up/status forms
- **Evidence:** `createSupportAction`-style wrappers return `{ ok: false }` on failure (`app/src/app/leader/care/actions.ts:107-146`), and the `…FormAction` wrappers (`leader/care/actions.ts:126-172`) return `void` and discard the result. The leader page uses these as plain `<form action={requestSupportFormAction…}>` (`app/src/app/leader/care/[groupId]/page.tsx:144-150`, `334-366`) with no error display. Pastor actions (`app/src/app/pastor/care/actions.ts:58-117`) similarly return `void`, and `createHubFollowUpAction` has no try/catch (an invalid date or expired session throws).
- **Impact:** If a session expires or validation/server work fails, the form simply appears to do nothing (or shows the default Next error page); Planning Center-style feedback is absent.
- **Owner / fix:** FIX-01 / PR-06 / PR-11. Convert these forms to `useActionState` client forms (like `HubImportForm`) or return/display `{ ok, error }` status inline, with `role="alert"` error text and pending state.

#### M-07 — Catalog CSV import errors are hardcoded English in both locales
- **Severity:** Medium
- **Affected screen:** `/pastor` “Import resources (CSV)” form
- **Evidence:** `app/src/app/pastor/actions.ts:31,34,37` returns hardcoded English messages (“File is too large (max 512 KB).”, “Paste CSV text or choose a file.”, “Too many rows (max 200).”); `parseResourceCsv` pushes English row errors (`app/src/lib/catalog/parse.ts:87-91`), and `app/src/components/import-form.tsx:42-48` renders each error string raw. Hub CSV import by contrast uses translated `formErrors`/`errors` keys (`app/src/components/hub/import-form.tsx:49-62`).
- **Impact:** zh-Hant pastors see English validation errors; inconsistent with the translated hub import flow.
- **Owner / fix:** i18n / PR-06. Return error codes from `importCsvAction`/parser and map them through `messages/en.json` + `messages/zh-Hant.json` like the hub import form.

#### M-08 — No route-level loading, error, or localized not-found states
- **Severity:** Medium
- **Affected screen:** All routes (e.g. `/pastor/scorecard`, `/pastor/care`, `/leader/care/[groupId]`, `/ops/pilot`, invalid group/ops URLs)
- **Evidence:** `src/app` contains no `loading.tsx`, `error.tsx`, or `not-found.tsx` (verified by directory listing/find); pages await repo/Supabase calls directly (e.g. `app/src/app/pastor/scorecard/page.tsx:29`, `app/src/app/leader/care/[groupId]/page.tsx:45`). `notFound()` is used by `requireOperator`/`requireGroupAccess`/access catches (`operator.ts:46`, `src/lib/supabase/guards.ts`, `pastor/scorecard/page.tsx` etc.). Only submit buttons have pending states.
- **Impact:** In hosted mode, slow navigations show no loading feedback, DB errors render the default Next error screen, and wrong-group/ops URLs render the default English 404 — below Planning Center’s recoverable error experience.
- **Owner / fix:** PR-06 / platform UI. Add a root `loading.tsx` (light skeleton/spinner), `error.tsx` with retry/home links and translated copy, and a localized `not-found.tsx` (both locales).

#### M-09 — Magic-link callback errors are silent, and auth errors show raw provider text
- **Severity:** Medium
- **Affected screen:** `/` landing sign-in, `/auth/callback`, `/onboarding`
- **Evidence:** `/auth/callback` redirects failed code exchange to `/?error=auth` (`app/src/app/auth/callback/route.ts:11`), but the landing page takes no `searchParams` and never reads `error` (`app/src/app/page.tsx:11`). `LoginForm` renders `state.error` verbatim unless it equals `invalid_email` (`app/src/components/login-form.tsx:20`), and `signInWithEmail` returns `error.message` from Supabase (`app/src/app/auth/actions.ts:28`). `OnboardingForms.errorText` falls back to the raw code/`error.message` for unmapped errors (`app/src/components/onboarding-forms.tsx:26-31`, `auth/actions.ts:60,70`).
- **Impact:** An expired/invalid magic link drops the user on the landing page with no explanation; provider errors appear in English/technical text, even under zh-Hant.
- **Owner / fix:** PR-09 / auth. Surface `?error=auth` as a translated alert on the landing sign-in card (“This sign-in link is invalid or expired — request a new one.”), and map Supabase errors to translated messages instead of echoing them.

#### M-10 — Check-in privacy note is never shown, and shared-name intent silently falls back to anonymous
- **Severity:** Medium
- **Affected screen:** `/care/[token]` check-in and prayer forms; `/s/[token]` final step
- **Evidence:** The check-in privacy string exists (`care.pulse.privacyNote` = “Your check-in counts in group totals. Your name and text stay hidden unless you choose to share.” — `messages/en.json:486`, `messages/zh-Hant.json` equivalent) but is never rendered: `PulseForm` does not output it and the member check-in card only shows `checkinHint` (`app/src/app/care/[token]/page.tsx:54-62`, `app/src/components/care/pulse-form.tsx:124-168`). Both `submitMemberCheckin` and `submitMemberPrayer` silently drop the name when the checkbox is ticked but the name field is empty (`app/src/lib/care/service.ts:291,371`), and the form does not disable submit or show a hint. The survey does disable submit for this case (`survey-form.tsx:305`) but gives no reason.
- **Impact:** Members may believe they shared their name with the leader when they did not, and the check-in card does not explain that unshared notes stay private (see `privacy.ts:70-77`).
- **Owner / fix:** FIX-01 / PR-06 / PR-08. Render `care.pulse.privacyNote` under the check-in card; require a name (or automatically uncheck the share box with a visible hint) when “Share my name…” is selected for prayer and check-in; add a short hint next to the disabled survey Submit button.

#### M-11 — Survey accepts a completely blank submission and counts it toward response thresholds
- **Severity:** Medium
- **Affected screen:** `/s/[token]`; `/leader` and `/leader/seasons/[id]` response counts and recommendations
- **Evidence:** `SurveyForm` never validates answers on Next (`app/src/components/survey/survey-form.tsx:300-313`) and `submitSurvey` validates only shape — all answer fields are optional and `emptyAnswers()` (`app/src/lib/survey/questions.ts:255-257`) passes `surveyInputSchema` (`app/src/lib/services.ts:42-64,73-97`). `computeGroupProfile` sets `n = members.length` (`app/src/lib/engine/needs.ts:190`), and recommendation gating uses `profile.n < MIN_RESPONSES` in `generateRecommendations` (`services.ts:115`); the leader page counts all `listResponses` (`app/src/app/leader/page.tsx:36-38`).
- **Impact:** A blank Start → Next ×7 → Submit inflates response counts and can satisfy the 3-response gate for recommendations with no member data, undermining the leader dashboard and before/after measurement.
- **Owner / fix:** PR-04 / survey. Require at least a minimal set of answers (or at least one answer) before enabling Submit, and/or exclude blank responses from `n` and displayed response counts.

### Low

#### L-01 — Empty prayer submission shows a misleading “Something went wrong” error
- **Severity:** Low
- **Affected screen:** `/care/[token]` share-a-prayer form
- **Evidence:** `prayerSchema` requires `text.min(1)` (`app/src/lib/care/service.ts:160-162`); the submit button is enabled once consent is ticked regardless of text (`app/src/components/care/prayer-form.tsx:141`); any `invalid` result maps to `prayer.errorInvalid` (“Something went wrong. Please check the link and try again.” — `prayer-form.tsx:149-155`, `messages/en.json`).
- **Owner / fix:** FIX-01. Disable submit when text is blank (or mark required) and return a specific “Enter a prayer request” message.

#### L-02 — Leader survey thank-you card removes the form with no edit path; unauthorized maps to “answer all six items”
- **Severity:** Low
- **Affected screen:** `/leader/pilot-survey`
- **Evidence:** After success the form replaces itself with a thank-you card with no “Edit response”/back link (`app/src/components/pilot/leader-survey-form.tsx:41-49`), while `pilot.surveyBeforeHint` promises “You can update your answer until the midpoint.” (`messages/en.json:322`). Only reloading restores the form. `result.error === "unauthorized"` falls through to `surveyErrorRequired` (“Please answer all six items.” — `leader-survey-form.tsx:97-104`).
- **Owner / fix:** PR-10. Add an Edit/Back button on the thanks card (or keep form with saved status) and a translated `surveyErrorUnauthorized`.

#### L-03 — Copy polish: “scattering” care notes; awkward zh survey item
- **Severity:** Low
- **Affected screen:** `/` landing subtitle; `/leader/pilot-survey` item 6 (zh-Hant)
- **Evidence:** `messages/en.json:20` says “one hub for scattering care notes, events, attendance and follow-ups” — “scattering” is the opposite of a hub; should be “gathering”. `messages/zh-Hant.json:341` reads “整體而言，我對關顧工具有信心和滿意。” — grammatically awkward; suggest “整體而言，我對關顧工具感到滿意。”
- **Owner / fix:** Copy/i18n. Fix both locales together to keep parity.

#### L-04 — Stale care-hub-unavailable copy (“until the next database migration”)
- **Severity:** Low
- **Affected screen:** `CareUnavailable` fallback (`/care/[token]`, leader/pastor pages if `repo.care` is absent)
- **Evidence:** `messages/en.json:420-422` (“Care hub is in demo mode… until the next database migration”) and `messages/zh-Hant.json:420-422`; `app/src/components/care/unavailable.tsx` renders it. `SupabaseRepo` implements `SupabaseCareRepo` (PR-06), so the migration already exists; the copy is misleading if it ever renders in hosted mode.
- **Owner / fix:** PR-06 / copy. Update to a neutral “Care hub is unavailable right now; please try again shortly” in both locales.

#### L-05 — Navigation label inconsistency, no active state, and tab semantics
- **Severity:** Low
- **Affected screen:** Header on all authenticated pages; `/ops/pilot` church tabs
- **Evidence:** Header labels `nav.hub` = “Hub”/“關顧中心” (`messages/en.json:10`), while landing/buttons use “Care hub” (`landing.goHub`) and page titles use “Care hub”/“Care overview”; no link has `aria-current="page"` (`app/src/components/site-header.tsx:20-38`). `/ops/pilot` wraps links in `role="tablist"` with `aria-selected` but no `role="tab"` (`app/src/app/ops/pilot/page.tsx:58-69`).
- **Owner / fix:** PR-12 / FIX-01. Align “Hub” to “Care hub” (or keep both locales consistent), add `aria-current` to the active section, and either give tab links `role="tab"`/`aria-controls` or use a plain nav/group role.

#### L-06 — Pastor follow-up form shows a no-op “Share with pastor” checkbox
- **Severity:** Low
- **Affected screen:** `/pastor/care/[groupId]` follow-up form
- **Evidence:** The form renders a checked “Share with pastor” checkbox (`app/src/app/pastor/care/[groupId]/page.tsx:205-208`), but `createFollowUp` forces `shareWithPastor: role === "pastor" ? true : input.shareWithPastor` (`app/src/lib/care/service.ts:488`), and `createHubFollowUpAction` passes role `"pastor"` (`app/src/app/pastor/care/actions.ts:61-72`). Unchecking it has no effect.
- **Owner / fix:** PR-11. Hide the checkbox when a pastor is creating the follow-up (or relabel to “Visible to pastor” as read-only).

#### L-07 — Scorecard/operator times are raw UTC slices and English “h” units
- **Severity:** Low
- **Affected screen:** `/pastor/scorecard`, `/ops/pilot` flags/open lists/weekly rows
- **Evidence:** `Created`/`First contact` are `ISO.slice(0,16).replace("T"," ")` with no timezone label (`app/src/components/pilot/scorecard.tsx:70-71`), weekly rows use `weekStart.slice(0,10)` (`scorecard.tsx:125`, `app/src/app/ops/pilot/page.tsx:154`), and `hours()` appends `" h"` even in zh-Hant (`scorecard.tsx:10-12`). The period pickers convert to Hong Kong dates (`dateInputValue`), so a flag near midnight can appear on a different day than the selected period.
- **Owner / fix:** PR-11 / PR-12. Format with `Intl.DateTimeFormat(locale, { timeZone: "Asia/Hong_Kong", … })` and localize the hours unit; label timezone (HKT).

#### L-08 — Stale/duplicated screenshot evidence for fix-02
- **Severity:** Low
- **Affected screen:** `/care/[token]` evidence (`fix-02-member-checkboxes.png`)
- **Evidence:** `fix-02-member-checkboxes.png` (in the main worktree’s `app/docs/pilot/media/`) visibly shows two EN/繁中 language controls (header + inline under the intro), which commit `45cc74d` removed; HEAD renders one toggle and `e2e/member-care-mobile.spec.ts` asserts one EN/繁中 pair. This worktree’s `app/docs/pilot/media/` is empty.
- **Owner / fix:** FIX-03 / FIX-04 / verification. Regenerate before/after screenshots at HEAD into the report’s media directory so the fix-02 evidence matches the fixed UI.

#### L-09 — Onboarding pastor hint describes catalog curation, not pilot first steps
- **Severity:** Low
- **Affected screen:** `/onboarding` “I'm a pastor” card
- **Evidence:** `messages/en.json:54` “Create your church and curate the study catalog.” (zh equivalent) — for the pilot, the pastor’s actual first steps per `docs/pilot/onboarding.md:11` are accepting consent, confirming groups/leaders in care overview/hub, and importing records; the catalog is secondary. The onboarding language `<Select>` also has no visible label (aria-label only).
- **Owner / fix:** PR-13 / PR-09 copy. Update the pastor/leader hints to describe the pilot path (create/join → consent → care overview/scorecard), and add a visible “Language” label to the onboarding locale select.

---

## Strengths observed (keep these)

- **Member mobile flow:** support lines visible before scroll at 390×844 and 320×568, prayer and check-in forms before the board, no horizontal scroll, one language toggle, 24px checkboxes (E2E `member-care-mobile.spec.ts`, `checkbox-targets.spec.ts`; screenshots `fix-01-after-390.png`, `fix-01-after-320.png`).
- **Crisis handling:** crisis resources render before thank-you copy and on every failure path (`crisis-resources.tsx:59-82`), with `role="alert"` when prominent, plus top-of-page support lines on member care.
- **Leader care page hierarchy:** safety alert → care brief (severity, signals, suggestions, themes) → share link/QR → check-in/support → prayer board → pulse/members → timeline → resources; clear empty states throughout. Demo rendered well.
- **Pastor overview:** summary tiles, severity-sorted group briefs, support requests, shared prayers and hub CTA; clean aggregate-only privacy copy.
- **Scorecard/operator structure:** summary tiles, flags table with open-flags callout, weekly aggregation table, matched survey table, period filters and CSV export all work and are localized except the noted gaps; demo export routes respond 200.
- **i18n scaffolding:** key parity enforced by `src/__tests__/messages.test.ts`; 637/637 keys match; zh-Hant translations are idiomatic Hong Kong Traditional Chinese apart from the noted items; language cookie/`Accept-Language` fallback works.
- **Tests/typecheck:** 114 unit tests pass; typecheck clean; e2e log shows 7 passed (8 hosted skipped by design).

## Accepted gaps / caveats

- Hosted-only flows (staging magic links, RLS-backed care hub, hosted scorecard) were not executed during this review because staging credentials are absent and the hosted spec is skipped; assessments rely on code parity and the demo server.
- Real-device testing (iOS Safari/Android Chrome call links, clipboard API behavior on non-HTTPS) was not performed; `CopyButton` (`navigator.clipboard.writeText`) has no fallback/error handling and would silently fail on insecure contexts (low, not listed separately).
- Planning Center comparison is benchmark-based (workflow/clarity principles), not a side-by-side live product audit.
