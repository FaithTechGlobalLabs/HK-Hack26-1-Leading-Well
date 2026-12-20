-- Care hub SQL assertions. Run after `supabase db reset` on a staging project.
-- Uses service_role for setup (bypasses RLS) and authenticated/anon roles for policy checks.

begin;

-- Seed two churches, one group each and care links through the service role.
insert into churches (id, name, invite_code) values
  ('00000000-0000-0000-0000-0000000000a1', 'Care Test A', 'care-a'),
  ('00000000-0000-0000-0000-0000000000b1', 'Care Test B', 'care-b');

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-000000000011', 'leader-a@example.org'),
  ('00000000-0000-0000-0000-000000000012', 'pastor-a@example.org'),
  ('00000000-0000-0000-0000-000000000021', 'pastor-b@example.org');

insert into profiles (user_id, church_id, role, display_name) values
  ('00000000-0000-0000-0000-000000000011', '00000000-0000-0000-0000-0000000000a1', 'leader', 'Leader A'),
  ('00000000-0000-0000-0000-000000000012', '00000000-0000-0000-0000-0000000000a1', 'pastor', 'Pastor A'),
  ('00000000-0000-0000-0000-000000000021', '00000000-0000-0000-0000-0000000000b1', 'pastor', 'Pastor B');

insert into groups (id, church_id, leader_id, name) values
  ('00000000-0000-0000-0000-000000000101', '00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-000000000011', 'Group A'),
  ('00000000-0000-0000-0000-000000000102', '00000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-000000000021', 'Group B');

insert into care_links (token, church_id, group_id, active) values
  ('care-a-active', '00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-000000000101', true),
  ('care-a-inactive', '00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-000000000101', false),
  ('care-b-active', '00000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-000000000102', true);

-- insert through RPC lands with link church/group ids.
set local role service_role;
select public.submit_care_prayer('care-a-active', '{"body":"group prayer","visibility":"group","shareWithPastor":true,"consentVersion":"2026-12-pilot-1"}'::jsonb);
select public.submit_care_prayer('care-a-active', '{"body":"crisis prayer","visibility":"group","crisis":true,"consentVersion":"2026-12-pilot-1"}'::jsonb);
select public.submit_care_checkin('care-a-active', '{"answers":{"walk":2,"prayer":2,"fellowship":3,"peace":2},"note":"private note","crisis":true,"author":{"displayName":"Hidden Name","shareWithLeader":false,"shareWithPastor":false}}'::jsonb);

do $$
begin
  assert (select count(*) from care_evidence where group_id = '00000000-0000-0000-0000-000000000101') = 3,
    'RPC inserts should land on the link group';
  assert (select church_id from care_evidence where payload->>'body' = 'group prayer') = '00000000-0000-0000-0000-0000000000a1',
    'RPC inserts should carry the link church id';
  assert (select consent_version from care_evidence where payload->>'body' = 'group prayer') = '2026-12-pilot-1',
    'RPC should store the consent version';
end $$;

-- inactive token rejected.
do $$
begin
  begin
    perform public.submit_care_prayer('care-a-inactive', '{"body":"blocked"}'::jsonb);
    raise exception 'inactive token should have failed';
  exception when others then
    assert sqlerrm ilike '%invalid or inactive care link%', 'inactive token should be rejected';
  end;
  begin
    perform public.submit_care_prayer('care-unknown', '{"body":"blocked"}'::jsonb);
    raise exception 'unknown token should have failed';
  exception when others then
    assert sqlerrm ilike '%invalid or inactive care link%', 'unknown token should be rejected';
  end;
end $$;

-- crisis prayer hidden from the public board.
do $$
begin
  assert (select count(*) from public.list_group_prayers('care-a-active')) = 2,
    'public board should return only non-crisis group-visible prayers';
  assert not exists (select 1 from public.list_group_prayers('care-a-active') where payload->>'body' = 'crisis prayer'),
    'crisis prayer must be hidden from the board';
end $$;

-- Seed an unshared leader prayer; pastor must not receive it.
insert into care_evidence (
  dedupe_key, church_id, group_id, kind, occurred_at, payload, author_role, visibility, share_with_pastor
) values (
  'leader-unshared',
  '00000000-0000-0000-0000-0000000000a1',
  '00000000-0000-0000-0000-000000000101',
  'prayer',
  now(),
  '{"body":"leader private","visibility":"group","author":{"role":"leader","userId":"00000000-0000-0000-0000-000000000011","displayName":"Leader A"},"shareWithPastor":false}'::jsonb,
  'leader',
  'group',
  false
);

-- cross-church reads return zero rows for anon and for another church's pastor;
-- direct base-table reads are denied and only redacted RPCs are available.
set local role anon;
do $$
begin
  begin
    perform count(*) from care_evidence;
    raise exception 'anon should not read care_evidence';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.evidence_for_pastor('00000000-0000-0000-0000-0000000000a1');
    raise exception 'anon should not execute evidence_for_pastor';
  exception when insufficient_privilege then null;
  end;
end $$;

reset role;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000000021"}', true);
do $$
begin
  begin
    perform count(*) from care_evidence;
    raise exception 'authenticated should not read care_evidence base table';
  exception when insufficient_privilege then null;
  end;
  assert (select count(*) from public.evidence_for_pastor('00000000-0000-0000-0000-0000000000a1')) = 0,
    'pastor B must not read church A evidence via RPC';
  assert (select count(*) from public.evidence_for_pastor('00000000-0000-0000-0000-0000000000b1')) = 0,
    'church B has no evidence yet';
end $$;

-- pastor A sees own church rows but not the unshared leader prayer.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000000012"}', true);
do $$
begin
  assert (select count(*) from public.evidence_for_pastor('00000000-0000-0000-0000-0000000000a1')) > 0,
    'pastor A should see shared church evidence';
  assert not exists (
    select 1 from public.evidence_for_pastor('00000000-0000-0000-0000-0000000000a1')
    where payload->>'body' = 'leader private'
  ), 'unshared leader prayer must be hidden from the pastor';
end $$;

-- leader redacted path returns only a flag row with null note, scores and name.
select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000000011"}', true);
do $$
declare r record;
begin
  select * into r from public.evidence_for_leader('00000000-0000-0000-0000-000000000101') where kind = 'checkin' limit 1;
  assert r is not null, 'leader should see the anonymous crisis flag';
  assert (r.payload->>'note') is null, 'note must be redacted';
  assert r.payload->'author'->>'displayName' is null, 'name must be redacted';
  assert not exists (select 1 from public.evidence_for_leader('00000000-0000-0000-0000-000000000101') where payload->>'note' = 'private note'),
    'raw note must not be returned to the leader';
  assert (select count(*) from public.evidence_for_leader('00000000-0000-0000-0000-000000000102')) = 0,
    'leader A must not read group B via RPC';
end $$;

-- contacted follow-ups accepted after the widening migration; unknown statuses rejected.
reset role;
insert into care_evidence (
  dedupe_key, church_id, group_id, kind, occurred_at, payload, status, share_with_pastor
) values (
  'contacted-followup',
  '00000000-0000-0000-0000-0000000000a1',
  '00000000-0000-0000-0000-000000000101',
  'follow_up',
  now(),
  '{}'::jsonb,
  'contacted',
  true
);

do $$
begin
  assert (select count(*) from care_evidence where dedupe_key = 'contacted-followup') = 1,
    'contacted follow-ups must be accepted after the migration';
  begin
    insert into care_evidence (
      dedupe_key, church_id, group_id, kind, occurred_at, payload, status, share_with_pastor
    ) values (
      'unknown-status-followup',
      '00000000-0000-0000-0000-0000000000a1',
      '00000000-0000-0000-0000-000000000101',
      'follow_up',
      now(),
      '{}'::jsonb,
      'waiting',
      true
    );
    raise exception 'unknown follow-up status must violate the check constraint';
  exception when check_violation then null;
  end;
end $$;

rollback;
