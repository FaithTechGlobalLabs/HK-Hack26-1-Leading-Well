---
phase: "1"
slug: "follow-up-status-lifecycle"
status: verified
# threats_open = count of OPEN threats at or above workflow.security_block_on severity (the blocking gate)
threats_open: 0
asvs_level: 1
register_authored_at_plan_time: true
created: "2026-12-20"
updated: "2026-12-20"
---

# Phase 1 — Security

> Per-phase security contract: threat register, accepted risks, and audit trail.

---

## Trust Boundaries

| Boundary | Description | Data Crossing |
|----------|-------------|---------------|
| browser -> leader/pastor server actions | Follow-up status actions receive ids and target status from an untrusted client; actor and timestamps must come only from the authenticated server session | Untrusted ids/status enum; authenticated staff identity |
| service -> CareRepo / Supabase service-role client | Service-role updates bypass RLS; access checks and transition validation must run before `updateFollowUp`; patch shape must stay narrow | Follow-up status, timestamps, append-only status trail |
| uploaded CSV -> `parseFollowUps` | Untrusted CSV headers/rows/status strings enter the connector parser | Imported follow-up rows and status enum |
| stored/imported evidence -> `analyzeCare` | Follow-up statuses drive deterministic counts and signals | Non-PII derived statistics |
| stored evidence -> trail rendering | Staff display names and trail entries render as text on leader, pastor group and hub surfaces | Staff display name/role, timestamps (never email or raw actor id) |
| draft SQL -> hosted Postgres | Migration DDL widens a check constraint; must not execute without explicit product-owner approval and a credentialed operator | Schema DDL on `care_evidence` |
| migration ledger -> deployment preflight | `REQUIRED_MIGRATIONS` expects the ninth migration; preflight fails until an approved apply lands | Migration version/file metadata |
| Playwright browser -> app server actions | Demo-mode e2e clicks real status buttons against the shared demo store | Demo follow-up data and staff display text |
| legacy Supabase row -> `toEvidence` | Legacy payloads lack trail fields; normalization must not invent data | Stored evidence payload |

---

## Threat Register

| Threat ID | Category | Component | Severity | Disposition | Mitigation | Status |
|-----------|----------|-----------|----------|-------------|------------|--------|
| T-01-01 | Elevation of Privilege | `setFollowUpStatus` access branches | high | mitigate | Explicit pastor (same church + `shareWithPastor`) and leader (group owner) checks; other roles throw `AccessError("Follow-up not found")`; service tests cover unauthorized roles/ownership/church | closed |
| T-01-02 | Tampering | `setFollowUpStatus` target status | high | mitigate | Zod enum over `FOLLOW_UP_STATUSES`; only id + target accepted; `ALLOWED_NEXT` rejects same-status/unknown transitions; tests cover rejection without mutation | closed |
| T-01-03 | Information Disclosure | Access-before-transition ordering | high | mitigate | Access checks run before transition checks and before `updateFollowUp`; rejected calls write nothing (`service.ts:521-531`) | closed |
| T-01-04 | Information Disclosure | Trail actor capture | high | mitigate | `byName` is trimmed `display_name` or null, never email; trail renders `byName` + role label only; tests assert no `@`/raw id and role fallback | closed |
| T-01-05 | Tampering | Trail persistence (`updateFollowUp`) | medium | mitigate | Append-only history built server-side; DemoRepo copies array; Supabase patch limited to row `status`/`completed_at` + payload trail fields (`supabase.ts:263-273`) | closed |
| T-01-06 | Tampering | Legacy rows missing payload fields | low | mitigate | `toEvidence` defaults missing `contactedAt` to null and `statusHistory` to `[]`; legacy tests assert no fabricated trail or timestamps | closed |
| T-01-07 | Information Disclosure | Direct `care_evidence` table access | medium | accept | No grant/RLS change in Phase 1; existing RLS denies direct authenticated writes/reads; service-role server actions only; migration draft-only. See Accepted Risk R-01 | closed |
| T-01-08 | Tampering | `parseFollowUps` status validation | high | mitigate | Shared `FOLLOW_UP_STATUSES` allow-list; unknown values yield `invalid_enum`; trim + blank->open only; all-or-nothing validation | closed |
| T-01-09 | Tampering | `analyzeCare` status predicates | high | mitigate | Explicit `open || contacted` predicates only; `done` excluded; thresholds/level logic untouched; tests pin contacted due/not-due/done cases | closed |
| T-01-10 | Tampering | Imported follow-up payload | medium | mitigate | Imported rows set `contactedAt: null`, `statusHistory: []`, `completedAt: null`; dedupe keys unchanged; tests cover defaults and idempotency | closed |
| T-01-11 | Repudiation | Hub open-follow-ups tile | low | accept | `getHubPageData` counts derived stats only; no audit record claimed. See Accepted Risk R-02 | closed |
| T-01-12 | Tampering | `SupabaseCareRepo.updateFollowUp` patch | high | mitigate | Row patch constrained to `status`/`completed_at`; payload keys `status/contactedAt/completedAt/statusHistory`; no `contacted_at` column; parity test pins shape | closed |
| T-01-13 | Repudiation | Legacy follow-up read mapping | medium | mitigate | Parity tests prove legacy rows normalize to `contactedAt: null`/`statusHistory: []` with no fabricated trail entries | closed |
| T-01-14 | Tampering | Service rejection ordering | high | mitigate | Tests assert missing/non-follow-up ids, empty/unknown status, same-status targets and non-staff roles reject before `updateFollowUp` | closed |
| T-01-15 | Elevation of Privilege | Pastor actions on unshared/other-church follow-ups | high | mitigate | `requirePastor` + service same-church/share check; actions accept only id + target status; status action returns `{ ok:false, error:"invalid" }` on rejection | closed |
| T-01-16 | Tampering | `setHubFollowUpStatusStateAction` target status | high | mitigate | Parameter typed `FollowUpStatus`; service Zod enum + transition table validate; failures render `role="alert"` via `ActionButton` | closed |
| T-01-17 | Information Disclosure | Trail rendering on pastor group card and hub timeline | high | mitigate | Actor renders `byName` + `care.staffRole` label only; email/raw id never rendered; read-only `pastor-timeline` has label only, no trail/buttons; e2e asserts display text only | closed |
| T-01-18 | Repudiation | Stale views after pastor status change | medium | mitigate | `setHubFollowUpStatusAction` captures `{ groupId }` from service and calls `revalidateAll(result.groupId)` (`pastor/care/actions.ts:75-79`) | closed |
| T-01-19 | Tampering | Read-only timeline per-id testids | low | mitigate | Per-follow-up testids live only in actionable `pastor-follow-ups` and `hub-timeline`; `pastor-timeline` keeps existing scope (UI-SPEC) | closed |
| T-01-20 | Elevation of Privilege | `care_evidence.status` constraint widening | high | mitigate | Draft-only migration; explicit blocking product-owner approval gate in plan 01-06 (decision `approve-apply` recorded); no automated SQL/apply executed | closed |
| T-01-21 | Tampering | Constraint drop when actual name differs | medium | mitigate | `drop constraint if exists care_evidence_status_check` + add constraint; pre-apply `pg_constraint` query documented in migration comment/docs and 01-06 SUMMARY for the operator before apply | closed |
| T-01-22 | Repudiation | Legacy rows fabricated timestamps | medium | mitigate | Migration contains no UPDATE/INSERT/backfill; SQL assertions do not fabricate legacy data; legacy tests assert null/[] defaults | closed |
| T-01-23 | Tampering | Migration ledger drift | medium | mitigate | `preflight.ts`, hosted e2e ledger list/title, staging docs and onboarding synced to ninth migration; preflight tests green | closed |
| T-01-24 | Elevation of Privilege | Unapproved schema migration apply | high | mitigate | Blocking checkpoint:decision with `approve-apply` / `defer-apply`; task forbids SQL/`supabase db push` and claims of applied state; decision recorded as `approve-apply`, migration remains unapplied pending credentialed operator | closed |
| T-01-25 | Tampering | Wrong constraint dropped on apply | medium | mitigate | 01-06 SUMMARY documents pre-apply `pg_constraint` constraint-name check and out-of-band manual apply sequence; no SQL run in automation | closed |
| T-01-26 | Tampering | Shared demo store state across e2e tests/retries | low | mitigate | Each lifecycle test creates a unique follow-up title via the form and scopes locators to that row/testid instead of seeded rows | closed |
| T-01-27 | Information Disclosure | e2e asserting staff actor display | medium | mitigate | Assertions expect `Leader Demo (Leader)` / `Pastor Demo (Pastor)` / time display text; no email or raw actor id asserted or exposed | closed |
| T-01-28 | Elevation of Privilege | Leader status actions | high | mitigate | Signatures accept only ids + `FollowUpStatus`; `requireUser` + service access/transition checks reject unauthorized/invalid requests, returning `invalid`; tests in 01-01/01-03 pin rejections | closed |
| T-01-29 | Tampering | Leader contextual status controls | high | mitigate | Only valid next steps in fixed order bound to server action; no optimistic update or client-side status mutation; rows re-render from server-revalidated data | closed |
| T-01-30 | Information Disclosure | Trail rendering on `/leader/care/[groupId]` | high | mitigate | Actor renders trimmed `byName` + `care.staffRole` label with role-label fallback for blank/missing name; never email or raw actor id; e2e asserts display text only | closed |
| T-01-31 | Tampering | `frontend-quality` timeline border assertion | low | mitigate | Exclusion scoped to `el.closest('[data-testid^="follow-up-trail-"]')`; all other assertions intact; combined e2e run exercises trail-present state | closed |
| T-01-SC | Tampering | npm/pip/cargo dependency installs | high | mitigate | No packages added/upgraded; `git diff e7187f6..HEAD -- app/package.json app/package-lock.json` is empty; package legitimacy gate not triggered | closed |

*Status: closed · accepted risks logged below*
*Severity: critical > high > medium > low — only open threats at or above `workflow.security_block_on` (`high`) count toward `threats_open` (`0`)*
*Disposition: mitigate (implementation required) · accept (documented risk) · transfer (third-party)*

---

## Accepted Risks Log

| Risk ID | Threat Ref | Rationale | Accepted By | Date |
|---------|------------|-----------|-------------|------|
| R-01 | T-01-07 | No grant/RLS change in Phase 1; `care_evidence` has no authenticated select/update policy; service-role server actions only; FOLLOW-07 migration remains draft until operator apply | Phase 1 plan threat register (disposition: accept) | 2026-12-20 |
| R-02 | T-01-11 | Hub open-follow-ups tile is derived from deterministic stats; no audit-record claim is made or changed | Phase 1 plan threat register (disposition: accept) | 2026-12-20 |

*Accepted risks do not resurface in future audit runs.*

---

## Security Audit Trail

| Audit Date | Threats Total | Closed | Open | Run By |
|------------|---------------|--------|------|--------|
| 2026-12-20 | 32 | 32 | 0 | GSD secure-phase orchestration (L1 grep evidence; register authored at plan time; ASVS L1) |

---

## Sign-Off

- [x] All threats have a disposition (mitigate / accept / transfer)
- [x] Accepted risks documented in Accepted Risks Log
- [x] `threats_open: 0` confirmed
- [x] `status: verified` set in frontmatter

**Approval:** verified 2026-12-20
