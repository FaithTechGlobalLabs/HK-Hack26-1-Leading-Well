# 3-church pilot onboarding

One shared Vercel and Supabase deployment serves three churches with per-church RLS. Leaders and pastors launch in wave one; members join in wave two through zero-login group links and QR codes. Consent is in-app only.

| Step | Owner | Check |
|---|---|---|
| 1. Staging dry run | Operator | Export `STAGING_SUPABASE_URL`, `STAGING_SUPABASE_ANON_KEY`, `STAGING_SUPABASE_SERVICE_ROLE_KEY`. Run `npm run pilot:preflight -- --dry-run` and `npm run pilot:provision -- --config pilot.json --dry-run`. Confirm the plan lists 3 churches, 3 pastors, every group, leader and care URL, with zero writes. |
| 2. Apply migrations | Operator | Apply every migration through `20261220000000_care_hub_contacted_status.sql` to staging, then production. `20261220000000_care_hub_contacted_status.sql` requires explicit product-owner approval before applying. Run `npm run pilot:preflight` against staging; every migration line passes. |
| 3. Seed catalog | Operator | Run `npm run seed:catalog`. Preflight `catalog` line reports a count above zero. |
| 4. Provision each church | Operator | Run `npm run pilot:provision -- --pilot-key <key (at least 12 lowercase letters/digits/hyphens)> --name <name> --locale <locale> --pastor-email <email> --group "<group>:<leader email>"` or `--config pilot.json`. Save the invite code, random care URLs and magic links privately. Re-run the same key; ids and links stay unchanged. |
| 5. Pastor first sign-in | Pastor | Open the magic link, accept the in-app pilot consent gate, confirm groups, leaders and care links in `/pastor/care` and `/pastor/hub`, and import any CSV records. |
| 6. Leader first sign-in | Leader | Open the magic link, accept consent, open `/leader/care/<groupId>`, and complete the before survey at `/leader/pilot-survey`. Preflight's `leader_before_survey` line passes. |
| 7. Wave one (2 weeks) | Pastor and leaders | Leaders and pastors only. Weekly Monday review in `/pastor/scorecard` and `/ops/pilot`: open flags, leader check-in rate and prayer activity. Every crisis or support flag gets a logged follow-up or care note within 48 hours. |
| 8. Wave two | Leaders | Hand out the zero-login group link or QR from `/leader/care/<groupId>`. Members read the in-app consent copy and tick the box on their first prayer or check-in. No member account is created. |
| 9. Pilot close | Leaders and operator | Leaders complete the after survey after `after_survey_at`. Operator exports the per-church and aggregate CSV from `/ops/pilot` and compares before and after means, 48-hour contact rate, weekly check-in rate and prayer activity per church. |

## Duplicate email handling

The provisioning script validates duplicate leader emails across churches and stops non-zero with the email named before writing. A leader email already belonging to another church also stops the run; the onboarding join form returns a clear "already belongs to another church" message.

## Notes

- `care_links` is the single source of truth for each group member link; each token is generated from 18 random bytes, never from names.
- `pilot_key` lookup shows the church name only; invite codes are shared privately by the operator, not prefilled from the lookup.
- Pilot churches are marked in the database only (`pilot_key`, `pilot_active`, `pilot_started_at`, `after_survey_at`).
- Self-serve `create_church` and `join_church` keep working outside the pilot.
