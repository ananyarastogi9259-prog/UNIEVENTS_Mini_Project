# UniEvents Database

Supabase PostgreSQL schema, ordered migrations, category reference seed, and setup guide. Migration 0004 adds the RLS operations required by the backend.

## Execution order

1. `migrations/0001_core_schema.sql` creates enums, tables, constraints, indexes, auth-profile synchronization, timestamps, and event-capacity protection.
2. `migrations/0002_row_level_security.sql` enables RLS, configures least-privilege grants, and creates role/resource policies.
3. `migrations/0003_protected_transitions.sql` protects roles, moderation, membership, registration identity, and event capacity.
4. `migrations/0004_backend_policies.sql` permits capacity-validated self waitlists and preference-checked self notification writes.
5. `seeds/001_categories.sql` idempotently inserts event category reference rows; it creates no users, clubs, or events.

Apply migrations once in this order, then run the seed. Creating a club automatically creates its initial OWNER membership; the organizer can manage the club after an administrator approves it.

## Supabase setup

1. Create a Supabase project. Keep its project URL, anon key, JWT signing material, and database password private.
2. Apply all four migration files in numeric order in the Supabase SQL Editor or using the Supabase CLI. Confirm each completes before proceeding.
3. Apply `seeds/001_categories.sql`.
4. Configure allowed Supabase Auth providers and redirect URLs. New Auth users receive a STUDENT role, profile, and notification preferences. Auth metadata cannot assign an application role.
5. Provision the first ADMIN from a trusted operator session after creating the user's Supabase Auth account. For example, from the SQL Editor: `update public.users set role = 'ADMIN' where id = '<auth user UUID>';`. Never expose this operation through registration.
6. Configure FastAPI with a private project PostgreSQL URL, typically the `postgres` login. Ordinary API requests set transaction-local JWT claims and switch to `authenticated` or `anon` so RLS applies. The internal reminder worker and post-commit waitlist notice use the trusted privileged connection to write notifications for eligible other recipients.
7. Exercise policies with representative student, organizer, and administrator accounts before production.

The migrations have not been applied to a hosted Supabase database in this workspace.

## Design notes

- `public.users.id` references `auth.users.id`; passwords remain in Supabase Auth.
- Primary domain records use UUID identifiers. `admin_audit_logs.id` uses an identity bigint for append ordering.
- Timestamps use `timestamptz`; clients should submit timezone-aware ISO 8601 values.
- Registration row locking and database triggers protect capacity. Duplicate registrations and feedback are constrained by unique keys.
- Only administrators can change application roles and moderate clubs/events.
- Approved events/clubs, active categories, and their event tags are the only anonymous discovery data.
- Waitlist promotion and notification delivery are backend workflows. In-app notification rows honor the student's preferences; no email or push transport is configured.

