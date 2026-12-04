# UniEvents

UniEvents is a college event management and discovery platform using Supabase PostgreSQL/Auth, one modular FastAPI backend, and role-separated Admin, Organizer, and Student portals.

## Current implementation phase

Phase 3 — React frontend implementation. The database architecture is in `database/`; backend code and its API contract are in `backend/` and `docs/API_CONTRACT.md`. Student, Organizer, and Admin portals are in `frontend/`.

## Database

Create Supabase, then apply `database/migrations/0001_core_schema.sql` through `0004_backend_policies.sql` in order. Apply `database/seeds/001_categories.sql` after the migrations. Setup details are in [database/README.md](database/README.md).

## Backend setup

From `backend/`, install dependencies with `python -m pip install -r requirements.txt`, copy `.env.example` to `.env`, and run `uvicorn app.main:app --reload`. The API contract and endpoint descriptions are in [docs/API_CONTRACT.md](docs/API_CONTRACT.md); generated OpenAPI is available at `/docs`.

## Frontend setup

From `frontend/`, run `npm install`, copy `.env.example` to `.env`, fill in the Supabase URL and anon key plus the API base URL, then run `npm run dev`. Create a production build with `npm run build`. Only the Supabase anon key belongs in frontend configuration; never put service credentials, JWT secrets, or database passwords there.

## Technology

- Database/Auth: Supabase PostgreSQL and Supabase Auth
- Backend: Python, FastAPI, SQLAlchemy, Pydantic
- Frontend: React, Vite, JavaScript, Tailwind CSS, React Router, Axios, Recharts, React Hook Form, Zod
- ML: Pandas, NumPy, scikit-learn, Joblib

## Team responsibilities

- Ananya Rastogi: Admin Portal
- Shreya Dhingra: Student Portal, Personalized Event Recommendations, and AI Smart Event Search
- Alankrita Pathak: Organizer Portal and AI Club and Event Performance Analyzer

Never put service credentials, JWT secrets, or database passwords in frontend environment variables. See [docs/IMPLEMENTATION_STATUS.md](docs/IMPLEMENTATION_STATUS.md) for the current verification state.
