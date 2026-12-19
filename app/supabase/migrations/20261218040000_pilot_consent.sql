-- Versioned in-app pilot consent for staff and anonymous members.

create table pilot_consents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users (id) on delete cascade,
  evidence_id uuid references care_evidence (id) on delete set null,
  token_hash text,
  church_id uuid not null references churches (id) on delete cascade,
  group_id uuid references groups (id) on delete set null,
  role text not null check (role in ('pastor', 'leader', 'member')),
  consent_version text not null,
  accepted_at timestamptz not null default now(),
  constraint pilot_consents_subject check (
    (role in ('pastor', 'leader') and user_id is not null)
    or (role = 'member' and (evidence_id is not null or token_hash is not null))
  )
);
alter table pilot_consents add constraint pilot_consents_staff_unique unique (user_id, consent_version);
create index pilot_consents_church_idx on pilot_consents (church_id);

alter table pilot_consents enable row level security;

create policy pilot_consents_staff_select on pilot_consents for select to authenticated
  using (user_id = auth.uid());
create policy pilot_consents_staff_insert on pilot_consents for insert to authenticated
  with check (
    user_id = auth.uid()
    and church_id = public.my_church_id()
    and role = public.my_role()
    and role in ('pastor', 'leader')
  );
create policy pilot_consents_staff_update on pilot_consents for update to authenticated
  using (user_id = auth.uid())
  with check (
    user_id = auth.uid()
    and church_id = public.my_church_id()
    and role = public.my_role()
    and role in ('pastor', 'leader')
  );

create or replace function public.pilot_consent_accepted(p_church_id uuid, p_role text, p_version text)
returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from pilot_consents
    where user_id = auth.uid()
      and church_id = p_church_id
      and role = p_role
      and consent_version = p_version
  )
$$;

create or replace function public.record_member_pilot_consent()
returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.consent_version is not null and new.author_role = 'member' and new.kind in ('checkin', 'prayer') then
    insert into pilot_consents (evidence_id, church_id, group_id, role, consent_version, accepted_at)
    values (new.id, new.church_id, new.group_id, 'member', new.consent_version, new.created_at);
  end if;
  return new;
end $$;

drop trigger if exists care_evidence_member_consent on care_evidence;
create trigger care_evidence_member_consent after insert on care_evidence
  for each row execute function public.record_member_pilot_consent();

grant execute on function public.pilot_consent_accepted(uuid, text, text) to authenticated;
