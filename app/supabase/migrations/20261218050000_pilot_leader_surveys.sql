-- Leader before-and-after pilot survey. One row per leader, phase and cycle.

create table pilot_leader_surveys (
  id uuid primary key default gen_random_uuid(),
  church_id uuid not null references churches (id) on delete cascade,
  group_id uuid not null references groups (id) on delete cascade,
  leader_id uuid not null references auth.users (id) on delete cascade,
  phase text not null check (phase in ('before', 'after')),
  cycle_key text not null,
  answers jsonb not null,
  comment text,
  submitted_at timestamptz not null default now(),
  unique (leader_id, phase, cycle_key)
);
create index pilot_leader_surveys_church_idx on pilot_leader_surveys (church_id);
create index pilot_leader_surveys_group_idx on pilot_leader_surveys (group_id);

alter table pilot_leader_surveys enable row level security;

create policy pilot_leader_surveys_leader_select on pilot_leader_surveys for select to authenticated
  using (leader_id = auth.uid());
create policy pilot_leader_surveys_leader_insert on pilot_leader_surveys for insert to authenticated
  with check (leader_id = auth.uid() and church_id = public.my_church_id());
create policy pilot_leader_surveys_leader_update on pilot_leader_surveys for update to authenticated
  using (leader_id = auth.uid())
  with check (leader_id = auth.uid() and church_id = public.my_church_id());

-- Pastors read aggregates only, never individual rows.
create or replace function public.pilot_leader_survey_aggregates(p_church_id uuid)
returns table (phase text, cycle_key text, item_key text, n int, mean real)
language sql stable security definer set search_path = public as $$
  select s.phase, s.cycle_key, kv.key as item_key, count(*)::int as n, avg(kv.value::numeric)::real as mean
  from pilot_leader_surveys s
  cross join lateral jsonb_each_text(s.answers) as kv(key, value)
  where s.church_id = p_church_id
    and p_church_id = public.my_church_id()
    and public.my_role() = 'pastor'
    and kv.key in ('confidence_support', 'awareness_wellbeing', 'crisis_clarity', 'church_support', 'prep_burden', 'overall_satisfaction')
  group by s.phase, s.cycle_key, kv.key
$$;

grant execute on function public.pilot_leader_survey_aggregates(uuid) to authenticated;
