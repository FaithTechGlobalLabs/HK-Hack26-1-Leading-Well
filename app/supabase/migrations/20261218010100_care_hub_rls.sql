-- Care hub row level security and member-link RPCs.

alter table care_links enable row level security;
alter table care_evidence enable row level security;
alter table connector_runs enable row level security;

create policy care_links_select on care_links for select to authenticated
  using (public.can_access_group(group_id));

create policy care_evidence_leader_select on care_evidence for select to authenticated
  using (
    group_id is not null
    and exists (select 1 from groups g where g.id = care_evidence.group_id and g.leader_id = auth.uid())
  );

create policy care_evidence_pastor_select on care_evidence for select to authenticated
  using (church_id = public.my_church_id() and public.my_role() = 'pastor');

create policy connector_runs_select on connector_runs for select to authenticated
  using (church_id = public.my_church_id() and public.my_role() = 'pastor');

-- No authenticated insert/update/delete policies: writes go through the validated RPCs or service role.

create or replace function public.get_care_link(p_token text)
returns table (token text, group_id uuid, church_id uuid, active boolean)
language sql stable security definer set search_path = public as $$
  select l.token, l.group_id, l.church_id, l.active
  from care_links l
  where l.token = p_token and l.active = true
$$;

create or replace function public.list_group_prayers(p_token text)
returns setof care_evidence
language sql stable security definer set search_path = public as $$
  select e.*
  from care_links l
  join care_evidence e on e.group_id = l.group_id
  where l.token = p_token
    and l.active = true
    and e.kind = 'prayer'
    and e.visibility = 'group'
    and e.crisis = false
  order by e.occurred_at desc
$$;

create or replace function public.submit_care_prayer(p_token text, p_payload jsonb)
returns uuid
language plpgsql security definer set search_path = public as $$
declare
  l care_links%rowtype;
  eid uuid;
  v_visibility text;
  v_crisis boolean;
  v_share_pastor boolean;
begin
  select * into l from care_links where token = p_token and active = true;
  if not found then raise exception 'invalid or inactive care link'; end if;
  v_visibility := case when p_payload->>'visibility' = 'leaders' then 'leaders' else 'group' end;
  v_crisis := coalesce((p_payload->>'crisis')::boolean, false);
  v_share_pastor := coalesce((p_payload->>'shareWithPastor')::boolean, false);
  insert into care_evidence (
    dedupe_key, church_id, group_id, kind, occurred_at, source, payload,
    author_role, crisis, visibility, share_with_pastor, status, prayed_count, consent_version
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
      'crisis', v_crisis
    ),
    'member', v_crisis, v_visibility, v_share_pastor, 'open', 0,
    nullif(p_payload->>'consentVersion', '')
  ) returning id into eid;
  return eid;
end $$;

create or replace function public.submit_care_checkin(p_token text, p_payload jsonb)
returns uuid
language plpgsql security definer set search_path = public as $$
declare
  l care_links%rowtype;
  eid uuid;
  v_crisis boolean;
  v_share_leader boolean;
  v_share_pastor boolean;
  v_author jsonb;
begin
  select * into l from care_links where token = p_token and active = true;
  if not found then raise exception 'invalid or inactive care link'; end if;
  v_crisis := coalesce((p_payload->>'crisis')::boolean, false);
  v_share_leader := coalesce((p_payload->>'shareWithLeader')::boolean, (p_payload->'author'->>'shareWithLeader')::boolean, false);
  v_share_pastor := coalesce((p_payload->>'shareWithPastor')::boolean, (p_payload->'author'->>'shareWithPastor')::boolean, false);
  v_author := jsonb_build_object(
    'role', 'member',
    'displayName', p_payload->'author'->'displayName',
    'shareWithLeader', v_share_leader,
    'shareWithPastor', v_share_pastor
  );
  insert into care_evidence (
    dedupe_key, church_id, group_id, kind, occurred_at, source, payload,
    author_role, crisis, share_with_leader, share_with_pastor, consent_version
  ) values (
    coalesce(nullif(p_payload->>'dedupeKey', ''), 'checkin:' || gen_random_uuid()::text),
    l.church_id, l.group_id, 'checkin',
    coalesce(nullif(p_payload->>'occurredAt', '')::timestamptz, now()),
    coalesce(p_payload->'source', '{"kind":"native","channel":"checkin"}'::jsonb),
    jsonb_build_object(
      'author', v_author,
      'answers', coalesce(p_payload->'answers', '{"walk":3,"prayer":3,"fellowship":3,"peace":3}'::jsonb),
      'note', nullif(p_payload->>'note', ''),
      'themes', coalesce(p_payload->'themes', '{}'::jsonb),
      'wantsContact', coalesce((p_payload->>'wantsContact')::boolean, false),
      'crisis', v_crisis
    ),
    'member', v_crisis, v_share_leader, v_share_pastor,
    nullif(p_payload->>'consentVersion', '')
  ) returning id into eid;
  return eid;
end $$;

create or replace function public.increment_prayed(p_prayer_id uuid, p_token text)
returns int
language plpgsql security definer set search_path = public as $$
declare
  v_count int;
begin
  update care_evidence e
  set prayed_count = e.prayed_count + 1,
      payload = jsonb_set(e.payload, '{prayedCount}', to_jsonb(e.prayed_count + 1), true)
  from care_links l
  where e.id = p_prayer_id
    and e.kind = 'prayer'
    and e.group_id = l.group_id
    and l.token = p_token
    and l.active = true
    and e.visibility = 'group'
    and e.crisis = false
  returning e.prayed_count into v_count;
  if v_count is null then raise exception 'prayer not found'; end if;
  return v_count;
end $$;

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
    e.status, e.completed_at, e.resolved_at, e.prayed_count, e.consent_version
  from care_evidence e
  where e.group_id = p_group_id
    and exists (select 1 from groups g where g.id = p_group_id and g.leader_id = auth.uid())
    and not (
      e.kind = 'checkin' and e.author_role = 'member' and not e.share_with_leader
      and not (e.crisis or coalesce((e.payload->>'wantsContact')::boolean, false))
    )
$$;

create or replace function public.evidence_for_pastor(p_church_id uuid)
returns setof care_evidence
language sql stable security definer set search_path = public as $$
  select
    e.id, e.dedupe_key, e.church_id, e.group_id, e.kind, e.occurred_at, e.created_at, e.source,
    case
      when e.kind = 'checkin' and e.author_role = 'member' and not e.share_with_pastor and e.crisis
      then jsonb_build_object(
        'author', jsonb_build_object('role', 'member', 'displayName', null, 'shareWithLeader', false, 'shareWithPastor', false),
        'answers', jsonb_build_object('walk', 3, 'prayer', 3, 'fellowship', 3, 'peace', 3),
        'note', null, 'themes', '{}'::jsonb, 'wantsContact', false, 'crisis', e.crisis
      )
      when e.kind = 'prayer' and e.author_role = 'member' and not e.share_with_pastor and e.crisis
      then jsonb_build_object(
        'author', jsonb_build_object('role', 'member', 'displayName', null),
        'body', '', 'themes', '{}'::jsonb, 'visibility', 'leaders', 'shareWithPastor', false,
        'status', coalesce(e.status, 'open'), 'answeredAt', e.payload->'answeredAt',
        'prayedCount', e.prayed_count, 'crisis', true
      )
      else e.payload
    end as payload,
    e.author_role, e.crisis, e.visibility, e.share_with_leader, e.share_with_pastor,
    e.status, e.completed_at, e.resolved_at, e.prayed_count, e.consent_version
  from care_evidence e
  where e.church_id = p_church_id
    and p_church_id = public.my_church_id()
    and public.my_role() = 'pastor'
    and (
      e.kind in ('event', 'attendance', 'support_request')
      or (e.kind = 'checkin' and e.author_role = 'leader')
      or (e.kind = 'checkin' and e.author_role = 'member' and (e.share_with_pastor or e.crisis))
      or (e.kind = 'prayer' and e.author_role = 'leader')
      or (e.kind = 'prayer' and e.author_role = 'member' and (e.share_with_pastor or e.crisis))
      or (e.kind = 'care_note' and e.share_with_pastor)
      or (e.kind = 'follow_up' and e.share_with_pastor)
    )
$$;

grant execute on function public.get_care_link(text) to anon, authenticated;
grant execute on function public.list_group_prayers(text) to anon, authenticated;
grant execute on function public.increment_prayed(uuid, text) to anon, authenticated;
grant execute on function public.evidence_for_leader(uuid) to authenticated;
grant execute on function public.evidence_for_pastor(uuid) to authenticated;
revoke execute on function public.submit_care_prayer(text, jsonb) from public, anon, authenticated;
revoke execute on function public.submit_care_checkin(text, jsonb) from public, anon, authenticated;
grant execute on function public.submit_care_prayer(text, jsonb) to service_role;
grant execute on function public.submit_care_checkin(text, jsonb) to service_role;
