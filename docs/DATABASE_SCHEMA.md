# UniEvents database schema reference

This reference documents Phase 1. It is the contract for the database migrations, not evidence that the SQL has been applied to a hosted project.

## Entity relationships

- `auth.users` 1:1 `public.users`; `public.users` 1:1 `student_profiles` and `notification_preferences`.
- `users` M:N `clubs` through `club_members`.
- `clubs` 1:M `events`; `categories` 1:M `events` and optionally 1:M `clubs`.
- `events` 1:M `event_tags`; `events` 1:M `registrations`; students and events M:N through `registrations`.
- `users` and `events` M:N through `favourites`.
- `registrations` 1:0..1 `attendance`; students and events 1:0..1 `feedback`.
- `users` 1:M `notifications`, `student_activity`, and audit actor records.

## Tables

| Table | Purpose | Main integrity rules |
|---|---|---|
| `users` | Application profile and role linked to Supabase Auth | auth UUID PK, lower-case unique email, STUDENT default; role changes guarded |
| `student_profiles` | Student major, academic year, interests, skills | user PK/FK; academic year 1–10 |
| `clubs` | Organizer clubs and moderation state | unique slug; category FK; pending by default; moderation guard |
| `club_members` | Organizer membership and club-level role | composite PK; membership status; reviewed state |
| `categories` | Event categories | unique name and slug |
| `events` | Club-owned event and approval lifecycle | valid time order, registration deadline, capacity, fee, event-type venue requirements |
| `event_tags` | Search tags for events | unique event/tag pair |
| `registrations` | Student event participation and waitlist state | unique event/student; status/cancel timestamp consistency; locked capacity guard and prevents capacity being reduced below active registrations |
| `favourites` | Student saved events | composite student/event PK |
| `attendance` | Attendance for a registration | one row per registration; PRESENT/ABSENT/LATE |
| `feedback` | Student event rating/comment | unique event/student; rating 1–5 |
| `notification_preferences` | Per-user notification controls | one row per user, preference booleans |
| `notifications` | Scheduled, delivered, and read notification records | owner FK; optional event; read/sent timestamps |
| `student_activity` | Search/discovery interactions used by recommendations | owner FK; typed activity; JSON metadata |
| `admin_audit_logs` | Administrative action history | generated sequence; actor FK; JSON details |

## Enums

`app_role`: STUDENT, ORGANIZER, ADMIN.  
`club_status`: PENDING, APPROVED, REJECTED, SUSPENDED.  
`club_member_role`: OWNER, LEAD, MEMBER.  
`membership_status`: PENDING, APPROVED, REJECTED, LEFT.  
`event_type`: IN_PERSON, ONLINE, HYBRID.  
`event_status`: DRAFT, PENDING, APPROVED, REJECTED, CANCELLED, COMPLETED.  
`registration_status`: REGISTERED, WAITLISTED, CANCELLED.  
`attendance_status`: PRESENT, ABSENT, LATE.  
`notification_type`: REGISTRATION_CONFIRMATION, EVENT_REMINDER, DEADLINE_REMINDER, WAITLIST_UPDATE, EVENT_UPDATE, PERSONALIZED.  
`activity_type`: EVENT_VIEW, EVENT_SEARCH, REGISTRATION, CANCELLATION, FAVOURITE_ADD, FAVOURITE_REMOVE, FEEDBACK_SUBMIT.

## RLS and authorization summary

All application tables enable and force row-level security. Anonymous users can read only approved events and clubs, active categories, and tags attached to approved events. Authenticated users can read approved events, active categories, and approved clubs; students see their own private profile, registrations, favourites, attendance, feedback, notifications, preferences, and activity. Organizers need an APPROVED membership in an APPROVED club to manage that club's events, membership, registrations, attendance, tags, and feedback, and can read `public.users` rows only for members/requesters of their approved clubs or students registered for their approved clubs' events. Administrators have all-policy access where defined; audit rows are admin-readable and admin-insertable. Notifications are self-insertable only for eligible event types when the related registration, favourite, event state, and notification preference match; the trusted worker creates notices for other recipients. Role helper functions read `public.users`, and auth-profile synchronization ignores metadata role values.

Event writes can only originate from approved club membership; approval/rejection/cancellation and review metadata require admin privileges. Club verification and account-role changes are similarly protected by triggers. Registration insertion is student-owned and restricted to APPROVED events by a trigger; event-row locking prevents concurrent inserts from exceeding capacity. The database permits a waitlist row only while capacity is full; the backend selects waitlist placement and promotes the oldest waiter when a place opens.

The SQL Editor and privileged PostgreSQL credentials are trusted operator surfaces that bypass normal RLS. Ordinary API sessions pass the verified JWT subject and claims to PostgreSQL and assume the matching `authenticated`/`anon` role; API authorization checks remain in place as a second layer. The notification worker and post-commit waitlist notifier use a private system session for writes to other recipients.

## Team ownership

As specified in the pasted project request: Ananya Rastogi owns the Admin Portal; Shreya Dhingra owns the Student Portal, personalized recommendations, and AI Smart Event Search; Alankrita Pathak owns the Organizer Portal and AI Club and Event Performance Analyzer. These assignments do not change the shared schema ownership or migration sequence.



