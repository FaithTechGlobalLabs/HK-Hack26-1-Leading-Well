-- Widen care_evidence.status to allow follow_up 'contacted'. No row backfill. Approval-gated: verify the actual constraint name with pg_constraint before applying.

alter table care_evidence
  drop constraint if exists care_evidence_status_check;

alter table care_evidence
  add constraint care_evidence_status_check
  check (status in ('open', 'contacted', 'answered', 'done', 'resolved'));
