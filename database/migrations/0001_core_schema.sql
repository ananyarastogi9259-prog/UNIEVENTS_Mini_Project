-- UniEvents database migration 0001: core schema
-- Apply in order using Supabase SQL Editor or Supabase CLI.
create extension if not exists pgcrypto;
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
grant usage on schema private to authenticated;

create type public.app_role as enum ('STUDENT','ORGANIZER','ADMIN');
create type public.club_status as enum ('PENDING','APPROVED','REJECTED','SUSPENDED');
create type public.club_member_role as enum ('OWNER','LEAD','MEMBER');
create type public.membership_status as enum ('PENDING','APPROVED','REJECTED','LEFT');
create type public.event_type as enum ('IN_PERSON','ONLINE','HYBRID');
create type public.event_status as enum ('DRAFT','PENDING','APPROVED','REJECTED','CANCELLED','COMPLETED');
create type public.registration_status as enum ('REGISTERED','WAITLISTED','CANCELLED');
create type public.attendance_status as enum ('PRESENT','ABSENT','LATE');
create type public.notification_type as enum ('REGISTRATION_CONFIRMATION','EVENT_REMINDER','DEADLINE_REMINDER','WAITLIST_UPDATE','EVENT_UPDATE','PERSONALIZED');
create type public.activity_type as enum ('EVENT_VIEW','EVENT_SEARCH','REGISTRATION','CANCELLATION','FAVOURITE_ADD','FAVOURITE_REMOVE','FEEDBACK_SUBMIT');

create table public.users (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  full_name text not null default '',
  role public.app_role not null default 'STUDENT',
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint users_email_lowercase check (email = lower(email))
);
create unique index users_email_lower_idx on public.users (lower(email));

create table public.student_profiles (
  user_id uuid primary key references public.users(id) on delete cascade,
  major text,
  academic_year smallint check (academic_year between 1 and 10),
  interests text[] not null default '{}',
  skills text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.clubs (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  description text not null default '',
  category_id uuid,
  logo_url text,
  status public.club_status not null default 'PENDING',
  created_by uuid not null references public.users(id) on delete restrict,
  reviewed_by uuid references public.users(id) on delete set null,
  review_reason text,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint clubs_name_nonempty check (length(trim(name)) > 0)
);

create table public.club_members (
  club_id uuid not null references public.clubs(id) on delete cascade,
  user_id uuid not null references public.users(id) on delete cascade,
  member_role public.club_member_role not null default 'MEMBER',
  status public.membership_status not null default 'PENDING',
  requested_at timestamptz not null default now(),
  reviewed_by uuid references public.users(id) on delete set null,
  reviewed_at timestamptz,
  primary key (club_id, user_id)
);

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  slug text not null unique,
  description text not null default '',
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  constraint categories_name_nonempty check (length(trim(name)) > 0)
);
alter table public.clubs add constraint clubs_category_fk foreign key (category_id) references public.categories(id) on delete set null;

create table public.events (
  id uuid primary key default gen_random_uuid(),
  club_id uuid not null references public.clubs(id) on delete restrict,
  category_id uuid not null references public.categories(id) on delete restrict,
  created_by uuid not null references public.users(id) on delete restrict,
  title text not null,
  description text not null,
  event_type public.event_type not null,
  venue text,
  meeting_url text,
  start_at timestamptz not null,
  end_at timestamptz not null,
  registration_deadline timestamptz not null,
  capacity integer not null,
  eligibility text not null default 'All students',
  poster_url text,
  registration_fee numeric(10,2) not null default 0,
  status public.event_status not null default 'DRAFT',
  rejection_reason text,
  reviewed_by uuid references public.users(id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint events_title_nonempty check (length(trim(title)) > 0),
  constraint events_description_nonempty check (length(trim(description)) > 0),
  constraint events_time_order check (end_at > start_at),
  constraint events_deadline_before_start check (registration_deadline <= start_at),
  constraint events_capacity_positive check (capacity > 0),
  constraint events_fee_nonnegative check (registration_fee >= 0),
  constraint events_location_by_type check (
    (event_type = 'IN_PERSON' and venue is not null and length(trim(venue)) > 0) or
    (event_type = 'ONLINE' and meeting_url is not null and length(trim(meeting_url)) > 0) or
    (event_type = 'HYBRID' and venue is not null and length(trim(venue)) > 0 and meeting_url is not null and length(trim(meeting_url)) > 0)
  )
);

create table public.event_tags (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  tag text not null,
  created_at timestamptz not null default now(),
  constraint event_tags_unique unique (event_id, tag),
  constraint event_tags_nonempty check (length(trim(tag)) > 0)
);

create table public.registrations (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  student_id uuid not null references public.users(id) on delete cascade,
  status public.registration_status not null default 'REGISTERED',
  registered_at timestamptz not null default now(),
  cancelled_at timestamptz,
  updated_at timestamptz not null default now(),
  constraint registrations_one_per_student_event unique (event_id, student_id),
  constraint registrations_cancel_time check ((status = 'CANCELLED') = (cancelled_at is not null))
);

create table public.favourites (
  student_id uuid not null references public.users(id) on delete cascade,
  event_id uuid not null references public.events(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (student_id, event_id)
);

create table public.attendance (
  registration_id uuid primary key references public.registrations(id) on delete cascade,
  status public.attendance_status not null,
  marked_by uuid not null references public.users(id) on delete restrict,
  marked_at timestamptz not null default now()
);

create table public.feedback (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  student_id uuid not null references public.users(id) on delete cascade,
  rating smallint not null check (rating between 1 and 5),
  comment text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint feedback_one_per_student_event unique (event_id, student_id)
);

create table public.notification_preferences (
  user_id uuid primary key references public.users(id) on delete cascade,
  registration_confirmations boolean not null default true,
  event_reminders boolean not null default true,
  deadline_reminders boolean not null default true,
  waitlist_updates boolean not null default true,
  personalized boolean not null default true,
  updated_at timestamptz not null default now()
);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  event_id uuid references public.events(id) on delete set null,
  type public.notification_type not null,
  title text not null,
  body text not null,
  scheduled_for timestamptz,
  sent_at timestamptz,
  read_at timestamptz,
  created_at timestamptz not null default now(),
  constraint notifications_title_nonempty check (length(trim(title)) > 0)
);

create table public.student_activity (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.users(id) on delete cascade,
  event_id uuid references public.events(id) on delete set null,
  activity public.activity_type not null,
  query_text text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table public.admin_audit_logs (
  id bigint generated always as identity primary key,
  actor_id uuid references public.users(id) on delete set null,
  action text not null,
  entity_type text not null,
  entity_id uuid,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  constraint audit_action_nonempty check (length(trim(action)) > 0)
);

-- Profile synchronization: auth metadata can set a display name, never an app role.
create or replace function private.sync_auth_user_profile()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.users (id, email, full_name)
  values (new.id, lower(coalesce(new.email, '')), coalesce(new.raw_user_meta_data ->> 'full_name', ''))
  on conflict (id) do update set
    email = lower(coalesce(new.email, public.users.email)),
    full_name = coalesce(new.raw_user_meta_data ->> 'full_name', public.users.full_name),
    updated_at = now();
  insert into public.student_profiles (user_id) values (new.id) on conflict do nothing;
  insert into public.notification_preferences (user_id) values (new.id) on conflict do nothing;
  return new;
end;
$$;
revoke all on function private.sync_auth_user_profile() from public, anon, authenticated;
create trigger on_auth_user_created_or_updated
after insert or update of email, raw_user_meta_data on auth.users
for each row execute function private.sync_auth_user_profile();

create or replace function private.set_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin new.updated_at = now(); return new; end;
$$;
revoke all on function private.set_updated_at() from public, anon, authenticated;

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
  if occupied >= event_row.capacity then raise exception 'Event capacity is full'; end if;
  return new;
end;
$$;
revoke all on function private.enforce_registration_capacity() from public, anon, authenticated;
create trigger registrations_capacity_guard before insert or update of event_id, status on public.registrations
for each row execute function private.enforce_registration_capacity();

create trigger users_updated_at before update on public.users for each row execute function private.set_updated_at();
create trigger student_profiles_updated_at before update on public.student_profiles for each row execute function private.set_updated_at();
create trigger clubs_updated_at before update on public.clubs for each row execute function private.set_updated_at();
create trigger events_updated_at before update on public.events for each row execute function private.set_updated_at();
create trigger registrations_updated_at before update on public.registrations for each row execute function private.set_updated_at();
create trigger feedback_updated_at before update on public.feedback for each row execute function private.set_updated_at();
create trigger notification_preferences_updated_at before update on public.notification_preferences for each row execute function private.set_updated_at();

create index clubs_status_idx on public.clubs(status);
create index club_members_user_status_idx on public.club_members(user_id, status);
create index club_members_club_status_idx on public.club_members(club_id, status);
create index events_public_browse_idx on public.events(status, start_at, category_id);
create index events_club_status_start_idx on public.events(club_id, status, start_at);
create index events_created_by_idx on public.events(created_by);
create index event_tags_tag_idx on public.event_tags(lower(tag));
create index registrations_student_status_idx on public.registrations(student_id, status, registered_at desc);
create index registrations_event_status_idx on public.registrations(event_id, status, registered_at);
create index attendance_status_idx on public.attendance(status);
create index feedback_event_idx on public.feedback(event_id, created_at desc);
create index notifications_user_unread_idx on public.notifications(user_id, created_at desc) where read_at is null;
create index notifications_schedule_idx on public.notifications(scheduled_for) where sent_at is null;
create index student_activity_user_time_idx on public.student_activity(student_id, created_at desc);
create index student_activity_event_idx on public.student_activity(event_id, activity);
create index admin_audit_logs_actor_time_idx on public.admin_audit_logs(actor_id, created_at desc);
