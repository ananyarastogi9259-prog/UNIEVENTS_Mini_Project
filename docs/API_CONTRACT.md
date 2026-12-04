# UniEvents API Contract

Base URL: `/api/v1`. All application endpoints return `{ "success": boolean, "message": string, "data": object|null }`. Paginated list `data` contains `items` and `pagination` (`page`, `page_size`, `total_items`, `total_pages`). Errors use the same envelope. Datetimes are timezone-aware ISO 8601. Authorization uses `Authorization: Bearer <Supabase access token>`; the backend validates its signature, issuer, audience, expiry, and subject, then loads the role from `public.users`.

## Contract decisions

- Event type values are `IN_PERSON`, `ONLINE`, and `HYBRID`, matching the database migration. The supplied blueprint example used `OFFLINE`; use `IN_PERSON` in clients.
- Event, registration, role, attendance, and moderation values match the SQL enums exactly.
- User IDs, role, event owner, moderation status, and review metadata are derived or controlled by the backend. Public admin registration does not exist.
- Organizer event creation accepts `submit: false` to save DRAFT or `submit: true` to create PENDING. Rejected events can be resubmitted with `PUT ...` and `submit: true`.
- Registrations are transactionally inserted as REGISTERED when seats remain, otherwise WAITLISTED. Cancellation promotes the oldest waiter while holding the event row lock.
- Requests use ISO timestamps with an explicit timezone. PostgreSQL stores `timestamptz`.

## System and shared events

| Method | Path | Access | Purpose |
|---|---|---|---|
| GET | `/health` | Public | Liveness only; no secret or connection details |
| GET | `/health/ready` | Public | Database readiness; returns no connection details |
| GET | `/auth/me` | Any active user | Current profile and database-assigned role |
| GET | `/categories` | Public | Active event categories |
| GET | `/events` | Public | Approved future events; filters `q`, `category_id`, `event_type`, `start_from`, `start_to`; paginated |
| GET | `/events/{event_id}` | Public for approved event | Event details; owner/admin may view non-public event |
| POST | `/events/{event_id}/register` | STUDENT | Register or join waitlist |
| POST | `/student/events/{event_id}/feedback` | STUDENT | Submit one rating/comment after attendance at completed event |

## Student portal

| Method | Path | Purpose |
|---|---|---|
| POST | `/student/search` | TF-IDF/cosine search; body: `query`, `page`, `page_size` |
| GET | `/student/recommendations?limit=10` | Personalized TF-IDF recommendations with reason; safe new-user fallback |
| GET | `/student/my-events` | Current user's registrations, paginated |
| DELETE | `/student/my-events/{event_id}` | Cancel registration; may promote the next waitlisted student |
| GET | `/student/favourites` | Current user's saved approved events |
| POST | `/student/favourites/{event_id}` | Add favourite |
| DELETE | `/student/favourites/{event_id}` | Remove favourite |
| GET | `/student/profile` | Current student's profile |
| PUT | `/student/profile` | Update name, major, year, interests, skills |
| GET | `/student/preferences` | Notification preferences |
| PUT | `/student/preferences` | Replace notification preference booleans |
| GET | `/student/notifications` | Paginated notifications; optional `unread_only=true` |
| PATCH | `/student/notifications/{notification_id}/read` | Body `{ "read": true }`; mark read/unread |

## Organizer portal

All organizer routes require an active ORGANIZER account and approved membership in an approved club. Participant email and names are only returned inside that authorized club scope.

| Method | Path | Purpose |
|---|---|---|
| POST | `/organizer/clubs` | Submit club for admin verification; backend sets creator and PENDING status |
| GET | `/organizer/clubs` | List clubs where the current organizer has a membership |
| POST | `/organizer/clubs/{club_id}/join` | Request membership in an approved club |
| GET | `/organizer/clubs/{club_id}/members` | List club memberships and pending requests |
| PATCH | `/organizer/clubs/{club_id}/members/{member_id}?approved=true` | Approve/reject membership request |
| POST | `/organizer/events` | Create draft or submit event |
| GET | `/organizer/events` | Club events; optional `club_id`, `status_filter`, pagination |
| GET | `/organizer/events/{event_id}` | Authorized event detail |
| PUT | `/organizer/events/{event_id}` | Edit DRAFT/REJECTED event; optional `submit` to resubmit |
| GET | `/organizer/events/{event_id}/registrations` | Paginated participant list; optional registration status filter |
| POST | `/organizer/events/{event_id}/attendance` | Body `{ "registration_id": UUID, "status": "PRESENT|ABSENT|LATE" }` |
| GET | `/organizer/events/{event_id}/feedback` | Paginated authorized event feedback |
| GET | `/organizer/analytics` | Club-level counts and historical cluster/regression analysis; optional `club_id` |

Event create fields: `title`, `description`, `category_id`, `club_id`, `event_type`, `venue`, `meeting_url`, `start_at`, `end_at`, `registration_deadline`, `capacity`, `eligibility`, `poster_url`, `registration_fee`, `tags`, `submit`. Values such as `created_by`, `status`, `reviewed_by`, and approval metadata are never accepted from the caller.

## Admin portal

| Method | Path | Purpose |
|---|---|---|
| GET | `/admin/dashboard` | Platform and moderation counts |
| GET | `/admin/events/pending` | Paginated event review queue |
| GET | `/admin/events` | All events; optional `status_filter`, pagination |
| PATCH | `/admin/events/{event_id}/approve` | Approve a pending event |
| PATCH | `/admin/events/{event_id}/reject` | Body `{ "reason": string|null }`; reject pending event |
| GET | `/admin/clubs/pending` | Paginated club review queue |
| PATCH | `/admin/clubs/{club_id}/verify` | Body `{ "approved": boolean, "reason": string|null }` |
| GET | `/admin/users` | Search/filter users; paginated |
| PATCH | `/admin/users/{user_id}/role` | Body `{ "role": "STUDENT|ORGANIZER|ADMIN" }`; provision/change role, ADMIN only |
| GET | `/admin/categories` | List active and inactive categories |
| POST | `/admin/categories` | Create category |
| PUT | `/admin/categories/{category_id}` | Update category fields |
| DELETE | `/admin/categories/{category_id}` | Deactivate category without deleting references |
| GET | `/admin/activity` | Paginated student event/search activity, optional `user_id` |
| GET | `/admin/audit-logs` | Paginated administrative action history |
| PATCH | `/admin/users/{user_id}/status` | Body `{ "is_active": boolean }` |
| GET | `/admin/analytics` | Platform totals, attendance, feedback, categories, and status metrics |

## Security and business rules

- Every protected request requires a valid Supabase JWT and checks the active profile role from the database. User-supplied identity/role values are not used for authorization.
- The database session applies verified JWT claims transaction-locally and switches to `authenticated` or `anon`, so RLS remains active. Configure a private PostgreSQL login that can set those roles; the trusted notification worker also needs privileged access to write notifications for other recipients.
- Organizer access checks approved membership and club verification on each resource operation. Admin-only approvals are separately enforced by API checks, RLS, and database transition guards.
- Event registration checks approval, deadline, a supported academic-year eligibility expression, duplicate state, and capacity. Database constraints and row locks provide the final concurrency protection.
- Feedback requires a completed event, an active registration, and PRESENT/LATE attendance.
- Backend connections use a private PostgreSQL URL. A Supabase service-role key is not required by the API and must never be exposed to the browser.

## Notifications and model behavior

Registration confirmations and waitlist updates are stored as in-app notifications if the matching preference is enabled. Event reminders, upcoming-deadline reminders for favorited unregistered events, and interest-based personalized notices are generated by the idempotent job `python -m app.scripts.process_notifications` from `backend/` on a scheduler. The worker uses a private trusted PostgreSQL session to write to eligible recipients other than the current user. This backend does not send email or push notifications.

Search and recommendation use scikit-learn TF-IDF/cosine similarity. A new student receives an upcoming/popular fallback without confidence percentages. Performance analytics cluster historical completed events and train/evaluate Random Forest regression only when enough real records exist; held-out error metrics are shown. The model training CLI refuses to save a model below `ML_MIN_HISTORY`. No synthetic campus data or accuracy claims are included.




