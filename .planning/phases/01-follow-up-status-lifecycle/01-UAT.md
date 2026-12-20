---
status: testing
phase: 01-follow-up-status-lifecycle
source: [01-VERIFICATION.md]
started: 2026-12-20T12:26:10Z
updated: 2026-12-20T12:26:10Z
---

## Current Test

number: 1
name: Confirm the recorded product-owner approval (approve-apply in 01-06-SUMMARY.md), run the pg_constraint check on staging, apply app/supabase/migrations/20261220000000_care_hub_contacted_status.sql out-of-band, run psql "$STAGING_SUPABASE_URL" -f app/supabase/tests/care_hub.sql, verify a hosted follow-up with status 'contacted' can be saved, and re-run npm run pilot:preflight.
expected: |
  Constraint allows 'contacted' alongside open/answered/done/resolved; care_hub.sql assertions pass including contacted-followup acceptance and unknown-status check_violation; hosted contacted write succeeds; pilot:preflight reports migration 20261220000000 PASS.
awaiting: user response

## Tests

### 1. Confirm the recorded product-owner approval (approve-apply in 01-06-SUMMARY.md), run the pg_constraint check on staging, apply app/supabase/migrations/20261220000000_care_hub_contacted_status.sql out-of-band, run psql "$STAGING_SUPABASE_URL" -f app/supabase/tests/care_hub.sql, verify a hosted follow-up with status 'contacted' can be saved, and re-run npm run pilot:preflight.
expected: Constraint allows 'contacted' alongside open/answered/done/resolved; care_hub.sql assertions pass including contacted-followup acceptance and unknown-status check_violation; hosted contacted write succeeds; pilot:preflight reports migration 20261220000000 PASS.
result: [pending]

### 2. Issue two concurrent status updates on the same follow-up (e.g. leader and pastor, or two tabs) against the real Supabase runtime.
expected: Decide whether last-writer-wins lost-trail behavior is acceptable; currently the second write can discard the first actor's trail entry (no row lock or optimistic concurrency guard).
result: [pending]

### 3. In a browser on /leader/care/group-demo, /pastor/care/group-demo and /pastor/hub, use keyboard-only navigation to change a follow-up status and force/simulate a failed transition; also check zh-Hant rendering and the trail well at narrow widths.
expected: Status change feedback is perceivable (focus is not lost without an announcement), a failed transition shows its inline alert only under the failed button and does not carry over after a successful sibling transition, trail/status labels are consistent in zh-Hant, and the bordered trail well wraps without overflow.
result: [pending]

## Summary

total: 3
passed: 0
issues: 0
pending: 3
skipped: 0
blocked: 0

## Gaps
