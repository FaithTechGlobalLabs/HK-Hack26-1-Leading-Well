# Staging verification sequence

Hosted pilot lanes must point only at a scratch Supabase staging project, never the production project.

## 1. Export staging variables

```bash
export STAGING_SUPABASE_URL=...
export STAGING_SUPABASE_ANON_KEY=...
export STAGING_SUPABASE_SERVICE_ROLE_KEY=...
unset NEXT_PUBLIC_SUPABASE_URL NEXT_PUBLIC_SUPABASE_ANON_KEY SUPABASE_SERVICE_ROLE_KEY
# Optional but recommended: export PRODUCTION_SUPABASE_URL=https://<prod-ref>.supabase.co so project refs can be compared
```

## 2. Check the environment

```bash
cd app
npm run pilot:staging-check
```

The check prints one pass/fail line per required variable without printing any value. It fails if a required variable is missing, if `STAGING_SUPABASE_URL` equals `NEXT_PUBLIC_SUPABASE_URL`, or if `SUPABASE_SERVICE_ROLE_KEY` is set in the same shell.

## 3. Apply migrations to staging only

Use `supabase db reset` against the linked staging project, or push migrations to the staging project only. Every migration through `20261220000000_care_hub_contacted_status.sql` must apply cleanly after product-owner approval for the contacted-status widening. Do not apply `20261220000000_care_hub_contacted_status.sql` before that approval; confirm the existing status constraint name with the `pg_constraint` query first.

## 4. SQL assertions

```bash
psql "$STAGING_SUPABASE_URL" -f supabase/tests/care_hub.sql
```

## 5. RLS verification

```bash
npm run verify:rls
```

Every assertion must print `PASS` and the command must exit 0.

## 6. Preflight

```bash
npm run pilot:preflight
```

Every check must print `PASS`. Preflight reads `STAGING_*` when those variables are set, and fails instead of silently passing in demo mode.

## 7. Provisioning dry run, then real run on staging

```bash
npm run pilot:provision -- --config pilot.json --dry-run
npm run pilot:provision -- --config pilot.json
```

Re-run the real command once to confirm idempotency (same ids, no duplicate rows).

## 8. Hosted browser checks

Run the hosted Playwright spec with `E2E_HOSTED=1`, `E2E_CARE_TOKEN=<staging care token>`, optional staff credentials `E2E_LEADER_EMAIL`, `E2E_PASTOR_EMAIL`, `E2E_STAFF_PASSWORD`, `E2E_GROUP_ID`, and the `STAGING_*` variables set (Playwright maps `STAGING_*` into the app's `NEXT_PUBLIC_*`/service env for the hosted server). The spec covers:

- Member care link renders and posts a prayer with the consent version stored.
- Leader consent gate and group care render church-scoped data.
- Pastor scorecard and CSV export render for the pastor's own church only.
- Operator allowlist denial (`/ops/pilot` returns not found for signed-out and non-allowlisted users) and cross-church denial.
- `npm run verify:rls` prints all assertions passing.
- The migration ledger contains all nine migrations (initial two plus `20261218010000`, `20261218010100`, `20261218030000`, `20261218040000`, `20261218041000`, `20261218050000`, `20261220000000`).

Then run `web-agent-testers` against the staging URL with personas `nadia`, `tom`, `arjun` and (after `wat setup` fixes Firefox) `ines`, and save the reports.

## Blocked state

If staging credentials are absent, `npm run pilot:staging-check` exits non-zero naming each missing variable and never prints a secret. Record the exact missing variables on CGAI-53 to CGAI-61 and keep hosted lanes blocked until they are provided.
