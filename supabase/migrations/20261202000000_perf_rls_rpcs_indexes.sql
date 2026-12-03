-- Performance remediation:
-- 1. Set-based RLS helpers (DB Plan Phase 1) to eliminate per-row SECURITY DEFINER calls.
-- 2. Split 17 overlapping FOR ALL write policies into INSERT/UPDATE/DELETE (DB Plan Phase 2).
-- 3. Remove nested RLS in hot child/profile/people policies (DB Plan Phase 3).
-- 4. Optimize hot RPCs & views (my_org_context, effective_access_rows, capability_for,
--    people_directory, people_owner_search, my_conversations_page, my_conversation,
--    list_curated_songs, private.curation_arrangement).
-- 5. Add missing FK & hot composite/partial indexes; drop verified prefix-redundant indexes.

-- =========================================================================
-- 1. Core RLS helper functions (wrap auth.uid() + parameterless set helpers)
-- =========================================================================

create or replace function public.is_org_member(org uuid)
returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.organization_members m
     where m.organization_id = org
       and m.user_id = (select auth.uid())
       and m.status = 'active'
  );
$$;

create or replace function public.org_role_of(org uuid)
returns public.org_role
language sql stable security definer set search_path = '' as $$
  select m.role from public.organization_members m
   where m.organization_id = org
     and m.user_id = (select auth.uid())
     and m.status = 'active'
   limit 1;
$$;

create or replace function private.my_active_org_ids()
returns setof uuid
language sql stable security definer set search_path = '' as $$
  select m.organization_id
    from public.organization_members m
   where m.user_id = (select auth.uid())
     and m.status = 'active';
$$;

create or replace function private.my_owner_org_ids()
returns setof uuid
language sql stable security definer set search_path = '' as $$
  select m.organization_id
    from public.organization_members m
   where m.user_id = (select auth.uid())
     and m.status = 'active'
     and m.role = 'owner';
$$;

create or replace function private.my_accessible_plan_ids()
returns setof uuid
language sql stable security definer set search_path = '' as $$
  select p.id
    from public.plans p
    join public.organization_members m
      on m.organization_id = p.organization_id
   where m.user_id = (select auth.uid())
     and m.status = 'active';
$$;

create or replace function private.my_accessible_team_ids()
returns setof uuid
language sql stable security definer set search_path = '' as $$
  select t.id
    from public.teams t
    join public.organization_members m
      on m.organization_id = t.organization_id
   where m.user_id = (select auth.uid())
     and m.status = 'active';
$$;

create or replace function private.my_accessible_song_ids()
returns setof uuid
language sql stable security definer set search_path = '' as $$
  select s.id
    from public.songs s
    join public.organization_members m
      on m.organization_id = s.organization_id
   where m.user_id = (select auth.uid())
     and m.status = 'active';
$$;

create or replace function private.my_org_peer_user_ids()
returns setof uuid
language sql stable security definer set search_path = '' as $$
  -- Preserves members_hide_platform_access: platform support accounts
  -- (platform_access_expires_at is not null) are hidden from ordinary peers.
  select distinct them.user_id
    from public.organization_members me
    join public.organization_members them
      on them.organization_id = me.organization_id
   where me.user_id = (select auth.uid())
     and me.status = 'active'
     and (them.platform_access_expires_at is null or them.user_id = (select auth.uid()));
$$;

create or replace function private.my_blocked_user_ids()
returns uuid[]
language sql stable security definer set search_path = '' as $$
  select coalesce(array_agg(b.blocked_id), '{}'::uuid[])
    from public.user_blocks b
   where b.blocker_id = (select auth.uid());
$$;

create or replace function private.my_visible_assignment_ids()
returns setof uuid
language sql stable security definer set search_path = '' as $$
  -- Exact same visibility semantics as assignments_select, evaluated once
  -- without nested RLS re-planning on child tables (assignment_time_responses,
  -- assignment_attendance_times).
  with uid as (select (select auth.uid()) as id),
  my_people as materialized (
    select p.id from public.people p, uid where p.profile_id = uid.id
  ),
  released_all as materialized (
    select t.id from private.my_released_assignment_plan_ids(true) as t(id)
  ),
  released_scoped as materialized (
    select t.id from private.my_released_assignment_plan_ids(false) as t(id)
  ),
  related_teams as materialized (
    select t.id from private.my_assignment_related_team_ids() as t(id)
  ),
  sched_plans as materialized (
    select t.id from private.my_assignment_scheduling_ids(true) as t(id)
  ),
  sched_teams as materialized (
    select t.id from private.my_assignment_scheduling_ids(false) as t(id)
  )
  select a.id
    from public.assignments a
   where (a.visibility = 'released' and (
           a.person_id in (select id from my_people)
           or a.plan_id in (select id from released_all)
           or (a.plan_id in (select id from released_scoped)
               and (a.user_id = (select id from uid) or a.team_id in (select id from related_teams)))
         ))
      or (
           (a.plan_id in (select id from sched_plans) or a.team_id in (select id from sched_teams))
           and exists (
             select 1 from public.plans p
             join public.teams t on t.id = a.team_id
             where p.id = a.plan_id and p.organization_id = t.organization_id
           )
         );
$$;

revoke all on function
  private.my_active_org_ids(),
  private.my_owner_org_ids(),
  private.my_accessible_plan_ids(),
  private.my_accessible_team_ids(),
  private.my_accessible_song_ids(),
  private.my_org_peer_user_ids(),
  private.my_blocked_user_ids(),
  private.my_visible_assignment_ids()
from public, anon, service_role;

grant execute on function
  private.my_active_org_ids(),
  private.my_owner_org_ids(),
  private.my_accessible_plan_ids(),
  private.my_accessible_team_ids(),
  private.my_accessible_song_ids(),
  private.my_org_peer_user_ids(),
  private.my_blocked_user_ids(),
  private.my_visible_assignment_ids()
to authenticated;

-- =========================================================================
-- 2. Rewrite hot SELECT policies to set-based InitPlans + TO authenticated
-- =========================================================================

-- Core org-scoped tables
drop policy if exists org_select on public.organizations;
create policy org_select on public.organizations
  for select to authenticated
  using (id in (select private.my_active_org_ids()));

drop policy if exists members_select on public.organization_members;
create policy members_select on public.organization_members
  for select to authenticated
  using (user_id = (select auth.uid()) or organization_id in (select private.my_active_org_ids()));

drop policy if exists profiles_select on public.profiles;
create policy profiles_select on public.profiles
  for select to authenticated
  using (id = (select auth.uid()) or id in (select private.my_org_peer_user_ids()));

drop policy if exists profiles_update_self on public.profiles;
create policy profiles_update_self on public.profiles
  for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

drop policy if exists service_types_select on public.service_types;
create policy service_types_select on public.service_types
  for select to authenticated
  using (organization_id in (select private.my_active_org_ids()));

drop policy if exists teams_select on public.teams;
create policy teams_select on public.teams
  for select to authenticated
  using (organization_id in (select private.my_active_org_ids()));

drop policy if exists team_positions_select on public.team_positions;
create policy team_positions_select on public.team_positions
  for select to authenticated
  using (team_id in (select private.my_accessible_team_ids()));

drop policy if exists team_memberships_select on public.team_memberships;
create policy team_memberships_select on public.team_memberships
  for select to authenticated
  using (team_id in (select private.my_accessible_team_ids()));

drop policy if exists plans_select on public.plans;
create policy plans_select on public.plans
  for select to authenticated
  using (organization_id in (select private.my_active_org_ids()));

drop policy if exists plan_times_select on public.plan_times;
create policy plan_times_select on public.plan_times
  for select to authenticated
  using (plan_id in (select private.my_accessible_plan_ids()));

drop policy if exists plan_items_select on public.plan_items;
create policy plan_items_select on public.plan_items
  for select to authenticated
  using (plan_id in (select private.my_accessible_plan_ids()));

drop policy if exists plan_item_times_select on public.plan_item_times;
create policy plan_item_times_select on public.plan_item_times
  for select to authenticated
  using (plan_id in (select private.my_accessible_plan_ids()));

drop policy if exists plan_position_needs_select on public.plan_position_needs;
create policy plan_position_needs_select on public.plan_position_needs
  for select to authenticated
  using (plan_id in (select private.my_accessible_plan_ids()));

drop policy if exists songs_select on public.songs;
create policy songs_select on public.songs
  for select to authenticated
  using (organization_id in (select private.my_active_org_ids()));

drop policy if exists arrangements_select on public.arrangements;
create policy arrangements_select on public.arrangements
  for select to authenticated
  using (song_id in (select private.my_accessible_song_ids()));

drop policy if exists media_select on public.media;
create policy media_select on public.media
  for select to authenticated
  using (organization_id in (select private.my_active_org_ids()));

-- People (both permissive and restrictive policies resolved once via my_owner_org_ids)
drop policy if exists people_select on public.people;
create policy people_select on public.people
  for select to authenticated
  using (profile_id = (select auth.uid()) or organization_id in (select private.my_owner_org_ids()));

drop policy if exists people_owner_privacy on public.people;
create policy people_owner_privacy on public.people
  as restrictive for select to authenticated
  using (profile_id = (select auth.uid()) or organization_id in (select private.my_owner_org_ids()));

-- Notifications (set-based active org check + once-per-statement inaccessible conversations)
drop policy if exists notifications_select on public.notifications;
create policy notifications_select on public.notifications
  for select to authenticated
  using (
    user_id = (select auth.uid())
    and organization_id in (select private.my_active_org_ids())
    and (
      conversation_id is null
      or not (conversation_id = any (coalesce((select private.my_inaccessible_notification_conversations()), '{}'::uuid[])))
    )
  );

-- Assignment child tables: eliminate nested RLS into public.assignments
drop policy if exists assignment_time_responses_select on public.assignment_time_responses;
create policy assignment_time_responses_select on public.assignment_time_responses
  for select to authenticated
  using (assignment_id in (select private.my_visible_assignment_ids()));

drop policy if exists assignment_attendance_times_select on public.assignment_attendance_times;
create policy assignment_attendance_times_select on public.assignment_attendance_times
  for select to authenticated
  using (assignment_id in (select private.my_visible_assignment_ids()));

-- Blocked-user checks in discussions: once per statement via InitPlan array
drop policy if exists conversation_messages_select on public.conversation_messages;
create policy conversation_messages_select on public.conversation_messages
  for select to authenticated
  using (
    private.can_access_conversation((select auth.uid()), conversation_id)
    and not (author_id = any (coalesce((select private.my_blocked_user_ids()), '{}'::uuid[])))
  );

drop policy if exists plan_item_comments_select on public.plan_item_comments;
create policy plan_item_comments_select on public.plan_item_comments
  for select to authenticated
  using (
    private.can_read_item_thread((select auth.uid()), plan_id)
    and not (author_id = any (coalesce((select private.my_blocked_user_ids()), '{}'::uuid[])))
  );

-- Wrap bare auth.uid() in arrangement_file_links_read
drop policy if exists arrangement_file_links_read on public.arrangement_file_links;
create policy arrangement_file_links_read on public.arrangement_file_links
  for select to authenticated
  using (
    exists (
      select 1 from public.arrangements a
      join public.songs s on s.id = a.song_id
      where a.id = arrangement_file_links.arrangement_id
        and s.organization_id in (select private.my_active_org_ids())
    )
    and private.can_read_attachment((select auth.uid()), attachment_id)
  );

-- =========================================================================
-- 3. Split 17 overlapping FOR ALL write policies into INSERT/UPDATE/DELETE
-- =========================================================================

-- plan_items
drop policy if exists plan_items_write on public.plan_items;
create policy plan_items_insert on public.plan_items for insert to authenticated
  with check ((select public.can_edit_plan(plan_id)));
create policy plan_items_update on public.plan_items for update to authenticated
  using ((select public.can_edit_plan(plan_id))) with check ((select public.can_edit_plan(plan_id)));
create policy plan_items_delete on public.plan_items for delete to authenticated
  using ((select public.can_edit_plan(plan_id)));

-- plan_times
drop policy if exists plan_times_write on public.plan_times;
create policy plan_times_insert on public.plan_times for insert to authenticated
  with check ((select public.can_edit_plan(plan_id)));
create policy plan_times_update on public.plan_times for update to authenticated
  using ((select public.can_edit_plan(plan_id))) with check ((select public.can_edit_plan(plan_id)));
create policy plan_times_delete on public.plan_times for delete to authenticated
  using ((select public.can_edit_plan(plan_id)));

-- plan_position_needs
drop policy if exists plan_position_needs_write on public.plan_position_needs;
create policy plan_position_needs_insert on public.plan_position_needs for insert to authenticated
  with check (
    (select public.can_edit_plan(plan_id))
    or (select public.can_schedule_on_plan(plan_id, private.position_team(position_id)))
  );
create policy plan_position_needs_update on public.plan_position_needs for update to authenticated
  using (
    (select public.can_edit_plan(plan_id))
    or (select public.can_schedule_on_plan(plan_id, private.position_team(position_id)))
  )
  with check (
    (select public.can_edit_plan(plan_id))
    or (select public.can_schedule_on_plan(plan_id, private.position_team(position_id)))
  );
create policy plan_position_needs_delete on public.plan_position_needs for delete to authenticated
  using (
    (select public.can_edit_plan(plan_id))
    or (select public.can_schedule_on_plan(plan_id, private.position_team(position_id)))
  );

-- people
drop policy if exists people_write on public.people;
create policy people_insert on public.people for insert to authenticated
  with check ((select public.has_capability(organization_id, 'people.manage')));
create policy people_update on public.people for update to authenticated
  using ((select public.has_capability(organization_id, 'people.manage')))
  with check ((select public.has_capability(organization_id, 'people.manage')));
create policy people_delete on public.people for delete to authenticated
  using ((select public.has_capability(organization_id, 'people.manage')));

-- songs
drop policy if exists songs_write on public.songs;
create policy songs_insert on public.songs for insert to authenticated
  with check ((select public.has_capability(organization_id, 'songs.manage')));
create policy songs_update on public.songs for update to authenticated
  using ((select public.has_capability(organization_id, 'songs.manage')))
  with check ((select public.has_capability(organization_id, 'songs.manage')));
create policy songs_delete on public.songs for delete to authenticated
  using ((select public.has_capability(organization_id, 'songs.manage')));

-- arrangements
drop policy if exists arrangements_write on public.arrangements;
create policy arrangements_insert on public.arrangements for insert to authenticated
  with check ((select public.has_capability(public.org_of_song(song_id), 'songs.manage')));
create policy arrangements_update on public.arrangements for update to authenticated
  using ((select public.has_capability(public.org_of_song(song_id), 'songs.manage')))
  with check ((select public.has_capability(public.org_of_song(song_id), 'songs.manage')));
create policy arrangements_delete on public.arrangements for delete to authenticated
  using ((select public.has_capability(public.org_of_song(song_id), 'songs.manage')));

-- team_positions
drop policy if exists team_positions_write on public.team_positions;
create policy team_positions_insert on public.team_positions for insert to authenticated
  with check ((select public.can_manage_team(team_id)));
create policy team_positions_update on public.team_positions for update to authenticated
  using ((select public.can_manage_team(team_id))) with check ((select public.can_manage_team(team_id)));
create policy team_positions_delete on public.team_positions for delete to authenticated
  using ((select public.can_manage_team(team_id)));

-- songbooks
drop policy if exists songbooks_write on public.songbooks;
create policy songbooks_insert on public.songbooks for insert to authenticated
  with check ((select public.has_capability(organization_id, 'songs.manage')));
create policy songbooks_update on public.songbooks for update to authenticated
  using ((select public.has_capability(organization_id, 'songs.manage')))
  with check ((select public.has_capability(organization_id, 'songs.manage')));
create policy songbooks_delete on public.songbooks for delete to authenticated
  using ((select public.has_capability(organization_id, 'songs.manage')));

-- songbook_items
drop policy if exists songbook_items_write on public.songbook_items;
create policy songbook_items_insert on public.songbook_items for insert to authenticated
  with check ((select public.has_capability(public.org_of_songbook(songbook_id), 'songs.manage')));
create policy songbook_items_update on public.songbook_items for update to authenticated
  using ((select public.has_capability(public.org_of_songbook(songbook_id), 'songs.manage')))
  with check ((select public.has_capability(public.org_of_songbook(songbook_id), 'songs.manage')));
create policy songbook_items_delete on public.songbook_items for delete to authenticated
  using ((select public.has_capability(public.org_of_songbook(songbook_id), 'songs.manage')));

-- plan_note_teams
drop policy if exists plan_note_teams_write on public.plan_note_teams;
create policy plan_note_teams_insert on public.plan_note_teams for insert to authenticated
  with check (exists (
    select 1 from public.plan_notes n
     where n.id = plan_note_teams.note_id and private.can_edit_plan((select auth.uid()), n.plan_id)
  ));
create policy plan_note_teams_update on public.plan_note_teams for update to authenticated
  using (exists (
    select 1 from public.plan_notes n
     where n.id = plan_note_teams.note_id and private.can_edit_plan((select auth.uid()), n.plan_id)
  ))
  with check (exists (
    select 1 from public.plan_notes n
     where n.id = plan_note_teams.note_id and private.can_edit_plan((select auth.uid()), n.plan_id)
  ));
create policy plan_note_teams_delete on public.plan_note_teams for delete to authenticated
  using (exists (
    select 1 from public.plan_notes n
     where n.id = plan_note_teams.note_id and private.can_edit_plan((select auth.uid()), n.plan_id)
  ));

-- person_tags
drop policy if exists person_tags_write on public.person_tags;
create policy person_tags_insert on public.person_tags for insert to authenticated
  with check ((select public.has_capability(organization_id, 'people.manage')));
create policy person_tags_update on public.person_tags for update to authenticated
  using ((select public.has_capability(organization_id, 'people.manage')))
  with check ((select public.has_capability(organization_id, 'people.manage')));
create policy person_tags_delete on public.person_tags for delete to authenticated
  using ((select public.has_capability(organization_id, 'people.manage')));

-- person_tag_catalog
drop policy if exists person_tag_catalog_write on public.person_tag_catalog;
create policy person_tag_catalog_insert on public.person_tag_catalog for insert to authenticated
  with check ((select public.has_capability(organization_id, 'people.manage')));
create policy person_tag_catalog_update on public.person_tag_catalog for update to authenticated
  using ((select public.has_capability(organization_id, 'people.manage')))
  with check ((select public.has_capability(organization_id, 'people.manage')));
create policy person_tag_catalog_delete on public.person_tag_catalog for delete to authenticated
  using ((select public.has_capability(organization_id, 'people.manage')));

-- person_tag_groups
drop policy if exists person_tag_groups_write on public.person_tag_groups;
create policy person_tag_groups_insert on public.person_tag_groups for insert to authenticated
  with check ((select public.has_capability(organization_id, 'people.manage')));
create policy person_tag_groups_update on public.person_tag_groups for update to authenticated
  using ((select public.has_capability(organization_id, 'people.manage')))
  with check ((select public.has_capability(organization_id, 'people.manage')));
create policy person_tag_groups_delete on public.person_tag_groups for delete to authenticated
  using ((select public.has_capability(organization_id, 'people.manage')));

-- scheduling_preferences
drop policy if exists scheduling_preferences_write on public.scheduling_preferences;
create policy scheduling_preferences_insert on public.scheduling_preferences for insert to authenticated
  with check (
    private.can_manage_blockout(organization_id, person_id)
    or (select public.has_capability(organization_id, 'people.manage'))
  );
create policy scheduling_preferences_update on public.scheduling_preferences for update to authenticated
  using (
    private.can_manage_blockout(organization_id, person_id)
    or (select public.has_capability(organization_id, 'people.manage'))
  )
  with check (
    private.can_manage_blockout(organization_id, person_id)
    or (select public.has_capability(organization_id, 'people.manage'))
  );
create policy scheduling_preferences_delete on public.scheduling_preferences for delete to authenticated
  using (
    private.can_manage_blockout(organization_id, person_id)
    or (select public.has_capability(organization_id, 'people.manage'))
  );

-- service_type_teams
drop policy if exists service_type_teams_write on public.service_type_teams;
create policy service_type_teams_insert on public.service_type_teams for insert to authenticated
  with check ((select public.has_capability(organization_id, 'plans.edit', service_type_id)));
create policy service_type_teams_update on public.service_type_teams for update to authenticated
  using ((select public.has_capability(organization_id, 'plans.edit', service_type_id)))
  with check ((select public.has_capability(organization_id, 'plans.edit', service_type_id)));
create policy service_type_teams_delete on public.service_type_teams for delete to authenticated
  using ((select public.has_capability(organization_id, 'plans.edit', service_type_id)));

-- team_related_visibility
drop policy if exists team_related_visibility_write on public.team_related_visibility;
create policy team_related_visibility_insert on public.team_related_visibility for insert to authenticated
  with check ((select public.can_manage_team(related_team_id)));
create policy team_related_visibility_update on public.team_related_visibility for update to authenticated
  using ((select public.can_manage_team(related_team_id)))
  with check ((select public.can_manage_team(related_team_id)));
create policy team_related_visibility_delete on public.team_related_visibility for delete to authenticated
  using ((select public.can_manage_team(related_team_id)));

-- team_tag_rules
drop policy if exists team_tag_rules_write on public.team_tag_rules;
create policy team_tag_rules_insert on public.team_tag_rules for insert to authenticated
  with check ((select public.can_manage_team(team_id)));
create policy team_tag_rules_update on public.team_tag_rules for update to authenticated
  using ((select public.can_manage_team(team_id))) with check ((select public.can_manage_team(team_id)));
create policy team_tag_rules_delete on public.team_tag_rules for delete to authenticated
  using ((select public.can_manage_team(team_id)));

-- =========================================================================
-- 4. Optimize hot RPCs & Views
-- =========================================================================

-- 4a. Materialize CTEs in private.effective_access_rows
create or replace function private.effective_access_rows(p_user uuid, p_org uuid)
returns table (
  capability public.access_capability,
  scope_type text,
  scope_id uuid,
  source text,
  grant_id uuid
)
language sql stable security definer set search_path = '' as $$
  with member as materialized (
    select m.role, m.access_mode from public.organization_members m
     where m.organization_id = p_org and m.user_id = p_user and m.status = 'active'
  ), grants as materialized (
    select g.* from public.access_grants g join member on true
     where g.organization_id = p_org and g.user_id = p_user
       and (member.role = 'owner' or g.capability not in ('people.manage', 'people.view_private'))
  )
  select c.capability, 'organization'::text, null::uuid,
         case when member.role in ('owner', 'admin') then 'role:' || member.role::text
              else 'role:scheduler_legacy' end,
         null::uuid
    from member
   cross join unnest(enum_range(null::public.access_capability)) as c(capability)
   where (member.role in ('owner', 'admin') or (member.role = 'scheduler' and member.access_mode = 'legacy'))
     and (member.role = 'owner' or c.capability not in ('people.manage', 'people.view_private'))
  union all
  select g.capability, g.scope_type, coalesce(g.service_type_id, g.team_id, g.folder_id), 'grant', g.id
    from grants g
  union all
  select g.capability, 'service_type', fst.service_type_id, 'grant:folder', g.id
    from grants g
   cross join lateral private.folder_service_types(g.folder_id) fst
   where g.scope_type = 'folder';
$$;

-- 4b. Short-circuit owner-only people capabilities in private.capability_for
create or replace function private.capability_for(
  p_user uuid,
  p_org uuid,
  p_cap public.access_capability,
  p_service_type uuid default null,
  p_team uuid default null
)
returns boolean
language sql stable security definer set search_path = '' as $$
  select case
    when p_user is null or p_org is null then false
    when p_cap in ('people.manage', 'people.view_private') then exists (
      select 1 from public.organization_members owner_membership
       where owner_membership.organization_id = p_org
         and owner_membership.user_id = p_user
         and owner_membership.status = 'active'
         and owner_membership.role = 'owner'
    )
    else (
      exists (
        select 1 from public.organization_members m
         where m.organization_id = p_org and m.user_id = p_user and m.status = 'active'
           and (m.role in ('owner', 'admin') or (m.role = 'scheduler' and m.access_mode = 'legacy'))
      )
      or exists (
        select 1
          from public.access_grants g
          join public.organization_members m
            on m.organization_id = g.organization_id and m.user_id = g.user_id and m.status = 'active'
         where g.organization_id = p_org and g.user_id = p_user and g.capability = p_cap
           and (g.scope_type = 'organization'
                or (g.scope_type = 'service_type' and g.service_type_id = p_service_type)
                or (g.scope_type = 'team' and g.team_id = p_team)
                or (g.scope_type = 'folder' and p_service_type is not null and g.folder_id in (
                      select fp.folder_id
                        from public.service_types st
                       cross join lateral private.folder_path(st.folder_id) fp
                       where st.id = p_service_type and st.organization_id = p_org)))
      )
    )
  end;
$$;

-- 4c. Skip my_disabled_organizations() in my_org_context when p_org matched an active membership
create or replace function public.my_org_context(p_org uuid default null, p_all boolean default false)
returns jsonb
language sql stable set search_path = '' as $$
  with memberships as materialized (
    select m.organization_id, m.role, m.access_mode, m.platform_access_expires_at
      from public.organization_members m
     where m.user_id = (select auth.uid())
       and m.status = 'active'
       and (m.platform_access_expires_at is null or m.platform_access_expires_at > now())
  ), selected as (
    select coalesce(p_org, (select organization_id from memberships
                             where (select count(*) from memberships) = 1)) as id
  )
  select jsonb_build_object(
    'memberships', coalesce(
      (select jsonb_agg(to_jsonb(m) || jsonb_build_object(
        'organization', to_jsonb(o),
        'access', case when (p_all and o.id is not null) or m.organization_id = (select id from selected)
                  then coalesce(
                    (select jsonb_agg(to_jsonb(a)) from public.my_effective_access(m.organization_id) a),
                    '[]'::jsonb)
                  else '[]'::jsonb end
      ))
         from memberships m
         left join public.organizations o on p_all and o.id = m.organization_id),
      '[]'::jsonb),
    'disabled_organizations', case
      when not p_all and p_org is not null and exists (select 1 from memberships where organization_id = p_org)
        then '[]'::jsonb
      else coalesce(
        (select jsonb_agg(to_jsonb(d) order by d.organization_name) from public.my_disabled_organizations() d),
        '[]'::jsonb)
    end
  );
$$;

-- 4d. Optimize people_directory and people_owner_search views (set-based org check;
-- keep single-table FROM on people_directory so UPDATE attempts still fail with 42501
-- permission denied rather than 55000 non-updatable join view).
create or replace view public.people_directory with (security_barrier = true) as
select p.id, p.organization_id, p.profile_id, p.first_name, p.last_name,
       p.avatar_url, p.campus, p.person_type, p.created_at, p.updated_at, p.archived_at,
       (p.archived_at is null and (p.profile_id is null or exists (
         select 1 from public.organization_members m
          where m.organization_id = p.organization_id and m.user_id = p.profile_id
            and m.status = 'active'::public.member_status
       ))) as schedulable,
       p.sort_name, p.search_text,
       (p.profile_id is null or exists (
         select 1 from public.organization_members m
          where m.organization_id = p.organization_id and m.user_id = p.profile_id
            and m.status <> 'inactive'::public.member_status
       )) as listed
  from public.people p
 where p.organization_id in (select private.my_active_org_ids());

create or replace view public.people_owner_search with (security_barrier = true) as
select p.id, p.organization_id, p.profile_id, p.first_name, p.last_name,
       p.avatar_url, p.email, p.phone, p.campus, p.archived_at, p.sort_name,
       coalesce(pr.email, p.email) as contact_email,
       coalesce(pr.phone, p.phone) as contact_phone,
       (p.search_text || ' ' || private.search_fold(
         coalesce(pr.email, p.email, '') || ' ' || coalesce(pr.phone, p.phone, '')
       )) as search_text,
       (p.profile_id is null or coalesce(m.status <> 'inactive'::public.member_status, false)) as listed
  from public.people p
  left join public.profiles pr on pr.id = p.profile_id
  left join public.organization_members m
    on m.organization_id = p.organization_id and m.user_id = p.profile_id
 where p.organization_id in (select private.my_owner_org_ids());

-- 4e. Optimize my_conversation and my_conversations_page (single blocked CTE + single moderation check)
create or replace function public.my_conversation(p_organization_id uuid, p_conversation_id uuid)
returns table (
  id uuid, kind text, team_id uuid, plan_id uuid, title text, service_date timestamptz,
  last_message_at timestamptz, unread_count integer, muted boolean, can_moderate boolean, open_reports integer
)
language sql stable security definer set search_path = '' as $$
  with blocked as materialized (
    select b.blocked_id from public.user_blocks b where b.blocker_id = (select auth.uid())
  ), target as materialized (
    select c.id, c.kind, c.team_id, c.plan_id, (select auth.uid()) as user_id,
           private.can_moderate_conversation((select auth.uid()), c.id) as can_moderate
      from public.conversations c
     where c.id = p_conversation_id
       and c.organization_id = p_organization_id
       and private.can_access_conversation((select auth.uid()), c.id)
  )
  select c.id, c.kind, c.team_id, c.plan_id,
         coalesce(t.name, p.title), p.service_date,
         stats.last_message_at, stats.unread_count,
         coalesce(s.muted, false), c.can_moderate,
         case when c.can_moderate
              then (select count(*)::int from public.conversation_message_reports r
                     where r.conversation_id = c.id and r.status = 'open')
              else 0 end
    from target c
    left join public.teams t on t.id = c.team_id
    left join public.plans p on p.id = c.plan_id
    left join public.conversation_member_states s
           on s.conversation_id = c.id and s.user_id = c.user_id
   cross join lateral (
      select max(m.created_at) as last_message_at,
             count(*) filter (where m.author_id <> c.user_id
                               and m.deleted_at is null and m.hidden_at is null
                               and (s.last_read_at is null or m.created_at > s.last_read_at))::int as unread_count
        from public.conversation_messages m
       where m.conversation_id = c.id
         and m.author_id not in (select blocked_id from blocked)
    ) stats;
$$;

create or replace function public.my_conversations_page(
  p_organization_id uuid,
  p_limit integer default 50,
  p_after_last timestamptz default null,
  p_after_created timestamptz default null,
  p_after_id uuid default null
)
returns table (
  id uuid, kind text, team_id uuid, plan_id uuid, title text, service_date timestamptz,
  last_message_at timestamptz, unread_count integer, muted boolean, can_moderate boolean,
  open_reports integer, created_at timestamptz
)
language sql stable security definer set search_path = '' as $$
  with blocked as materialized (
    select b.blocked_id from public.user_blocks b where b.blocker_id = (select auth.uid())
  ), mine as (
    select c.id, c.kind, c.team_id, c.plan_id, c.created_at,
           coalesce(t.name, p.title) as title, p.service_date, s.last_read_at, s.muted
      from public.conversations c
      left join public.teams t on t.id = c.team_id
      left join public.plans p on p.id = c.plan_id
      left join public.conversation_member_states s
             on s.conversation_id = c.id and s.user_id = (select auth.uid())
     where c.organization_id = p_organization_id
       and private.can_access_conversation((select auth.uid()), c.id)
  ), keyed as (
    select m.*,
           (select max(x.created_at) from public.conversation_messages x
             where x.conversation_id = m.id
               and x.author_id not in (select blocked_id from blocked)) as last_message_at
      from mine m
  ), paged as materialized (
    select k.*
      from keyed k
     where p_after_id is null
        or (coalesce(k.last_message_at, '-infinity'::timestamptz), k.created_at, k.id)
           < (coalesce(p_after_last, '-infinity'::timestamptz), p_after_created, p_after_id)
     order by coalesce(k.last_message_at, '-infinity'::timestamptz) desc, k.created_at desc, k.id desc
     limit least(greatest(coalesce(p_limit, 50), 1), 101)
  )
  select p.id, p.kind, p.team_id, p.plan_id, p.title, p.service_date,
         p.last_message_at,
         (select count(*)::int from public.conversation_messages x
           where x.conversation_id = p.id and x.author_id <> (select auth.uid())
             and x.deleted_at is null and x.hidden_at is null
             and (p.last_read_at is null or x.created_at > p.last_read_at)
             and x.author_id not in (select blocked_id from blocked)),
         coalesce(p.muted, false),
         mod.can_moderate,
         case when mod.can_moderate
              then (select count(*)::int from public.conversation_message_reports r
                     where r.conversation_id = p.id and r.status = 'open')
              else 0 end,
         p.created_at
    from paged p
   cross join lateral (
     select private.can_moderate_conversation((select auth.uid()), p.id) as can_moderate
   ) mod
   order by coalesce(p.last_message_at, '-infinity'::timestamptz) desc, p.created_at desc, p.id desc;
$$;

-- 4f. Optimize list_curated_songs: materialize filtered CTE once (avoids double scan for total count)
create or replace function public.list_curated_songs(p_org uuid, p_query jsonb default '{}') returns jsonb
language sql stable security invoker set search_path = '' as $$
  with params as (
    select coalesce(p_query->>'archive', 'active') as archive,
      coalesce(p_query->>'sort', 'title') as sort,
      private.search_like_patterns(p_query->>'q') as patterns,
      (p_query->>'service_type_id')::uuid as service_type_id,
      (p_query->>'plan_id')::uuid as plan_id,
      (p_query->>'not_scheduled_since')::timestamptz as not_scheduled_since,
      (p_query->>'scheduled_from')::timestamptz as scheduled_from,
      (p_query->>'scheduled_to')::timestamptz as scheduled_to,
      now() - interval '12 weeks' as usage_from,
      greatest(1, coalesce((p_query->>'page')::int, 1)) as page,
      greatest(1, least(200, coalesce((p_query->>'per_page')::int, 25))) as per_page
  ), usage as (
    select i.song_id,
      max(p.service_date) as last_scheduled_at,
      max(p.service_date) filter
        (where v.service_type_id is null or p.service_type_id = v.service_type_id) as sort_last_used_at,
      count(distinct p.id) filter (where p.service_date >= v.usage_from and p.service_date < now()
        and (v.service_type_id is null or p.service_type_id = v.service_type_id)) as usage_count,
      coalesce(bool_or(p.id = v.plan_id), false) as in_plan,
      coalesce(bool_or((v.service_type_id is null or p.service_type_id = v.service_type_id)
        and (v.scheduled_from is null or p.service_date >= v.scheduled_from)
        and (v.scheduled_to is null or p.service_date < v.scheduled_to)), false) as in_window
      from public.plan_items i
      join public.plans p on p.id = i.plan_id
     cross join params v
     where p.organization_id = p_org and i.song_id is not null
     group by i.song_id
  ), filtered as materialized (
    select s.*, u.last_scheduled_at, u.sort_last_used_at, coalesce(u.usage_count, 0) as usage_count, coalesce(u.in_plan, false) as in_plan
      from public.songs s
     cross join params v
      left join usage u on u.song_id = s.id
     where s.organization_id = p_org
       and case v.archive when 'active' then s.archived_at is null
         when 'archived' then s.archived_at is not null else true end
       and s.search_text like all (v.patterns)
       and (p_query->>'theme' is null or s.themes @> array[p_query->>'theme'])
       and (p_query->>'song_type' is null or s.song_types @> array[p_query->>'song_type'])
       and (p_query->>'style' is null or s.style = p_query->>'style')
       and (p_query->>'speed' is null or s.speed = p_query->>'speed')
       and (p_query->>'author' is null or s.author ilike '%' || replace(replace(replace(p_query->>'author', '\', '\\'), '%', '\%'), '_', '\_') || '%')
       and ((p_query->>'key' is null and p_query->>'bpm_min' is null and p_query->>'bpm_max' is null)
         or ((p_query->>'key' is null or s.default_key = p_query->>'key')
           and (p_query->>'bpm_min' is null or s.default_bpm >= (p_query->>'bpm_min')::int)
           and (p_query->>'bpm_max' is null or s.default_bpm <= (p_query->>'bpm_max')::int))
         or exists (select 1 from public.arrangements a where a.song_id = s.id and a.archived_at is null
           and (p_query->>'key' is null or a.song_key = p_query->>'key')
           and (p_query->>'bpm_min' is null or a.bpm >= (p_query->>'bpm_min')::int)
           and (p_query->>'bpm_max' is null or a.bpm <= (p_query->>'bpm_max')::int)))
       and ((v.scheduled_from is null and v.scheduled_to is null) or coalesce(u.in_window, false))
       and (v.not_scheduled_since is null or u.last_scheduled_at is null or u.last_scheduled_at < v.not_scheduled_since)
  ), ordered as (
    select f.*, row_number() over (order by
      case when v.sort = 'recent' then f.updated_at end desc,
      case when v.sort = 'recently_added' then f.created_at end desc,
      case when v.sort = 'last_used' then f.sort_last_used_at end desc nulls last,
      case when v.sort = 'most_used' then f.usage_count end desc,
      case when v.sort <> 'recent' then f.title end,
      f.id) as rn
      from filtered f cross join params v
  ), page as (
    select o.* from ordered o cross join params v
     where o.rn > (v.page::bigint - 1) * v.per_page and o.rn <= v.page::bigint * v.per_page
  )
  select jsonb_build_object('page', v.page, 'per_page', v.per_page, 'total', (select count(*) from filtered),
    'data', coalesce((select jsonb_agg(
        (to_jsonb(pg) - 'rn' - 'search_text' - 'sort_last_used_at') || jsonb_build_object('arrangements', coalesce((
          select jsonb_agg(
            -- Omit bulky chord_chart text on library list pages; full chart is loaded on SongDetail/PlanDetail.
            (to_jsonb(a) || jsonb_build_object('chord_chart', null))
            order by a.is_default desc, a.name, a.id
          )
            from public.arrangements a where a.song_id = pg.id
             and (v.archive <> 'active' or a.archived_at is null)), '[]'::jsonb))
        order by pg.rn) from page pg), '[]'::jsonb))
    from params v;
$$;

-- 4g. Mark read-only curation helper STABLE (called by STABLE public.arrangement_materials)
alter function private.curation_arrangement(uuid, uuid, boolean) stable;

-- =========================================================================
-- 5. Missing Foreign-Key & Hot Composite / Partial Indexes
-- =========================================================================

-- Hot covering & composite indexes
create index if not exists organization_members_active_user_org_idx
  on public.organization_members (user_id, organization_id)
  include (role, access_mode, platform_access_expires_at)
  where status = 'active';

create index if not exists organization_members_suspended_user_idx
  on public.organization_members (user_id, organization_id)
  where status = 'suspended';

create index if not exists plans_org_service_type_date_idx
  on public.plans (organization_id, service_type_id, service_date);

create index if not exists plans_org_status_date_idx
  on public.plans (organization_id, status, service_date);

create index if not exists plan_times_plan_starts_idx
  on public.plan_times (plan_id, starts_at, id);

create index if not exists assignments_plan_visibility_status_idx
  on public.assignments (plan_id, visibility, status);

create index if not exists notifications_inbox_keyset_idx
  on public.notifications (user_id, organization_id, created_at desc, id desc);

create index if not exists conversation_messages_live_idx
  on public.conversation_messages (conversation_id, created_at desc)
  where deleted_at is null and hidden_at is null;

create index if not exists plan_items_song_plan_idx
  on public.plan_items (song_id, plan_id)
  where song_id is not null;

-- Missing FK indexes on high-traffic / cascade tables
create index if not exists team_memberships_team_person_idx
  on public.team_memberships (team_id, person_id);

create index if not exists attachment_audience_targets_attachment_idx
  on public.attachment_audience_targets (attachment_id);

create index if not exists notifications_organization_idx
  on public.notifications (organization_id);

create index if not exists assignment_request_snapshots_organization_idx
  on public.assignment_request_snapshots (organization_id);

create index if not exists assignment_request_snapshots_plan_idx
  on public.assignment_request_snapshots (plan_id);

create index if not exists assignment_time_response_history_org_idx
  on public.assignment_time_response_history (organization_id);

create index if not exists assignment_time_response_history_plan_time_idx
  on public.assignment_time_response_history (plan_time_id);

create index if not exists assignment_time_response_history_assignee_idx
  on public.assignment_time_response_history (assignee_person_id);

create index if not exists assignment_notifications_org_idx
  on public.assignment_notifications (organization_id);

create index if not exists assignment_notifications_snapshot_idx
  on public.assignment_notifications (snapshot_id);

create index if not exists conversations_team_idx
  on public.conversations (team_id);

create index if not exists conversations_plan_idx
  on public.conversations (plan_id);

create index if not exists live_runs_plan_time_idx
  on public.live_runs (plan_time_id);

create index if not exists delivery_effects_responder_person_idx
  on public.delivery_effects (responder_person_id);

create index if not exists plan_templates_organization_idx
  on public.plan_templates (organization_id);

create index if not exists team_rotations_team_idx
  on public.team_rotations (team_id);

create index if not exists conversation_message_reports_conversation_idx
  on public.conversation_message_reports (conversation_id);

create index if not exists schedule_delegations_delegate_person_idx
  on public.schedule_delegations (delegate_person_id);

create index if not exists calendar_scoped_feeds_user_idx
  on public.calendar_scoped_feeds (user_id);

-- =========================================================================
-- 6. Drop verified prefix-redundant indexes (exact leading prefixes of
--    existing non-partial B-tree / unique indexes)
-- =========================================================================

drop index if exists public.organization_members_organization_id_idx;
drop index if exists public.service_types_organization_id_idx;
drop index if exists public.teams_organization_id_idx;
drop index if exists public.songs_organization_id_idx;
drop index if exists public.people_organization_idx;
drop index if exists public.plan_position_needs_plan_idx;
drop index if exists public.device_push_tokens_user_idx;
drop index if exists public.signup_opportunities_plan_idx;
drop index if exists public.blockout_operations_actor_idx;
drop index if exists public.blockout_series_org_idx;
drop index if exists public.song_bulk_previews_created_by_idx;
drop index if exists public.structured_import_jobs_created_by_idx;
