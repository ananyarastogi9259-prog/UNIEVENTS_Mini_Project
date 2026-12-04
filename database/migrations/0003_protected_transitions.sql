-- Follow-up hardening for protected identifiers and student registration changes.
-- Trigger functions run as the caller so current_user reflects the API role.

create or replace function private.guard_club_moderation()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.created_by is distinct from old.created_by then raise exception 'Club creator cannot be changed'; end if;
  if new.status is distinct from old.status
     and current_user not in ('postgres','service_role') and not private.is_admin() then
    raise exception 'Only an administrator can change club verification status';
  end if;
  if (new.reviewed_by, new.reviewed_at, new.review_reason) is distinct from (old.reviewed_by, old.reviewed_at, old.review_reason)
     and current_user not in ('postgres','service_role') and not private.is_admin() then
    raise exception 'Only an administrator can record a club review';
  end if;
  return new;
end;
$$;

create or replace function private.guard_membership_review()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.club_id is distinct from old.club_id or new.user_id is distinct from old.user_id then
    raise exception 'Club membership identity cannot be changed';
  end if;
  if new.status is distinct from old.status then
    if current_user in ('postgres','service_role') or private.is_admin() then
      null;
    elsif private.is_approved_club_member(old.club_id) and old.user_id <> (select auth.uid()) then
      null;
    else
      raise exception 'Membership requests can only be reviewed by an approved club organizer or administrator';
    end if;
  end if;
  if new.member_role is distinct from old.member_role
     and current_user not in ('postgres','service_role') and not private.is_admin() then
    if not exists (select 1 from public.club_members cm where cm.club_id=old.club_id and cm.user_id=(select auth.uid()) and cm.status='APPROVED' and cm.member_role in ('OWNER','LEAD')) then
      raise exception 'Only a club owner or lead can change club member roles';
    end if;
  end if;
  return new;
end;
$$;

create or replace function private.guard_registration_update()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.id is distinct from old.id or new.event_id is distinct from old.event_id
     or new.student_id is distinct from old.student_id or new.registered_at is distinct from old.registered_at then
    raise exception 'Registration identity cannot be changed';
  end if;
  if new.status = 'CANCELLED' and old.status <> 'CANCELLED' then new.cancelled_at = now(); end if;
  if new.status <> 'CANCELLED' then new.cancelled_at = null; end if;
  if new.status = 'WAITLISTED' and current_user not in ('postgres','service_role') then
    raise exception 'Waitlist assignment is managed by the application';
  end if;
  return new;
end;
$$;
create trigger registrations_identity_guard before update on public.registrations
for each row execute function private.guard_registration_update();

create or replace function private.enforce_registration_capacity()
returns trigger language plpgsql security definer set search_path = '' as $$
declare event_row public.events%rowtype; occupied integer;
begin
  if new.status = 'CANCELLED' then return new; end if;
  select * into event_row from public.events where id = new.event_id for update;
  if not found then raise exception 'Event not found'; end if;
  if event_row.status <> 'APPROVED' then raise exception 'Registrations require an approved event'; end if;
  if event_row.registration_deadline < now() then raise exception 'Registration deadline has passed'; end if;
  if new.status = 'WAITLISTED' then return new; end if;
  select count(*) into occupied from public.registrations
    where event_id = new.event_id and status = 'REGISTERED'
      and (tg_op = 'INSERT' or id <> new.id);
  if occupied >= event_row.capacity then raise exception 'Event capacity is full'; end if;
  return new;
end;
$$;

-- Re-registration reuses the student's unique event row and preserves duplicate protection.
drop policy registrations_update_self_cancel_or_admin on public.registrations;
create policy registrations_update_self_cancel_or_admin on public.registrations for update to authenticated
using (student_id = (select auth.uid()) or private.is_admin())
with check ((student_id = (select auth.uid()) and status in ('CANCELLED','REGISTERED')) or private.is_admin());
create or replace function private.create_club_owner_membership()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.club_members (club_id, user_id, member_role, status, reviewed_at)
  values (new.id, new.created_by, 'OWNER', 'APPROVED', now())
  on conflict (club_id, user_id) do nothing;
  return new;
end;
$$;
revoke all on function private.create_club_owner_membership() from public, anon, authenticated;
create trigger clubs_create_owner_membership after insert on public.clubs
for each row execute function private.create_club_owner_membership();
create or replace function private.guard_user_role()
returns trigger language plpgsql set search_path = '' as $$
begin
  if (new.role is distinct from old.role or new.is_active is distinct from old.is_active)
     and current_user not in ('postgres','service_role')
     and not private.is_admin() then
    raise exception 'Only a provisioned administrator can change account role or active status';
  end if;
  return new;
end;
$$;

create or replace function private.guard_event_moderation()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.created_by is distinct from old.created_by or new.club_id is distinct from old.club_id then
    raise exception 'Event creator and owning club cannot be changed';
  end if;
  if new.status is distinct from old.status then
    if current_user in ('postgres','service_role') or private.is_admin() then
      null;
    elsif private.is_approved_club_member(old.club_id)
      and old.status in ('DRAFT','REJECTED') and new.status = 'PENDING' then
      null;
    elsif private.is_approved_club_member(old.club_id)
      and old.status = 'PENDING' and new.status = 'DRAFT' then
      null;
    else
      raise exception 'Only an administrator can approve, reject, or cancel an event';
    end if;
  end if;
  if (new.reviewed_by, new.reviewed_at, new.rejection_reason) is distinct from (old.reviewed_by, old.reviewed_at, old.rejection_reason)
     and current_user not in ('postgres','service_role') and not private.is_admin() then
    raise exception 'Only an administrator can record an event review';
  end if;
  return new;
end;
$$;

create trigger users_role_guard before update of role, is_active on public.users
for each row execute function private.guard_user_role();
create trigger clubs_moderation_guard before update of created_by, status, reviewed_by, reviewed_at, review_reason on public.clubs
for each row execute function private.guard_club_moderation();
create trigger events_moderation_guard before update of created_by, club_id, status, reviewed_by, reviewed_at, rejection_reason on public.events
for each row execute function private.guard_event_moderation();
create trigger club_members_review_guard before update of club_id, user_id, status, member_role on public.club_members
for each row execute function private.guard_membership_review();
create or replace function private.prevent_capacity_below_registrations()
returns trigger language plpgsql security definer set search_path = '' as $$
declare occupied integer;
begin
  if new.capacity is distinct from old.capacity then
    select count(*) into occupied from public.registrations
      where event_id = old.id and status = 'REGISTERED';
    if new.capacity < occupied then
      raise exception 'Capacity cannot be lower than the current registered count (% registered)', occupied;
    end if;
  end if;
  return new;
end;
$$;
revoke all on function private.prevent_capacity_below_registrations() from public, anon, authenticated;
create trigger events_capacity_guard before update of capacity on public.events
for each row execute function private.prevent_capacity_below_registrations();

