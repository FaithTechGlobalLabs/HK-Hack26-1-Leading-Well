# Leading Well (Care Hub + Care Group Planner prototype)

This app helps Hong Kong churches shepherd small group leaders and members. The home experience is ongoing care: weekly leader and member check-ins, a group prayer board, a pastor early-warning overview, and a hub that brings scattered care notes, events, attendance, follow-ups and teaching resources into one place. The original Care Group Planner remains as a secondary tool: members take a short anonymous survey, the app finds group needs, recommends resources from a pastor-curated catalog, and drafts a session plan.

## Quick start (offline demo, no credentials needed)

```bash
cd app
npm install
npm run dev        # http://localhost:3000
```

With no Supabase or OpenAI environment variables set, the app runs in **demo mode**:
- Data lives in a local JSON store at `.data/demo-db.json`.
- AI calls use a deterministic mock.
- The demo store is seeded with a church, two groups, 8 synthetic survey responses, checked-in care evidence, prayers, hub records and connector runs.
- Group-demo (`Tuesday Night Care Group`) shows a crisis flag, a declining pulse trend, a leader support request, an overdue follow-up and an attendance drop. `Friday Women's Group` is steady.
- The catalog comes from `data/bibleproject.json` and `data/rightnow-sample.csv`.

To try it, use the buttons on the landing page or open a route directly:
- Member care link: `/care/demo-care` (prayer board + anonymous-by-default check-in).
- Leader: "Continue as a leader" then `/leader` -> `/leader/care/group-demo`.
- Pastor: "Continue as a pastor" then `/pastor/care`, `/pastor/hub` and `/pastor` (catalog).
- Original member survey: `/s/demo`.
- "Reset demo data" restores the seeded state.

## Local demo

`npm run demo` builds the production app and serves it at http://localhost:3200 with `DEMO_MODE=1`, `MOCK_AI=1` and a throwaway `DEMO_DATA_FILE`. Set `DEMO_PORT` to change the port and pass `-- --keep-data` to reuse existing demo data. See `docs/pilot/demo-walkthrough.md` for the full walkthrough.

A production server without Supabase env and without `DEMO_MODE=1` refuses to serve data (`/api/health` returns 503) instead of falling back to the demo store or demo sign-in.

## Scripts

| Command | Purpose |
|---|---|
| `npm run typecheck` / `npm run lint` | TypeScript and ESLint |
| `npm test` | Vitest: planning engine, care early-warning engine, privacy projection, connectors, PII scrub, CSV parsing, i18n key coverage |
| `npm run build` | Production build |
| `npm run demo` | Build and start the production app on http://localhost:3200 in offline demo mode (`DEMO_MODE=1`, mocked AI, throwaway demo store). `-- --keep-data` reuses the demo data file; `DEMO_PORT` changes the port. |
| `npm run mcp:serve` | Start the local stdio MCP server (`leading-well-connectors`) for the demo connectors: `list_connectors`, `preview_import`, `run_sample_import`, `list_imported`. Reads and writes the same `DEMO_DATA_FILE` as the app; sample data only, no network. |
| `npm run e2e` | Playwright end-to-end tests: care hub (member care link → leader group care → pastor early warning → hub CSV import) and the original planning smoke test. Builds and starts the app in offline demo mode with mocked AI and a throwaway demo store. Uses installed Google Chrome; set `E2E_BROWSER_CHANNEL=` to use bundled Chromium after `npx playwright install chromium`. |
| `npm run seed:catalog` | Load `data/bibleproject.json` + `data/rightnow-sample.csv` → AI tag (offline keyword tagger without a key) → embed → upsert as global resources. Dry run (prints counts) without Supabase env or with `-- --dry-run`; `-- --limit N` for a subset. |
| `npm run demo:responses -- --token <token> [--count 8] [--knowledge 0.4] [--themes anxiety,rest]` | Submit synthetic survey responses through the normal scrub/analyse pipeline. Uses Supabase with the service-role key when configured, otherwise the local demo store (token `demo`). |

## Production setup (Supabase + OpenAI)

1. Copy `.env.example` to `.env.local` and fill in the Supabase URL, anon key, service-role key and `OPENAI_API_KEY`.
2. Apply the schema. Pick one:
   - `supabase db push` with the Supabase CLI;
   - or run the files in `supabase/migrations/` in order in the SQL editor.

   The migration creates:
   - the tables;
   - RLS (pastor sees their own church, leader sees their own groups, responses are inserted only through the token RPC);
   - pgvector and the RPCs `get_survey`, `submit_survey_response`, `match_resources`, `create_church` and `join_church`.
3. Enable the email (magic link) auth provider. Add `<site>/auth/callback` to the redirect URLs.
4. Load the catalog: `npm run seed:catalog` (needs `SUPABASE_SERVICE_ROLE_KEY`; uses `OPENAI_API_KEY` for tagging/embeddings when set).
   - Pastors can also import their own CSV from `/pastor` (template at `/pastor/template.csv`); imports are auto-tagged and embedded.
   - Review AI tags, then click "Allow all".

  
5. Deploy to Vercel:
   - Root directory `app`.
   - Set the same environment variables.
   - Set `NEXT_PUBLIC_SITE_URL` to the deployed URL.

## Care hub

### Routes

| Route | Who | What it does |
|---|---|---|
| `/care/[token]` | Member (no login) | Public capability link. Group prayer board, check-in form, privacy choices and Hong Kong support lines. |
| `/leader` | Leader / pastor | Care-first group cards plus the original planning seasons and forms. |
| `/leader/care/[groupId]` | Leader of the group | Share link + QR, leader check-in, support request, prayer board, group pulse, shared member check-ins, care hub timeline, follow-ups and resources. |
| `/pastor/care` | Pastor | Early-warning overview sorted by severity, leader support requests, shared prayers and hub summary. |
| `/pastor/care/[groupId]` | Pastor (same church) | Group care brief, weekly pulse trend, shared/redacted timeline, themes, follow-ups and teaching resources. |
| `/pastor/hub` | Pastor | Connector cards, CSV import, templates, manual records, unified church timeline and connector runs. |
| `/pastor` | Pastor | Existing study resource catalog and resource import. |
| `/leader/seasons/[id]` | Leader / pastor | Existing planning dashboard, survey, recommendations and session plans. |

### Early warning

The engine is deterministic; AI can polish wording but cannot change severity or signals.

- **Crisis now:** any check-in or prayer with a safety flag in the last 14 days.
- **Trend over time:** the last 28 days are split into two 14-day halves. A group is flagged when at least 3 recent check-ins exist and at least half are low (composite ≤ 2.0) or the recent average dropped by 0.75 and is at most 3.0.
- **Explicit asks:** open leader support requests and member contact requests.
- **Hub signals:** attendance drop across the last two gatherings for an event kind, and follow-ups open past their due date.
- Low-capacity leader signals appear only on the leader's own view unless the leader chooses to share check-ins with the pastor.
- Groups below 3 recent check-ins show counts instead of pulse averages.

### Privacy tiers

- **Members** are anonymous by default. They choose whether to share a name with their leader, share a check-in with the pastor, post a prayer to the group board or leaders only, and share a request with the pastor.
- **Leaders** see their own check-ins, member check-ins explicitly shared with them, and all prayers for their group. Anonymous crisis or contact check-ins appear only as a redacted safety flag; no note text, scores or name are carried in the redacted row.
- **Pastors** see group aggregates and trends, safety flags (redacted unless shared), explicit support requests, and only the check-ins, prayers, care notes and follow-ups explicitly shared with them. Unshared items still count in aggregates.
- Free text is PII-scrubbed before storage and before any AI call. Prayer boards hide crisis-flagged requests from the public group board.

### Hub connectors

The hub is connector-shaped: CSV import and paste work today, and live connectors are represented as planned cards. A future Supabase migration can add `CareRepo`; no migration is included in this prototype.

| Connector | Required columns | Optional columns |
|---|---|---|
| Care notes | `occurred_at,group,title,body` | `subject,share_with_pastor,external_id` |
| Events | `occurred_at,title,kind` | `group,location,external_id` |
| Attendance | `occurred_at,event,kind,attended` | `invited,group,external_id` |
| Follow-ups | `title,group,due_at` | `subject,status,share_with_pastor,external_id` |
| Teaching resources | Existing catalog CSV at `/pastor` | See `/pastor/template.csv` |

- `kind` accepts `service`, `workshop`, `class`, `group_meeting` or `care_event`.
- Blank `group` means church-wide for events and attendance; care notes and follow-ups require an exact existing group name.
- Imports are all-or-nothing per file, capped at 512 KB and 1000 rows. Re-importing the same rows is skipped by dedupe key.
- `share_with_pastor` defaults to true for pastor-imported care notes and follow-ups; set `false` to keep a record out of the pastor timeline.
- Planned live connectors shown in the UI: Google Sheets, WhatsApp and church management systems.

## How it works

- `src/lib/engine`: pure TypeScript algorithms.
  - **Member need per tag**, in [0, 1]:
    - Knowledge gap = 1 − mastery, where mastery = 0.7 × Beta-shrunk quiz accuracy + 0.3 × confidence.
    - Situational need comes from emotion and life-event intensity.
  - **Group need** = 0.5 × prevalence + 0.3 × mean + 0.2 × max.
  - **Hidden needs**: high need but low interest, or a low leader estimate.
  - **Recommender**:
    1. Filter: allowlist, language, access, length, recent use.
    2. Retrieve with tag overlap and vector search, merged with reciprocal rank fusion.
    3. Weighted score (0.40 coverage, 0.15 depth fit, 0.15 interest, 0.15 pastor priority, 0.10 format fit, −0.05 repetition).
    4. MMR (λ = 0.7) to pick 3–5 varied options.
- `src/lib/ai`: OpenAI structured outputs with mock fallbacks.
  - Resource tagging, free-text tagging and crisis classification, recommendation rationales, session plans.
  - Rationales may only reference the given resource IDs and stats.
- `src/lib/data`: `Repo` abstraction with two implementations: `SupabaseRepo` and `DemoRepo` (JSON file).

## Privacy and safety

- Care hub privacy tiers, redaction rules and crisis-first UI are described in the Care hub section. A crisis-flagged submission shows Hong Kong support lines before any thank-you copy, and the member page always keeps a quiet support block visible.
- Survey responses are anonymous by default. A member can opt in to share their name.
- No IP address or user agent is stored.
- Survey submissions only go through the server action, which validates and PII-scrubs before storing. The `submit_survey_response` RPC is executable by `service_role` only (migration `20261114010000_lock_submit_rpc.sql`), so `SUPABASE_SERVICE_ROLE_KEY` must be set on the server.
- Free text is PII-scrubbed before storage and before any LLM call. The scrub covers EN/ZH names, HK phone numbers, HKID and emails.
- Group breakdowns are hidden below 3 responses. Counts are shown instead of percentages below 5.
- Crisis detection (LLM plus a keyword safety net):
  - The member sees HK helplines (Samaritan Befrienders 2389 2222, The Samaritans 2896 0000, Suicide Prevention Services 2382 0000, 999).
  - The leader gets an anonymous flag.

## Content and attribution

- **BibleProject:** catalog entries store only title, description, link and attribution. Videos are free, unmodified, and linked to bibleproject.com.
  - All BibleProject entries are English only.
- **RightNow Media:** metadata and links only; nothing gated is scraped. Members open the content with their church's subscription.
  - In `data/rightnow-sample.csv`, 20 of the 51 rows link to the RightNow Media homepage because their series URLs could not be verified. These rows have `url_verified=false`; the flag is stored on `resources.url_verified` and shown as an "unverified link" badge in the pastor catalog so the link can be replaced.
  - Session counts and lengths are approximate.

## Known limitations / TODO

- The care hub is implemented in both demo and Supabase modes (`SupabaseRepo` implements `CareRepo`). Hosted e2e, RLS and staging checks require `STAGING_SUPABASE_*` and the 8 hosted Playwright tests skip when it is unset; hosted staging verification remains an operator gate.
- The care hub AI summary uses the deterministic template in demo mode. The optional OpenAI wording path is wired but not exercised offline.
- CSV group matching is exact; groups are never auto-created from imports.
- Pastors can edit tags on global (shared) resources.
- The demo store on Vercel uses `/tmp`, which is ephemeral per instance.

## Design notes

- Type scale lives in `src/app/globals.css`: body steps `text-compact` (13px), `text-body` (14px) and `text-prose` (16px); heading steps `text-title` (18px), `text-heading` (24px) and `text-display` (32px). `font-mono` is reserved for genuine code values such as invite codes and CSV examples.
- `src/components/ui/choice-group.tsx` is the shared native radio/checkbox control for scales, emotions and multi-select choices, with `fieldset`/`legend` grouping, arrow-key/Space keyboard behavior and `data-testid` passthrough on the wrapping label.
- `prefers-reduced-motion: reduce` disables transitions and animations. The warning meter fill and input placeholder colors meet WCAG contrast (3:1 non-text and 4.5:1 text).
- `npm run e2e` includes `navigation.spec.ts` and `frontend-quality.spec.ts`; `BENCH_SCREENSHOTS=1 BENCH_SCREENSHOT_PREFIX=after` captures the branch media and `before-*.png` were captured from `main` `606ceb5` with `BENCH_SCREENSHOT_PREFIX=before` into `docs/pilot/media/`.
- `docs/pilot/quality-benchmark.md` records the Planning Center benchmark rubric, the three loop round records under `docs/pilot/reviews/round-*.md`, scores and screenshots.

## 3-church pilot

- `docs/pilot/onboarding.md` is the 3-church onboarding checklist.
- `docs/pilot/runbook.md` is the 48-hour flag follow-up runbook.
- `docs/pilot/scorecard.md` defines the scorecard and thresholds.
- `docs/pilot/care-hub-schema.md` documents the care hub schema and RLS.
- `docs/pilot/staging-verification.md` is the staging verification sequence; `docs/pilot/jira-sync.md` records the Jira status convention.
- `docs/pilot/quality-benchmark.md` links the Planning Center rubric, round-1..3 records and before/after screenshots; the earlier FIX-05 critic reports remain under `docs/pilot/reviews/`.
- `npm run pilot:staging-check` verifies staging-only `STAGING_*` variables before hosted lanes.
- `npm run pilot:provision -- --config pilot.json --dry-run` previews church provisioning; `npm run pilot:preflight` checks env, migrations, catalog, pilot churches, care links and leader before surveys.
- `npm run verify:rls` runs the cross-church Isolation assertions against staging.
- `/pastor/scorecard` and the allowlisted server-only `/ops/pilot` (set `PILOT_OPERATOR_EMAILS`) render the pilot scorecards with CSV export.
