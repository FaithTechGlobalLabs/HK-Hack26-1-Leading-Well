# Jira sync convention

The CGAI workflow currently exposes three statuses: To Do, In Progress and Done.

## While a PR is open

- Keep the issue in **In Progress**.
- Add the **in-review** label once the PR is open and review media is posted.
- Add a comment naming the modified files, the PR link, and the verification evidence (unit, live and perf results).
- Move the issue to **Done** only after the PR is merged.

If an operator adds a native **In Review** status to the CGAI workflow, transition all thirteen issues (CGAI-49 to CGAI-61) out of the `in-review` label queue to In Review and remove the label. Until then, In Progress plus the `in-review` label is the recorded convention.

## Issue range

CGAI-49 to CGAI-61 map to PR-01 to PR-13 of the Leading Well 3-church pilot stack.
