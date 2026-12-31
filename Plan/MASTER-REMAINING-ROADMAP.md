# Master Remaining Roadmap (Unified Closeout)

Date: 2026-12-31. Authoritative closeout index reconciling `origin/main` (`26b869a`), OpenSpec (`openspec/specs/` and `openspec/changes/archive/`), `Plan/`, `.planning/`, and `GOALS.md`.

This file supersedes open-work claims in older `Plan/*.md` trackers and explains why `.planning/` checkboxes remain unchecked. It does not replace `openspec/specs/`, which remains the forward behavioral source of truth.

## What was already shipped on `origin/main` (dropped from remaining scope)

These items appeared as open in some trackers and were deliberately **not** re-implemented:

- **3-church pilot PR-01…PR-13**: care hub schema (`20261218010000_care_hub.sql`), RLS (`20261218010100`, `20261218030000`), consent (`20261218040000`), provisioning (`20261218041000`), leader surveys (`20261218050000`), preflight docs, and `SupabaseCareRepo` (`src/lib/data/supabase.ts`). All merged on `origin/main`.
- **Design batches F1–F5 (GitHub PRs #17–#21, `design/f1-system` … `design/f5-copy-benchmark`)**: merged on `origin/main`. `Plan/continue-transient-babbage.md` was the PR-addressing plan for those five PRs, not open PR-01…PR-13 backlog.
- **`.planning/` v1 milestone Phases 1–4 and `QUAL-*` gates** (`FOLLOW-*`, `DIGEST-*`, `TRIAGE-*`, `QUAL-*`): already shipped and archived on `origin/main` as:
  - `2026-12-27-weekly-leader-action-list`
  - `2026-12-27-copyable-weekly-digest`
  - `2026-12-27-pastor-ranked-attention-queue`
  - `2026-12-27-review-remediation` (also maps to `Plan/remediation-review-findings.md`)
  Phase 5 quality gates (`QUAL-01`…`QUAL-06` in `.planning/REQUIREMENTS.md`) are covered continuously by the full verification matrix (i18n key parity in `messages.test.ts`, `projectForViewer` privacy tests, Vitest + typecheck + lint + build, Playwright e2e, zero new runtime dependencies, and `supabase-repo-parity` mocked-client tests). `QUAL-07` (full `zh-Hant` translation of new strings) remains a documented non-goal for this milestone.
- **`care-closure-loop` (M0, PR-01…PR-05)**: merged to `origin/main` via squash PRs #23–#27 with 42/42 tasks already `[x]`, but unarchived on `origin/main`. Archived in M0 into `openspec/specs/` (including `staff-navigation`, weekly digest/outreach/pilot scorecard and `dual-runtime-repositories` deltas).

## Why `.planning/` is still unchecked

`openspec/config.yaml` designates `.planning/` as **read-only historical input** ("Do not edit `.planning/` when working on OpenSpec artifacts"). Its `[ ]` boxes are stale relative to git. They are documented here and intentionally never edited (`git diff --exit-code -- .planning/` must stay clean on every milestone).

`Plan/review-the-plan-then-mighty-spindle.md` (prayer reactions / `actorRef` / `prayer_watch`) describes a design explicitly **retired** by archived `prayer-board-journey` in M1. Banners at the top of that file, `based-upon-all-of-inherited-tarjan.md` (Batches A–D, landed in commits `bc49060`, `4807474`, `fb1c38c`, `b83543b`), and `continue-transient-babbage.md` point here.

## Serial milestone plan, branches, and receipts

Each milestone branch is based on the previous milestone's archive commit so branches stack cleanly in merge order M0 -> M1 -> M2 -> M3 -> M4. All changes are archived under `openspec/changes/archive/`.

| Milestone | OpenSpec change (archive folder) | Branch | Scope delivered | Automated gates | Receipts |
|---|---|---|---|---|---|
| M0 — Trunk reconciliation & M0 archive | `care-closure-loop` (`2026-12-31-care-closure-loop`) | `feat/remaining-roadmap` (from `origin/main` `26b869a`) | Ported assistant hardening (`api/assistant` staff consent gate, `scrubPII` on user turns, clean 503 without `THESYS_API_KEY`, locale-aware tools) and planning/research files from local commit `29b4fd2` without merging `29b4fd2` or `m0/integration-check` wholesale; PR-05 staff nav left authoritative; archived `care-closure-loop`. | 283 unit tests; 80 e2e passed / 9 skipped; typecheck/lint/build/PII baseline green. | Commit `8e3bf92`; `docs/verification/m0/final-gate.md`; archive `openspec/changes/archive/2026-12-31-care-closure-loop/` |
| M1 — Prayer board & group rhythm | `prayer-board-journey` (`2026-12-31-prayer-board-journey`) | `feat/m1-prayer-board-journey` | Retired emoji reactions, view counts and 400-day `lw_care_ref` tracking (expired via `proxy.ts` on legacy GET); narrow `incrementPrayerSupport`; severity in JSONB with member stripping via `projectForViewer`; `prayer_concern` signal replacing `prayer_watch` and excluded from pastor queue rank/reasons; HK Monday group journey; `20261228000000` removed from `REQUIRED_MIGRATIONS` while SQL file stays byte-identical and unapplied. | 297 unit tests; 80 e2e passed / 9 skipped; PII baseline holds. | `docs/verification/m1/` (README + screenshots); 6/6 model-free persona replay |
| M2 — Leader resource library | `leader-resource-library` (`2026-12-31-leader-resource-library`) | `feat/m2-leader-resource-library` | Read-only `/leader/resources` with staff role + `ConsentGate` (`PILOT_CONSENT_VERSION`), `FORMATION_SHELVES` (>= 3 real matches or shelf pruned to browse-only), `status === "allowed"` filter with whitelisted public fields, 1-tap entry from leader home and group care view without new header nav links; read-only RLS audit (no widening needed). | 308 unit tests; 87 e2e passed / 9 skipped; PII baseline holds. | `docs/verification/m2/` (README, preserved M2 `REPORT.md`, screenshots); 7/7 model-free persona replay |
| M3 — WhatsApp leader quick notes | `whatsapp-leader-quick-notes` (`2026-12-31-whatsapp-leader-quick-notes`) | `feat/m3-whatsapp-quick-notes` | Real Meta Cloud API webhook (`/api/webhooks/whatsapp`, HMAC-SHA256 + `timingSafeEqual` on raw body, GET verify challenge, 503 `not_configured` JSON with zero outbound calls when env unset); deterministic non-LLM `NOTE`/`FLAG`/`記錄`/`關注`, one-time 10-min link codes in unapplied deny-default RLS `whatsapp_leader_bindings`, `CareRepo` parity (`DB_VERSION` 9 normalization + service-role `SupabaseCareRepo`), `scrubPII` before storage, `keywordCrisis` on original text overriding to pastor-visible support request with HK helplines first, `whatsapp:<messageId>` idempotency, Link panel on group care page and hub card (never CSV). | 342 unit tests; 89 e2e passed / 9 skipped; PII baseline holds; 8/8 model-free persona replay. | `docs/verification/m3/` (README + screenshots); `web-agent-testers/REPORT.md` |
| M4 — Vercel demo & roadmap closeout | `vercel-demo-and-roadmap-closeout` (`2026-12-31-vercel-demo-and-roadmap-closeout`) | `feat/m4-demo-closeout` (branch tip at archive) | Master roadmap, three superseded `Plan/` banners, `GOALS.md` `## Met goals` evidence, surgical `CLAUDE.md` corrections, `Demo on Vercel` section in `app/README.md`, `demo-vercel-store` unit tests, simulated Vercel (`VERCEL=1`, no `DEMO_DATA_FILE`) production smoke, zero active OpenSpec changes. | See `docs/verification/m4/README.md` (full matrix on final M4 tree). | `docs/verification/m4/` |

## Consolidated operator-gate checklist (human actions — none executed by agents)

1. **Merge PRs on GitHub in strict serial order M0 -> M1 -> M2 -> M3 -> M4.** `gh` CLI is not installed on the execution machine. Push branches and open PRs via GitHub compare URLs targeting `main`; merge each PR before or with the next stacked branch (M1..M4 contain prior branches' commits, so merging them in serial into `main` is linear).
2. **Jira `CGAI` status updates.** No Jira tool was configured in this environment; no tickets were transitioned automatically. Update relevant `CGAI-*` issues manually after review/merge.
3. **Vercel demo deployment.** Set Root Directory to `app`, Framework Preset to Next.js, `MOCK_AI=1`, leave `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `OPENAI_API_KEY` unset, and set `THESYS_API_KEY` only if assistant demo is wanted (otherwise `/api/assistant` returns clean 503 and assistant is absent from primary staff header nav). Expect ephemeral demo state per warm instance (resets on cold start; "Reset demo data" on `/` restores seed). Do **not** expect durable multi-instance demo persistence on Vercel.
4. **Database migrations — explicit per-environment approval required.**
   - `20261220000000_care_hub_contacted_status.sql` (`contacted` status check widening) and `20261231000000_whatsapp_leader_bindings.sql` (deny-default RLS WhatsApp bindings) were authored/tracked but **never applied** by this work. Apply only to an explicitly approved environment, then verify with `pilot:preflight` (which now lists `20261231000000` in `REQUIRED_MIGRATIONS`) using staging/admin credentials supplied by the operator.
   - **Never apply `20261228000000_prayer_board_journey.sql`.** M1 retired its schema; the file remains byte-identical on disk only for historical append-only integrity and is deliberately excluded from `REQUIRED_MIGRATIONS`.
   - Hosted Supabase RLS was not modified in M0–M4 (M2 leader resource SELECT verified already permitted by existing RLS). Do not relax RLS for WhatsApp bindings (service-role only).
5. **Live Meta WhatsApp cutover (staging first).** Create Meta Business app + WhatsApp phone number ID, set `WHATSAPP_VERIFY_TOKEN`, `WHATSAPP_APP_SECRET`, `WHATSAPP_ACCESS_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID` (and optional `WHATSAPP_GROUP_CODE_SALT`, `WHATSAPP_BOT_PHONE` for `wa.me` deep links) as real secrets in `.env.local`/Vercel staging only, subscribe webhook URL `https://<host>/api/webhooks/whatsapp` (`messages` field), verify GET handshake and signed POST ingest, then run one real leader phone test (LINK -> NOTE -> FLAG -> crisis keyword helpline check -> retry idempotency). Vercel freezes post-response work, which is why ingest/replies run synchronously before 200.
6. **Deferred product / content follow-ups.**
   - Retire legacy scorecard contact-rate display only after a full parallel reporting cycle and product-owner decision.
   - Content-owner audit of Cantonese / Traditional Chinese availability in catalog seeds (`zh-Hant` UI keys currently mirror English per milestone convention).
   - Keep LLM WhatsApp free-text extraction and pasted-chat-log bridging disabled until CJK `scrubPII` red-team leaks reach **0 of 12** (currently 7 of 12 explicit identifiers leak per `GOALS.md` baseline) and `verify/pii-scrub.ts` phone/email/handle baseline leaks reach **0** (currently 633 recorded cases in baseline; M3 prevented new leaks and did not lower baseline).
   - Case C single-person silent withdrawal policy and member phone opt-in policy remain product-owner decisions outside this roadmap.

## Stale local worktrees and branches (left untouched by policy)

The plan forbids deleting local branches/worktrees during this run. Operators can clean up manually after PRs merge:
- Main checkout at `.../HK-Hack26-1-Leading-Well` on `m0/pr-04-redacted-digest-copy` (`29b4fd2`, dirty, do not merge wholesale); local `main` at `b83543b` (behind `origin/main`).
- `/private/tmp/lw-m0-integration` (`m0/integration-check` at `8f278bb`) — also never merge wholesale.
- `/private/tmp/lw-wt/*` worktrees (`frontend`, `pr-01`…`pr-04`, `remediation`, `stack`, `trunk`; several marked `prunable`).
- `.claude/worktrees/agent-*` worktrees inside main checkout (old `dc7dfaa` branches) and `.planning` submodule/gitlink dirt in main checkout.
- `/private/tmp/lw-roadmap` worktree holding the five pushed `feat/*` branches.
- Older local branches `m0/pr-01…`–`m0/pr-05`, `pilot/pr-01…`–`pilot/pr-13`, `design/f1…f5`, `dec26-new`, `Prayer-board`, `New-Milestone`, `UI-Optimaization`, `openui`, etc. Verify before deleting any branch that its commits are in `origin/main`.
