-- Prayer board engagement, severity triage and group journey.
-- Append-only and additive. Approval-gated: do not apply to hosted until explicitly approved.

-- ---------------------------------------------------------------------------
-- Prayer severity column and legacy backfill
-- ---------------------------------------------------------------------------

alter table care_evidence
  add column if not exists severity text
  constraint care_evidence_severity_check check (severity in ('watch', 'concern', 'crisis'));

update care_evidence
set severity = 'crisis'
where kind = 'prayer' and crisis = true and severity is null;

-- ---------------------------------------------------------------------------
-- Engagement tables: deny-default RLS, no direct client access
-- ---------------------------------------------------------------------------

create table if not exists care_prayer_reactions (
  evidence_id uuid not null references care_evidence (id) on delete cascade,
  actor_ref text not null check (length(actor_ref) between 1 and 80),
  created_at timestamptz not null default now(),
  primary key (evidence_id, actor_ref)
);
create index if not exists care_prayer_reactions_created_idx on care_prayer_reactions (created_at);

create table if not exists care_prayer_views (
  evidence_id uuid not null references care_evidence (id) on delete cascade,
  actor_ref text not null check (length(actor_ref) between 1 and 80),
  seen_at timestamptz not null default now(),
  primary key (evidence_id, actor_ref)
);

alter table care_prayer_reactions enable row level security;
alter table care_prayer_views enable row level security;
revoke all on table public.care_prayer_reactions from anon, authenticated;
revoke all on table public.care_prayer_views from anon, authenticated;

-- Backfill persisted counts into synthetic legacy reactor rows (capped) timestamped at prayer occurrence
-- so prayed_count stays equal to reaction rows and journey reaction series stay consistent.
insert into care_prayer_reactions (evidence_id, actor_ref, created_at)
select e.id, 'legacy:' || gs.n, e.occurred_at
from care_evidence e
cross join lateral generate_series(1, least(e.prayed_count, 100)) as gs(n)
where e.kind = 'prayer' and e.prayed_count > 0
on conflict do nothing;

-- ---------------------------------------------------------------------------
-- Prayer submission stores severity
-- ---------------------------------------------------------------------------

create or replace function public.submit_care_prayer(p_token text, p_payload jsonb)
returns uuid
language plpgsql security definer set search_path = public as $$
declare
  l care_links%rowtype;
  eid uuid;
  v_visibility text;
  v_crisis boolean;
  v_share_pastor boolean;
  v_severity text;
begin
  select * into l from care_links where token = p_token and active = true;
  if not found then raise exception 'invalid or inactive care link'; end if;
  v_visibility := case when p_payload->>'visibility' = 'leaders' then 'leaders' else 'group' end;
  v_severity := case when p_payload->>'severity' in ('watch', 'concern', 'crisis') then p_payload->>'severity' else null end;
  v_crisis := coalesce((p_payload->>'crisis')::boolean, false) or v_severity = 'crisis';
  if v_crisis then v_severity := 'crisis'; end if;
  v_share_pastor := coalesce((p_payload->>'shareWithPastor')::boolean, false);
  insert into care_evidence (
    dedupe_key, church_id, group_id, kind, occurred_at, source, payload,
    author_role, crisis, visibility, share_with_pastor, status, prayed_count, consent_version, severity
  ) values (
    coalesce(nullif(p_payload->>'dedupeKey', ''), 'prayer:' || gen_random_uuid()::text),
    l.church_id, l.group_id, 'prayer',
    coalesce(nullif(p_payload->>'occurredAt', '')::timestamptz, now()),
    coalesce(p_payload->'source', '{"kind":"native","channel":"prayer"}'::jsonb),
    jsonb_build_object(
      'body', left(coalesce(p_payload->>'body', ''), 4000),
      'themes', coalesce(p_payload->'themes', '{}'::jsonb),
      'author', coalesce(p_payload->'author', '{"role":"member","displayName":null}'::jsonb),
      'visibility', v_visibility,
      'shareWithPastor', v_share_pastor,
      'status', 'open',
      'answeredAt', null,
      'prayedCount', 0,
      'crisis', v_crisis,
      'severity', v_severity
    ),
    'member', v_crisis, v_visibility, v_share_pastor, 'open', 0,
    nullif(p_payload->>'consentVersion', ''),
    v_severity
  ) returning id into eid;
  return eid;
end $$;

-- ---------------------------------------------------------------------------
-- Evidence read RPCs: explicit columns in table order (severity appended last)
-- ---------------------------------------------------------------------------

create or replace function public.evidence_for_leader(p_group_id uuid)
returns setof care_evidence
language sql stable security definer set search_path = public as $$
  select
    e.id, e.dedupe_key, e.church_id, e.group_id, e.kind, e.occurred_at, e.created_at, e.source,
    case
      when e.kind = 'checkin' and e.author_role = 'member' and not e.share_with_leader
           and (e.crisis or coalesce((e.payload->>'wantsContact')::boolean, false))
      then jsonb_build_object(
        'author', jsonb_build_object('role', 'member', 'displayName', null, 'shareWithLeader', false, 'shareWithPastor', false),
        'answers', jsonb_build_object('walk', 3, 'prayer', 3, 'fellowship', 3, 'peace', 3),
        'note', null, 'themes', '{}'::jsonb, 'wantsContact', false, 'crisis', e.crisis
      )
      else e.payload
    end as payload,
    e.author_role, e.crisis, e.visibility, e.share_with_leader, e.share_with_pastor,
    e.status, e.completed_at, e.resolved_at, e.prayed_count, e.consent_version, e.severity
  from care_evidence e
  where e.group_id = p_group_id
    and exists (
      select 1 from groups g
      where g.id = p_group_id and g.leader_id = auth.uid() and g.church_id = public.my_church_id()
    )
    and not (
      e.kind = 'checkin' and e.author_role = 'member' and not e.share_with_leader
      and not (e.crisis or coalesce((e.payload->>'wantsContact')::boolean, false))
    )
    and not (
      e.kind = 'checkin' and e.author_role = 'leader'
      and coalesce(e.payload->'author'->>'userId', '') <> auth.uid()::text
    )
$$;

create or replace function public.evidence_for_pastor(p_church_id uuid)
returns setof care_evidence
language sql stable security definer set search_path = public as $$
  select
    e.id, e.dedupe_key, e.church_id, e.group_id, e.kind, e.occurred_at, e.created_at, e.source,
    case
      when e.kind = 'checkin' and not e.share_with_pastor and e.crisis
      then jsonb_build_object(
        'author', jsonb_build_object('role', e.author_role, 'displayName', null, 'shareWithLeader', false, 'shareWithPastor', false),
        'answers', jsonb_build_object('walk', 3, 'prayer', 3, 'fellowship', 3, 'peace', 3),
        'note', null, 'themes', '{}'::jsonb, 'wantsContact', false, 'crisis', e.crisis
      )
      when e.kind = 'prayer' and not e.share_with_pastor and e.crisis
      then jsonb_build_object(
        'author', jsonb_build_object('role', e.author_role, 'displayName', null),
        'body', '', 'themes', '{}'::jsonb, 'visibility', 'leaders', 'shareWithPastor', false,
        'status', coalesce(e.status, 'open'), 'answeredAt', e.payload->'answeredAt',
        'prayedCount', e.prayed_count, 'crisis', true, 'severity', coalesce(e.severity, 'crisis')
      )
      when e.kind = 'prayer' and not e.share_with_pastor and not e.crisis
           and e.severity in ('watch', 'concern')
      then jsonb_build_object(
        'author', jsonb_build_object('role', 'member', 'displayName', null),
        'body', '', 'themes', '{}'::jsonb, 'visibility', 'leaders', 'shareWithPastor', false,
        'status', coalesce(e.status, 'open'), 'answeredAt', e.payload->'answeredAt',
        'prayedCount', e.prayed_count, 'crisis', false, 'severity', e.severity, 'aggregateOnly', true
      )
      else e.payload
    end as payload,
    e.author_role, e.crisis, e.visibility, e.share_with_leader, e.share_with_pastor,
    e.status, e.completed_at, e.resolved_at, e.prayed_count, e.consent_version, e.severity
  from care_evidence e
  where e.church_id = p_church_id
    and p_church_id = public.my_church_id()
    and public.my_role() = 'pastor'
    and (
      e.kind in ('event', 'attendance', 'support_request')
      or (e.kind = 'checkin' and (e.share_with_pastor or e.crisis))
      or (e.kind = 'prayer' and (e.share_with_pastor or e.crisis))
      or (e.kind = 'prayer' and e.severity in ('watch', 'concern'))
      or (e.kind = 'care_note' and e.share_with_pastor)
      or (e.kind = 'follow_up' and e.share_with_pastor)
    )
$$;

-- ---------------------------------------------------------------------------
-- Engagement RPCs (row-locked toggles, unique views, aggregate reads only)
-- ---------------------------------------------------------------------------

create or replace function public.toggle_member_prayer_reaction(p_prayer_id uuid, p_token text, p_actor_ref text)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  l care_links%rowtype;
  e care_evidence%rowtype;
  v_reacted boolean;
  v_count int;
begin
  if p_actor_ref is null or p_actor_ref not like 'm:%' or length(p_actor_ref) > 80 then
    raise exception 'invalid actor reference';
  end if;
  select * into l from care_links where token = p_token and active = true;
  if not found then raise exception 'invalid or inactive care link'; end if;
  select * into e from care_evidence where id = p_prayer_id for update;
  if not found
     or e.kind <> 'prayer'
     or e.group_id <> l.group_id
     or e.visibility <> 'group'
     or e.crisis
     or e.severity = 'crisis' then
    raise exception 'prayer not found';
  end if;
  if exists (
    select 1 from care_prayer_reactions r where r.evidence_id = p_prayer_id and r.actor_ref = p_actor_ref
  ) then
    delete from care_prayer_reactions where evidence_id = p_prayer_id and actor_ref = p_actor_ref;
    v_count := greatest(e.prayed_count - 1, 0);
    v_reacted := false;
  else
    insert into care_prayer_reactions (evidence_id, actor_ref) values (p_prayer_id, p_actor_ref);
    v_count := e.prayed_count + 1;
    v_reacted := true;
  end if;
  update care_evidence
  set prayed_count = v_count,
      payload = jsonb_set(coalesce(payload, '{}'::jsonb), '{prayedCount}', to_jsonb(v_count), true)
  where id = p_prayer_id;
  return jsonb_build_object('ok', true, 'reacted', v_reacted, 'count', v_count);
end $$;

create or replace function public.toggle_leader_prayer_reaction(p_prayer_id uuid, p_actor_ref text)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  e care_evidence%rowtype;
  v_reacted boolean;
  v_count int;
  v_actor text := 'u:' || auth.uid()::text;
begin
  if p_actor_ref is distinct from v_actor or length(p_actor_ref) > 80 then
    raise exception 'invalid actor reference';
  end if;
  select * into e from care_evidence where id = p_prayer_id for update;
  if not found or e.kind <> 'prayer' or e.crisis or e.severity = 'crisis' then
    raise exception 'prayer not found';
  end if;
  if not exists (
    select 1 from groups g
    where g.id = e.group_id and g.leader_id = auth.uid() and g.church_id = public.my_church_id()
  ) then
    raise exception 'prayer not found';
  end if;
  if exists (
    select 1 from care_prayer_reactions r where r.evidence_id = p_prayer_id and r.actor_ref = v_actor
  ) then
    delete from care_prayer_reactions where evidence_id = p_prayer_id and actor_ref = v_actor;
    v_count := greatest(e.prayed_count - 1, 0);
    v_reacted := false;
  else
    insert into care_prayer_reactions (evidence_id, actor_ref) values (p_prayer_id, v_actor);
    v_count := e.prayed_count + 1;
    v_reacted := true;
  end if;
  update care_evidence
  set prayed_count = v_count,
      payload = jsonb_set(coalesce(payload, '{}'::jsonb), '{prayedCount}', to_jsonb(v_count), true)
  where id = p_prayer_id;
  return jsonb_build_object('ok', true, 'reacted', v_reacted, 'count', v_count);
end $$;

create or replace function public.record_member_prayer_views(p_token text, p_actor_ref text, p_prayer_ids uuid[])
returns int
language plpgsql security definer set search_path = public as $$
declare
  l care_links%rowtype;
  v_count int;
begin
  if p_actor_ref is null or p_actor_ref not like 'm:%' or length(p_actor_ref) > 80 then
    raise exception 'invalid actor reference';
  end if;
  select * into l from care_links where token = p_token and active = true;
  if not found then raise exception 'invalid or inactive care link'; end if;
  insert into care_prayer_views (evidence_id, actor_ref)
  select e.id, p_actor_ref
  from care_evidence e
  where e.id = any(coalesce(p_prayer_ids, '{}'::uuid[]))
    and e.kind = 'prayer'
    and e.group_id = l.group_id
    and e.visibility = 'group'
    and e.crisis = false
    and coalesce(e.severity, '') <> 'crisis'
  on conflict (evidence_id, actor_ref) do nothing;
  get diagnostics v_count = row_count;
  return v_count;
end $$;

create or replace function public.get_member_prayer_engagement(p_token text, p_actor_ref text)
returns table (evidence_id uuid, prayed_count int, reacted boolean, seen_count int)
language sql stable security definer set search_path = public as $$
  select
    e.id,
    e.prayed_count,
    coalesce(
      p_actor_ref is not null and exists (
        select 1 from care_prayer_reactions r
        where r.evidence_id = e.id and r.actor_ref = p_actor_ref
      ),
      false
    ) as reacted,
    (select count(*)::int from care_prayer_views v where v.evidence_id = e.id) as seen_count
  from care_links l
  join care_evidence e on e.group_id = l.group_id
  where l.token = p_token
    and l.active = true
    and e.kind = 'prayer'
    and e.visibility = 'group'
    and e.crisis = false
    and coalesce(e.severity, '') <> 'crisis'
$$;

create or replace function public.get_leader_prayer_engagement(p_group_id uuid, p_actor_ref text)
returns table (evidence_id uuid, prayed_count int, reacted boolean, seen_count int)
language sql stable security definer set search_path = public as $$
  select
    e.id,
    e.prayed_count,
    exists (
      select 1 from care_prayer_reactions r
      where r.evidence_id = e.id and r.actor_ref = 'u:' || auth.uid()::text
    ) as reacted,
    (select count(*)::int from care_prayer_views v where v.evidence_id = e.id) as seen_count
  from care_evidence e
  where e.group_id = p_group_id
    and e.kind = 'prayer'
    and p_actor_ref = 'u:' || auth.uid()::text
    and exists (
      select 1 from groups g
      where g.id = p_group_id and g.leader_id = auth.uid() and g.church_id = public.my_church_id()
    )
$$;

create or replace function public.group_reaction_events(p_group_id uuid)
returns table (group_id uuid, occurred_at timestamptz)
language sql stable security definer set search_path = public as $$
  select e.group_id, r.created_at as occurred_at
  from care_prayer_reactions r
  join care_evidence e on e.id = r.evidence_id
  where e.group_id = p_group_id
    and e.kind = 'prayer'
    and public.can_access_group(p_group_id)
  order by r.created_at asc
$$;

create or replace function public.church_reaction_events(p_church_id uuid)
returns table (group_id uuid, occurred_at timestamptz)
language sql stable security definer set search_path = public as $$
  select e.group_id, r.created_at as occurred_at
  from care_prayer_reactions r
  join care_evidence e on e.id = r.evidence_id
  where e.church_id = p_church_id
    and e.kind = 'prayer'
    and p_church_id = public.my_church_id()
    and public.my_role() = 'pastor'
  order by r.created_at asc
$$;

-- ---------------------------------------------------------------------------
-- Grants: member token RPCs service-role only; staff RPCs authenticated only
-- ---------------------------------------------------------------------------

revoke execute on function public.submit_care_prayer(text, jsonb) from public, anon, authenticated;
grant execute on function public.submit_care_prayer(text, jsonb) to service_role;

revoke execute on function public.toggle_member_prayer_reaction(uuid, text, text) from public, anon, authenticated;
grant execute on function public.toggle_member_prayer_reaction(uuid, text, text) to service_role;

revoke execute on function public.record_member_prayer_views(text, text, uuid[]) from public, anon, authenticated;
grant execute on function public.record_member_prayer_views(text, text, uuid[]) to service_role;

revoke execute on function public.get_member_prayer_engagement(text, text) from public, anon, authenticated;
grant execute on function public.get_member_prayer_engagement(text, text) to service_role;

revoke execute on function public.toggle_leader_prayer_reaction(uuid, text) from public, anon;
grant execute on function public.toggle_leader_prayer_reaction(uuid, text) to authenticated;

revoke execute on function public.get_leader_prayer_engagement(uuid, text) from public, anon;
grant execute on function public.get_leader_prayer_engagement(uuid, text) to authenticated;

revoke execute on function public.group_reaction_events(uuid) from public, anon;
grant execute on function public.group_reaction_events(uuid) to authenticated;

revoke execute on function public.church_reaction_events(uuid) from public, anon;
grant execute on function public.church_reaction_events(uuid) to authenticated;

grant execute on function public.evidence_for_leader(uuid) to authenticated;
grant execute on function public.evidence_for_pastor(uuid) to authenticated;
