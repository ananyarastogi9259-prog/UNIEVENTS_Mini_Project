# UniEvents FastAPI backend

## Setup

1. Create and activate a virtual environment from this directory.
2. Install `python -m pip install -r requirements.txt`.
3. Copy `.env.example` to `.env` and fill private settings. The backend loads `backend/.env` automatically for local development; keep it private and out of Git.
4. Apply database migrations from the repository root and confirm they are active in Supabase.
5. Start the API with `uvicorn app.main:app --reload --env-file .env` while the current directory is `backend/`.
6. Open `/docs` for the generated OpenAPI reference. `/health` is liveness-only; `/health/ready` checks the configured PostgreSQL connection.

Use a private Supabase PostgreSQL connection as `DATABASE_URL`, typically the project's `postgres` login. It must be allowed to `SET LOCAL ROLE authenticated` and `anon`; ordinary request sessions apply verified token claims transaction-locally so RLS works. The trusted reminder job and post-commit waitlist notifier also need the login's privileged access to write eligible notifications for other users. The backend independently checks every role and resource. `SUPABASE_SERVICE_ROLE_KEY` is not used by this design. Never place signing secrets or database credentials in frontend variables.

Modern Supabase projects use asymmetric signing keys and are verified through the project JWKS endpoint. Legacy HS256 projects may set `SUPABASE_JWT_SECRET` in the backend only. Both modes validate issuer, audience, expiry, issue time, subject, and profile active status. The user's application role is loaded from `public.users`, not user metadata.

## Verification

From `backend/`, run `pytest -q`. The test suite covers route registration, database model mapping, JWT claim validation, ML ranking/fallback, analyzer model evaluation, and request validation. It does not replace integration checks with a real Supabase project or role-specific accounts.

## Notification job and performance training

Schedule `python -m app.scripts.process_notifications` from this directory to create due in-app reminder/personalized notification rows. The command is idempotent per recipient/event/type and respects stored preferences. No email or push transport is configured.

Run `python -m app.ml.performance_analyzer.train` only after enough completed event history exists. It reports held-out MAE/RMSE/R² and saves a model only when the real history meets `ML_MIN_HISTORY`; it never creates training rows.

See `../docs/API_CONTRACT.md` for routes and payloads. SQL migrations remain authoritative; SQLAlchemy `create_all` is intentionally not used.




