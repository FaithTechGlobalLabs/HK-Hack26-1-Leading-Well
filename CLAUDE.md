# CLAUDE.md

## Repository layout

- `app/` — run all commands from this directory.
- `app/README.md` — current product and architecture documentation for **Leading Well** (Care Hub + original Care Group Planner). Read the Care hub, privacy, and connector sections before changing those areas. The root `README.md` is the older, narrower Care Group Planner overview.
- `Plan/continue-transient-babbage.md` — 3-church pilot execution plan (PR-01…PR-13 with operator gates). It is not implemented in the app; treat it as backlog unless the user asks to execute it.
- `.claude/skills/verify-pii-scrub/SKILL.md` — verification protocol for any change touching anonymity/PII scrubbing.

## Commands (from `app/`)

| Command | Purpose |
|---|---|
| `npm run e2e` | Playwright: builds and starts production on port 3100 in offline demo mode (`MOCK_AI=1`, empty Supabase/OpenAI env, throwaway `DEMO_DATA_FILE`), waits for `/api/health`. Uses installed Google Chrome; set `E2E_BROWSER_CHANNEL=""` to use bundled Chromium after `npx playwright install chromium`. |
| `npm run seed:catalog [-- --dry-run] [-- --limit N]` | Load `data/bibleproject.json` + `data/rightnow-sample.csv` → tag → embed → upsert global resources. Dry run without Supabase env or with `--dry-run`. |
| `npm run demo:responses -- --token demo [--count 8] [--knowledge 0.4] [--themes anxiety,rest]` | Submit synthetic survey responses through the real scrub/analysis pipeline (Supabase if service key set, else demo store). |

Environment (`app/.env.example`): with `NEXT_PUBLIC_SUPABASE_URL`/`NEXT_PUBLIC_SUPABASE_ANON_KEY` unset, the app runs in **demo mode**; with `OPENAI_API_KEY` unset or `MOCK_AI=1`, AI calls use deterministic mocks. `GET /api/health` reports which storage and AI mode are active.

## Invariants to preserve

- **Anonymity/PII:** free text is scrubbed with `scrubPII` before storage and before any LLM call. Survey submissions go only through the server action/service path; the Supabase RPC is service-role-only. Crisis detection is LLM plus a keyword safety net on the original text, and crisis UI must show Hong Kong support lines before thank-you copy.
- **Care privacy tiers and redaction** are enforced by `src/lib/care/privacy.ts`; any new evidence kind or view must go through `projectForViewer` rather than filtering in components/pages. Group aggregates hide breakdowns below 3 responses/check-ins.
- **Imports** are all-or-nothing and validated before appending; dedupe keys make re-imports idempotent.
- **AI** must not change early-warning severity/signals and recommendation rationales may only reference supplied resources/stats.
- Tests: engine, privacy, connectors, PII scrub, and i18n are covered under `src/**/__tests__` and `src/__tests__/`; E2E in `e2e/` (`smoke.spec.ts`, `care-hub.spec.ts`, which also writes screenshots to `verify/screenshots`).
