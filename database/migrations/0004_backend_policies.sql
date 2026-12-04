-- UniEvents database migration 0004: backend participation and notification operations
-- Required by the verified FastAPI backend; apply after 0003.
drop policy registrations_insert_self on public.registrations;
create policy registrations_insert_self on public.registrations for insert to authenticated
with check (student_id = (select auth.uid()) and private.current_role() = 'STUDENT' and status in ('REGISTERED','WAITLISTED'));

create or replace function private.enforce_registration_capacity()
returns trigger language plpgsql security definer set search_path = '' as $$
declare event_row public.events%rowtype; occupied integer;
begin
  if new.status = 'CANCELLED' then return new; end if;
  select * into event_row from public.events where id = new.event_id for update;
  if not found then raise exception 'Event not found'; end if;
  if event_row.status <> 'APPROVED' then raise exception 'Registrations require an approved event'; end if;
  if event_row.registration_deadline < now() then raise exception 'Registration deadline has passed'; end if;
  select count(*) into occupied from public.registrations
    where event_id = new.event_id and status = 'REGISTERED'
      and (tg_op = 'INSERT' or id <> new.id);
  if new.status = 'WAITLISTED' then
    if occupied < event_row.capacity then raise exception 'A seat is available; register directly instead of joining the waitlist'; end if;
    return new;
  end if;
  if occupied >= event_row.capacity then raise exception 'Event capacity is full'; end if;
  return new;
end;
$$;

create policy notifications_insert_self_by_preference on public.notifications for insert to authenticated
with check (
  user_id = (select auth.uid())
  and event_id is not null
  and type in ('REGISTRATION_CONFIRMATION','WAITLIST_UPDATE','EVENT_REMINDER','DEADLINE_REMINDER','PERSONALIZED')
  and exists (
    select 1 from public.events e
    where e.id = event_id and e.status = 'APPROVED'
      and exists (select 1 from public.notification_preferences p where p.user_id = (select auth.uid()) and
        case type
          when 'REGISTRATION_CONFIRMATION' then p.registration_confirmations and exists (select 1 from public.registrations r where r.event_id=e.id and r.student_id=(select auth.uid()) and r.status='REGISTERED')
          when 'WAITLIST_UPDATE' then p.waitlist_updates and exists (select 1 from public.registrations r where r.event_id=e.id and r.student_id=(select auth.uid()) and r.status in ('REGISTERED','WAITLISTED'))
          when 'EVENT_REMINDER' then p.event_reminders and e.start_at > now() and e.start_at <= now() + interval '24 hours' and exists (select 1 from public.registrations r where r.event_id=e.id and r.student_id=(select auth.uid()) and r.status='REGISTERED')
          when 'DEADLINE_REMINDER' then p.deadline_reminders and e.registration_deadline > now() and e.registration_deadline <= now() + interval '24 hours' and exists (select 1 from public.favourites f where f.event_id=e.id and f.student_id=(select auth.uid())) and not exists (select 1 from public.registrations r where r.event_id=e.id and r.student_id=(select auth.uid()) and r.status='REGISTERED')
          when 'PERSONALIZED' then p.personalized
          else false
        end
      )
  )
);
create or replace function private.guard_registration_update()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.id is distinct from old.id or new.event_id is distinct from old.event_id
     or new.student_id is distinct from old.student_id or new.registered_at is distinct from old.registered_at then
    raise exception 'Registration identity cannot be changed';
  end if;
  if new.status = 'CANCELLED' and old.status <> 'CANCELLED' then new.cancelled_at = now(); end if;
  if new.status <> 'CANCELLED' then new.cancelled_at = null; end if;
  return new;
end;
$$;

drop policy registrations_update_self_cancel_or_admin on public.registrations;
create policy registrations_update_self_cancel_or_admin on public.registrations for update to authenticated
using (student_id = (select auth.uid()) or private.is_admin())
with check ((student_id = (select auth.uid()) and status in ('CANCELLED','REGISTERED','WAITLISTED')) or private.is_admin());

-- Allow approved club organizers to read user name/email only for members/requesters
-- of their approved clubs or students registered for their approved clubs' events.
create or replace function private.can_organizer_read_user(target_user uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select private.current_role() = 'ORGANIZER'
    and (
      exists (
        select 1
        from public.registrations r
        join public.events e on e.id = r.event_id
        join public.club_members cm on cm.club_id = e.club_id
        join public.clubs c on c.id = cm.club_id
        where r.student_id = target_user
          and cm.user_id = (select auth.uid())
          and cm.status = 'APPROVED'
          and c.status = 'APPROVED'
      )
      or exists (
        select 1
        from public.club_members target_cm
        join public.club_members cm on cm.club_id = target_cm.club_id
        join public.clubs c on c.id = cm.club_id
        where target_cm.user_id = target_user
          and cm.user_id = (select auth.uid())
          and cm.status = 'APPROVED'
          and c.status = 'APPROVED'
      )
    )
$$;
revoke all on function private.can_organizer_read_user(uuid) from public, anon;
grant execute on function private.can_organizer_read_user(uuid) to authenticated;

create policy users_read_by_approved_organizer on public.users
for select to authenticated
using (private.can_organizer_read_user(id));

grant insert on public.admin_audit_logs to authenticated;

drop policy if exists events_read_approved_or_related on public.events;
create policy events_read_approved_or_related on public.events
for select to authenticated
using (status in ('APPROVED','COMPLETED') or created_by = (select auth.uid()) or private.is_approved_club_member(club_id) or private.is_admin());
