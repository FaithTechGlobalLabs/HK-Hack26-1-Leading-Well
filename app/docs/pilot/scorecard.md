# Pilot scorecard definitions

Thresholds live in `src/lib/pilot/scorecard.ts` (`SCORECARD_THRESHOLDS`) so the screen, export and this document agree.

## Definitions

- **Crisis flag.** A check-in with `crisis=true` creates one flag at its `created_at`.
- **Support flag.** A `support_request` creates one flag at its `created_at`. Resolving it does not erase the flag outcome.
- **First logged contact.** The earliest `follow_up` created or completed after the flag, or `care_note` created after the flag, in the same group by a leader or pastor. Contact before the flag does not count.
- **48-hour rule.** Met when first contact is at or before `flag.created_at + 48 hours`. A flag with no contact stays open; it is shown as Open until 48 hours pass and then as missed.
- **Weekly leader check-in.** Monday to Sunday in the church locale (Asia/Hong_Kong). Active leaders are profiles with role `leader` in the church. Checked leaders are distinct leader check-in authors that week. Rate = checked leaders / active leaders.
- **Weekly prayer activity.** Member-authored prayers posted that week, prayers marked answered that week, total prayed taps that week, and groups with at least one member prayer or three prayed taps that week.
- **Leader before-and-after survey.** Six Likert items scored 1 to 5. Before is captured from `pilot_started_at` to `after_survey_at`; after is opened once `after_survey_at` passes. Only leaders with both phases in the same cycle enter matched pairs and mean deltas.
- **Matched survey rate.** Matched pairs / invited leaders (profiles with role `leader` in the church).

## Proposed pass thresholds

| Measure | Threshold |
|---|---|
| Flags contacted within 48 hours | 100% |
| Weekly leader check-in | 80% of active leaders or more |
| Active groups with prayer activity | 80% or more |
| Leaders with matched before and after surveys | 80% or more |

The operator may adjust thresholds for pilot review; keep this table and `SCORECARD_THRESHOLDS` in sync.
