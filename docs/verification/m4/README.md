# M4 Verification Receipts — Vercel Demo & Roadmap Closeout

Branch: `feat/m4-demo-closeout` (based on `feat/m3-whatsapp-quick-notes` archive commit `b2d9669`).
OpenSpec change: `vercel-demo-and-roadmap-closeout` (new capability `demo-deployment`, archived to `openspec/changes/archive/2026-12-31-vercel-demo-and-roadmap-closeout/`).

## What changed

- `Plan/MASTER-REMAINING-ROADMAP.md` (new): canonical M0–M4 branch/archive/gate/receipt table, dropped-as-shipped list (pilot PR-01…PR-13, F1–F5 PRs #17–#21, `.planning` Phases 1–4 / `QUAL` gates already archived in `2026-12-27-*`, `care-closure-loop` PR-01…05), consolidated operator-gate checklist, and stale local worktree/branch inventory left untouched.
- Top-only `Status: superseded / landed — see Plan/MASTER-REMAINING-ROADMAP.md` banners added to `Plan/review-the-plan-then-mighty-spindle.md`, `Plan/based-upon-all-of-inherited-tarjan.md`, and `Plan/continue-transient-babbage.md` (`git diff --numstat` = `2 0` each; bodies unchanged).
- `GOALS.md` `## Met goals` filled with three dated (2026-12-31) entries scoped to code evidence: G2 weekly digest/outreach code path, G1 flag-bound scorecard code portion, G3 WhatsApp capture/digest/typing code slice. Each entry states plainly that field targets (80% outreach hypothesis), CJK `scrubPII` 0/12, live Meta delivery, and DB migration applies remain unproven or operator-gated. Original G1–G4 sections are retained verbatim.
- `CLAUDE.md` corrected on exactly 3 lines (`git diff --numstat` = `3 3`): `continue-transient-babbage.md` is the F1–F5 PR-addressing plan (PRs #17–#21 in `origin/main`); `SupabaseRepo` (`SupabaseCareRepo`) implements `Repo.care` alongside `DemoRepo`; care-hub migrations `20261218*` exist with human-approval gate for applying migrations.
- `app/README.md` gained `## Demo on Vercel` (before `## Scripts`): Root Directory `app`, Framework Preset Next.js, no `app/vercel.json` (Ponytail: Next.js defaults suffice), no `package.json` `engines` field (local Node `v26.15.1`), pure-demo env (`MOCK_AI=1`, Supabase and OpenAI vars unset, `THESYS_API_KEY` optional with clean 503 and no header nav link, `WHATSAPP_*` unset → 503 webhook and not-configured UI), and explicit warning that demo state is ephemeral in `os.tmpdir()` per warm serverless instance, resets on cold start, and is restorable via `"Reset demo data"` on `/`. Live WhatsApp requires the human secret/subscription gates.
- `app/src/lib/care/__tests__/demo-vercel-store.test.ts` (new, 3 tests): `VERCEL=1` without `DEMO_DATA_FILE` creates `os.tmpdir()/demo-db.json` seeded at version 9 with both demo groups; a v8 store missing `whatsappBindings` normalizes to v9 `[]` without dropping groups; 24 concurrent group creates/reads leave valid JSON and `resetDemoDb()` restores the seed. Temp dirs are cleaned up and a pre-existing `/tmp/demo-db.json` is backed up/restored.

## Simulated Vercel demo smoke (task 3.1)

Ran a production `npm run build` served with `next start` on an OS-assigned free loopback port with env limited to `PATH`, `HOME`, `VERCEL=1`, `MOCK_AI=1`, empty `NEXT_PUBLIC_SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_ANON_KEY` / `SUPABASE_SERVICE_ROLE_KEY` / `OPENAI_API_KEY`, and **no** `DEMO_DATA_FILE`, `TMPDIR`, `THESYS_API_KEY`, or `WHATSAPP_*`. With `TMPDIR` absent, Node's `os.tmpdir()` resolves to `/tmp`, so the store file was `/tmp/demo-db.json` (removed in `finally` after both runs; verified absent afterwards).

Driven with Playwright bundled Chromium (`E2E_BROWSER_CHANNEL` equivalent; Google Chrome not installed on this machine):

- `/api/health` → 200 `{ ok: true, storage: "demo", ai: "mock" }`.
- Store file created under `os.tmpdir()` at version 9 with seed groups `group-demo` and `group-demo-2` (40 seed evidence rows). Note `/api/health` and `/` do not load the store lazily; visiting `/care/demo-care` triggers seeding.
- Member `/care/demo-care` pulse check-in via `member-pulse-form` (consent + 4 pulse ratings + note `"Smoke check-in from Vercel demo, call 9123 4567"`) persisted evidence (count 40 → 41) and the stored note was `scrubPII`-scrubbed (phone number absent from stored evidence).
- Leader (staff cookie + consent gate) `/leader` inline weekly outreach confirm (`weekly-confirm-ev-followup-1` → `weekly-outreach-confirmed-ev-followup-1` visible) and `copy-weekly-digest` (status shown, clipboard text 361 chars) worked. `/leader/resources` rendered 42 `resource-card-*` rows. `/leader/care/group-demo` rendered `whatsapp-link-panel` with `whatsapp-link-status` "not configured". Assistant `POST /api/assistant` returned clean 503 without `THESYS_API_KEY`.
- Pastor `/pastor/care` and `/pastor/hub` rendered; `whatsapp-hub-status` read `"Not configured in this environment"`; webhook `GET` and `POST` both returned 503 `{ ok: false, reason: "not_configured" }`.
- 390×844 horizontal-overflow check passed on member `/care/demo-care`, leader `/leader`, `/leader/resources`, `/leader/care/group-demo`, pastor `/pastor/care`, and `/pastor/hub`. Zero `pageerror` events recorded across all pages.
- `"Reset demo data"` button on `/` restored evidence count from 41 back to seed baseline 40.
- Cold-start simulation: stopped instance 1, deleted `/tmp/demo-db.json`, started instance 2 with a fresh process and empty tmp store; `/tmp/demo-db.json` reseeded automatically at version 9 with `group-demo` and `group-demo-2`.

Raw machine-readable results: `vercel-smoke.json` (in this folder).
Note on nav counts in `vercel-smoke.json`: `mainNavLinks`/`pastorMainNavLinks` counted `header nav a` which matches both desktop and mobile nav menus (leader 1 primary link → 2 anchors; pastor 3 primary links → 6 anchors). Primary nav links are defined in `app/src/components/staff-nav-links.ts` (leader 1, pastor 3, ≤4 cap enforced by `staff-navigation.test.ts`, which passed).

Screenshots (`screenshots/`):
- `member-checkin-390.png`
- `leader-home-390.png`, `leader-resources-390.png`, `leader-resources-vercel.png`
- `leader-group-whatsapp-390.png`, `leader-whatsapp-panel-vercel.png`
- `pastor-care-390.png`, `pastor-hub-390.png`, `pastor-hub-whatsapp-vercel.png`

## Full integrated gate matrix (task 3.2) — run on the final M4 tree from `app/`

All commands chained with `set -eo pipefail` so non-zero exits could not be masked by `tail`:

| Gate | Command | Result |
|---|---|---|
| Unit tests | `npm test` | 345 passed, 42 files, 0 failed (M3 entry baseline 342; +3 new `demo-vercel-store` tests) |
| Typecheck | `npm run typecheck` (`tsc --noEmit`) | exit 0 |
| Lint | `npm run lint` | exit 0 |
| Build | `npm run build` | exit 0 |
| E2E (bundled Chromium) | `E2E_BROWSER_CHANNEL="" npm run e2e` | 89 passed, 9 skipped, 0 failed (1.7m) |
| PII scrub regression gate | `node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON verify/pii-scrub.ts --baseline verify/pii-scrub-baseline.json` | `Baseline holds: 30 known finding keys, 633/1493 cases leak (recorded 633). No new leaks.` |
| OpenSpec change strict | `openspec validate vercel-demo-and-roadmap-closeout --strict` | valid (exit 0) |
| OpenSpec all strict | `openspec validate --all --strict` | 22 passed, 0 failed |
| OpenSpec archived strict | `openspec validate --archived --strict` | exit 0 (8/8 archived changes prior to M4 archive) |

Assistant isolation check: assistant route tests pass (3/3) and `site-header.tsx` / `staff-nav-links.ts` contain no `assistant` link.

## Guardrails confirmed untouched

- `git diff --exit-code -- .planning/` → exit 0 (`.planning/` read-only).
- `app/package.json` and `app/package-lock.json` unchanged (no new runtime dependencies).
- `app/supabase/migrations/` unchanged by M4 (`20261220000000` and `20261231000000` remain unapplied; `20261228000000` remains byte-identical and unapplied and excluded from `REQUIRED_MIGRATIONS`).
- `app/src/lib/engine/pii.ts`, `app/verify/pii-scrub.ts`, `app/verify/pii-scrub-baseline.json` unchanged.
- `app/src/components/site-header.tsx` and `app/src/components/staff-nav-links.ts` unchanged.
- No `.env` or `.env.local` created; no `WHATSAPP_*` real secrets set; no network calls to Meta from tests or smoke.
- No local worktrees or branches deleted; user's main checkout left untouched.
