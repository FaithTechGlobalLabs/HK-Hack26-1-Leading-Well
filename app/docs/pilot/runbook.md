# Pilot 48-hour runbook

## The rule

Every crisis check-in and every support request is a flag. A flag is met when the first logged `follow_up` (created or completed) or `care_note` in the same group, authored by a leader or pastor, happens at or before `flag.created_at + 48 hours`. Contact before the flag does not count. A follow-up or care note after the flag closes the clock. A flag with no contact stays open and counts as unmet.

## Daily check (operator and pastor)

1. Pastor opens `/pastor/scorecard`; operator signs in with the allowlisted email at `/` (magic link lands on `/ops/pilot` even without a church profile) and opens `/ops/pilot`.
2. Review the open flags list. Each row names the group and flag kind only, never a member name.
3. Contact the group's leader today. Ask the leader to log a care note or follow-up in `/leader/care/<groupId>` (or the pastor logs a care note in `/pastor/care/<groupId>`).
4. Confirm the flag row now shows first contact under 48 hours and the open list no longer shows it.
5. If a flag has no contact by 24 hours, escalate to the pastor. If it reaches 48 hours, record it as missed and review in the Monday meeting.

## Weekly Monday export

1. Operator opens `/ops/pilot`, selects the week, and downloads the CSV export.
2. Review per-church and aggregate numbers: 48-hour contact rate, leader check-in rate, prayer activity and survey matched pairs.
3. Compare with `scorecard.md` thresholds and record any missed threshold with the responsible owner.
4. Do not paste member names, prayer bodies or free text into any report.
