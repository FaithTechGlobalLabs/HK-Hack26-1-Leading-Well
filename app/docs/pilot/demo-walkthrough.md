# Local demo walkthrough

`npm run demo` builds the production app and serves it at http://localhost:3200 with offline demo storage and mocked AI. It sets `DEMO_MODE=1`, `MOCK_AI=1`, and a throwaway `DEMO_DATA_FILE` (default `<tmpdir>/leading-well-demo.json`).

## Start

```bash
cd app
npm run demo
```

Open http://localhost:3200. Set `DEMO_PORT` to change the port, for example `DEMO_PORT=3300 npm run demo`. Add `-- --keep-data` to reuse the existing demo data file instead of starting from a fresh seed.

## Buttons on the home page

- **Continue as a leader** signs in as the demo leader and opens `/leader`.
- **Continue as a pastor** signs in as the demo pastor and opens `/pastor/care`.
- **Open operator view** signs in as the fixed demo operator (`operator@demo.local`) and opens `/ops/pilot`.
- **Open member care link** opens `/care/demo-care` without signing in.
- **Open the demo survey** opens `/s/demo`.

## What to try

- Leader: open `/leader/care/group-demo` to see the care brief, crisis flag, support request, follow-ups, prayer board and check-in link.
- Pastor: open `/pastor/care`, `/pastor/care/group-demo` and `/pastor/hub` to see early-warning signals, group history and the unified timeline.
- Member: open `/care/demo-care` and submit a check-in or prayer request through the same scrub and analysis path as production.
- Operator: open `/ops/pilot` to see the pilot scorecard, export and the founder wellbeing section.
- Connectors: open `/onboarding` from **Connect ministry platforms** on the home page to preview and import the sample connector data.
- Leader wellbeing: accept the opt-in check-in card on `/leader`, submit the six CBI items and press **I'd like support**.

## Sample connectors and onboarding

In demo mode, **Connect ministry platforms** on the home page opens `/onboarding`. It shows the same three connector cards as the Data sources section of `/pastor/hub`:

- **Google Forms & Sheets**: Forms sign-ups plus Sheets people, groups and memberships.
- **Typeform**: sign-ups from a Typeform export.
- **Rock RMS**: people, groups and memberships.

Sample files live in `data/sample-connectors/`. **Preview sample** reads them through that source's adapter and shows counts (people, groups, memberships, sign-ups), new vs already-imported counts, a few mapped records and any row warnings. **Import sample data** writes the new records to the local demo store and reports imported and skipped counts. Importing the same source again imports 0 records and reports every record as a duplicate.

Preview and import require a pastor session. A visitor can use **Continue as the demo pastor** on `/onboarding`, or **Continue as a pastor** on the home page, before running them. In Supabase mode the cards remain visible but return a demo-only error, because the sample store is local.

## MCP server (local demo)

`npm run mcp:serve` starts a stdio MCP server named `leading-well-connectors` that exposes the same connector module and sample files. It uses the same `DEMO_DATA_FILE` as the app (or the default local demo store) and makes no network calls.

| Tool | Input | Result |
|---|---|---|
| `list_connectors` | none | the three sources with connection status, last import time and stored counts |
| `preview_import` | `{ "source": "google" \| "typeform" \| "rock_rms" }` | preview counts, new vs duplicate counts, sample records and warnings (no write) |
| `run_sample_import` | `{ "source": "google" \| "typeform" \| "rock_rms" }` | idempotent import result with imported and skipped counts |
| `list_imported` | none | stored totals, per-source counts and source status |

Send newline-delimited JSON-RPC 2.0 to stdin:

```bash
printf '%s\n' \
  '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-06-18"}}' \
  '{"jsonrpc":"2.0","method":"notifications/initialized"}' \
  '{"jsonrpc":"2.0","id":2,"method":"tools/list"}' \
  '{"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":"preview_import","arguments":{"source":"google"}}}' \
  | npm run mcp:serve
```

Each response is one JSON line on stdout; diagnostics go to stderr. To share data with a running demo, set `DEMO_DATA_FILE` to the same path the demo start log prints, for example `DEMO_DATA_FILE=/tmp/leading-well-demo.json npm run mcp:serve`. The app caches the demo store in memory, so restart the demo server to pick up imports made by the MCP server.

## Weekly digest, copy and attention queue

- Leader `/leader`: each group card shows a **This week** list for the current Hong Kong Monday-to-Monday week (open or contacted follow-ups due by week end, open support requests, active warning signals). Every item links to `/leader/care/[groupId]`.
- **Copy summary** copies an English plain-text digest with the group name, week range and on-screen items. If the clipboard is unavailable, a selectable textarea appears.
- Pastor `/pastor/care`: the **Attention queue** ranks groups, shared follow-ups and open leader support requests by severity and deterministic tie-breakers, each with a one-line reason and a group link.

## Leader wellbeing and growth (demo)

- Leader `/leader`: the **Capacity and sustainability check-in** card asks for separate opt-in consent, then offers the six CBI Personal Burnout items verbatim on a 30-day cadence. Sharing a result with the pastor is unchecked by default. The demo leader has two seeded prior check-ins, so one new submission makes the three-wave trend visible. **I'd like support** creates an open support request that appears on the pastor's queue with name and time only. Consent can be withdrawn.
- Pastor `/pastor/care/group-demo`: **Leader wellbeing** shows individual results only when the leader ticked share, and an anonymous church average only with at least five leaders. **Spiritual growth** shows member pulse averages and themes once at least three shared member check-ins exist (the demo group has two, so it shows the suppressed note).
- Founder `/ops/pilot`: the **Leader wellbeing and growth** section names each church for the founder only, with floored aggregates and no leader identities. The partner CSV link downloads `api/ops/pilot/wellbeing-export`, which contains no church or leader identifiers.
- The wellbeing store is demo-only for now; Supabase mode shows a demo-only note.

## Reset

Click **Reset demo data** on the home page, or stop the server and run `npm run demo` again. Without `--keep-data`, the script deletes the demo data file before building.

## Production guard

Runtime storage is resolved by `src/lib/runtime-mode.ts`:

1. Both `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` set: Supabase storage, even if `DEMO_MODE=1`.
2. `DEMO_MODE=1`: local demo store.
3. `DEMO_MODE=0`, or `NODE_ENV=production` without Supabase env: misconfigured. A production build never falls back to the demo store or demo sign-in.

In the misconfigured state, `GET /api/health` returns HTTP 503 with `{"ok":false,"storage":"unconfigured","ai":"mock"}` or `"openai"`, pages that need storage fail with a configuration error naming the env vars, and the demo leader, pastor, operator and reset actions throw. Demo operator cookies are ignored outside demo mode, and only `operator@demo.local` is accepted when `PILOT_OPERATOR_EMAILS` is empty.
