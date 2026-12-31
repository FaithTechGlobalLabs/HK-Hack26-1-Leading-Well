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

## Demo on Vercel

A hosted Vercel deployment is intended for a **guided pitch demo**, not durable multi-instance care records.

- **Ephemeral state per warm instance:** with `VERCEL=1` set automatically by Vercel and `DEMO_DATA_FILE` unset, the demo JSON store is written to `os.tmpdir()/demo-db.json` inside each warm serverless instance. Mutations (check-ins, prayers, outreach confirmations, WhatsApp demo bindings) are visible to later requests on that warm instance, are **not shared across separate warm instances**, and are **reset on cold start** (a missing or stale-version file is reseeded from built-in fixtures at current `DB_VERSION`). Clicking **"Reset demo data"** on the home page (`/`) calls `resetDemoDb()` and restores fresh seed fixtures immediately on the instance serving the request. Local non-Vercel runs keep using `.data/demo-db.json` (or `DEMO_DATA_FILE` when set).
- **Vercel project settings:** Root Directory = `app`; Framework Preset = Next.js; no `app/vercel.json` is required (Next.js defaults work). `package.json` has no `engines` field; local verification ran on Node `v26.15.1`. Confirm or choose a supported Node version in Vercel's project **Node.js Version** setting and keep Preview/Production consistent.
- **Environment variables for pure demo:**
  - Set `MOCK_AI=1`.
  - Leave `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, and `OPENAI_API_KEY` unset (with Supabase env unset the app selects `DemoRepo` and demo cookie sign-in).
  - Leave `THESYS_API_KEY` unset unless you want to demo the assistant chat: `/assistant` is absent from the primary staff header navigation (PR-05), the page shell renders when visited directly, and `/api/assistant` returns a clean HTTP 503 without a key instead of crashing.
  - Leave `WHATSAPP_*` variables unset for pure demo: `GET` and `POST` `/api/webhooks/whatsapp` both return HTTP 503 JSON `{ "ok": false, "reason": "not_configured" }` with zero outbound network calls; `/api/health` stays green (`{"ok":true,"storage":"demo","ai":"mock"}`); `/pastor/hub` shows the WhatsApp card as not configured (never CSV upload) and the leader Link WhatsApp panel (`/leader/care/group-demo`) shows group code and one-time link codes without `wa.me` links (`WHATSAPP_BOT_PHONE` unset) and clean not-configured copy.
- **Live WhatsApp on Vercel is an operator gate:** live delivery requires (1) applying `20261231000000_whatsapp_leader_bindings.sql` to the target Supabase DB with explicit owner approval (service-role-only access; never `20261228000000_prayer_board_journey.sql`), (2) `SUPABASE_SERVICE_ROLE_KEY` for webhook service-role access, (3) real `WHATSAPP_VERIFY_TOKEN`, `WHATSAPP_APP_SECRET`, `WHATSAPP_ACCESS_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID` (and optional `WHATSAPP_GROUP_CODE_SALT` and `WHATSAPP_BOT_PHONE` for pre-filled `wa.me` links), and (4) subscribing `https://<vercel-domain>/api/webhooks/whatsapp` in the Meta developer console and testing on one real leader phone. Never commit real secrets.

## Scripts

| Command | Purpose |
|---|---|
| `npm run typecheck` / `npm run lint` | TypeScript and ESLint |
| `npm test` | Vitest: planning engine, care early-warning engine, privacy projection, connectors, PII scrub, CSV parsing, i18n key coverage |
| `npm run build` | Production build |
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
| `/care/[token]` | Member (no login) | Public capability link. Group prayer board with one-per-browser emoji reactions and member seen counts, check-in form, privacy choices and Hong Kong support lines. |
| `/leader` | Leader / pastor | Care-first group cards plus the original planning seasons and forms. |
| `/leader/care/[groupId]` | Leader of the group | Share link + QR, leader check-in, support request, severity-sorted prayer board with reactions and seen counts, crisis/concern prayer alerts with reach-out follow-up, group journey, group pulse, shared member check-ins, care hub timeline, follow-ups and resources. |
| `/pastor/care` | Pastor | Early-warning overview sorted by severity, aggregate prayer severity counts per group, leader support requests, shared prayers and hub summary. |
| `/pastor/care/[groupId]` | Pastor (same church) | Group care brief, group journey, weekly pulse trend, shared/redacted timeline with prayer severity on shared rows, themes, follow-ups and teaching resources. |
| `/pastor/hub` | Pastor | Connector cards, CSV import, templates, manual records, unified church timeline and connector runs. |
| `/pastor` | Pastor | Existing study resource catalog and resource import. |
| `/leader/seasons/[id]` | Leader / pastor | Existing planning dashboard, survey, recommendations and session plans. |

### Early warning

The engine is deterministic; AI can polish wording but cannot change severity or signals.

- **Crisis now:** any check-in or prayer with a safety flag in the last 14 days.
- **Prayer severity:** each prayer is classified at intake as watch, concern or crisis from free-text analysis plus a deterministic bilingual keyword floor (the floor can only raise the tier). Within 14 days a concern prayer raises a concern-level `prayer_concern` signal and a watch prayer a watch-level `prayer_watch` signal; crisis-tier prayers feed only the crisis signal. Watch is a leader-board badge and sort order only; concern alerts the leader and contributes to the pastor as an aggregate count.
- **Trend over time:** the last 28 days are split into two 14-day halves. A group is flagged when at least 3 recent check-ins exist and at least half are low (composite ≤ 2.0) or the recent average dropped by 0.75 and is at most 3.0.
- **Explicit asks:** open leader support requests and member contact requests.
- **Hub signals:** attendance drop across the last two gatherings for an event kind, and follow-ups open past their due date.
- Low-capacity leader signals appear only on the leader's own view unless the leader chooses to share check-ins with the pastor.
- Groups below 3 recent check-ins show counts instead of pulse averages.
- **Group journey:** leaders and pastors see a deterministic 12-week group journey aligned to Hong Kong Monday 00:00 boundaries with check-ins and suppressed pulse averages, prayers posted, answered prayers, reaction totals, prayer severity counts and visible answered-prayer milestones. It carries no member identity, composite spiritual score, ranking or AI judgment.

### Privacy tiers

- **Members** are anonymous by default. They choose whether to share a name with their leader, share a check-in with the pastor, post a prayer to the group board or leaders only, and share a request with the pastor. Member prayer projections strip severity tiers and internal references. Reactions and seen counts use a random opaque browser reference stored in an httpOnly, Lax, `/care`-scoped cookie (Secure in production); it is never linked to a name or prayer text, and the member privacy notice describes it. Seen counts are recorded once per visible non-crisis group prayer from a client island calling a server action.
- **Leaders** see their own check-ins, member check-ins explicitly shared with them, and all prayers for their group. Anonymous crisis or contact check-ins appear only as a redacted safety flag; no note text, scores or name are carried in the redacted row. Leaders can toggle one reaction per leader per non-crisis prayer and see member seen counts.
- **Pastors** see group aggregates and trends, safety flags (redacted unless shared), explicit support requests, and only the check-ins, prayers, care notes and follow-ups explicitly shared with them. Unshared items still count in aggregates. Unshared non-crisis watch/concern prayers reach pastor analysis and journey counts only as contentless aggregate-only placeholders (group scope, severity and state; no name, body, themes, identifier, contact state or answer text) and never appear in lists, timelines, page props or milestones. `visibleAnalysisEvidence` in `src/lib/care/privacy.ts` is the only builder for those placeholders.
- Free text is PII-scrubbed before storage and before any AI call. Prayer boards hide crisis-flagged requests from the public group board.
- Reactions and seen records live in `care_prayer_reactions` and `care_prayer_views` (deny-default RLS, token-scoped or owned-group RPCs only); existing `prayed_count` baselines are backfilled into capped synthetic `legacy:<n>` reaction rows so counts stay equal to reaction rows.

### Hub connectors

The hub is connector-shaped: CSV import and paste work today, and live connectors are represented as planned cards. Care hub tables, RLS and RPCs live in `supabase/migrations/20261218010000_care_hub.sql` and `20261218010100_care_hub_rls.sql`; prayer engagement, severity and aggregate-only pastor reads are added by the approval-gated `20261228000000_prayer_board_journey.sql`.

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

- The care hub is implemented in both demo and Supabase modes (`SupabaseRepo` implements `CareRepo`). Hosted e2e, RLS and staging checks require `STAGING_SUPABASE_*` and the hosted Playwright tests skip when it is unset; hosted staging verification remains an operator gate. `20261228000000_prayer_board_journey.sql` must be applied only after explicit human approval; preflight reports it missing until then.
- The anonymous browser reference is per browser, not per person: clearing cookies or using another browser counts as another anonymous member. Seen counts undercount when JavaScript is disabled.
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
