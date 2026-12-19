-- Pilot church provisioning columns and lookup for onboarding.

alter table churches add column if not exists pilot_key text unique;
alter table churches add column if not exists pilot_started_at timestamptz;
alter table churches add column if not exists after_survey_at timestamptz;
alter table churches add column if not exists pilot_active boolean not null default false;

create or replace function public.pilot_church_by_key(p_pilot_key text)
returns table (id uuid, name text, locale text, invite_code text)
language sql stable security definer set search_path = public as $$
  select c.id, c.name, c.locale, c.invite_code
  from churches c
  where c.pilot_key = p_pilot_key and c.pilot_active = true
$$;

create or replace function public.join_church(code text, user_locale text default 'en')
returns uuid language plpgsql security definer set search_path = public as $$
declare cid uuid; existing profiles%rowtype;
begin
  if auth.uid() is null then raise exception 'not authenticated'; end if;
  select * into existing from profiles where user_id = auth.uid();
  if found then
    select id into cid from churches where invite_code = code;
    if cid is not null and existing.church_id = cid then return cid; end if;
    raise exception 'email already belongs to another church';
  end if;
  select id into cid from churches where invite_code = code;
  if cid is null then raise exception 'invalid invite code'; end if;
  insert into profiles (user_id, church_id, role, locale) values (auth.uid(), cid, 'leader', user_locale)
    on conflict (user_id) do nothing;
  return cid;
end $$;

grant execute on function public.pilot_church_by_key(text) to authenticated;
grant execute on function public.join_church(text, text) to authenticated;
revoke execute on function public.pilot_church_by_key(text) from public, anon;
