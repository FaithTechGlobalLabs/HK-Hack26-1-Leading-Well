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
- Operator: open `/ops/pilot` to see the pilot scorecard and export.

## Reset

Click **Reset demo data** on the home page, or stop the server and run `npm run demo` again. Without `--keep-data`, the script deletes the demo data file before building.

## Production guard

Runtime storage is resolved by `src/lib/runtime-mode.ts`:

1. Both `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` set: Supabase storage, even if `DEMO_MODE=1`.
2. `DEMO_MODE=1`: local demo store.
3. `DEMO_MODE=0`, or `NODE_ENV=production` without Supabase env: misconfigured. A production build never falls back to the demo store or demo sign-in.

In the misconfigured state, `GET /api/health` returns HTTP 503 with `{"ok":false,"storage":"unconfigured","ai":"mock"}` or `"openai"`, pages that need storage fail with a configuration error naming the env vars, and the demo leader, pastor, operator and reset actions throw. Demo operator cookies are ignored outside demo mode, and only `operator@demo.local` is accepted when `PILOT_OPERATOR_EMAILS` is empty.
