-- Harden write policies for the multi-church pilot.

drop policy if exists resources_write on resources;
create policy resources_write on resources for all to authenticated
  using (public.my_role() = 'pastor' and church_id = public.my_church_id())
  with check (public.my_role() = 'pastor' and church_id = public.my_church_id());

drop policy if exists resource_tags_write on resource_tags;
create policy resource_tags_write on resource_tags for all to authenticated
  using (
    public.my_role() = 'pastor'
    and exists (select 1 from resources r where r.id = resource_tags.resource_id and r.church_id = public.my_church_id())
  )
  with check (
    public.my_role() = 'pastor'
    and exists (select 1 from resources r where r.id = resource_tags.resource_id and r.church_id = public.my_church_id())
  );

drop policy if exists profiles_update_self on profiles;
create policy profiles_update_self on profiles for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid() and role = public.my_role() and church_id = public.my_church_id());
revoke update (user_id, role, church_id) on profiles from authenticated;

drop policy if exists groups_insert on groups;
create policy groups_insert on groups for insert to authenticated
  with check (
    church_id = public.my_church_id()
    and (
      (public.my_role() = 'leader' and leader_id = auth.uid())
      or (
        public.my_role() = 'pastor'
        and exists (
          select 1 from profiles p
          where p.user_id = groups.leader_id and p.church_id = public.my_church_id() and p.role = 'leader'
        )
      )
    )
  );

drop policy if exists groups_update on groups;
create policy groups_update on groups for update to authenticated
  using (public.can_access_group(id))
  with check (
    church_id = public.my_church_id()
    and (
      (public.my_role() = 'leader' and leader_id = auth.uid())
      or (
        public.my_role() = 'pastor'
        and exists (
          select 1 from profiles p
          where p.user_id = groups.leader_id and p.church_id = public.my_church_id() and p.role = 'leader'
        )
      )
    )
  );
