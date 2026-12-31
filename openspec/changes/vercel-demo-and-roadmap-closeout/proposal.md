# Proposal

## Why

Five roadmap milestones have delivered the remaining features, yet the repository's planning and architecture documents still disagree with code: stale checkboxes in read-only `.planning/` imply unshipped work, three `Plan/` plans describe retired or landed designs without banners, `CLAUDE.md` wrongly says care hub tables and `SupabaseCareRepo` do not exist, `GOALS.md` records no met-goal evidence, and no tested operator recipe exists for a Vercel-hosted demo. This closeout aligns trackers and docs without rewriting history and proves the offline demo runs cleanly on Vercel-like ephemeral storage.

## What Changes

- Add `Plan/MASTER-REMAINING-ROADMAP.md` recording M0–M4 scope and branches, items dropped as already shipped (pilot PR-01…PR-13, F1–F5 PRs #17–#21, `.planning/` Phases 1–5 / `FOLLOW-*` / `DIGEST-*` / `TRIAGE-*` / `QUAL-*` gates, and `care-closure-loop` PR-01…PR-05), links to per-milestone receipts, a consolidated human operator-gate checklist, the note that `remediation-review-findings.md` maps to archived `review-remediation`, and the explicit statement that `.planning/` is read-only per `openspec/config.yaml` and intentionally left untouched.
- Prepend a one-paragraph `Status: superseded / landed — see Plan/MASTER-REMAINING-ROADMAP.md` banner to `Plan/review-the-plan-then-mighty-spindle.md`, `Plan/based-upon-all-of-inherited-tarjan.md`, and `Plan/continue-transient-babbage.md` without rewriting their bodies.
- Update `GOALS.md` `## Met goals` with dated code-evidence entries for G2 outreach/digest actions, the flag-bound scorecard portion of G1, and the WhatsApp deterministic capture portion of G3 (explicitly noting unproven field targets such as G1's 80% field target, G3's 80% / CJK `scrubPII` 0-of-12 hard gate, and live Meta operator gates). Keep all original goal sections in place.
- Make surgical edits of 3 to 5 lines in `CLAUDE.md` correcting the stale claims that `SupabaseCareRepo` and care-hub migrations (`20261218*`) do not exist and mislabeling `Plan/continue-transient-babbage.md` as PR-01…PR-13 backlog (it is the F1–F5 PR-addressing plan for PRs #17–#21 already in `origin/main`).
- Add a concise "Demo on Vercel" section to `app/README.md` documenting ephemeral per-warm-instance storage in `os.tmpdir()`, cold-start reseeding and "Reset demo data" behavior, exact Vercel project settings (Root Directory `app`, Framework Preset Next.js, Node version note), pure demo environment variables, assistant and WhatsApp unconfigured behavior, and the human operator gates. Omit `app/vercel.json` unless Next.js defaults fail.
- Prove a small `demo-vercel-store` unit test (temp directory path selection under `VERCEL=1`, cold-start seed, concurrent writes without JSON corruption, and reset restoring seed) and run a local production smoke with `VERCEL=1 MOCK_AI=1` and no `DEMO_DATA_FILE` exercising member, leader, and pastor flows at desktop and 390px.
- Run the full verification matrix and archive all remaining work so `openspec list` shows 0 active changes and all five roadmap changes sit under `openspec/changes/archive/`.

Traceability: `.planning/ROADMAP.md` Phase 5 (Quality Gate & Cross-Runtime Verification; `QUAL-03` and `QUAL-05` in `.planning/REQUIREMENTS.md`, referenced read-only only) and `GOALS.md` G4 (navigation clarity, UX quality at 390px, test health, OpenSpec proposals citing project goals). Change metadata `.openspec.yaml` also records `goal: G4`.

## Capabilities

### New Capabilities
- `demo-deployment`: Offline demo hosting behavior on Vercel or equivalent serverless environments: ephemeral per-instance state, cold-start seeding and reset, safe degradation without messaging or AI secrets, and preserved staff navigation and 390px task-flow budgets.

### Modified Capabilities

None. Existing spec requirements remain unchanged; this closeout verifies and documents their behavior under hosted demonstration settings.

## Impact

- Documentation and tracker artifacts only plus one small unit test: `Plan/MASTER-REMAINING-ROADMAP.md`, three `Plan/` banners, `GOALS.md`, `CLAUDE.md`, `app/README.md`, `docs/verification/m4/` receipts, and one Vitest test file under `app/src/lib/data/__tests__/`.
- Dependencies and build config: no new runtime or dev dependencies, `package.json` and lockfile unchanged, no `app/vercel.json` needed if Next.js defaults pass the simulated Vercel smoke.
- Database, RLS, RPC, and secrets: no migrations applied or edited, no RLS/RPC changes, no secrets set or `.env.local` written. `openspec/config.yaml` human approval gates remain in force: applying `20261220000000_care_hub_contacted_status.sql` or `20261231000000_whatsapp_leader_bindings.sql` to any DB, applying RLS changes, setting real `WHATSAPP_*` secrets, subscribing a production Meta webhook URL, and merging PRs to `main` are all stop-and-ask operator gates (`20261228000000_prayer_board_journey.sql` is never intended to be applied).
- Demo runtime impact: hosted demo runs `DemoRepo` on `os.tmpdir()` (ephemeral per warm serverless instance; mutations are not shared across instances and reset on cold start). Supabase runtime impact: none on code; `SupabaseRepo`/`SupabaseCareRepo` behavior is untouched and verified through parity tests with mocked clients only.
- i18n copy impact: no new user-facing UI strings are planned, so `en.json` and `zh-Hant.json` key trees stay identical; `messages.test.ts` and `copy.test.ts` must stay green.
