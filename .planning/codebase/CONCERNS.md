---
last_mapped_commit: dc7dfaaeebbf7cbcf278ad82df05d3ed72353998
last_mapped_at: 2026-12-20
---
# Codebase Concerns

**Analysis Date:** 2026-12-20

## Tech Debt

**Care service monolith (`app/src/lib/care/service.ts`, 893 lines):**
- Issue: One file owns Zod schemas, authorization (`ownedGroup`, `accessibleGroup`, `requirePastor`), PII scrubbing, AI analysis/polish, connector import, privacy projection, and every read model. Repeated `try { requireCareRepo(repo) } catch` blocks (e.g., `submitLeaderPrayer` lines 400-405) and duplicated `role === "pastor" ? accessibleGroup : ownedGroup` patterns.
- Files: `app/src/lib/care/service.ts`, `app/src/lib/care/repo.ts`, `app/src/lib/care/types.ts`
- Impact: High coupling; each new evidence kind or query touches one 900-line module; authorization differences between paths are easy to miss.
- Fix approach: Split into `care/auth.ts` (group/pastor guards), `care/reads.ts` (overview/group read models), `care/writes.ts` (create/mutate actions), and a single `getCareRepo` helper; keep schemas in `care/schemas.ts`. Do not change exported page/action signatures.

**`SupabaseCareRepo`/`SupabaseRepo` untyped `any` and raw error surface (`app/src/lib/data/supabase.ts`, 647 lines):**
- Issue: Two `/* eslint-disable @typescript-eslint/no-explicit-any */` directives (lines 30, 53); `check()` throws `new Error(res.error.message)` (lines 32-35); RPC/payload rows are cast `as any[]`; `listResources()` ignores its interface `churchId` parameter (line 462) and relies entirely on RLS.
- Files: `app/src/lib/data/supabase.ts`, `app/src/lib/data/types.ts:125-175`
- Impact: RPC column/shape drift is not caught by `tsc`; raw Postgres messages can leak schema details into logs/action errors.
- Fix approach: Add typed row interfaces (`CareEvidenceRow`, `ResourceRow`) and map with `toEvidence(row: CareEvidenceRow)`; wrap `check` to log the raw error server-side and throw a generic message; make `listResources` filter `church_id is null or church_id = user.church_id` explicitly (or remove the unused parameter from the interface).

**Demo store is a single mutable JSON file with module cache (`app/src/lib/data/demo.ts`, 824 lines):**
- Issue: Module-level `cache` (line 480) is loaded once per process; every write calls `fs.writeFileSync(file, JSON.stringify(cache))` (lines 500-505) with no lock or atomic rename; `load()` mutates the cached object in place; `resetDemoDb()` only resets the local process cache. On Vercel the file is under `os.tmpdir()` (`dbFile()`, lines 74-79), ephemeral per instance.
- Files: `app/src/lib/data/demo.ts`, `app/src/lib/data/index.ts`
- Impact: Concurrent server actions/requests can lose updates or see half-written data; demo state disappears on redeploy/instance recycle and is not shared across serverless instances; tests are process-isolated only by `DEMO_DATA_FILE`.
- Fix approach: Write to a temp file + `fs.renameSync` for atomicity; serialize writes with an in-process promise queue; document demo-only limits; in multi-instance demo use a warning banner or reject mutations. Keep the `DEMO_DATA_FILE` contract for tests/e2e.

**Two separate write paths for `care_evidence`:**
- Issue: Member-token writes go through service-role RPCs (`submit_care_prayer`/`submit_care_checkin`), while leader/pastor/import writes build rows in `toCareRow` and upsert directly with the service-role client (`app/src/lib/data/supabase.ts:220-252`). Column-level privacy flags are derived in TS (`toCareRow`) for one path and in SQL triggers/RPCs for the other.
- Files: `app/src/lib/data/supabase.ts:220-252`, `app/supabase/migrations/20261218010100_care_hub_rls.sql:50-145`
- Impact: Any change to privacy columns (e.g., `share_with_pastor`, `visibility`, `crisis`) must be made in two places; an authorization bug in a caller passes attacker-controlled `groupId`/`churchId` straight to a service-role upsert.
- Fix approach: Add validated RPCs for leader/pastor evidence writes (or at minimum assert `group.church_id === user.church_id` and `group.leader_id === user.id` inside `appendEvidence` callers), and add parity tests comparing both write paths.

**Root `CLAUDE.md` is stale relative to the code:**
- Issue: It states "`SupabaseRepo` does not implement CareRepo" and "No care-hub tables exist yet"; the code now has `readonly care: CareRepo` in `SupabaseRepo` (`app/src/lib/data/supabase.ts:313-320`), `SupabaseCareRepo`, and eight migrations including care hub/RLS/pilot.
- Files: `CLAUDE.md` (repo root), `app/README.md`
- Impact: Future agents reading root `CLAUDE.md` will make wrong architecture assumptions (e.g., think care hub is demo-only).
- Fix approach: Replace the stale architecture paragraphs with a pointer to `app/README.md` as the source of truth; keep the commands/invariants sections.

**Historical critic reports not marked superseded:**
- Issue: `app/docs/pilot/reviews/privacy-security-critic.md` (2026-12-19) lists C1/H1/H2/H3/H4/H5/M1/M3 as open, but current code addresses several of them (service-role tokens now random `care-<18-byte base64url>` in `app/src/lib/pilot/provisioning.ts:72-74`, consent version enforced in `app/src/lib/care/service.ts:290,370`, `pilot_church_by_key` no longer returns `invite_code` in `20261218041000_pilot_provisioning.sql:8-15`, `care_evidence` base SELECT revoked in `20261218010100_care_hub_rls.sql:13-15`, `evidence_for_pastor` now filters unshared rows at lines 208-211, `evidence_for_leader` restricts other leaders' check-ins at lines 171-175).
- Files: `app/docs/pilot/reviews/privacy-security-critic.md`, `app/docs/pilot/care-hub-schema.md`, `app/docs/pilot/quality-benchmark.md`
- Impact: Readers cannot tell which findings are fixed vs open; residual items below (L1-L4, H3 staging comparison, M2 PII names) are still open.
- Fix approach: Add a "Status at 2026-12-20" header per finding or a reconciliation table in `app/docs/pilot/reviews/`; do not delete history.

## Known Bugs

**PII scrubber misses common Chinese name constructions and single English given names:**
- Symptoms: Verified with `npx tsx -e 'import { scrubPII } ...'`: `"請為陳小明祈禱"`, `"陳小明最近好唔開心"`, `"幫我聯絡陳大文"`, `"我的太太陳美玲病了"`, `"Mary is sick"`, `"Please pray for Mary"`, `"為陳小明祈禱"`, `"聯絡陳大文"`, `"陳小明病了"` all pass through unchanged.
- Files: `app/src/lib/engine/pii.ts:35-46` (`ZH_SURNAME_NAME` requires a following honorific; `ZH_VERB_PREFIX` lacks `為|俾|給|聯絡|關心`; `EN_FULL_NAME` requires two capitalized words), `app/src/lib/engine/__tests__/pii.test.ts` (only 6 name fixtures + 4 prose fixtures)
- Trigger: Any member/leader free-text note, prayer, care note, or survey comment using ordinary Chinese phrasing or a single English given name.
- Impact: Names are stored in `care_evidence.payload.body/note/title` and shown on prayer boards/timelines; free text also goes to OpenAI (`analyseFreeText`) after scrubbing. This directly contradicts the privacy claim "free text is PII-scrubbed before storage and before any LLM call."
- Workaround: None in app; staff must review before sharing. Fix approach: broaden Chinese predicate/prefix handling, add relation + Chinese name (`我的太太陳美玲`), handle single English given names after `pray for`/`is sick` with stopword guards, add the probes above as fixtures, and verify ordinary prose fixtures still pass unchanged.

**CSV export is vulnerable to formula injection and malformed output:**
- Symptoms: `csvCell` in `app/src/lib/pilot/scorecard.ts:285-288` only quotes cells containing `"` `,` or `\n`; cells beginning with `=`, `+`, `-`, `@` are emitted verbatim (e.g., a church/group name or note typed by a user). `toOperatorCsv` in `app/src/lib/pilot/operator.ts:244` embeds `c.churchName` after only `.replace(/,/g, " ")`, so quotes/newlines in a church name break the CSV; `toCsv` in `app/src/lib/csv.ts:44-55` has the same formula-injection exposure.
- Files: `app/src/lib/pilot/scorecard.ts:285-331`, `app/src/lib/pilot/operator.ts:241-275`, `app/src/lib/csv.ts:44-55`
- Trigger: Pastor exports `/api/pastor/scorecard/export` or operator exports `/api/ops/pilot/export` with church/group names containing leading formula characters or quotes/newlines; opened in Excel/Sheets.
- Impact: Exported CSV can execute spreadsheet formulas or mis-parse columns.
- Fix approach: One shared `csvCell` that prefixes `'` for `^[=+\-@\t\r]` and quotes all special chars; use it for `churchName` too.

**Feedback comments and care-record subjects bypass `scrubPII`:**
- Symptoms: `recordFeedback` (`app/src/lib/services.ts:169-186`, called with a form `comment` from `app/src/app/leader/actions.ts:104-116`) stores `comment` raw (only `.slice(0, 1000)` and rating clamp). `createCareNote`/`createFollowUp`/`createManualHubRecord` (`app/src/lib/care/service.ts:436-520`) scrub `title` and `body` but store `subject: input.subject.trim()` raw; `careNote`/`followUp` `subject` can contain a member's name/phone.
- Files: `app/src/lib/services.ts:169-186`, `app/src/lib/care/service.ts:436-520`, `app/src/app/leader/actions.ts:104-116`
- Impact: Identifiers bypass the scrub boundary and are stored/exported; `subject` appears in projections/leader timeline.
- Fix approach: Pipe `comment` and `subject` through `scrubPII(...).text`; add tests to `src/lib/engine/__tests__/pii.test.ts` and `src/lib/care/__tests__/`.

**Demo `getSurveyByToken` non-null assertion can crash:**
- Symptoms: `const g = db.groups.find((x) => x.id === s.group_id)!;` in `app/src/lib/data/demo.ts:585` will throw on a season whose group is missing (corrupted/partial demo file, or after manual edits).
- Files: `app/src/lib/data/demo.ts:581-586`
- Impact: Survey page returns 500 instead of a clean not-found/closed state.
- Fix approach: `const g = db.groups.find(...); if (!g) return null;` (and similarly guard `s`.)

**`approve`/staging safety check passes without a production comparison:**
- Symptoms: `checkStagingEnv` (`app/scripts/check-staging-env.ts:36-44`) emits PASS `"no production URL in this shell to compare"` when `PRODUCTION_SUPABASE_URL`/`NEXT_PUBLIC_SUPABASE_URL` are unset — exactly the shell setup the staging docs recommend (`app/docs/pilot/staging-verification.md`). A staging URL pointing at the production project therefore passes.
- Files: `app/scripts/check-staging-env.ts`, `app/scripts/verify-rls.ts:22-27`, `app/scripts/provision-church.ts:68-73`
- Impact: `npm run verify:rls` creates/deletes auth users/churches and `npm run pilot:provision` writes churches/invites; pointing at production would corrupt real data.
- Fix approach: Require `PRODUCTION_SUPABASE_URL` (or an explicit `--allow-unverified-ref` flag), compare Supabase project refs (`supabaseProjectRef` already exists), and refuse when the ref is missing from an allowlist.

**`preflight` reports success in demo mode even when the operator intended hosted checks:**
- Symptoms: `runPreflight` returns a single warning check and `scripts/pilot-preflight.ts:35-38` exits 0 when all three required env vars are absent; `pilot-preflight.ts:16-31` switches to staging only when any `STAGING_*` is set. An operator with an unset shell sees PASS/warning and exit 0.
- Files: `app/src/lib/pilot/preflight.ts:47-53`, `app/scripts/pilot-preflight.ts`
- Impact: False confidence that the 3-church hosted pilot preflight passed.
- Fix approach: Add `--staging` (or `--require-hosted`) flag that turns missing env into a hard failure; keep demo mode only for explicit demo calls.

**No server-side auth session refresh (`middleware`/`proxy` absent):**
- Symptoms: `createServerClient` cookie `setAll` is wrapped in `try/catch` in `app/src/lib/supabase/server.ts:11-19` and silently drops `cookies().set` in Server Components; there is no `middleware.ts`/`proxy.ts` in `app/src` for `@supabase/ssr` token refresh. `pageUser` (`app/src/lib/page-auth.ts:5-15`) calls `getUser()` on page renders but cannot persist refreshed cookies there.
- Files: `app/src/lib/supabase/server.ts`, `app/src/lib/page-auth.ts`, `app/src/app/auth/callback/route.ts`
- Impact: Expired access tokens may not refresh on page navigation (only in server actions/route handlers), causing unexpected redirects to `/` until the user re-authenticates.
- Fix approach: Add a Next.js `proxy.ts` (Next 16 middleware equivalent) that runs `updateSession` (refresh + `setAll`) for app routes, or confirm Supabase's short-lived access-token behavior is acceptable and document it.

## Security Considerations

**PII baseline leaks 633/1493 enumerated contact cases:**
- Risk: `app/verify/pii-scrub-baseline.json` records 30 failing groups totalling `633` failing cases out of `1493`: fullwidth email local parts (`5`), messenger handles (`4`), HK phone with dots/slashes/parentheses/fullwidth digits (`576` across 24 keys), HKID with dash/space-letter/fullwidth (`48`). `app/verify/pii-scrub.ts --baseline` passes because these are the recorded baseline; `CLAUDE.md` notes baseline findings are real leaks.
- Files: `app/verify/pii-scrub-baseline.json`, `app/verify/pii-scrub.ts`, `app/src/lib/engine/pii.ts:7-14`
- Current mitigation: Non-baseline cases fail the check; names are explicitly out of scope of this verifier (see Known Bugs).
- Recommendations: Normalize full-width/ASCII and punctuation before regex matching; fix HK phone/HKID separator variants; add zero-new-failure CI and ratchet the baseline down to zero. Do not present the baseline as "accepted".

**`match_resources` is executable by PUBLIC/anon; `resource_tags_select` is world-readable to authenticated users:**
- Risk: `app/supabase/migrations/20261114000000_init.sql:346-360` creates `match_resources` and grants execute to `authenticated` without `revoke execute ... from public` (Postgres grants `EXECUTE` to `PUBLIC` by default; only `get_survey` revokes at line 361). An anon caller who guesses resource UUIDs can obtain similarity scores for any church's custom resources. `resource_tags_select ... using (true)` (line 272) exposes tag rows for every church's custom resources; `resource_tags_write` in `20261218030000_harden_rls.sql:8-17` is now scoped correctly.
- Files: `app/supabase/migrations/20261114000000_init.sql:266-274,346-361`
- Current mitigation: UUIDs are unguessable; tags are metadata only.
- Recommendations: `revoke execute on function public.match_resources(vector, int, uuid[]) from public, anon;` and scope `match_resources` to `church_id is null or church_id = my_church_id()`; rewrite `resource_tags_select` with an `exists` check against `resources`.

**`pilot_leader_surveys` RLS does not validate `group_id` or `answers`; aggregate RPC has no cohort suppression:**
- Risk: `app/supabase/migrations/20261218050000_pilot_leader_surveys.sql:20-27` insert/update policies check `leader_id = auth.uid()` and `church_id = public.my_church_id()` but not that `group_id` belongs to the leader/church, and `answers` jsonb is unconstrained. A leader can insert a foreign `group_id` or malformed values (which can produce `NaN` in `buildPilotScorecard` or cast errors in `pilot_leader_survey_aggregates`). The aggregate RPC (`:29-40`) returns `n` and `mean` per item with no minimum-n suppression, so a one-leader church's `mean` identifies that leader's answer (staff-only, but re-identification).
- Files: `app/supabase/migrations/20261218050000_pilot_leader_surveys.sql`, `app/src/lib/pilot/scorecard.ts`
- Current mitigation: `validateLeaderSurveyAnswers` validates answers in app code before write (`app/src/lib/pilot/survey.ts:84-97`); aggregates are limited to six known keys.
- Recommendations: Add `exists (select 1 from groups g where g.id = group_id and g.church_id = my_church_id() and g.leader_id = auth.uid())` to insert/update WITH CHECK; validate the six keys are integers 1-5 via a CHECK/trigger; suppress means when `n < 3` (or keep the RPC unused).

**Demo operator auth accepts any email-shaped cookie when allowlist is empty:**
- Risk: `app/src/lib/pilot/operator.ts:46-55` (demo branch) returns an `OperatorSession` for any `pilot_operator` cookie that looks like an email if `PILOT_OPERATOR_EMAILS` is unset; `demoOperatorSignIn` (`app/src/app/auth/actions.ts:42-46`) sets `operator@demo.local`. Demo data is synthetic/seed-only, but any visitor can view `/ops/pilot`, `/api/ops/pilot/export`, and any demo data submitted in that browser.
- Files: `app/src/lib/pilot/operator.ts:36-66`, `app/src/app/auth/actions.ts:42-46`, `app/src/app/api/ops/pilot/export/route.ts`
- Current mitigation: Hosted mode requires a real signed-in Supabase user's email in the allowlist and returns 404 otherwise; default allowlist empty denies unrelated emails in demo except any valid email-shaped value.
- Recommendations: HMAC-sign the demo operator cookie or use a random server token; document that the demo cookie is not an auth boundary; never store real data in demo mode.

**Provisioning script prints magic links, invite codes and care URLs to stdout:**
- Risk: `app/scripts/provision-church.ts:27-28,187,193` prints `${siteUrl}/care/<token>` URLs, `invite_code`, and auth `action_link` (magic links are bearer credentials). `app/docs/pilot/staging-verification.md` may lead operators to save terminal logs; `verify/`/`docs/pilot/media/` are committed.
- Files: `app/scripts/provision-church.ts`, `app/docs/pilot/onboarding.md`, `app/docs/pilot/staging-verification.md`
- Current mitigation: No secrets are committed in the repo (`.gitignore` ignores `.env*`, `.data/`; `.env.example` has no values).
- Recommendations: Print secrets only behind `--print-secrets` (or write to a `0600` file); keep dry-run output to non-secret ids; tell operators not to paste logs into docs.

**Member consent version is enforced in app code but not in DB RPCs:**
- Risk: `app/src/lib/care/service.ts:290,370` rejects `input.consentVersion !== PILOT_CONSENT_VERSION`; `20261218010100_care_hub_rls.sql:81,125` stores `nullif(p_payload->>'consentVersion','')` without checking the current version, and `pilot_consents.consent_version` is unconstrained. RPCs are service-role only, so this is defense-in-depth.
- Files: `app/src/lib/care/service.ts:290,370`, `app/supabase/migrations/20261218010100_care_hub_rls.sql:81,125`, `app/supabase/migrations/20261218040000_pilot_consent.sql`
- Current mitigation: Only server code can call the write RPCs; server action rejects wrong versions (`submitMemberCheckin`/`submitMemberPrayer`); hosted e2e checks the stored version is non-empty (`e2e/care-hub-hosted.spec.ts`).
- Recommendations: CHECK constraint/trigger validating `consent_version = '2026-12-pilot-1'` (or an allowlist table) in both RPCs/trigger; add a unit test asserting a tampered version is rejected.

**Capability tokens lack rate limiting / DB min-length for legacy rows:**
- Risk: `careTokenFor` now uses `randomBytes(18).toString("base64url")` (`app/src/lib/pilot/provisioning.ts:72-74`) and `PILOT_KEY_RE` requires 12+ chars (`:78`), but `care_links.token` only checks `length between 1 and 64` (`20261218010000_care_hub.sql:4`), and member-link RPCs (`get_care_link`, `list_group_prayers`, `increment_prayed`) are granted to `anon` (`20261218010100_care_hub_rls.sql:215-217`) with no rate limiting.
- Files: `app/supabase/migrations/20261218010000_care_hub.sql`, `app/src/lib/care/service.ts:204` (regex `^[A-Za-z0-9_-]{1,64}$`), `app/src/app/care/[token]/actions.ts`
- Current mitigation: Provisioned tokens are high entropy; valid tokens are long; member endpoints reject unknown/inactive tokens.
- Recommendations: Add a DB constraint for new tokens (allow demo `demo`/`demo-care` explicitly or gate by prefix length ≥ 16), rate-limit `/care/[token]` actions at the proxy/platform, and rotate leaked tokens.

**Auth/share origin falls back to `x-forwarded-host`:**
- Risk: `app/src/app/auth/actions.ts:15-21` and `app/src/lib/page-auth.ts:18-25` build the redirect/`origin` from `x-forwarded-host`/`host` when `NEXT_PUBLIC_SITE_URL` is unset. A poisoned Host header can make magic-link redirects or share links point elsewhere.
- Files: `app/src/app/auth/actions.ts`, `app/src/lib/page-auth.ts`
- Current mitigation: `NEXT_PUBLIC_SITE_URL` overrides when configured; `provisioning.ts:207` defaults to `http://localhost:3000`.
- Recommendations: Require `NEXT_PUBLIC_SITE_URL` in hosted deployments (`check-staging-env`/preflight check), validate host against an allowlist, and document it in `app/README.md`.

**Service-role client has no `server-only` guard and is used broadly:**
- Risk: `app/src/lib/supabase/admin.ts` has only a comment warning it is server-only; an accidental client import fails at runtime rather than build time. Service role is used for evidence writes (`supabase.ts:220-303`), survey submission (`:392-405`), leader survey/consent (`:578-623`), scorecards (`:624-646`), and operator data (`operator.ts:173-225`), loading full `care_evidence` payloads (including free-text bodies) even though only metadata/aggregates are needed.
- Files: `app/src/lib/supabase/admin.ts`, `app/src/lib/data/supabase.ts`, `app/src/lib/pilot/operator.ts`
- Current mitigation: `getPilotScorecard` re-verifies `role === "pastor"` and `church_id` (`supabase.ts:625-626`); operator load runs after `requireOperator`/`getOperatorSession`; env vars are not `NEXT_PUBLIC_*`.
- Recommendations: Add `import "server-only";` to `admin.ts`; select only needed columns for scorecards (`kind, group_id, created_at, crisis, ...`) instead of `select("*")`; keep the explicit role re-checks.

## Performance Bottlenecks

**Finding one evidence row loads the whole church/group:**
- Problem: `setFollowUpStatus` (`app/src/lib/care/service.ts:528-544`), `resolveSupportRequest` (`:581-595`), `setPrayerStatus` (`:547-556`), and `prayForRequest` (`:559-578`) call `listChurchEvidence`/`listGroupEvidence` and scan in memory for one id.
- Files: `app/src/lib/care/service.ts`, `app/src/lib/data/supabase.ts:191-218`
- Cause: No `getEvidenceById`/scoped single-row query; in Supabase `listChurchEvidence` for leaders loops own groups and calls `evidence_for_leader` per group (lines 211-217).
- Improvement path: Add scoped single-row queries (`select * from care_evidence where id = ... and ...` via RPC or service-role + explicit ownership check); for `prayForRequest` member path, call `increment_prayed` RPC directly (it already validates token/group/visibility/non-crisis in SQL at `care_hub_rls.sql:130-143`) and map not-found.

**`getPastorCareOverview` double-loads church evidence and is O(groups × church evidence):**
- Problem: `service.ts:754-780` calls `care.listChurchEvidence(user.church_id)` in `Promise.all` and then loops every group calling `care.listGroupEvidence(group.id)`. For a pastor in Supabase, `listGroupEvidence` calls `evidence_for_pastor(user.church_id)` (full church) and filters by `group_id` in JS (`app/src/lib/data/supabase.ts:191-200`).
- Files: `app/src/lib/care/service.ts:754-780`, `app/src/lib/data/supabase.ts:191-218`
- Cause: RPC is church-scoped, while the service requests it once per group; redundant network + payload.
- Improvement path: Fetch `evidence_for_pastor` once and group rows in memory, or add `evidence_for_pastor_group(group_id)` scoped RPC; ensure only one read round trip per overview.

**`getLeaderGroupSnapshots` sequential per-group RPC + AI polish:**
- Problem: `service.ts:735-752` loops groups sequentially, each `await care.listGroupEvidence(group.id)` followed by `polishAnalysis(...)` (`src/lib/ai/index.ts` polish path). Also `/leader` and `/leader/care/[groupId]` each fetch full group evidence + full catalog/resources/seasons/church on every render (`service.ts:677-733`).
- Files: `app/src/lib/care/service.ts:677-780`, `app/src/lib/ai/index.ts`
- Cause: No batching/parallelism, no caching, no projection pushdown into SQL.
- Improvement path: `Promise.all` per group; batch RPC; only run AI polish when `aiEnabled()` and cache per `(groupId, latest evidence timestamp)`; limit resource/catalog columns fetched (e.g., `listResources` currently pages 1000 rows per request in `supabase.ts:462-470`).

**Scorecard/operator builds load full evidence payloads for every pilot church sequentially:**
- Problem: `loadOperatorData` (`app/src/lib/pilot/operator.ts:190-225`) loops active churches sequentially, four queries per church including `care_evidence.select("*")` and `pilot_leader_surveys.select("*")` (comments included). `getPilotScorecard` (`supabase.ts:624-646`) does the same for a pastor. `buildPilotScorecard` (`scorecard.ts`) builds up to 400 weekly buckets and compares each flag against all `care_note`/`follow_up` rows.
- Files: `app/src/lib/pilot/operator.ts:190-225`, `app/src/lib/data/supabase.ts:624-646`, `app/src/lib/pilot/scorecard.ts:41,147-194`
- Cause: Aggregate computation in JS over raw rows; no DB aggregation/columns.
- Improvement path: Select only fields needed for scoring (`id, kind, group_id, occurred_at, created_at, crisis, status, completed_at, resolved_at` + author role) via narrowed select/RPC; run church queries in parallel; add an index-friendly date filter in SQL; document/remove the 400-week cap.

**Full group/church history has no pagination or time window:**
- Problem: `evidence_for_pastor` returns every row for a church; `evidence_for_leader` every row for a group; `weeklyPulse`/`analyzeCare` only need a recent window for most views, but all rows are sent. Indexes exist on `church_id`, `group_id`, `kind`, `occurred_at`, `status`, `crisis` (`app/supabase/migrations/20261218010000_care_hub.sql:35-40`) but no date predicate is applied.
- Files: `app/src/lib/data/supabase.ts:185-218`, `app/supabase/migrations/20261218010000_care_hub.sql:35-40`
- Cause: Read models assume small groups.
- Improvement path: Add `since`/pagination parameters for timeline views; keep full history only for scorecards/export; measure hosted latency when `STAGING_SUPABASE_*` is available (currently unmeasured per `app/docs/pilot/quality-benchmark.md`).

**Repeated AI embedding/chat calls on page paths without timeout/cache:**
- Problem: `pickRecommendation` calls `generateSessionPlan` (LLM), `generateRecommendations` calls `explainRecommendations` (LLM), `polishAnalysis` calls `polishCareSummary` on every care page load when `OPENAI_API_KEY` is set and `MOCK_AI !== "1"` (`app/src/lib/ai/index.ts:16-27`, `service.ts` `polishAnalysis`). `structured()` has no timeout/abort.
- Files: `app/src/lib/ai/index.ts`, `app/src/lib/care/service.ts`
- Cause: No request timeout, no result caching for polish.
- Improvement path: Add `AbortSignal.timeout`/retry policy; cache polish results keyed by analysis hash; skip polish when severity/signals unchanged.

## Fragile Areas

**Privacy is enforced in three layers that must stay in sync:**
- Files: `app/supabase/migrations/20261218010100_care_hub_rls.sql` (redacted RPCs `evidence_for_leader`/`evidence_for_pastor`), `app/src/lib/care/privacy.ts` (`projectForViewer`), `app/src/lib/care/__tests__/supabase-repo-parity.test.ts`
- Why fragile: `projectForViewer` is the server projection, while the SQL RPCs perform their own redaction/filtering. The parity test mocks the RPC rows (`pastorRows` fixture filters by `shareWithPastor`) instead of executing SQL; a change to either side can diverge without failing unit tests. `app/supabase/tests/care_hub.sql` requires a live Supabase DB reset and is not run in default `npm test`.
- Safe modification: Treat `app/docs/pilot/care-hub-schema.md` + `privacy.ts` + the two SQL functions as one contract; add matching fixtures to `supabase/tests/care_hub.sql` and `verify-rls.ts`; run `npm run verify:rls` and hosted e2e with `STAGING_*` before any privacy change.
- Test coverage: Unit parity exists; live SQL/RLS assertions exist but have not run in this environment (staging env unset).

**Hosted lanes are skipped without staging env:**
- Files: `app/e2e/care-hub-hosted.spec.ts:6-13` (`test.skip(!hosted, ...)` covers 8 hosted tests), `app/e2e/benchmark-screenshots.spec.ts:5-16`, `app/scripts/verify-rls.ts`, `app/scripts/pilot-preflight.ts`, `app/scripts/check-staging-env.ts`
- Why fragile: Default `npm run e2e` reports those 8 + 1 benchmark screenshot tests as skipped; hosted member/leader/pastor flows, migration ledger, base-table denial, `verify:rls`, and RLS SQL assertions never run without `STAGING_SUPABASE_URL`, `STAGING_SUPABASE_ANON_KEY`, `STAGING_SUPABASE_SERVICE_ROLE_KEY`, `E2E_HOSTED=1`, `E2E_CARE_TOKEN` (plus `E2E_LEADER_EMAIL`/`E2E_PASTOR_EMAIL`/`E2E_STAFF_PASSWORD`/`E2E_GROUP_ID`). `app/docs/pilot/quality-benchmark.md` records `21 passed, 9 skipped`.
- Safe modification: Do not change RLS/RPC/privacy/auth code without running the hosted lane; add a required CI job for staging (with the ref-diff check fixed).
- Test coverage: Demo paths covered; hosted paths unexecuted here.

**`activeLink` synthesizes a partial `Group` when anon cannot read `groups`:**
- Files: `app/src/lib/care/service.ts:203-211`, `app/src/lib/data/supabase.ts:164-190`, `app/src/lib/care/privacy.ts`
- Why fragile: On `/care/<token>` with no session, `repo.getGroup(link.groupId)` returns null under RLS (`groups_select` uses `can_access_group`, false for anon), so `activeLink` constructs `{ id, church_id, leader_id: "", name, locale, has_right_nowaccess: false, created_at: "" }` from `get_care_link` fields. Any downstream code relying on `group.leader_id`, `has_rightnow_access`, or `created_at` gets empty/default values; privacy projection keys on `viewer.groupId`, which still works.
- Safe modification: Use a discriminated `MemberGroup` type (only `id`, `name`, `locale`, `church_id`) for the member path; never reuse it where a full `Group` is expected; keep `get_care_link` returning name/locale.

**Pilot product rules are hard-coded and coupled to UI logging:**
- Files: `app/src/lib/care/engine.ts` thresholds (28-day window, 14-day halves, `MIN_COHORT = 3`, low composite ≤ 2.0, trend drop ≥ 0.75, 14-day crisis/support windows), `app/src/lib/pilot/scorecard.ts:41` (400-week cap) and `:147-194` (48h flag metric counts only `care_note` creation or `follow_up` creation/completion by leader/pastor in same group), `app/src/lib/pilot/preflight.ts:73` (exactly 3 active pilot churches), `app/docs/pilot/runbook.md`/`scorecard.md`
- Why fragile: Changing how contact is logged (e.g., adding a prayer/check-in reply or a "contacted" action) silently changes the 48h scorecard; changing pilot size (2 or 4 churches) fails preflight; a range >400 weeks is silently truncated.
- Safe modification: Keep the scorecard rule documented and tested in `src/lib/pilot/__tests__/scorecard.test.ts`; parameterize the expected pilot church count; validate period range in `periodFromQuery` (`scorecard.ts`) instead of truncating.
- Test coverage: Scorecard unit tests exist; hosted metric/export behavior unverified.

**AI polish and fallbacks are mostly unexercised offline:**
- Files: `app/src/lib/ai/index.ts`, `app/src/lib/care/service.ts` (`polishAnalysis`), `app/src/lib/engine/text.ts`
- Why fragile: `aiEnabled()` requires `OPENAI_API_KEY` and `MOCK_AI !== "1"`; demo/e2e always use mocks. `structured()` parses `JSON.parse(content)` and Zod without timeout/cancel; failures fall back to keyword/template output after `console.error`.
- Safe modification: Never let AI alter severity/signals (currently enforced by deterministic `analyzeCare`); add tests stubbing OpenAI responses and malformed JSON; add timeout.
- Test coverage: Mock/offline paths covered; live OpenAI wording untested.

**`demo` seeding + reset global state:**
- Files: `app/src/lib/data/demo.ts:480-520`, `app/src/app/auth/actions.ts:51-55`
- Why fragile: Module-level `cache` means two requests in one Node process share mutation state; `resetDemoDb` replaces the cache for that process only; tests using `DEMO_DATA_FILE` must run isolated.
- Safe modification: Keep test files using per-process temp files; avoid mutating returned objects across async boundaries; fix `getSurveyByToken` `!` bug.

**Unverified RightNow links in seed data:**
- Files: `app/data/rightnow-sample.csv`, `app/README.md:146`, `app/scripts/seed-catalog.ts`
- Why fragile: `20 of 51` RightNow rows link to the RightNow homepage because series URLs could not be verified; flagged `url_verified=false` and shown as "unverified link" in the pastor catalog.
- Safe modification: Do not remove the flag; replace URLs before a real pilot; keep CSV parsing tests.

## Scaling Limits

**Care read model per page/mutation scales with full church evidence history:**
- Current capacity: 3 pilot churches, small groups (typically ≤ tens of people); in-memory analysis in `scorecard.ts` builds up to 400 week buckets.
- Limit: `getPastorCareOverview` (`service.ts:754-780`) does one full `evidence_for_pastor` per group + one `listChurchEvidence`; `getLeaderGroupSnapshots` one RPC per group sequentially; timeline views load every row with no pagination. On hosted Supabase this is O(groups × rows) payload and latency.
- Scaling path: push group filters into SQL, add `since`/pagination, cache analysis by latest evidence timestamp, parallelize per-group queries.

**`listResources`/`listCatalog` load full catalog on multiple pages:**
- Current capacity: ~50 RightNow sample rows + BibleProject catalog; `SupabaseRepo.listResources` pages in 1000-row batches with tag joins (`supabase.ts:462-470`).
- Limit: Every `getLeaderGroupCare`, `getPastorGroupCare`, `getHubPageData`, and `generateRecommendations` loads all resources + full catalog; growth to a large multi-church catalog multiplies per-request payload.
- Scaling path: Select only ids/titles/urls for the "allowed resources" snippet, filter catalog in SQL (`status = 'allowed'`), and paginate the review page.

**Demo JSON store is full-file rewrite per mutation:**
- Current capacity: Seed DemoDb (~2 groups, few responses) works locally; `DEMO_DATA_FILE` temp file per e2e run.
- Limit: Every mutation serializes the entire JSON file (`demo.ts:500-505`); concurrent requests race; on Vercel `/tmp` is per-instance ephemeral, so demo data vanishes and is not shared across instances.
- Scaling path: Demo-only; keep state small; use a real Supabase project for any multi-user pilot; consider a file lock or SQLite if demo reliability matters.

**Fixed 3-church preflight and 48-hour flag windows:**
- Current capacity: pilot spec is exactly 3 active churches (`preflight.ts:73`); scorecard periods capped at 400 weeks (`scorecard.ts:41`).
- Limit: Fourth church or longer range fails/truncates silently.
- Scaling path: Parameterize expected church count via config/env; reject ranges > limit in `periodFromQuery` with a user-visible error.

**CSV import limits and exact group matching:**
- Current capacity: `importConnectorCsv` caps 512 KB / 1000 rows (`service.ts:604-606`); `connectors.ts` matches group names by trimmed lowercase equality (`connectors.ts:72-76`).
- Limit: Groups must exist and match exactly; imports never auto-create groups; large attendance/care-note exports must be split manually.
- Scaling path: Add fuzzy/alias matching or explicit group mapping step; stream/chunk larger imports.

## Dependencies at Risk

**No dependency lock pinning for ranges / runtime freshness:**
- Risk: `package.json` pins `next`, `react`, `react-dom`, `eslint-config-next`, `@tailwindcss/turbopack`, `tailwindcss`, `zod` exact-ish, but many runtime deps use caret ranges (`@supabase/supabase-js ^2.119.0`, `@supabase/ssr ^0.12.7`, `openai ^7.57.0`, `next-intl ^4.15.1`, `lucide-react ^1.73.0`, `qrcode ^1.5.4`, `zod ^4.6.7`). `package-lock.json` exists (328 KB) so installs are reproducible, but `npm install` without `ci` can drift.
- Impact: A minor/patch bump in `openai`/`@supabase/ssr`/`next-intl` can change structured-output or cookie API behavior; OpenAI SDK v7 and `chat.completions` + strict `json_schema` are used (`src/lib/ai/index.ts:28-42`).
- Migration plan: Use `npm ci` in CI/deploy; add `npm audit --omit=dev` as a periodic check; pin exact versions for production-critical packages or Renovate with grouped updates.

**`dotenv` lives only in `devDependencies` but is imported by runtime scripts:**
- Risk: `app/scripts/seed-catalog.ts:11-12` imports `dotenv` (`config()`), and `dotenv` is listed under `devDependencies` (`app/package.json`). A production/script install with `--omit=dev` (or Vercel install semantics) will fail `npm run seed:catalog`.
- Impact: Catalog seeding fails in prod-like environments; operators may work around by exporting env vars, masking the issue.
- Migration plan: Move `dotenv` to `dependencies` or drop it from script and rely on shell/Next env loading (`.env.local` is already loaded by Next for app code; the standalone script needs explicit loading).

**OpenAI and Supabase are the only external vendors; no retry/timeout wrapper:**
- Risk: `openai()` (`src/lib/ai/index.ts:19-22`) is a module singleton with default SDK retries (no explicit timeout) and failures fall back to keyword/mock logic with `console.error`; Supabase calls have no retry wrapper.
- Impact: Latency spikes or partial degradation when OpenAI is slow; survey submission and care actions block on embeddings/chat calls.
- Migration plan: Configure client `timeout`/`maxRetries`; wrap network calls with bounded timeouts; add health/telemetry for fallback frequency (currently only `console.error`).

**External data/catalog provenance:**
- Risk: `app/data/bibleproject.json` and `app/data/rightnow-sample.csv` are checked-in third-party metadata; link verification status is embedded per row (`url_verified`), and `docs` claim 20/51 RightNow links are unverified homepages.
- Impact: Licensing/link rot risk; unverified links are visible to pastors.
- Migration plan: Re-verify RightNow sample URLs before a real pilot; record source/license/attribution in `app/data` or `README`.

## Missing Critical Features

**Planned connectors are UI-only (no pipeline):**
- Problem: `PLANNED_CONNECTORS` (`app/src/lib/care/connectors.ts:416-427`) lists `google_sheets` (oauth), `whatsapp` (webhook), `church_management` (csv_api) as `status: "planned"`; they render in the hub but have no ingestion code. `teaching_resources` is a valid `ImportConnectorId` (`types.ts:11`) but `importConnectorCsv` immediately returns `{ error: "teaching_resources" }` (`service.ts:600-603`) — teaching resources are imported through the separate `/pastor` CSV resource path instead.
- Blocks: Pastors cannot connect live Google Sheets/WhatsApp/church management data; users may click planned cards expecting an integration.
- Fix approach: Either implement connectors behind the existing `ImportConnector` interface or hide/disable cards until built; document `teaching_resources` redirect to `/pastor` import.

**Hosted staging verification not run / no CI evidence:**
- Problem: `STAGING_SUPABASE_URL`, `STAGING_SUPABASE_ANON_KEY`, `STAGING_SUPABASE_SERVICE_ROLE_KEY`, `E2E_HOSTED`, `E2E_CARE_TOKEN`, `E2E_LEADER_EMAIL`, `E2E_PASTOR_EMAIL`, `E2E_STAFF_PASSWORD`, `E2E_GROUP_ID` are unset in this environment; `app/docs/pilot/quality-benchmark.md` records 8 hosted tests skipped and hosted latency unmeasured.
- Blocks: Cannot prove hosted member care link, consent-gated leader/pastor flows, RLS isolation, migration ledger, or cross-church denial against the real Supabase project; hosted `verify:rls` not executed.
- Fix approach: Provision staging credentials in CI/operator environment and make `npm run e2e`/`verify:rls` required before pilot; record output in `docs/pilot/`.

**Teaching/resource catalog review UX leaves global-tag editing open:**
- Problem: `app/README.md:154` notes "Pastors can edit tags on global (shared) resources." `saveResourceTagsAction` (`app/src/app/pastor/actions.ts:73-81`) calls `repo.setResourceTags(resourceId, tags, "pastor")` for any resourceId; `harden_rls.sql` scopes `resource_tags_write` to resources in the pastor's church (`harden_rls.sql:8-17`), so a global resource (`church_id is null`) write policy check `r.church_id = my_church_id()` fails — meaning global-resource tag edits may be rejected server-side despite the UI offering them (or updated through a path that bypasses RLS if service role were used; current `SupabaseRepo.setResourceTags` uses the cookie client, so it hits RLS).
- Blocks: Global resource tag curation either no-ops/fails silently in hosted mode or creates divergence between demo and hosted; verify intended behavior with the privacy/ops owner.
- Fix approach: Decide ownership: global tags are admin-only, or add a copy-on-write per-church tag override; test `saveResourceTagsAction` hosted with a global resource id.

**No telemetry/monitoring for follow-up compliance or fallback errors:**
- Problem: Errors are `console.error` only (`ai/index.ts`, actions catch and return generic "invalid"), no structured logs/metrics/audit trail for `verify` fallbacks, 48h flag misses, or action failures. `/api/health` only reports storage/AI mode (`app/src/app/api/health/route.ts`).
- Blocks: Operators cannot tell whether AI fell back, whether RLS/staging checks passed in prod, or whether 48h contact rate is degrading until manual scorecard review.
- Fix approach: Add structured server logging/metrics around AI fallback and action errors; expose an operator-only health/metrics summary.

**Member-facing features absent by design (documented but worth tracking):**
- Problem: No member account/consent management, no notification/reminder system, no web push/email for follow-ups, no Safari/real-device manual a11y verification (`quality-benchmark.md` "Low polish" and "manual screen-reader and Safari focus checks were static only"); onboarding locale select defaults to `zh-Hant`; demo operator cookie can coexist with demo leader/pastor cookie; `/pastor/scorecard` has no active header item.
- Blocks: Real pilot members cannot update consent/withdraw or receive reminders; accessibility/manual browsers accept residual risk.
- Fix approach: Track as follow-up backlog; confirm consent-withdrawal flow with privacy owner if pilot expands.

**Trusted origin / deployment env defaults not enforced:**
- Problem: `origin()`/`siteOrigin()` fall back to Host headers (`auth/actions.ts:15-21`, `page-auth.ts:18-25`); `provisioning.ts:207` falls back to `http://localhost:3000`; `staging` checks pass without production ref comparison.
- Blocks: Safe hosted deployment requires manual env discipline; misconfiguration silently affects links and staging safety.
- Fix approach: Add `NEXT_PUBLIC_SITE_URL` and `PRODUCTION_SUPABASE_URL` to required hosted env checks in preflight/staging check, with explicit localhost defaults only in demo.

## Test Coverage Gaps

**Hosted member/leader/pastor/RLS flows untested in default runs:**
- What's not tested: 8 hosted tests in `app/e2e/care-hub-hosted.spec.ts` (member care link board/prayer form, member prayer consent stored, migration ledger, anon base-table denial, signed-out staff/operator denial, leader consent gate/group care, pastor scorecard/CSV, `verify:rls` cross-church assertions), plus hosted latency and operator rendering.
- Files: `app/e2e/care-hub-hosted.spec.ts`, `app/scripts/verify-rls.ts`, `app/supabase/tests/care_hub.sql`
- Risk: A hosted-only regression in RPC grant, RLS policy, cookie flow, or member page would ship unnoticed until an operator runs staging.
- Priority: High.

**SQL redaction contract not tested for all edge rows:**
- What's not tested: `supabase/tests/care_hub.sql` (per earlier critic; requires Supabase DB reset) does not cover unshared leader check-ins/prayers for both RPCs, direct base-table denial for both leaders/pastors, arbitrary consent version rejection, token scoping for foreign groups, anon `submit_care_*` denial, or cross-church leader assignment. The app parity test mocks RPC outputs (`src/lib/care/__tests__/supabase-repo-parity.test.ts`) rather than running SQL.
- Files: `app/supabase/tests/care_hub.sql`, `app/src/lib/care/__tests__/supabase-repo-parity.test.ts`, `app/scripts/verify-rls.ts`
- Risk: Privacy/RPC drift between SQL and `projectForViewer` goes undetected.
- Priority: High.

**PII scrubber adversarial coverage incomplete:**
- What's not tested: Chinese name probes (verified failing above), single English given names, full-width/punctuation-separated phone/HKID/email (633 recorded baseline failures), and that free-text paths through service actions (care notes, feedback comment, `subject`, leader survey comment) scrub before storage.
- Files: `app/src/lib/engine/__tests__/pii.test.ts`, `app/verify/pii-scrub-baseline.json`, `app/verify/pii-scrub.ts`
- Risk: PII reaches storage/LLM; regression gate accepts known leaks.
- Priority: High (privacy invariant).

**Live OpenAI and AI fallback paths untested:**
- What's not tested: `analyseFreeText`, `tagResource`, `explainRecommendations`, `generateSessionPlan`, `polishCareSummary` live behavior, timeout/hang behavior, malformed JSON/Zod failure, and AI-never-changes-severity invariant under adversarial output.
- Files: `app/src/lib/ai/index.ts`, `app/src/lib/ai/mock.ts`, `app/src/lib/care/__tests__/engine.test.ts`
- Risk: Production AI latency/error changes severity or blocks pages; fallback only logs to console.
- Priority: Medium.

**Scorecard/operator and connector edge cases:**
- What's not tested: `toOperatorCsv` with commas/quotes/newlines/formula-leading names; `getPilotScorecard` hosted select behavior; `buildPilotScorecard` boundary at 48h exactly, flags with no follow-up, 400-week cap; connector exact-match casing/whitespace and 1000-row/512 KB bounds; non-UTF8/CSV malformed fields.
- Files: `app/src/lib/pilot/__tests__/scorecard.test.ts`, `app/src/lib/pilot/__tests__/operator.test.ts`, `app/src/lib/care/__tests__/connectors.test.ts`, `app/src/lib/pilot/scorecard.ts`, `app/src/lib/pilot/operator.ts`
- Risk: Pilot metrics/export misreport or CSV breaks for unusual names.
- Priority: Medium.

**Auth/session and staging-check edge cases:**
- What's not tested: session refresh across pages (no `middleware`/`proxy`), `origin()` host-header handling, `checkStagingEnv` with production URL unset/matching (currently passes), `pilot:preflight` with partial staging env vs production env, `pilot:provision --dry-run` output redaction.
- Files: `app/src/lib/pilot/__tests__/provisioning.test.ts`, `app/src/lib/pilot/__tests__/preflight.test.ts`, `app/scripts/check-staging-env.ts`, `app/src/app/auth/actions.ts`
- Risk: Misconfigured deployment writes to production or loses session; staging lanes false-green.
- Priority: Medium.

**Demo repo edge cases:**
- What's not tested: corrupted/partial `demo-db.json` missing a group for a season (non-null assertion at `demo.ts:585`), concurrent writes, `resetDemoDb` in multi-process, Vercel `/tmp` ephemeral behavior.
- Files: `app/src/lib/data/demo.ts`
- Risk: Demo 500s or loses data; e2e flakes if reused.
- Priority: Low (demo-only).

---

*Concerns audit: 2026-12-20*
