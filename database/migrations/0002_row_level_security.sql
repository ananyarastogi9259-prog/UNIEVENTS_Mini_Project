-- UniEvents database migration 0002: row-level security and access helpers
create or replace function private.current_role()
returns public.app_role language sql stable security definer set search_path = '' as $$
  select role from public.users where id = (select auth.uid()) and is_active = true
$$;
create or replace function private.is_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce(private.current_role() = 'ADMIN', false)
$$;
create or replace function private.is_approved_club_member(target_club uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.club_members cm join public.clubs c on c.id = cm.club_id
    where cm.club_id = target_club and cm.user_id = (select auth.uid())
      and cm.status = 'APPROVED' and c.status = 'APPROVED'
      and private.current_role() = 'ORGANIZER')
$$;
revoke all on function private.current_role() from public, anon;
revoke all on function private.is_admin() from public, anon;
revoke all on function private.is_approved_club_member(uuid) from public, anon;
grant execute on function private.current_role(), private.is_admin(), private.is_approved_club_member(uuid) to authenticated;

do $$ declare t text; begin
  foreach t in array array['users','student_profiles','clubs','club_members','categories','events','event_tags','registrations','favourites','attendance','feedback','notification_preferences','notifications','student_activity','admin_audit_logs'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('alter table public.%I force row level security', t);
  end loop;
end $$;

-- Remove default table grants before granting narrowly scoped access.
do $$ declare t text; begin
  foreach t in array array['users','student_profiles','clubs','club_members','categories','events','event_tags','registrations','favourites','attendance','feedback','notification_preferences','notifications','student_activity','admin_audit_logs'] loop
    execute format('revoke all on public.%I from anon, authenticated', t);
  end loop;
end $$;
-- Supabase's default grants must not permit role escalation through the profile row.
revoke all on public.users from anon, authenticated;
grant select on public.users to authenticated;
grant update (full_name) on public.users to authenticated;
grant select, update on public.student_profiles to authenticated;
grant select on public.clubs, public.club_members, public.events, public.event_tags, public.categories to authenticated;
grant insert, update, delete on public.clubs, public.club_members, public.events, public.event_tags to authenticated;
grant select, insert, update, delete on public.registrations, public.favourites, public.attendance, public.feedback, public.notification_preferences, public.notifications, public.student_activity to authenticated;
grant select on public.admin_audit_logs to authenticated;

create policy users_read_self_or_admin on public.users for select to authenticated using (id = (select auth.uid()) or private.is_admin());
create policy users_update_self_profile on public.users for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));
create policy users_admin_all on public.users for all to authenticated using (private.is_admin()) with check (private.is_admin());

create policy student_profiles_read_self_admin on public.student_profiles for select to authenticated using (user_id = (select auth.uid()) or private.is_admin());
create policy student_profiles_update_self on public.student_profiles for update to authenticated using (user_id = (select auth.uid()) and private.current_role() = 'STUDENT') with check (user_id = (select auth.uid()) and private.current_role() = 'STUDENT');
create policy student_profiles_admin_all on public.student_profiles for all to authenticated using (private.is_admin()) with check (private.is_admin());

create policy categories_read_active on public.categories for select to authenticated using (is_active or private.is_admin());
create policy categories_admin_all on public.categories for all to authenticated using (private.is_admin()) with check (private.is_admin());

create policy clubs_read_approved_or_related on public.clubs for select to authenticated using (status = 'APPROVED' or created_by = (select auth.uid()) or private.is_approved_club_member(id) or private.is_admin());
create policy clubs_create_organizer on public.clubs for insert to authenticated with check (created_by = (select auth.uid()) and private.current_role() = 'ORGANIZER' and status = 'PENDING');
create policy clubs_update_members_or_admin on public.clubs for update to authenticated using (private.is_approved_club_member(id) or private.is_admin()) with check (private.is_approved_club_member(id) or private.is_admin());
create policy clubs_admin_delete on public.clubs for delete to authenticated using (private.is_admin());

create policy club_members_read_related on public.club_members for select to authenticated using (user_id = (select auth.uid()) or private.is_approved_club_member(club_id) or private.is_admin());
create policy club_members_request_self on public.club_members for insert to authenticated with check (user_id = (select auth.uid()) and private.current_role() = 'ORGANIZER' and status = 'PENDING' and member_role = 'MEMBER');
create policy club_members_manage_by_members_or_admin on public.club_members for update to authenticated using (private.is_approved_club_member(club_id) or private.is_admin()) with check (private.is_approved_club_member(club_id) or private.is_admin());
create policy club_members_delete_self_or_admin on public.club_members for delete to authenticated using (user_id = (select auth.uid()) or private.is_admin());

create policy events_read_approved_or_related on public.events for select to authenticated using (status = 'APPROVED' or created_by = (select auth.uid()) or private.is_approved_club_member(club_id) or private.is_admin());
create policy events_create_by_approved_member on public.events for insert to authenticated with check (created_by = (select auth.uid()) and private.current_role() = 'ORGANIZER' and private.is_approved_club_member(club_id) and status in ('DRAFT','PENDING'));
create policy events_update_by_member_or_admin on public.events for update to authenticated using (private.is_approved_club_member(club_id) or private.is_admin()) with check (private.is_approved_club_member(club_id) or private.is_admin());
create policy events_delete_admin on public.events for delete to authenticated using (private.is_admin());

create policy tags_read_with_event on public.event_tags for select to authenticated using (exists (select 1 from public.events e where e.id = event_id and (e.status = 'APPROVED' or e.created_by = (select auth.uid()) or private.is_approved_club_member(e.club_id) or private.is_admin())));
create policy tags_manage_by_event_club on public.event_tags for all to authenticated using (exists (select 1 from public.events e where e.id = event_id and (private.is_approved_club_member(e.club_id) or private.is_admin()))) with check (exists (select 1 from public.events e where e.id = event_id and (private.is_approved_club_member(e.club_id) or private.is_admin())));

create policy registrations_read_owner_or_event_club on public.registrations for select to authenticated using (student_id = (select auth.uid()) or exists (select 1 from public.events e where e.id = event_id and private.is_approved_club_member(e.club_id)) or private.is_admin());
create policy registrations_insert_self on public.registrations for insert to authenticated with check (student_id = (select auth.uid()) and private.current_role() = 'STUDENT' and status = 'REGISTERED');
create policy registrations_update_self_cancel_or_admin on public.registrations for update to authenticated using (student_id = (select auth.uid()) or private.is_admin()) with check ((student_id = (select auth.uid()) and status = 'CANCELLED') or private.is_admin());
create policy registrations_delete_admin on public.registrations for delete to authenticated using (private.is_admin());

create policy favourites_owner_or_admin on public.favourites for all to authenticated using (student_id = (select auth.uid()) or private.is_admin()) with check (student_id = (select auth.uid()) and private.current_role() = 'STUDENT' or private.is_admin());
create policy attendance_read_student_club_admin on public.attendance for select to authenticated using (exists (select 1 from public.registrations r join public.events e on e.id = r.event_id where r.id = registration_id and (r.student_id = (select auth.uid()) or private.is_approved_club_member(e.club_id))) or private.is_admin());
create policy attendance_manage_by_club_admin on public.attendance for all to authenticated using (exists (select 1 from public.registrations r join public.events e on e.id = r.event_id where r.id = registration_id and private.is_approved_club_member(e.club_id)) or private.is_admin()) with check (marked_by = (select auth.uid()) and (exists (select 1 from public.registrations r join public.events e on e.id = r.event_id where r.id = registration_id and private.is_approved_club_member(e.club_id)) or private.is_admin()));

create policy feedback_read_owner_club_admin on public.feedback for select to authenticated using (student_id = (select auth.uid()) or exists (select 1 from public.events e where e.id = event_id and private.is_approved_club_member(e.club_id)) or private.is_admin());
create policy feedback_insert_own on public.feedback for insert to authenticated with check (student_id = (select auth.uid()) and private.current_role() = 'STUDENT' and exists (select 1 from public.events e join public.registrations r on r.event_id=e.id and r.student_id=(select auth.uid()) where e.id=event_id and e.status='COMPLETED' and r.status='REGISTERED'));
create policy feedback_update_own on public.feedback for update to authenticated using (student_id = (select auth.uid())) with check (student_id = (select auth.uid()));
create policy feedback_admin_all on public.feedback for all to authenticated using (private.is_admin()) with check (private.is_admin());

create policy preferences_self_admin on public.notification_preferences for all to authenticated using (user_id = (select auth.uid()) or private.is_admin()) with check (user_id = (select auth.uid()) or private.is_admin());
create policy notifications_owner_admin on public.notifications for select to authenticated using (user_id = (select auth.uid()) or private.is_admin());
create policy notifications_mark_read_self on public.notifications for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy notifications_admin_insert on public.notifications for insert to authenticated with check (private.is_admin());
create policy activity_owner_admin on public.student_activity for select to authenticated using (student_id = (select auth.uid()) or private.is_admin());
create policy activity_insert_self on public.student_activity for insert to authenticated with check (student_id = (select auth.uid()) and private.current_role() = 'STUDENT');
create policy activity_admin_manage on public.student_activity for all to authenticated using (private.is_admin()) with check (private.is_admin());
create policy audit_admin_read on public.admin_audit_logs for select to authenticated using (private.is_admin());
create policy audit_admin_insert on public.admin_audit_logs for insert to authenticated with check (private.is_admin() and actor_id = (select auth.uid()));

grant update (role, is_active) on public.users to authenticated;
grant insert, update, delete on public.categories to authenticated;

-- Public discovery is limited to approved catalog records. No private student data is exposed.
grant select on public.categories, public.clubs, public.events, public.event_tags to anon;
create policy categories_public_active on public.categories for select to anon using (is_active);
create policy clubs_public_approved on public.clubs for select to anon using (status = 'APPROVED');
create policy events_public_approved on public.events for select to anon using (status = 'APPROVED');
create policy tags_public_approved_event on public.event_tags for select to anon using (exists (select 1 from public.events e where e.id = event_id and e.status = 'APPROVED'));

