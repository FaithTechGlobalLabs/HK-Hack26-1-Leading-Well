-- Care hub schema: member links and unified evidence rows scoped per church.

create table care_links (
  token text primary key check (length(token) between 1 and 64),
  church_id uuid not null references churches (id) on delete cascade,
  group_id uuid not null references groups (id) on delete cascade,
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create index care_links_church_idx on care_links (church_id);
create index care_links_group_idx on care_links (group_id);

create table care_evidence (
  id uuid primary key default gen_random_uuid(),
  dedupe_key text not null,
  church_id uuid not null references churches (id) on delete cascade,
  group_id uuid references groups (id) on delete cascade,
  kind text not null check (kind in ('checkin', 'prayer', 'care_note', 'support_request', 'event', 'attendance', 'follow_up')),
  occurred_at timestamptz not null,
  created_at timestamptz not null default now(),
  source jsonb not null default '{"kind":"native","channel":"checkin"}'::jsonb,
  payload jsonb not null default '{}'::jsonb,
  author_role text check (author_role in ('member', 'leader')),
  crisis boolean not null default false,
  visibility text check (visibility in ('group', 'leaders')),
  share_with_leader boolean not null default false,
  share_with_pastor boolean not null default false,
  status text check (status in ('open', 'answered', 'done', 'resolved')),
  completed_at timestamptz,
  resolved_at timestamptz,
  prayed_count int not null default 0 check (prayed_count >= 0),
  consent_version text,
  unique (church_id, dedupe_key)
);
create index care_evidence_church_idx on care_evidence (church_id);
create index care_evidence_group_idx on care_evidence (group_id);
create index care_evidence_kind_idx on care_evidence (kind);
create index care_evidence_occurred_idx on care_evidence (occurred_at desc);
create index care_evidence_status_idx on care_evidence (status);
create index care_evidence_crisis_idx on care_evidence (crisis) where crisis;

create table connector_runs (
  id uuid primary key default gen_random_uuid(),
  church_id uuid not null references churches (id) on delete cascade,
  connector_id text not null check (connector_id in ('care_notes', 'events', 'attendance', 'follow_ups', 'teaching_resources')),
  imported_by uuid not null references auth.users (id) on delete cascade,
  imported_at timestamptz not null default now(),
  inserted int not null default 0,
  skipped int not null default 0,
  errors int not null default 0
);
create index connector_runs_church_idx on connector_runs (church_id);
