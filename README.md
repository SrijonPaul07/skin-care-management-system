# Skin Care Management System (SCMS)

A full-stack **DBMS course project**: a normalized PostgreSQL database (17 tables, 3NF)
behind an Express REST API and a Next.js web app. Users track their skin profile,
allergies, products, routines, progress and appointments; an admin manages the catalog,
users and appointments.

> This is not a medical system. It stores what users report and never diagnoses or prescribes.

| Layer    | Technology |
|----------|------------|
| Frontend | Next.js (App Router) + TypeScript + Tailwind CSS |
| Backend  | Node.js + Express + TypeScript, `pg` driver with raw SQL (no ORM) |
| Database | PostgreSQL (local for development, Supabase when deployed) |
| Hosting  | Vercel (frontend), Render (backend), Supabase (database) |

## Project status

| Phase | Status |
|-------|--------|
| 1. Project setup | Done |
| 2. Database: migrations, constraints, indexes, views, functions, triggers, seed | Done |
| 3–5. Backend API: auth, user features, admin | Done, 41 automated tests passing |
| 6. Frontend (Next.js): all user and admin pages | Done, 14 automated tests passing |
| 7–9. Deployment and final verification | To do |

## Repository layout

```
backend/     Express + TypeScript API (routes -> repositories (SQL) -> PostgreSQL)
database/    migrations/ (numbered .sql files) and seed/ (reference + demo data)
frontend/    Next.js + Tailwind app
docs/        proposal.html (project proposal)
```

## Run it locally

Requirements: Node.js 20+ and PostgreSQL 15+.

```bash
# 1. Create the databases (psql or pgAdmin)
CREATE DATABASE scms;
CREATE DATABASE scms_test;

# 2. Backend
cd backend
npm install
cp .env.example .env        # then edit: database password, JWT_SECRET, seed passwords
npm run db:migrate          # create all tables, views, functions, triggers
npm run db:seed             # load categories, products and demo accounts
npm run dev                 # API on http://localhost:5000/api

# 3. Tests (uses scms_test, rebuilt from empty each run)
npm test

# 4. Frontend (in a second terminal)
cd frontend
npm install
cp .env.example .env.local  # BACKEND_URL=http://localhost:5000
npm run dev                 # open http://localhost:3000
npm test                    # frontend tests
```

**Shortcut:** from the project root, `npm install` once, then `npm run dev` starts
the API and the website together. Both must be running: if only the website runs,
pages show "Cannot reach the API server".

The browser only talks to the Next.js site. Requests to `/api/*` are forwarded to
the Express API (see `frontend/next.config.ts`), so the login cookie is httpOnly and
first-party, both locally and when deployed.

`npm run db:reset` drops everything and rebuilds from scratch (development only).

### Demo accounts (after seeding)

| Role  | Email | Password |
|-------|-------|----------|
| Admin | value of `SEED_ADMIN_EMAIL` (default `admin@scms.local`) | value of `SEED_ADMIN_PASSWORD` in `backend/.env` |
| User  | `ayesha@example.com`, `rahim@example.com`, `nadia@example.com` | value of `SEED_DEMO_PASSWORD` in `backend/.env` |

All products and brands in the seed data are fictional.

## DBMS concepts demonstrated

| Concept | Where |
|---------|-------|
| 3NF normalization | Ingredients and skin types in junction tables, not comma lists |
| PK / FK / UNIQUE / CHECK / NOT NULL | Every table; see `database/migrations` |
| 1:1, 1:N, M:N relationships | users–skin_profiles, users–routines, products–ingredients |
| Indexes, including a partial unique index | `011_indexes.sql`; no double booking in `009_appointments.sql` |
| Views | `vw_product_catalog`, `vw_user_dashboard`, `vw_admin_stats` |
| Functions | `fn_allergy_conflicts`, `fn_user_skin_score_trend` (LAG window function) |
| Triggers | `updated_at`, past-date guard, audit log of appointment status changes |
| Transactions | Routine + steps, product + ingredients, step reorder with a DEFERRABLE constraint |
| Row locking | `SELECT ... FOR UPDATE` before changing routine steps or appointment status |
| Joins and aggregates | LEFT JOIN, GROUP BY, HAVING, COUNT(DISTINCT), AVG, RANK, ROW_NUMBER, LATERAL |
| SQL injection safety | Every query is parameterized (`$1`, `$2`) |
